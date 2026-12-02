import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { db, initDatabase } from './db.js';
import {
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  signToken,
  verifyPassword,
} from './auth.js';
import {
  isValidEmail,
  isValidMobile,
  normalizeMobile,
  sanitizeText,
  VALID_AVAILABILITY,
  VALID_BLOOD_GROUPS,
  VALID_REQUEST_STATUS,
  VALID_URGENCY,
  validateDonorPayload,
  validateEmergencyRequestPayload,
} from './validators.js';
import { broadcastEvent, registerSseClient } from './realtime.js';
import { dispatchEmergencyNotifications } from './notifications.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Compatible donor blood groups for a recipient blood group
const DONOR_COMPATIBILITY_MAP = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

function sanitizePublicDonor(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    full_name: row.full_name,
    age: row.age,
    gender: row.gender,
    blood_group: row.blood_group,
    state: row.state,
    district: row.district,
    city: row.city,
    pincode: row.pincode,
    last_donation_date: row.last_donation_date,
    availability_status: row.availability_status,
    verified: Boolean(row.verified),
    is_demo: Boolean(row.is_demo),
    created_at: row.created_at,
    contact_protected: true,
  };
}

function getStatsSnapshot() {
  const totalDonors = db.prepare('SELECT COUNT(*) AS count FROM donors').get().count;
  const verifiedDonors = db.prepare('SELECT COUNT(*) AS count FROM donors WHERE verified = 1').get().count;
  const availableDonors = db
    .prepare("SELECT COUNT(*) AS count FROM donors WHERE availability_status = 'Available'")
    .get().count;
  const totalRequests = db.prepare('SELECT COUNT(*) AS count FROM emergency_requests').get().count;
  const activeRequests = db
    .prepare("SELECT COUNT(*) AS count FROM emergency_requests WHERE status = 'active'")
    .get().count;
  const completedRequests = db
    .prepare("SELECT COUNT(*) AS count FROM emergency_requests WHERE status IN ('fulfilled', 'closed')")
    .get().count;

  return {
    totalDonors,
    verifiedDonors,
    availableDonors,
    totalRequests,
    activeRequests,
    completedRequests,
  };
}

// Health & Real-time SSE
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'local-sqlite', timestamp: new Date().toISOString() });
});

app.get('/api/events', registerSseClient);

app.get('/api/stats', (_req, res) => {
  res.json(getStatsSnapshot());
});

// Authentication
app.post('/api/auth/register', (req, res) => {
  const full_name = sanitizeText(req.body.full_name, 100);
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');
  const requestedRole = sanitizeText(req.body.role || 'requester', 20);
  // Security: never allow self-registering as admin via public signup
  const role = requestedRole === 'donor' ? 'donor' : 'requester';

  if (full_name.length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const password_hash = hashPassword(password);
  const result = db
    .prepare('INSERT INTO users (full_name, email, password_hash, role, is_demo) VALUES (?, ?, ?, ?, 0)')
    .run(full_name, email, password_hash, role);

  const user = {
    id: Number(result.lastInsertRowid),
    full_name,
    email,
    role,
    is_demo: false,
  };
  const token = signToken(user);
  res.status(201).json({ user, token });
});

app.post('/api/auth/login', (req, res) => {
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    is_demo: Boolean(row.is_demo),
  };
  const token = signToken(user);
  res.json({ user, token });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const row = db.prepare('SELECT id, full_name, email, role, is_demo, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!row) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  res.json({
    user: {
      ...row,
      is_demo: Boolean(row.is_demo),
    },
  });
});

// Donors API
app.get('/api/donors', optionalAuth, (req, res) => {
  const {
    blood_group = '',
    state = '',
    district = '',
    city = '',
    pincode = '',
    availability = '',
    verified_only = '',
    include_compatible = '',
    search = '',
  } = req.query;

  const conditions = [];
  const params = [];

  if (blood_group && VALID_BLOOD_GROUPS.includes(blood_group)) {
    if (include_compatible === 'true') {
      const compatible = DONOR_COMPATIBILITY_MAP[blood_group] || [blood_group];
      conditions.push(`blood_group IN (${compatible.map(() => '?').join(', ')})`);
      params.push(...compatible);
    } else {
      conditions.push('blood_group = ?');
      params.push(blood_group);
    }
  }
  if (state) {
    conditions.push('LOWER(state) LIKE ?');
    params.push(`%${String(state).trim().toLowerCase()}%`);
  }
  if (district) {
    conditions.push('LOWER(district) LIKE ?');
    params.push(`%${String(district).trim().toLowerCase()}%`);
  }
  if (city) {
    conditions.push('LOWER(city) LIKE ?');
    params.push(`%${String(city).trim().toLowerCase()}%`);
  }
  if (pincode) {
    conditions.push('pincode LIKE ?');
    params.push(`%${String(pincode).trim()}%`);
  }
  if (availability && VALID_AVAILABILITY.includes(availability)) {
    conditions.push('availability_status = ?');
    params.push(availability);
  }
  if (verified_only === 'true') {
    conditions.push('verified = 1');
  }
  if (search) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    conditions.push('(LOWER(full_name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(district) LIKE ? OR pincode LIKE ?)');
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM donors ${whereClause} ORDER BY verified DESC, availability_status = 'Available' DESC, created_at DESC`)
    .all(...params);

  // Never expose donor phone numbers/emails in public listing
  res.json({ donors: rows.map(sanitizePublicDonor) });
});

function formatOwnDonor(r) {
  return {
    ...r,
    verified: Boolean(r.verified),
    consent_given: Boolean(r.consent_given),
    notifications_enabled: Boolean(r.notifications_enabled),
    receive_emergency_alerts: Boolean(r.receive_emergency_alerts),
    notify_in_app: Boolean(r.notify_in_app),
    notify_sms: Boolean(r.notify_sms),
    notify_email: Boolean(r.notify_email),
    sms_consent: Boolean(r.sms_consent),
    is_demo: Boolean(r.is_demo),
  };
}

app.get('/api/donors/me', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM donors WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({
    donors: rows.map(formatOwnDonor),
  });
});

app.get('/api/donors/preferences', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM donors WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({
    donors: rows.map(formatOwnDonor),
  });
});

app.patch('/api/donors/:id/preferences', requireAuth, (req, res) => {
  const donorId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
  if (!existing) {
    return res.status(404).json({ error: 'Donor record not found.' });
  }
  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.user_id !== null && existing.user_id === req.user.id;
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'You are not authorized to update preferences for this donor.' });
  }

  const updates = [];
  const values = [];

  if (req.body.mobile !== undefined) {
    const mobile = normalizeMobile(req.body.mobile);
    if (!isValidMobile(mobile)) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
    }
    updates.push('mobile = ?');
    values.push(mobile);
  }

  let nextEmail = existing.email;
  if (req.body.email !== undefined) {
    const email = sanitizeText(req.body.email, 120);
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    nextEmail = email;
    updates.push('email = ?');
    values.push(email);
  }

  if (req.body.availability_status !== undefined) {
    const status = sanitizeText(req.body.availability_status, 40);
    if (!VALID_AVAILABILITY.includes(status)) {
      return res.status(400).json({ error: 'Invalid availability status.' });
    }
    updates.push('availability_status = ?');
    values.push(status);
  }

  const nextSmsConsent =
    req.body.sms_consent !== undefined ? Boolean(req.body.sms_consent) : Boolean(existing.sms_consent);
  const nextNotifySms =
    req.body.notify_sms !== undefined ? Boolean(req.body.notify_sms) : Boolean(existing.notify_sms);

  if (nextNotifySms && !nextSmsConsent) {
    return res.status(400).json({
      error: 'Explicit SMS consent is required before enabling SMS emergency alerts.',
    });
  }

  const nextNotifyEmail =
    req.body.notify_email !== undefined ? Boolean(req.body.notify_email) : Boolean(existing.notify_email);
  if (nextNotifyEmail && !nextEmail) {
    return res.status(400).json({
      error: 'Please provide a valid email address before enabling email notifications.',
    });
  }

  if (req.body.notifications_enabled !== undefined) {
    updates.push('notifications_enabled = ?');
    values.push(req.body.notifications_enabled ? 1 : 0);
  }
  if (req.body.receive_emergency_alerts !== undefined) {
    updates.push('receive_emergency_alerts = ?');
    values.push(req.body.receive_emergency_alerts ? 1 : 0);
  }
  if (req.body.notify_in_app !== undefined) {
    updates.push('notify_in_app = ?');
    values.push(req.body.notify_in_app ? 1 : 0);
  }
  if (req.body.sms_consent !== undefined) {
    updates.push('sms_consent = ?');
    values.push(nextSmsConsent ? 1 : 0);
  }
  if (req.body.notify_sms !== undefined || req.body.sms_consent !== undefined) {
    updates.push('notify_sms = ?');
    values.push(nextNotifySms && nextSmsConsent ? 1 : 0);
  }
  if (req.body.notify_email !== undefined || req.body.email !== undefined) {
    updates.push('notify_email = ?');
    values.push(nextNotifyEmail && Boolean(nextEmail) ? 1 : 0);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No valid preference fields provided.' });
  }

  updates.push("updated_at = datetime('now')");
  values.push(donorId);

  db.prepare(`UPDATE donors SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const updated = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
  broadcastEvent('donor_updated', { action: 'preferences_updated', donorId, stats: getStatsSnapshot() });

  res.json({
    donor: formatOwnDonor(updated),
    message: 'Notification preferences updated successfully.',
  });
});

// Protected endpoint to reveal donor contact ONLY to authenticated authorized users
app.get('/api/donors/:id/contact', requireAuth, (req, res) => {
  const donor = db.prepare('SELECT id, full_name, mobile, email, address, city, district, state, pincode, verified, availability_status FROM donors WHERE id = ?').get(Number(req.params.id));
  if (!donor) {
    return res.status(404).json({ error: 'Donor record not found.' });
  }
  res.json({
    contact: {
      id: donor.id,
      full_name: donor.full_name,
      mobile: donor.mobile,
      email: donor.email,
      address: donor.address,
      location: `${donor.city}, ${donor.district}, ${donor.state} - ${donor.pincode}`,
      verified: Boolean(donor.verified),
      availability_status: donor.availability_status,
    },
  });
});

app.post('/api/donors', optionalAuth, (req, res) => {
  const { errors, data } = validateDonorPayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors[0], errors });
  }

  const userId = req.user ? req.user.id : null;
  const result = db
    .prepare(`
      INSERT INTO donors (
        user_id, full_name, age, gender, mobile, email, blood_group,
        state, district, city, pincode, address, last_donation_date,
        availability_status, verified, consent_given,
        notifications_enabled, receive_emergency_alerts, notify_in_app,
        notify_sms, notify_email, sms_consent, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 0)
    `)
    .run(
      userId,
      data.full_name,
      data.age,
      data.gender,
      data.mobile,
      data.email,
      data.blood_group,
      data.state,
      data.district,
      data.city,
      data.pincode,
      data.address,
      data.last_donation_date,
      data.availability_status,
      data.consent_given,
      data.notifications_enabled,
      data.receive_emergency_alerts,
      data.notify_in_app,
      data.notify_sms,
      data.notify_email,
      data.sms_consent
    );

  const created = db.prepare('SELECT * FROM donors WHERE id = ?').get(result.lastInsertRowid);
  broadcastEvent('donor_updated', { action: 'created', donorId: created.id, stats: getStatsSnapshot() });

  res.status(201).json({
    donor: sanitizePublicDonor(created),
    message: 'Donor registration submitted successfully! Status is Pending Verification until reviewed by an admin.',
  });
});

app.patch('/api/donors/:id', requireAuth, (req, res) => {
  const donorId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
  if (!existing) {
    return res.status(404).json({ error: 'Donor record not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.user_id !== null && existing.user_id === req.user.id;
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'You are not authorized to update this donor record.' });
  }

  const updates = [];
  const values = [];

  if (req.body.availability_status !== undefined) {
    const status = sanitizeText(req.body.availability_status, 40);
    if (!VALID_AVAILABILITY.includes(status)) {
      return res.status(400).json({ error: 'Invalid availability status.' });
    }
    updates.push('availability_status = ?');
    values.push(status);
  }

  if (req.body.last_donation_date !== undefined) {
    const dt = sanitizeText(req.body.last_donation_date, 20);
    if (dt && (Number.isNaN(new Date(dt).getTime()) || new Date(dt) > new Date())) {
      return res.status(400).json({ error: 'Last donation date cannot be in the future.' });
    }
    updates.push('last_donation_date = ?');
    values.push(dt);
  }

  if (req.body.city !== undefined) {
    const city = sanitizeText(req.body.city, 80);
    if (city.length < 2) return res.status(400).json({ error: 'City is required.' });
    updates.push('city = ?');
    values.push(city);
  }

  if (req.body.address !== undefined) {
    const address = sanitizeText(req.body.address, 250);
    if (address.length < 4) return res.status(400).json({ error: 'Address is required.' });
    updates.push('address = ?');
    values.push(address);
  }

  // Only admins can toggle verification status
  if (req.body.verified !== undefined) {
    if (!isAdmin) {
      return res.status(403).json({ error: 'Only admins can verify or unverify donor registrations.' });
    }
    updates.push('verified = ?');
    values.push(req.body.verified ? 1 : 0);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No valid update fields provided.' });
  }

  updates.push("updated_at = datetime('now')");
  values.push(donorId);

  db.prepare(`UPDATE donors SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const updated = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);

  broadcastEvent('donor_updated', { action: 'updated', donorId, stats: getStatsSnapshot() });
  res.json({ donor: sanitizePublicDonor(updated) });
});

app.delete('/api/donors/:id', requireAuth, (req, res) => {
  const donorId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
  if (!existing) {
    return res.status(404).json({ error: 'Donor record not found.' });
  }
  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.user_id !== null && existing.user_id === req.user.id;
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'Only admins or record owners can delete this donor record.' });
  }

  db.prepare('DELETE FROM donors WHERE id = ?').run(donorId);
  broadcastEvent('donor_updated', { action: 'deleted', donorId, stats: getStatsSnapshot() });
  res.json({ ok: true, id: donorId });
});

// Emergency Blood Requests API
app.get('/api/requests', optionalAuth, (req, res) => {
  const { status = '', blood_group = '', urgency = '', city = '', district = '', search = '' } = req.query;

  const conditions = [];
  const params = [];

  if (status && VALID_REQUEST_STATUS.includes(status)) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (blood_group && VALID_BLOOD_GROUPS.includes(blood_group)) {
    conditions.push('required_blood_group = ?');
    params.push(blood_group);
  }
  if (urgency && VALID_URGENCY.includes(urgency)) {
    conditions.push('urgency = ?');
    params.push(urgency);
  }
  if (city) {
    conditions.push('LOWER(city) LIKE ?');
    params.push(`%${String(city).trim().toLowerCase()}%`);
  }
  if (district) {
    conditions.push('LOWER(district) LIKE ?');
    params.push(`%${String(district).trim().toLowerCase()}%`);
  }
  if (search) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(patient_name) LIKE ? OR LOWER(hospital_name) LIKE ? OR LOWER(city) LIKE ? OR LOWER(district) LIKE ? OR LOWER(description) LIKE ?)'
    );
    params.push(q, q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT * FROM emergency_requests ${whereClause}
       ORDER BY
         CASE status WHEN 'active' THEN 0 WHEN 'fulfilled' THEN 1 ELSE 2 END,
         CASE urgency WHEN 'Critical' THEN 0 WHEN 'Urgent' THEN 1 ELSE 2 END,
         created_at DESC`
    )
    .all(...params);

  const responseStmt = db.prepare(
    'SELECT id, request_id, donor_user_id, donor_name, donor_blood_group, message, eta_text, created_at FROM request_responses WHERE request_id = ? ORDER BY created_at DESC'
  );

  const requests = rows.map((row) => {
    const responses = responseStmt.all(row.id);
    const isOwner = Boolean(req.user && row.requester_id && row.requester_id === req.user.id);
    const isAdmin = Boolean(req.user && req.user.role === 'admin');
    return {
      ...row,
      is_demo: Boolean(row.is_demo),
      consent_given: Boolean(row.consent_given),
      can_manage: isOwner || isAdmin,
      response_count: responses.length,
      responses,
    };
  });

  res.json({ requests });
});

app.post('/api/requests', optionalAuth, async (req, res) => {
  const { errors, data } = validateEmergencyRequestPayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors[0], errors });
  }

  const requesterId = req.user ? req.user.id : null;
  const result = db
    .prepare(`
      INSERT INTO emergency_requests (
        requester_id, patient_name, hospital_name, required_blood_group, units_needed,
        state, district, city, hospital_address, contact_person, contact_mobile,
        required_datetime, urgency, description, status, consent_given, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0)
    `)
    .run(
      requesterId,
      data.patient_name,
      data.hospital_name,
      data.required_blood_group,
      data.units_needed,
      data.state,
      data.district,
      data.city,
      data.hospital_address,
      data.contact_person,
      data.contact_mobile,
      data.required_datetime,
      data.urgency,
      data.description,
      data.consent_given
    );

  const created = db.prepare('SELECT * FROM emergency_requests WHERE id = ?').get(result.lastInsertRowid);
  const notificationSummary = await dispatchEmergencyNotifications(created);

  broadcastEvent('request_updated', { action: 'created', requestId: created.id, stats: getStatsSnapshot() });

  res.status(201).json({
    request: {
      ...created,
      is_demo: Boolean(created.is_demo),
      can_manage: Boolean(requesterId),
      response_count: 0,
      responses: [],
    },
    notificationSummary,
    message: 'Emergency blood request published and matching donors notified.',
  });
});

app.patch('/api/requests/:id', requireAuth, (req, res) => {
  const requestId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM emergency_requests WHERE id = ?').get(requestId);
  if (!existing) {
    return res.status(404).json({ error: 'Emergency request not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.requester_id !== null && existing.requester_id === req.user.id;
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'Only the request owner or an admin can update or close this request.' });
  }

  const updates = [];
  const values = [];

  if (req.body.status !== undefined) {
    const status = sanitizeText(req.body.status, 20).toLowerCase();
    if (!VALID_REQUEST_STATUS.includes(status)) {
      return res.status(400).json({ error: 'Invalid request status.' });
    }
    updates.push('status = ?');
    values.push(status);
  }

  if (req.body.units_needed !== undefined) {
    const units = Number(req.body.units_needed);
    if (!Number.isInteger(units) || units < 1 || units > 20) {
      return res.status(400).json({ error: 'Units needed must be between 1 and 20.' });
    }
    updates.push('units_needed = ?');
    values.push(units);
  }

  if (req.body.urgency !== undefined) {
    const urgency = sanitizeText(req.body.urgency, 20);
    if (!VALID_URGENCY.includes(urgency)) {
      return res.status(400).json({ error: 'Invalid urgency level.' });
    }
    updates.push('urgency = ?');
    values.push(urgency);
  }

  if (req.body.description !== undefined) {
    const description = sanitizeText(req.body.description, 600);
    if (description.length < 5) {
      return res.status(400).json({ error: 'Description is too short.' });
    }
    updates.push('description = ?');
    values.push(description);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No valid fields provided for update.' });
  }

  updates.push("updated_at = datetime('now')");
  values.push(requestId);

  db.prepare(`UPDATE emergency_requests SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const updated = db.prepare('SELECT * FROM emergency_requests WHERE id = ?').get(requestId);

  broadcastEvent('request_updated', { action: 'updated', requestId, stats: getStatsSnapshot() });
  res.json({ request: { ...updated, is_demo: Boolean(updated.is_demo) } });
});

app.delete('/api/requests/:id', requireAuth, (req, res) => {
  const requestId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM emergency_requests WHERE id = ?').get(requestId);
  if (!existing) {
    return res.status(404).json({ error: 'Emergency request not found.' });
  }
  const isAdmin = req.user.role === 'admin';
  const isOwner = existing.requester_id !== null && existing.requester_id === req.user.id;
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ error: 'Only admins or request owners can delete this request.' });
  }

  db.prepare('DELETE FROM emergency_requests WHERE id = ?').run(requestId);
  broadcastEvent('request_updated', { action: 'deleted', requestId, stats: getStatsSnapshot() });
  res.json({ ok: true, id: requestId });
});

app.post('/api/requests/:id/respond', requireAuth, (req, res) => {
  const requestId = Number(req.params.id);
  const requestRow = db.prepare('SELECT * FROM emergency_requests WHERE id = ?').get(requestId);
  if (!requestRow) {
    return res.status(404).json({ error: 'Emergency request not found.' });
  }
  if (requestRow.status !== 'active') {
    return res.status(400).json({ error: 'This emergency request is no longer active.' });
  }

  const donorProfile = db.prepare('SELECT * FROM donors WHERE user_id = ? LIMIT 1').get(req.user.id);
  const donor_name = sanitizeText(req.body.donor_name || req.user.full_name, 100);
  const donor_blood_group = sanitizeText(req.body.donor_blood_group || donorProfile?.blood_group || requestRow.required_blood_group, 5);
  const message = sanitizeText(req.body.message || 'Ready to donate. Please coordinate with me.', 300);
  const eta_text = sanitizeText(req.body.eta_text || 'Within 2 hours', 60);

  if (!VALID_BLOOD_GROUPS.includes(donor_blood_group)) {
    return res.status(400).json({ error: 'Select a valid donor blood group.' });
  }

  const alreadyResponded = db
    .prepare('SELECT id FROM request_responses WHERE request_id = ? AND donor_user_id = ?')
    .get(requestId, req.user.id);
  if (alreadyResponded) {
    return res.status(409).json({ error: 'You have already responded to this emergency request.' });
  }

  const result = db
    .prepare(`
      INSERT INTO request_responses (request_id, donor_user_id, donor_name, donor_blood_group, donor_mobile, message, eta_text)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(requestId, req.user.id, donor_name, donor_blood_group, donorProfile?.mobile || '', message, eta_text);

  const created = db
    .prepare('SELECT id, request_id, donor_user_id, donor_name, donor_blood_group, message, eta_text, created_at FROM request_responses WHERE id = ?')
    .get(result.lastInsertRowid);

  broadcastEvent('request_updated', { action: 'responded', requestId, stats: getStatsSnapshot() });
  res.status(201).json({ response: created });
});

// Donor Notifications API (Authenticated & Strictly Scoped to Own Donor Records)
app.get('/api/notifications', requireAuth, (req, res) => {
  const { unread_only = '', include_all_types = '' } = req.query;
  const myDonors = db.prepare('SELECT id FROM donors WHERE user_id = ?').all(req.user.id);
  if (myDonors.length === 0) {
    return res.json({ notifications: [], unreadCount: 0 });
  }
  const donorIds = myDonors.map((d) => d.id);
  const placeholders = donorIds.map(() => '?').join(', ');

  const typeFilter = include_all_types === 'true' ? '' : "AND n.notification_type = 'in_app'";
  const unreadFilter = unread_only === 'true' ? 'AND n.is_read = 0' : '';

  const rows = db
    .prepare(
      `SELECT
         n.id,
         n.donor_id,
         n.emergency_request_id,
         n.message,
         n.notification_type,
         n.is_read,
         n.created_at,
         n.delivery_status,
         n.delivery_detail,
         n.priority_tier,
         er.required_blood_group AS blood_group,
         er.hospital_name,
         er.city,
         er.district,
         er.state,
         er.urgency,
         er.units_needed,
         er.status AS request_status
       FROM notifications n
       JOIN emergency_requests er ON er.id = n.emergency_request_id
       WHERE n.donor_id IN (${placeholders}) ${typeFilter} ${unreadFilter}
       ORDER BY n.created_at DESC, n.id DESC`
    )
    .all(...donorIds);

  const unreadCount = db
    .prepare(
      `SELECT COUNT(*) AS count FROM notifications
       WHERE donor_id IN (${placeholders}) AND notification_type = 'in_app' AND is_read = 0`
    )
    .get(...donorIds).count;

  res.json({
    notifications: rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })),
    unreadCount,
  });
});

app.patch('/api/notifications/read-all', requireAuth, (req, res) => {
  const myDonors = db.prepare('SELECT id FROM donors WHERE user_id = ?').all(req.user.id);
  if (myDonors.length === 0) {
    return res.json({ ok: true, updated: 0 });
  }
  const donorIds = myDonors.map((d) => d.id);
  const placeholders = donorIds.map(() => '?').join(', ');

  const info = db
    .prepare(`UPDATE notifications SET is_read = 1 WHERE donor_id IN (${placeholders}) AND is_read = 0`)
    .run(...donorIds);

  broadcastEvent('notification_updated', { userId: req.user.id, action: 'read_all' });
  res.json({ ok: true, updated: info.changes });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  const notifId = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT n.*, d.user_id
       FROM notifications n
       JOIN donors d ON d.id = n.donor_id
       WHERE n.id = ?`
    )
    .get(notifId);

  if (!row) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  if (row.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You are not authorized to update this notification.' });
  }

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(notifId);
  broadcastEvent('notification_updated', { userId: row.user_id, notificationId: notifId, action: 'read' });
  res.json({ ok: true, id: notifId, is_read: true });
});

// Admin Overview & Duplicate/Fake Detection
app.get('/api/admin/overview', requireRole('admin'), (_req, res) => {
  const donors = db.prepare('SELECT * FROM donors ORDER BY created_at DESC').all().map((d) => ({
    ...d,
    verified: Boolean(d.verified),
    consent_given: Boolean(d.consent_given),
    notifications_enabled: Boolean(d.notifications_enabled),
    receive_emergency_alerts: Boolean(d.receive_emergency_alerts),
    notify_in_app: Boolean(d.notify_in_app),
    notify_sms: Boolean(d.notify_sms),
    notify_email: Boolean(d.notify_email),
    sms_consent: Boolean(d.sms_consent),
    is_demo: Boolean(d.is_demo),
  }));

  const requests = db.prepare('SELECT * FROM emergency_requests ORDER BY created_at DESC').all().map((r) => ({
    ...r,
    is_demo: Boolean(r.is_demo),
    consent_given: Boolean(r.consent_given),
  }));

  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();

  const notificationLogs = db
    .prepare(
      `SELECT
         n.id, n.donor_id, n.emergency_request_id, n.notification_type,
         n.is_read, n.created_at, n.delivery_status, n.delivery_detail, n.priority_tier,
         d.full_name AS donor_name,
         er.required_blood_group AS blood_group,
         er.hospital_name, er.city, er.district
       FROM notifications n
       JOIN donors d ON d.id = n.donor_id
       JOIN emergency_requests er ON er.id = n.emergency_request_id
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 100`
    )
    .all()
    .map((n) => ({ ...n, is_read: Boolean(n.is_read) }));

  // Detect duplicate donors by mobile or (lowercase full_name + pincode)
  const mobileCounts = new Map();
  const namePinCounts = new Map();
  for (const d of donors) {
    mobileCounts.set(d.mobile, (mobileCounts.get(d.mobile) || 0) + 1);
    const key = `${d.full_name.toLowerCase()}::${d.pincode}`;
    namePinCounts.set(key, (namePinCounts.get(key) || 0) + 1);
  }
  const duplicateDonorIds = donors
    .filter(
      (d) =>
        (mobileCounts.get(d.mobile) || 0) > 1 ||
        (namePinCounts.get(`${d.full_name.toLowerCase()}::${d.pincode}`) || 0) > 1
    )
    .map((d) => d.id);

  res.json({
    stats: getStatsSnapshot(),
    donors,
    requests,
    messages,
    notificationLogs,
    duplicateDonorIds,
  });
});

// Contact Page Endpoint
app.post('/api/contact', (req, res) => {
  const name = sanitizeText(req.body.name, 100);
  const email = sanitizeText(req.body.email, 120);
  const subject = sanitizeText(req.body.subject, 140);
  const message = sanitizeText(req.body.message, 1000);

  if (name.length < 2) return res.status(400).json({ error: 'Name is required.' });
  if (!email || !isValidEmail(email)) return res.status(400).json({ error: 'Valid email is required.' });
  if (subject.length < 3) return res.status(400).json({ error: 'Subject is required.' });
  if (message.length < 10) return res.status(400).json({ error: 'Message must be at least 10 characters.' });

  const result = db
    .prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)')
    .run(name, email, subject, message);

  res.status(201).json({
    ok: true,
    id: Number(result.lastInsertRowid),
    message: 'Thank you! Your message has been received by our support team.',
  });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Community Blood Donor Registry API running on http://localhost:${PORT}`);
});
