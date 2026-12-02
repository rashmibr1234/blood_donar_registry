import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Droplets,
  HeartPulse,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  AVAILABILITY_OPTIONS,
  BLOOD_GROUPS,
  GENDER_OPTIONS,
  isDonationEligibleByDate,
  STATE_DISTRICTS,
  STATES,
} from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const INITIAL_FORM = {
  full_name: '',
  age: '',
  gender: '',
  mobile: '',
  email: '',
  blood_group: '',
  state: 'Karnataka',
  district: 'Bengaluru Urban',
  city: '',
  pincode: '',
  address: '',
  last_donation_date: '',
  availability_status: 'Available',
  notifications_enabled: true,
  receive_emergency_alerts: true,
  notify_in_app: true,
  notify_sms: false,
  notify_email: false,
  sms_consent: false,
  consent_given: false,
};

export default function DonorRegistrationPage() {
  const { user, notify, openAuthModal } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedDonor, setSubmittedDonor] = useState(null);
  const [myProfiles, setMyProfiles] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadMyProfiles = async () => {
    if (!user) {
      setMyProfiles([]);
      setUnreadCount(0);
      return;
    }
    try {
      const [prefRes, notifRes] = await Promise.all([
        api.donors.getMine(),
        api.notifications.list({ unread_only: true }).catch(() => ({ unreadCount: 0 })),
      ]);
      setMyProfiles(prefRes.donors || []);
      setUnreadCount(notifRes.unreadCount || 0);
    } catch {
      setMyProfiles([]);
    }
  };

  useEffect(() => {
    loadMyProfiles();
    if (user && !form.full_name) {
      setForm((prev) => ({
        ...prev,
        full_name: user.full_name || prev.full_name,
        email: user.email || prev.email,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const districtsForState = STATE_DISTRICTS[form.state] || [];
  const eligibility = isDonationEligibleByDate(form.last_donation_date);

  const handleChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'state') {
        const list = STATE_DISTRICTS[value] || [];
        next.district = list[0] || '';
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (form.full_name.trim().length < 2) nextErrors.full_name = 'Enter your full name (min 2 characters).';
    const ageNum = Number(form.age);
    if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 65) {
      nextErrors.age = 'Eligible donor age is 18 to 65 years.';
    }
    const cleanedMobile = form.mobile.replace(/[\s\-+]/g, '');
    if (!/^(\d{10}|91\d{10})$/.test(cleanedMobile)) {
      nextErrors.mobile = 'Enter a valid 10-digit mobile number.';
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!BLOOD_GROUPS.includes(form.blood_group)) {
      nextErrors.blood_group = 'Please select your blood group.';
    }
    if (!form.state.trim()) nextErrors.state = 'State is required.';
    if (!form.district.trim()) nextErrors.district = 'District is required.';
    if (form.city.trim().length < 2) nextErrors.city = 'City is required.';
    if (!/^\d{6}$/.test(form.pincode.trim())) nextErrors.pincode = 'Enter a valid 6-digit pincode.';
    if (form.address.trim().length < 4) nextErrors.address = 'Address or area is required.';
    if (form.last_donation_date) {
      const dt = new Date(form.last_donation_date);
      if (Number.isNaN(dt.getTime()) || dt > new Date()) {
        nextErrors.last_donation_date = 'Last donation date cannot be in the future.';
      }
    }
    if (form.notify_sms && !form.sms_consent) {
      nextErrors.sms_consent = 'Please confirm SMS consent to enable SMS alerts.';
    }
    if (form.notify_email && !form.email.trim()) {
      nextErrors.email = 'Enter an email address to receive email alerts.';
    }
    if (!form.consent_given) {
      nextErrors.consent_given = 'Consent is required before storing or sharing donor information.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      notify('Please fix the highlighted form errors.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.donors.register({
        ...form,
        age: Number(form.age),
      });
      setSubmittedDonor(res.donor);
      notify(res.message || 'Donor registration saved successfully!');
      setForm({ ...INITIAL_FORM, state: form.state, district: form.district });
      await loadMyProfiles();
    } catch (err) {
      notify(err.message || 'Could not register donor.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAvailabilityChange = async (donorId, availability_status) => {
    try {
      await api.donors.update(donorId, { availability_status });
      notify(`Availability updated to "${availability_status}".`);
      await loadMyProfiles();
    } catch (err) {
      notify(err.message || 'Failed to update availability.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="rounded-2xl border border-red-100 bg-gradient-to-r from-white via-red-50/70 to-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
              <HeartPulse className="h-3.5 w-3.5" /> Voluntary Blood Donor Registry
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Register as a Blood Donor
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Your registration helps patients in emergencies find compatible blood nearby. Mobile numbers
              remain hidden from the public and are only accessible to authorized users.
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="shrink-0 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 transition"
            >
              Sign In / Link Account
            </button>
          )}
        </div>
      </div>

      {/* Existing Donor Availability Manager for Signed-in Users */}
      {myProfiles.length > 0 && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <UserCheck className="h-5 w-5" />
              Your Registered Donor Profile(s) — Quick Availability Update
            </div>
            <Link
              to="/donor-notifications"
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 transition"
            >
              <Bell className="h-4 w-4" />
              Notifications &amp; Settings
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                  {unreadCount} New
                </span>
              )}
            </Link>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {myProfiles.map((profile) => (
              <div
                key={profile.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {profile.full_name} ({profile.blood_group})
                  </p>
                  <p className="text-xs text-slate-500">
                    {profile.city}, {profile.district} &bull;{' '}
                    <span className={profile.verified ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {profile.verified ? 'Verified Donor' : 'Pending Verification'}
                    </span>
                  </p>
                </div>
                <select
                  value={profile.availability_status}
                  onChange={(e) => handleQuickAvailabilityChange(profile.id, e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-red-500 focus:outline-none"
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submission Confirmation */}
      {submittedDonor && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3.5">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-emerald-900">
              Registration Saved! ({submittedDonor.full_name} &bull; {submittedDonor.blood_group})
            </h3>
            <p className="mt-1 text-xs text-emerald-800">
              Your profile is stored securely in the database with status{' '}
              <span className="font-bold">Pending Verification</span> until an administrator reviews it.
            </p>
          </div>
        </div>
      )}

      {/* Registration Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 rounded-2xl border border-red-100 bg-white p-6 sm:p-8 shadow-sm space-y-6"
      >
        {/* Personal Information */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-b border-red-50 pb-2">
            1. Personal &amp; Contact Information
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => handleChange('full_name', e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Age (18–65) *</label>
              <input
                type="number"
                min={18}
                max={65}
                value={form.age}
                onChange={(e) => handleChange('age', e.target.value)}
                placeholder="e.g. 24"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.age && <p className="mt-1 text-xs text-red-600">{errors.age}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gender (Optional)</label>
              <select
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              >
                <option value="">Select gender (optional)</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => handleChange('mobile', e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.mobile && <p className="mt-1 text-xs text-red-600">{errors.mobile}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address (Optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group *</label>
              <select
                value={form.blood_group}
                onChange={(e) => handleChange('blood_group', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              >
                <option value="">Select Blood Group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
              {errors.blood_group && <p className="mt-1 text-xs text-red-600">{errors.blood_group}</p>}
            </div>
          </div>
        </div>

        {/* Location Information */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-b border-red-50 pb-2">
            2. Location Details
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
              <select
                value={form.state}
                onChange={(e) => handleChange('state', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              >
                {STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">District *</label>
              {districtsForState.length > 0 ? (
                <select
                  value={form.district}
                  onChange={(e) => handleChange('district', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
                >
                  {districtsForState.map((dist) => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.district}
                  onChange={(e) => handleChange('district', e.target.value)}
                  placeholder="District name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
              )}
              {errors.district && <p className="mt-1 text-xs text-red-600">{errors.district}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => handleChange('city', e.target.value)}
                placeholder="e.g. Bengaluru"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode *</label>
              <input
                type="text"
                maxLength={6}
                value={form.pincode}
                onChange={(e) => handleChange('pincode', e.target.value)}
                placeholder="6-digit pincode"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.pincode && <p className="mt-1 text-xs text-red-600">{errors.pincode}</p>}
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address or Area *</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder="e.g. Indiranagar 100ft Road, Near Metro Station"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
            {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address}</p>}
          </div>
        </div>

        {/* Donation & Availability */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-b border-red-50 pb-2">
            3. Donation History &amp; Availability
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Last Blood Donation Date (Leave blank if first-time donor)
              </label>
              <input
                type="date"
                value={form.last_donation_date}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => handleChange('last_donation_date', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              {errors.last_donation_date && (
                <p className="mt-1 text-xs text-red-600">{errors.last_donation_date}</p>
              )}
              {form.last_donation_date && !errors.last_donation_date && (
                <p className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${eligibility.eligible ? 'text-emerald-700' : 'text-amber-700'}`}>
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {eligibility.eligible
                    ? '90-day recovery window completed — eligible to donate.'
                    : `In 90-day recovery period (${eligibility.daysRemaining} days remaining).`}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Availability Status *</label>
              <select
                value={form.availability_status}
                onChange={(e) => handleChange('availability_status', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Emergency Alert Preferences */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Bell className="h-4 w-4 text-red-600" /> Emergency Alert Preferences (Optional Opt-In)
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.notifications_enabled && form.receive_emergency_alerts}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setForm((p) => ({
                    ...p,
                    notifications_enabled: checked,
                    receive_emergency_alerts: checked,
                  }));
                }}
                className="h-4 w-4 rounded border-slate-300 text-red-600"
              />
              Receive automatic alerts for matching blood requests
            </label>
          </div>

          {form.notifications_enabled && form.receive_emergency_alerts && (
            <div className="grid gap-3 sm:grid-cols-3 pt-1">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.notify_in_app}
                  onChange={(e) => handleChange('notify_in_app', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-red-600"
                />
                In-App Bell Alerts
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.notify_email}
                  onChange={(e) => handleChange('notify_email', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-red-600"
                />
                Email Alerts
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.notify_sms}
                  onChange={(e) => handleChange('notify_sms', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-red-600"
                />
                SMS Alerts (MSG91)
              </label>
            </div>
          )}

          {form.notifications_enabled && form.receive_emergency_alerts && form.notify_sms && (
            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.sms_consent}
                onChange={(e) => handleChange('sms_consent', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-600"
              />
              <span>
                <strong>SMS Alert Consent *:</strong> I explicitly consent to receive urgent blood
                requirement SMS alerts on my mobile number.
              </span>
            </label>
          )}
          {errors.sms_consent && <p className="text-xs text-red-600">{errors.sms_consent}</p>}
        </div>

        {/* Consent Checkbox */}
        <div className="rounded-xl border border-red-100 bg-red-50/60 p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent_given}
              onChange={(e) => handleChange('consent_given', e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              <strong className="text-slate-900">Privacy &amp; Data Sharing Consent *:</strong> I confirm
              that the information provided is accurate and I voluntarily consent to storing my donor
              profile in the Community Blood Donor Registry. I understand my phone number will{' '}
              <strong>never</strong> be shown publicly and will only be shared with signed-in authorized
              users during blood emergencies.
            </span>
          </label>
          {errors.consent_given && (
            <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-red-600">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.consent_given}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            New registrations remain marked as <strong>Pending Verification</strong> until verified by an admin.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-red-200 hover:bg-red-700 disabled:opacity-60 transition"
          >
            <Droplets className="h-4 w-4" />
            {submitting ? 'Submitting Registration...' : 'Submit Registration'}
          </button>
        </div>
      </form>
    </div>
  );
}
