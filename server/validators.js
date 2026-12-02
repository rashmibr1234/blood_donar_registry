export const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const VALID_AVAILABILITY = ['Available', 'Temporarily Unavailable', 'Recently Donated'];
export const VALID_URGENCY = ['Critical', 'Urgent', 'Standard'];
export const VALID_REQUEST_STATUS = ['active', 'fulfilled', 'closed'];
export const VALID_GENDERS = ['', 'Male', 'Female', 'Other', 'Prefer not to say'];

export function sanitizeText(value, maxLen = 200) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function isValidMobile(mobile) {
  const cleaned = String(mobile ?? '').replace(/[\s\-+]/g, '');
  return /^(\d{10}|91\d{10})$/.test(cleaned);
}

export function normalizeMobile(mobile) {
  const cleaned = String(mobile ?? '').replace(/[\s\-+]/g, '');
  return cleaned.length === 12 && cleaned.startsWith('91') ? cleaned.slice(2) : cleaned;
}

export function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

export function isValidPincode(pincode) {
  return /^\d{6}$/.test(String(pincode ?? '').trim());
}

export function validateDonorPayload(body) {
  const errors = [];
  const full_name = sanitizeText(body.full_name, 100);
  const age = Number(body.age);
  const gender = sanitizeText(body.gender, 30);
  const mobile = normalizeMobile(body.mobile);
  const email = sanitizeText(body.email, 120);
  const blood_group = sanitizeText(body.blood_group, 5);
  const state = sanitizeText(body.state, 80);
  const district = sanitizeText(body.district, 80);
  const city = sanitizeText(body.city, 80);
  const pincode = sanitizeText(body.pincode, 10);
  const address = sanitizeText(body.address, 250);
  const last_donation_date = sanitizeText(body.last_donation_date, 20);
  const availability_status = sanitizeText(body.availability_status || 'Available', 40);
  const consent_given = body.consent_given === true || body.consent_given === 1 || body.consent_given === 'true';
  const notifications_enabled = body.notifications_enabled === undefined ? true : Boolean(body.notifications_enabled);
  const receive_emergency_alerts = body.receive_emergency_alerts === undefined ? true : Boolean(body.receive_emergency_alerts);
  const notify_in_app = body.notify_in_app === undefined ? true : Boolean(body.notify_in_app);
  const sms_consent = Boolean(body.sms_consent);
  const notify_sms = Boolean(body.notify_sms) && sms_consent;
  const notify_email = Boolean(body.notify_email) && Boolean(email);

  if (full_name.length < 2) errors.push('Full name must be at least 2 characters.');
  if (!Number.isInteger(age) || age < 18 || age > 65) errors.push('Donor age must be between 18 and 65 years.');
  if (!VALID_GENDERS.includes(gender)) errors.push('Invalid gender selection.');
  if (!isValidMobile(mobile)) errors.push('Enter a valid 10-digit mobile number.');
  if (email && !isValidEmail(email)) errors.push('Enter a valid email address.');
  if (!VALID_BLOOD_GROUPS.includes(blood_group)) errors.push('Select a valid blood group.');
  if (state.length < 2) errors.push('State is required.');
  if (district.length < 2) errors.push('District is required.');
  if (city.length < 2) errors.push('City is required.');
  if (!isValidPincode(pincode)) errors.push('Enter a valid 6-digit pincode.');
  if (address.length < 4) errors.push('Address or area is required.');
  if (!VALID_AVAILABILITY.includes(availability_status)) errors.push('Invalid availability status.');
  if (!consent_given) errors.push('You must provide consent before storing or sharing donor information.');

  if (last_donation_date) {
    const parsed = new Date(last_donation_date);
    if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
      errors.push('Last donation date cannot be in the future.');
    }
  }

  return {
    errors,
    data: {
      full_name,
      age,
      gender,
      mobile,
      email,
      blood_group,
      state,
      district,
      city,
      pincode,
      address,
      last_donation_date,
      availability_status,
      consent_given: consent_given ? 1 : 0,
      notifications_enabled: notifications_enabled ? 1 : 0,
      receive_emergency_alerts: receive_emergency_alerts ? 1 : 0,
      notify_in_app: notify_in_app ? 1 : 0,
      notify_sms: notify_sms ? 1 : 0,
      notify_email: notify_email ? 1 : 0,
      sms_consent: sms_consent ? 1 : 0,
    },
  };
}

export function validateEmergencyRequestPayload(body) {
  const errors = [];
  const patient_name = sanitizeText(body.patient_name, 100);
  const hospital_name = sanitizeText(body.hospital_name, 140);
  const required_blood_group = sanitizeText(body.required_blood_group, 5);
  const units_needed = Number(body.units_needed);
  const state = sanitizeText(body.state, 80);
  const district = sanitizeText(body.district, 80);
  const city = sanitizeText(body.city, 80);
  const hospital_address = sanitizeText(body.hospital_address, 250);
  const contact_person = sanitizeText(body.contact_person, 100);
  const contact_mobile = normalizeMobile(body.contact_mobile);
  const required_datetime = sanitizeText(body.required_datetime, 40);
  const urgency = sanitizeText(body.urgency || 'Urgent', 20);
  const description = sanitizeText(body.description, 600);
  const consent_given = body.consent_given === true || body.consent_given === 1 || body.consent_given === 'true';

  if (patient_name.length < 2) errors.push('Patient name is required.');
  if (hospital_name.length < 2) errors.push('Hospital name is required.');
  if (!VALID_BLOOD_GROUPS.includes(required_blood_group)) errors.push('Select a valid required blood group.');
  if (!Number.isInteger(units_needed) || units_needed < 1 || units_needed > 20) {
    errors.push('Number of blood units must be between 1 and 20.');
  }
  if (district.length < 2) errors.push('District is required.');
  if (city.length < 2) errors.push('City is required.');
  if (hospital_address.length < 5) errors.push('Hospital address is required.');
  if (contact_person.length < 2) errors.push('Contact person name is required.');
  if (!isValidMobile(contact_mobile)) errors.push('Enter a valid 10-digit contact mobile number.');
  if (!required_datetime || Number.isNaN(new Date(required_datetime).getTime())) {
    errors.push('Valid required date and time is required.');
  }
  if (!VALID_URGENCY.includes(urgency)) errors.push('Invalid urgency level.');
  if (description.length < 8) errors.push('Please provide a brief emergency description (at least 8 characters).');
  if (!consent_given) errors.push('Consent is required to publish an emergency blood request.');

  return {
    errors,
    data: {
      patient_name,
      hospital_name,
      required_blood_group,
      units_needed,
      state,
      district,
      city,
      hospital_address,
      contact_person,
      contact_mobile,
      required_datetime,
      urgency,
      description,
      consent_given: consent_given ? 1 : 0,
    },
  };
}
