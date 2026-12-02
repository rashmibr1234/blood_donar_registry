import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'blood_registry.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'requester' CHECK (role IN ('donor', 'requester', 'admin')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age >= 18 AND age <= 65),
      gender TEXT DEFAULT '',
      mobile TEXT NOT NULL,
      email TEXT DEFAULT '',
      blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      city TEXT NOT NULL,
      pincode TEXT NOT NULL,
      address TEXT NOT NULL,
      last_donation_date TEXT DEFAULT '',
      availability_status TEXT NOT NULL DEFAULT 'Available'
        CHECK (availability_status IN ('Available', 'Temporarily Unavailable', 'Recently Donated')),
      verified INTEGER NOT NULL DEFAULT 0,
      consent_given INTEGER NOT NULL DEFAULT 0 CHECK (consent_given = 1),
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      receive_emergency_alerts INTEGER NOT NULL DEFAULT 1,
      notify_in_app INTEGER NOT NULL DEFAULT 1,
      notify_sms INTEGER NOT NULL DEFAULT 0,
      notify_email INTEGER NOT NULL DEFAULT 0,
      sms_consent INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      patient_name TEXT NOT NULL,
      hospital_name TEXT NOT NULL,
      required_blood_group TEXT NOT NULL CHECK (required_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
      units_needed INTEGER NOT NULL CHECK (units_needed >= 1 AND units_needed <= 20),
      state TEXT DEFAULT '',
      district TEXT NOT NULL,
      city TEXT NOT NULL,
      hospital_address TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      contact_mobile TEXT NOT NULL,
      required_datetime TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'Urgent' CHECK (urgency IN ('Critical', 'Urgent', 'Standard')),
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'closed')),
      consent_given INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS request_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
      donor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      donor_name TEXT NOT NULL,
      donor_blood_group TEXT NOT NULL,
      donor_mobile TEXT DEFAULT '',
      message TEXT DEFAULT '',
      eta_text TEXT NOT NULL DEFAULT 'Within 2 hours',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
      emergency_request_id INTEGER NOT NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      notification_type TEXT NOT NULL CHECK (notification_type IN ('in_app', 'sms', 'email')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      delivery_status TEXT NOT NULL DEFAULT 'delivered'
        CHECK (delivery_status IN ('delivered', 'sent', 'failed', 'provider_not_configured', 'skipped')),
      delivery_detail TEXT DEFAULT '',
      priority_tier INTEGER NOT NULL DEFAULT 3,
      UNIQUE(donor_id, emergency_request_id, notification_type)
    );
  `);

  ensureDonorNotificationColumns();
  seedDemoData();
}

function ensureDonorNotificationColumns() {
  const cols = db.prepare('PRAGMA table_info(donors)').all().map((c) => c.name);
  const additions = [
    ['notifications_enabled', 'INTEGER NOT NULL DEFAULT 1'],
    ['receive_emergency_alerts', 'INTEGER NOT NULL DEFAULT 1'],
    ['notify_in_app', 'INTEGER NOT NULL DEFAULT 1'],
    ['notify_sms', 'INTEGER NOT NULL DEFAULT 0'],
    ['notify_email', 'INTEGER NOT NULL DEFAULT 0'],
    ['sms_consent', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of additions) {
    if (!cols.includes(col)) {
      db.exec(`ALTER TABLE donors ADD COLUMN ${col} ${def};`);
    }
  }
}

function seedDemoData() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, is_demo)
    VALUES (?, ?, ?, ?, 1)
  `);

  const adminId = insertUser.run(
    'Registry Admin (Demo)',
    'admin@bloodregistry.demo',
    hashPassword('Admin@123'),
    'admin'
  ).lastInsertRowid;

  const donorUserId = insertUser.run(
    'Aarav Sharma (Demo)',
    'donor@bloodregistry.demo',
    hashPassword('Donor@123'),
    'donor'
  ).lastInsertRowid;

  const requesterUserId = insertUser.run(
    'Suresh Kumar (Demo)',
    'requester@bloodregistry.demo',
    hashPassword('Requester@123'),
    'requester'
  ).lastInsertRowid;

  const insertDonor = db.prepare(`
    INSERT INTO donors (
      user_id, full_name, age, gender, mobile, email, blood_group,
      state, district, city, pincode, address, last_donation_date,
      availability_status, verified, consent_given, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);

  const demoDonors = [
    [donorUserId, 'Aarav Sharma', 26, 'Male', '9800000101', 'aarav.demo@example.org', 'O+', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560001', 'MG Road Area, Bengaluru', '2026-07-10', 'Available', 1],
    [null, 'Priya Nair', 24, 'Female', '9800000102', 'priya.demo@example.org', 'A+', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560034', 'Koramangala 4th Block, Bengaluru', '2026-06-15', 'Available', 1],
    [null, 'Rohan Deshmukh', 31, 'Male', '9800000103', 'rohan.demo@example.org', 'B-', 'Maharashtra', 'Pune', 'Pune', '411001', 'Camp Area, Pune', '2026-10-20', 'Recently Donated', 1],
    [null, 'Sneha Iyer', 28, 'Female', '9800000104', 'sneha.demo@example.org', 'O-', 'Tamil Nadu', 'Chennai', 'Chennai', '600001', 'George Town, Chennai', '2026-05-05', 'Available', 1],
    [null, 'Vikram Verma', 35, 'Male', '9800000105', 'vikram.demo@example.org', 'AB+', 'Maharashtra', 'Mumbai Suburban', 'Mumbai', '400050', 'Bandra West, Mumbai', '', 'Available', 0],
    [null, 'Ananya Reddy', 22, 'Female', '9800000106', 'ananya.demo@example.org', 'B+', 'Telangana', 'Hyderabad', 'Hyderabad', '500001', 'Abids Circle, Hyderabad', '2026-04-12', 'Available', 1],
    [null, 'Kabir Singh', 29, 'Male', '9800000107', 'kabir.demo@example.org', 'A-', 'Delhi', 'New Delhi', 'New Delhi', '110001', 'Connaught Place, New Delhi', '2026-08-01', 'Temporarily Unavailable', 0],
    [null, 'Meera Kulkarni', 27, 'Female', '9800000108', 'meera.demo@example.org', 'AB-', 'Karnataka', 'Mysuru', 'Mysuru', '570001', 'Saraswathipuram, Mysuru', '2026-03-19', 'Available', 1],
  ];

  for (const d of demoDonors) {
    insertDonor.run(...d);
  }

  const insertRequest = db.prepare(`
    INSERT INTO emergency_requests (
      requester_id, patient_name, hospital_name, required_blood_group, units_needed,
      state, district, city, hospital_address, contact_person, contact_mobile,
      required_datetime, urgency, description, status, consent_given, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);

  const now = Date.now();
  const isoPlusHours = (h) => new Date(now + h * 3600 * 1000).toISOString().slice(0, 16);

  const req1 = insertRequest.run(
    requesterUserId,
    'Ramesh Kumar',
    "St. Martha's Hospital",
    'O-',
    2,
    'Karnataka',
    'Bengaluru Urban',
    'Bengaluru',
    'Nrupathunga Rd, Sampangi Rama Nagar, Bengaluru 560001',
    'Suresh Kumar',
    '9900000201',
    isoPlusHours(4),
    'Critical',
    'Urgent trauma surgery scheduled today. Universal O-negative blood units needed immediately.',
    'active'
  ).lastInsertRowid;

  insertRequest.run(
    requesterUserId,
    'Lakshmi Devi',
    'Apollo Specialty Hospital',
    'A+',
    3,
    'Tamil Nadu',
    'Chennai',
    'Chennai',
    '21 Greams Lane, Off Greams Road, Chennai 600006',
    'Karthik Rajan',
    '9900000202',
    isoPlusHours(10),
    'Urgent',
    'Scheduled cardiac procedure requiring 3 units of A+ blood.',
    'active'
  );

  insertRequest.run(
    null,
    'Arjun Patil',
    'Ruby Hall Clinic',
    'B+',
    1,
    'Maharashtra',
    'Pune',
    'Pune',
    '40 Sassoon Road, Pune 411001',
    'Neha Patil',
    '9900000203',
    isoPlusHours(18),
    'Standard',
    'Post-operative transfusion support for admitted patient.',
    'active'
  );

  insertRequest.run(
    adminId,
    'Fatima Begum',
    'NIMS Hospital',
    'AB+',
    2,
    'Telangana',
    'Hyderabad',
    'Hyderabad',
    'Punjagutta, Hyderabad 500082',
    'Imran Ali',
    '9900000204',
    isoPlusHours(-24),
    'Urgent',
    'Thalassemia transfusion completed with community donor support.',
    'fulfilled'
  );

  db.prepare(`
    INSERT INTO request_responses (request_id, donor_user_id, donor_name, donor_blood_group, donor_mobile, message, eta_text)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    req1,
    donorUserId,
    'Aarav Sharma (Demo)',
    'O+',
    '9800000101',
    'Available nearby MG Road, can reach hospital blood bank shortly.',
    'Within 45 mins'
  );
}
