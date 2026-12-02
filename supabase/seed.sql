-- Sample Demo Data for Supabase (Clearly marked with is_demo = true)

insert into public.donors (
  full_name, age, gender, mobile, email, blood_group,
  state, district, city, pincode, address, last_donation_date,
  availability_status, verified, consent_given, is_demo
) values
  ('Aarav Sharma (Demo)', 26, 'Male', '9800000101', 'aarav.demo@example.org', 'O+', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560001', 'MG Road Area, Bengaluru', '2026-07-10', 'Available', true, true, true),
  ('Priya Nair (Demo)', 24, 'Female', '9800000102', 'priya.demo@example.org', 'A+', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', '560034', 'Koramangala 4th Block', '2026-06-15', 'Available', true, true, true),
  ('Rohan Deshmukh (Demo)', 31, 'Male', '9800000103', 'rohan.demo@example.org', 'B-', 'Maharashtra', 'Pune', 'Pune', '411001', 'Camp Area, Pune', '2026-10-20', 'Recently Donated', true, true, true),
  ('Sneha Iyer (Demo)', 28, 'Female', '9800000104', 'sneha.demo@example.org', 'O-', 'Tamil Nadu', 'Chennai', 'Chennai', '600001', 'George Town, Chennai', '2026-05-05', 'Available', true, true, true),
  ('Vikram Verma (Demo)', 35, 'Male', '9800000105', 'vikram.demo@example.org', 'AB+', 'Maharashtra', 'Mumbai Suburban', 'Mumbai', '400050', 'Bandra West, Mumbai', null, 'Available', false, true, true),
  ('Ananya Reddy (Demo)', 22, 'Female', '9800000106', 'ananya.demo@example.org', 'B+', 'Telangana', 'Hyderabad', 'Hyderabad', '500001', 'Abids Circle, Hyderabad', '2026-04-12', 'Available', true, true, true),
  ('Kabir Singh (Demo)', 29, 'Male', '9800000107', 'kabir.demo@example.org', 'A-', 'Delhi', 'New Delhi', 'New Delhi', '110001', 'Connaught Place, New Delhi', '2026-08-01', 'Temporarily Unavailable', false, true, true),
  ('Meera Kulkarni (Demo)', 27, 'Female', '9800000108', 'meera.demo@example.org', 'AB-', 'Karnataka', 'Mysuru', 'Mysuru', '570001', 'Saraswathipuram, Mysuru', '2026-03-19', 'Available', true, true, true);

insert into public.emergency_requests (
  patient_name, hospital_name, required_blood_group, units_needed,
  state, district, city, hospital_address, contact_person, contact_mobile,
  required_datetime, urgency, description, status, consent_given, is_demo
) values
  ('Ramesh Kumar (Demo)', 'St. Martha''s Hospital', 'O-', 2, 'Karnataka', 'Bengaluru Urban', 'Bengaluru', 'Nrupathunga Rd, Sampangi Rama Nagar, Bengaluru 560001', 'Suresh Kumar', '9900000201', now() + interval '4 hours', 'Critical', 'Urgent trauma surgery scheduled today. Universal O-negative blood units needed immediately.', 'active', true, true),
  ('Lakshmi Devi (Demo)', 'Apollo Specialty Hospital', 'A+', 3, 'Tamil Nadu', 'Chennai', 'Chennai', '21 Greams Lane, Off Greams Road, Chennai 600006', 'Karthik Rajan', '9900000202', now() + interval '10 hours', 'Urgent', 'Scheduled cardiac procedure requiring 3 units of A+ blood.', 'active', true, true),
  ('Arjun Patil (Demo)', 'Ruby Hall Clinic', 'B+', 1, 'Maharashtra', 'Pune', 'Pune', '40 Sassoon Road, Pune 411001', 'Neha Patil', '9900000203', now() + interval '18 hours', 'Standard', 'Post-operative transfusion support for admitted patient.', 'active', true, true),
  ('Fatima Begum (Demo)', 'NIMS Hospital', 'AB+', 2, 'Telangana', 'Hyderabad', 'Hyderabad', 'Punjagutta, Hyderabad 500082', 'Imran Ali', '9900000204', now() - interval '1 day', 'Urgent', 'Thalassemia transfusion completed with community donor support.', 'fulfilled', true, true);
