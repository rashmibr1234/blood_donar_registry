import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Siren } from 'lucide-react';
import { BLOOD_GROUPS, STATE_DISTRICTS, STATES, URGENCY_OPTIONS } from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const INITIAL_REQUEST = {
  patient_name: '',
  hospital_name: '',
  required_blood_group: '',
  units_needed: 1,
  state: 'Karnataka',
  district: 'Bengaluru Urban',
  city: '',
  hospital_address: '',
  contact_person: '',
  contact_mobile: '',
  required_datetime: '',
  urgency: 'Critical',
  description: '',
  consent_given: false,
};

export default function EmergencyRequestPage() {
  const { user, notify, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_REQUEST);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [createdRequest, setCreatedRequest] = useState(null);

  const districts = STATE_DISTRICTS[form.state] || [];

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
    if (form.patient_name.trim().length < 2) nextErrors.patient_name = 'Patient name is required.';
    if (form.hospital_name.trim().length < 2) nextErrors.hospital_name = 'Hospital name is required.';
    if (!BLOOD_GROUPS.includes(form.required_blood_group)) {
      nextErrors.required_blood_group = 'Select required blood group.';
    }
    const units = Number(form.units_needed);
    if (!Number.isInteger(units) || units < 1 || units > 20) {
      nextErrors.units_needed = 'Units must be between 1 and 20.';
    }
    if (!form.district.trim()) nextErrors.district = 'District is required.';
    if (form.city.trim().length < 2) nextErrors.city = 'City is required.';
    if (form.hospital_address.trim().length < 5) nextErrors.hospital_address = 'Full hospital address is required.';
    if (form.contact_person.trim().length < 2) nextErrors.contact_person = 'Contact person name is required.';
    const cleanedMobile = form.contact_mobile.replace(/[\s\-+]/g, '');
    if (!/^(\d{10}|91\d{10})$/.test(cleanedMobile)) {
      nextErrors.contact_mobile = 'Enter a valid 10-digit contact mobile number.';
    }
    if (!form.required_datetime) nextErrors.required_datetime = 'Required date and time is mandatory.';
    if (form.description.trim().length < 8) {
      nextErrors.description = 'Provide a brief emergency description (min 8 characters).';
    }
    if (!form.consent_given) {
      nextErrors.consent_given = 'Confirm authorization before publishing this emergency request.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      notify('Please fix the highlighted fields.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.requests.create({
        ...form,
        units_needed: Number(form.units_needed),
      });
      setCreatedRequest(res.request);
      notify('Emergency blood request published live!');
      setForm(INITIAL_REQUEST);
    } catch (err) {
      notify(err.message || 'Failed to submit emergency request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-red-200 bg-gradient-to-r from-red-600 to-rose-600 p-6 sm:p-8 text-white shadow-lg shadow-red-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
              <Siren className="h-4 w-4" /> Priority Emergency Broadcast
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold sm:text-3xl">
              Submit an Emergency Blood Request
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-red-50">
              Requests appear immediately on the live Emergency Request Dashboard so nearby donors can respond.
              {!user && ' Sign in first if you want to manage or close your request later.'}
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="shrink-0 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 transition"
            >
              Sign In to Track &amp; Manage
            </button>
          )}
        </div>
      </div>

      {createdRequest && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-emerald-900">
                Emergency Request Live! ({createdRequest.required_blood_group} &bull; {createdRequest.hospital_name})
              </h3>
              <p className="mt-1 text-xs text-emerald-800">
                Donors can now view this request and respond with their arrival time.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/emergency-dashboard')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Open Live Dashboard <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 rounded-2xl border border-red-100 bg-white p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient Name *</label>
            <input
              type="text"
              value={form.patient_name}
              onChange={(e) => handleChange('patient_name', e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
            {errors.patient_name && <p className="mt-1 text-xs text-red-600">{errors.patient_name}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital Name *</label>
            <input
              type="text"
              value={form.hospital_name}
              onChange={(e) => handleChange('hospital_name', e.target.value)}
              placeholder="e.g. Apollo Specialty Hospital"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
            {errors.hospital_name && <p className="mt-1 text-xs text-red-600">{errors.hospital_name}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Blood Group *</label>
            <select
              value={form.required_blood_group}
              onChange={(e) => handleChange('required_blood_group', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-red-700 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            >
              <option value="">Select Blood Group</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
            {errors.required_blood_group && (
              <p className="mt-1 text-xs text-red-600">{errors.required_blood_group}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Number of Blood Units *</label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.units_needed}
              onChange={(e) => handleChange('units_needed', e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
            {errors.units_needed && <p className="mt-1 text-xs text-red-600">{errors.units_needed}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Date &amp; Time *</label>
            <input
              type="datetime-local"
              value={form.required_datetime}
              onChange={(e) => handleChange('required_datetime', e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
            {errors.required_datetime && (
              <p className="mt-1 text-xs text-red-600">{errors.required_datetime}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Urgency Level *</label>
            <select
              value={form.urgency}
              onChange={(e) => handleChange('urgency', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            >
              {URGENCY_OPTIONS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Location */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
            <select
              value={form.state}
              onChange={(e) => handleChange('state', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            >
              {STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">District *</label>
            {districts.length > 0 ? (
              <select
                value={form.district}
                onChange={(e) => handleChange('district', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
              >
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={form.district}
                onChange={(e) => handleChange('district', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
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
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
            {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital Address *</label>
          <input
            type="text"
            value={form.hospital_address}
            onChange={(e) => handleChange('hospital_address', e.target.value)}
            placeholder="Full street address, ward/block or blood bank counter details"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
          />
          {errors.hospital_address && <p className="mt-1 text-xs text-red-600">{errors.hospital_address}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person&apos;s Name *</label>
            <input
              type="text"
              value={form.contact_person}
              onChange={(e) => handleChange('contact_person', e.target.value)}
              placeholder="Attendant or coordinator name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
            {errors.contact_person && <p className="mt-1 text-xs text-red-600">{errors.contact_person}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Mobile Number *</label>
            <input
              type="tel"
              value={form.contact_mobile}
              onChange={(e) => handleChange('contact_mobile', e.target.value)}
              placeholder="10-digit coordinator phone"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
            {errors.contact_mobile && <p className="mt-1 text-xs text-red-600">{errors.contact_mobile}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Description *</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Briefly describe the medical need (e.g. emergency surgery, platelets/whole blood, blood bank timings)..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
          />
          {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description}</p>}
        </div>

        <div className="rounded-xl border border-red-100 bg-red-50/70 p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent_given}
              onChange={(e) => handleChange('consent_given', e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              I confirm this is a genuine medical blood requirement and consent to displaying hospital
              location and coordinator contact details on the Emergency Request Dashboard so donors can respond.
            </span>
          </label>
          {errors.consent_given && (
            <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-red-600">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.consent_given}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/emergency-dashboard" className="text-xs font-semibold text-slate-600 hover:text-red-600">
            View Existing Active Requests &rarr;
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-red-200 hover:bg-red-700 disabled:opacity-60 transition"
          >
            <Siren className="h-4 w-4" />
            {submitting ? 'Publishing Request...' : 'Submit Emergency Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
