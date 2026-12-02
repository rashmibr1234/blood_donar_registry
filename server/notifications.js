import nodemailer from 'nodemailer';
import { db } from './db.js';
import { broadcastEvent } from './realtime.js';

export function formatEmergencyNotificationMessage(request) {
  const city = String(request.city || '').trim();
  const district = String(request.district || '').trim();
  const location =
    city && district && city.toLowerCase() !== district.toLowerCase()
      ? `${city}, ${district}`
      : district || city || request.state || 'Nearby';

  return (
    `URGENT BLOOD REQUIREMENT!\n` +
    `Blood Group: ${request.required_blood_group}\n` +
    `Hospital: ${request.hospital_name}\n` +
    `Location: ${location}\n` +
    `Units Required: ${request.units_needed}\n` +
    `Please check the emergency request and respond if you are willing and eligible to donate.`
  );
}

function norm(val) {
  return String(val ?? '').trim().toLowerCase();
}

/**
 * Identify eligible, available, opted-in donors with matching blood group,
 * matched by state, district, and city, sorted by proximity tier:
 *   1 = matching city + district (+ state)
 *   2 = matching district (+ state)
 *   3 = matching state
 */
export function findMatchingDonors(request) {
  const reqState = norm(request.state);
  const reqDistrict = norm(request.district);
  const reqCity = norm(request.city);

  const candidates = db
    .prepare(
      `SELECT * FROM donors
       WHERE blood_group = ?
         AND availability_status = 'Available'
         AND consent_given = 1
         AND notifications_enabled = 1
         AND receive_emergency_alerts = 1`
    )
    .all(request.required_blood_group);

  const matched = [];

  for (const donor of candidates) {
    const dState = norm(donor.state);
    const dDistrict = norm(donor.district);
    const dCity = norm(donor.city);

    const sameState = reqState ? dState === reqState : true;
    const sameDistrict = Boolean(reqDistrict && dDistrict === reqDistrict);
    const sameCity = Boolean(reqCity && dCity === reqCity);

    // Match by state, district, or city:
    // If request specifies a state, donor must be in that state (or match district/city directly).
    if (reqState && !sameState && !sameDistrict && !sameCity) {
      continue;
    }
    if (!reqState && !sameDistrict && !sameCity) {
      continue;
    }

    let priority_tier = 3;
    if (sameCity && sameDistrict) {
      priority_tier = 1;
    } else if (sameDistrict || sameCity) {
      priority_tier = 2;
    }

    matched.push({ donor, priority_tier });
  }

  matched.sort((a, b) => {
    if (a.priority_tier !== b.priority_tier) return a.priority_tier - b.priority_tier;
    if (a.donor.verified !== b.donor.verified) return b.donor.verified - a.donor.verified;
    return a.donor.id - b.donor.id;
  });

  return matched;
}

function normalizeE164India(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Send SMS via MSG91 API.
 * Strictly requires MSG91_AUTH_KEY (and MSG91_TEMPLATE_ID for Flow API v5, or custom MSG91_API_URL).
 * Never fakes delivery: returns 'provider_not_configured' when credentials are absent,
 * and only returns 'sent' if MSG91 confirms acceptance.
 */
export async function sendSmsViaMsg91({ mobile, message, request }) {
  const authKey = process.env.MSG91_AUTH_KEY?.trim();
  const templateId = process.env.MSG91_TEMPLATE_ID?.trim();
  const senderId = process.env.MSG91_SENDER_ID?.trim() || 'BLDREG';
  const apiUrl = process.env.MSG91_API_URL?.trim() || 'https://control.msg91.com/api/v5/flow/';

  if (!authKey) {
    return {
      status: 'provider_not_configured',
      detail: 'MSG91_AUTH_KEY is not configured. SMS was not sent.',
    };
  }

  const recipientMobile = normalizeE164India(mobile);
  if (!recipientMobile || recipientMobile.length < 10) {
    return { status: 'failed', detail: 'Invalid recipient mobile number.' };
  }

  try {
    const payload = templateId
      ? {
          template_id: templateId,
          sender: senderId,
          short_url: '0',
          recipients: [
            {
              mobiles: recipientMobile,
              blood_group: request.required_blood_group,
              hospital: request.hospital_name,
              location: `${request.city}, ${request.district}`,
              units: String(request.units_needed),
              message,
            },
          ],
        }
      : {
          sender: senderId,
          route: '4',
          country: '91',
          sms: [{ message, to: [recipientMobile] }],
        };

    const targetUrl = templateId
      ? apiUrl
      : process.env.MSG91_API_URL?.trim() || 'https://api.msg91.com/api/v2/sendsms';

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await res.text();
    let parsed = {};
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      parsed = { raw: bodyText };
    }

    if (res.ok && (parsed.type === 'success' || parsed.request_id || parsed.message_id)) {
      return {
        status: 'sent',
        detail: `MSG91 confirmed (${parsed.request_id || parsed.message_id || 'accepted'})`,
      };
    }

    return {
      status: 'failed',
      detail: parsed.message || `MSG91 rejected request (HTTP ${res.status})`,
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err.message || 'MSG91 network error',
    };
  }
}

/**
 * Send Email via SMTP (Nodemailer).
 * Strictly requires SMTP_HOST, SMTP_USER, and SMTP_PASS (or SMTP_HOST for local relay).
 * Never fakes delivery: returns 'provider_not_configured' when SMTP is unconfigured,
 * and only returns 'sent' if SMTP confirms accepted recipients.
 */
export async function sendEmailViaSmtp({ to, subject, text }) {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || user || 'alerts@communitybloodregistry.org';
  const allowNoAuth = process.env.SMTP_ALLOW_NO_AUTH === 'true';

  if (!host || (!allowNoAuth && (!user || !pass))) {
    return {
      status: 'provider_not_configured',
      detail: 'SMTP credentials (SMTP_HOST/SMTP_USER/SMTP_PASS) are not configured. Email was not sent.',
    };
  }

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { status: 'failed', detail: 'Invalid recipient email address.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
    });

    if (Array.isArray(info.accepted) && info.accepted.length > 0) {
      return {
        status: 'sent',
        detail: `SMTP accepted (${info.messageId || 'ok'})`,
      };
    }

    return {
      status: 'failed',
      detail: 'SMTP server did not accept recipient.',
    };
  } catch (err) {
    return {
      status: 'failed',
      detail: err.message || 'SMTP delivery failed',
    };
  }
}

function recordNotification({
  donorId,
  emergencyRequestId,
  message,
  notificationType,
  deliveryStatus,
  deliveryDetail,
  priorityTier,
}) {
  // Duplicate check before inserting
  const existing = db
    .prepare(
      `SELECT id FROM notifications
       WHERE donor_id = ? AND emergency_request_id = ? AND notification_type = ?`
    )
    .get(donorId, emergencyRequestId, notificationType);

  if (existing) {
    return { inserted: false, id: existing.id };
  }

  const res = db
    .prepare(
      `INSERT INTO notifications (
         donor_id, emergency_request_id, message, notification_type,
         is_read, delivery_status, delivery_detail, priority_tier
       ) VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
    )
    .run(
      donorId,
      emergencyRequestId,
      message,
      notificationType,
      deliveryStatus,
      deliveryDetail || '',
      priorityTier
    );

  return { inserted: true, id: Number(res.lastInsertRowid) };
}

/**
 * Automatic donor matching & multi-channel notification dispatch
 * triggered whenever a new emergency blood request is created.
 */
export async function dispatchEmergencyNotifications(request) {
  const matches = findMatchingDonors(request);
  const message = formatEmergencyNotificationMessage(request);

  const summary = {
    matchedDonorsCount: matches.length,
    inAppCreated: 0,
    smsSent: 0,
    smsNotConfigured: 0,
    smsFailed: 0,
    emailSent: 0,
    emailNotConfigured: 0,
    emailFailed: 0,
  };

  for (const { donor, priority_tier } of matches) {
    // 1. In-app notification
    if (donor.notify_in_app) {
      const inserted = recordNotification({
        donorId: donor.id,
        emergencyRequestId: request.id,
        message,
        notificationType: 'in_app',
        deliveryStatus: 'delivered',
        deliveryDetail: 'Stored in donor in-app notification inbox',
        priorityTier: priority_tier,
      });

      if (inserted.inserted) {
        summary.inAppCreated += 1;
        broadcastEvent('notification_created', {
          notificationId: inserted.id,
          donorId: donor.id,
          userId: donor.user_id,
          emergencyRequestId: request.id,
        });
      }
    }

    // 2. SMS notification (only if donor enabled SMS AND explicitly consented to SMS alerts)
    if (donor.notify_sms && donor.sms_consent && donor.mobile) {
      const alreadySms = db
        .prepare(
          `SELECT id FROM notifications WHERE donor_id = ? AND emergency_request_id = ? AND notification_type = 'sms'`
        )
        .get(donor.id, request.id);

      if (!alreadySms) {
        const smsRes = await sendSmsViaMsg91({
          mobile: donor.mobile,
          message,
          request,
        });

        recordNotification({
          donorId: donor.id,
          emergencyRequestId: request.id,
          message,
          notificationType: 'sms',
          deliveryStatus: smsRes.status,
          deliveryDetail: smsRes.detail,
          priorityTier: priority_tier,
        });

        if (smsRes.status === 'sent') summary.smsSent += 1;
        else if (smsRes.status === 'provider_not_configured') summary.smsNotConfigured += 1;
        else summary.smsFailed += 1;
      }
    }

    // 3. Email notification (only if donor enabled Email AND has an email address)
    if (donor.notify_email && donor.email) {
      const alreadyEmail = db
        .prepare(
          `SELECT id FROM notifications WHERE donor_id = ? AND emergency_request_id = ? AND notification_type = 'email'`
        )
        .get(donor.id, request.id);

      if (!alreadyEmail) {
        const emailRes = await sendEmailViaSmtp({
          to: donor.email,
          subject: `URGENT BLOOD REQUIREMENT (${request.required_blood_group}) - ${request.hospital_name}`,
          text: message,
        });

        recordNotification({
          donorId: donor.id,
          emergencyRequestId: request.id,
          message,
          notificationType: 'email',
          deliveryStatus: emailRes.status,
          deliveryDetail: emailRes.detail,
          priorityTier: priority_tier,
        });

        if (emailRes.status === 'sent') summary.emailSent += 1;
        else if (emailRes.status === 'provider_not_configured') summary.emailNotConfigured += 1;
        else summary.emailFailed += 1;
      }
    }
  }

  return summary;
}
