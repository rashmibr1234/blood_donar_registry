import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  Phone,
  PlusCircle,
  Search,
  Siren,
  Users,
  XCircle,
} from 'lucide-react';
import { BLOOD_GROUPS, URGENCY_OPTIONS } from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function EmergencyDashboardPage() {
  const { user, notify, openAuthModal } = useAuth();
  const [searchParams] = useSearchParams();
  const highlightedRequestId = searchParams.get('requestId');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'active',
    blood_group: '',
    urgency: '',
    search: '',
  });

  // Donor response modal state
  const [respondingTo, setRespondingTo] = useState(null);
  const [responseForm, setResponseForm] = useState({
    donor_blood_group: 'O+',
    eta_text: 'Within 1 hour',
    message: '',
  });
  const [submittingResponse, setSubmittingResponse] = useState(false);

  const loadRequests = async (activeFilters = filters) => {
    try {
      const res = await api.requests.list(activeFilters);
      setRequests(res.requests || []);
    } catch (err) {
      notify(err.message || 'Could not load emergency requests.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests(filters);
    const unsub = api.subscribeRealtime(() => {
      loadRequests(filters);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.blood_group, filters.urgency]);

  useEffect(() => {
    if (!highlightedRequestId || loading) return;
    const el = document.getElementById(`request-${highlightedRequestId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedRequestId, loading, requests.length]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadRequests(filters);
  };

  const handleStatusUpdate = async (requestId, status) => {
    try {
      await api.requests.update(requestId, { status });
      notify(`Request marked as ${status}.`);
      loadRequests(filters);
    } catch (err) {
      notify(err.message || 'Failed to update request status.', 'error');
    }
  };

  const handleUnitsAdjust = async (reqItem, delta) => {
    const nextUnits = Math.max(1, Math.min(20, Number(reqItem.units_needed) + delta));
    if (nextUnits === reqItem.units_needed) return;
    try {
      await api.requests.update(reqItem.id, { units_needed: nextUnits });
      notify(`Updated units needed to ${nextUnits}.`);
      loadRequests(filters);
    } catch (err) {
      notify(err.message || 'Failed to update units.', 'error');
    }
  };

  const openRespondModal = (reqItem) => {
    if (!user) {
      notify('Please sign in so the patient coordinator can track your donor response.', 'info');
      openAuthModal('login');
      return;
    }
    setResponseForm({
      donor_blood_group: reqItem.required_blood_group,
      eta_text: 'Within 1 hour',
      message: 'I am available nearby and willing to donate.',
    });
    setRespondingTo(reqItem);
  };

  const submitDonorResponse = async (e) => {
    e.preventDefault();
    if (!respondingTo) return;
    setSubmittingResponse(true);
    try {
      await api.requests.respond(respondingTo.id, {
        donor_name: user.full_name,
        ...responseForm,
      });
      notify('Thank you! Your donor response has been recorded.');
      setRespondingTo(null);
      loadRequests(filters);
    } catch (err) {
      notify(err.message || 'Could not submit response.', 'error');
    } finally {
      setSubmittingResponse(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
            <span className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
            Real-Time Emergency Request Dashboard
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Active &amp; Recent Blood Requests
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Donors can respond directly to urgent needs. Request owners and admins can update units or close fulfilled requests.
          </p>
        </div>

        <Link
          to="/emergency-request"
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-red-200 hover:bg-red-700 transition"
        >
          <PlusCircle className="h-4 w-4" /> New Emergency Request
        </Link>
      </div>

      {/* Filter & Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-6 rounded-2xl border border-red-100 bg-white p-4 sm:p-5 shadow-xs"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search patient, hospital, city, district..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-red-500 focus:outline-none"
          >
            <option value="active">Active Requests</option>
            <option value="fulfilled">Fulfilled Requests</option>
            <option value="closed">Closed Requests</option>
            <option value="">All Statuses</option>
          </select>

          <select
            value={filters.blood_group}
            onChange={(e) => setFilters((p) => ({ ...p, blood_group: e.target.value }))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-700 focus:border-red-500 focus:outline-none"
          >
            <option value="">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={filters.urgency}
              onChange={(e) => setFilters((p) => ({ ...p, urgency: e.target.value }))}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            >
              <option value="">All Urgencies</option>
              {URGENCY_OPTIONS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700"
            >
              Filter
            </button>
          </div>
        </div>
      </form>

      {/* Requests List */}
      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl border border-red-100 bg-white" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-red-100 bg-white p-10 text-center">
          <Activity className="mx-auto h-10 w-10 text-red-300" />
          <p className="mt-3 text-base font-bold text-slate-800">No emergency requests match your filter.</p>
          <p className="mt-1 text-xs text-slate-500">Try switching status to "All Statuses" or clearing search keywords.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {requests.map((req) => {
            const canManage = req.can_manage || user?.role === 'admin';
            const isActive = req.status === 'active';
            const isHighlighted = String(req.id) === String(highlightedRequestId);
            return (
              <div
                id={`request-${req.id}`}
                key={req.id}
                className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-xs transition ${
                  isHighlighted
                    ? 'border-red-500 ring-2 ring-red-200'
                    : req.urgency === 'Critical' && isActive
                    ? 'border-red-300 ring-1 ring-red-100'
                    : 'border-red-100'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                  <div className="flex-1">
                    {/* Badges */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1 text-sm font-extrabold text-white">
                        {req.required_blood_group} &bull; {req.units_needed} Unit{req.units_needed > 1 ? 's' : ''}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          req.urgency === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : req.urgency === 'Urgent'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        <Siren className="h-3.5 w-3.5" /> {req.urgency}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold uppercase ${
                          req.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'fulfilled'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {req.status}
                      </span>

                      {req.is_demo && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                          DEMO DATA
                        </span>
                      )}
                    </div>

                    {/* Title & Meta */}
                    <h2 className="mt-3 text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-red-600 shrink-0" />
                      {req.hospital_name}
                    </h2>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      Patient: <span className="font-bold">{req.patient_name}</span>
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{req.description}</p>

                    <div className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-red-500 shrink-0" />
                        <span>{req.city}, {req.district}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-red-500 shrink-0" />
                        <span>Needed by: {String(req.required_datetime).replace('T', ' ')}</span>
                      </p>
                      <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                        <Phone className="h-4 w-4 text-red-500 shrink-0" />
                        <span>
                          {req.contact_person}:{' '}
                          <a href={`tel:${req.contact_mobile}`} className="text-red-700 hover:underline">
                            {req.contact_mobile}
                          </a>
                        </span>
                      </p>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">Address: {req.hospital_address}</p>
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-col justify-between gap-3 lg:w-64 shrink-0 border-t lg:border-t-0 lg:border-l border-red-50 pt-4 lg:pt-0 lg:pl-5">
                    <div className="rounded-xl bg-red-50/70 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-red-800">
                        <Users className="h-4 w-4" />
                        {req.response_count || 0} Donor Response{req.response_count === 1 ? '' : 's'}
                      </p>
                      {req.responses && req.responses.length > 0 && (
                        <ul className="mt-2 space-y-1.5 max-h-28 overflow-y-auto">
                          {req.responses.map((resp) => (
                            <li key={resp.id} className="rounded-lg bg-white p-2 border border-red-100">
                              <span className="font-bold text-slate-900">{resp.donor_name}</span>{' '}
                              <span className="text-red-600 font-bold">({resp.donor_blood_group})</span>
                              <span className="block text-[11px] text-slate-500">ETA: {resp.eta_text}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {isActive && (
                      <button
                        type="button"
                        onClick={() => openRespondModal(req)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 transition shadow-xs"
                      >
                        <HeartHandshake className="h-4 w-4" />
                        I Can Donate / Respond
                      </button>
                    )}

                    {/* Request Owner / Admin Controls */}
                    {canManage && (
                      <div className="space-y-2 border-t border-red-50 pt-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Owner / Admin Controls
                        </p>
                        {isActive && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-600">Units: {req.units_needed}</span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleUnitsAdjust(req, -1)}
                                className="rounded border border-slate-200 px-2 py-0.5 font-bold hover:bg-slate-100"
                              >
                                -
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUnitsAdjust(req, 1)}
                                className="rounded border border-slate-200 px-2 py-0.5 font-bold hover:bg-slate-100"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          {req.status !== 'fulfilled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(req.id, 'fulfilled')}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Fulfilled
                            </button>
                          )}
                          {req.status !== 'closed' ? (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(req.id, 'closed')}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(req.id, 'active')}
                              className="col-span-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                            >
                              Reopen Request
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Donor Response Modal */}
      {respondingTo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-100 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Respond to Emergency Request</h3>
            <p className="mt-1 text-xs text-slate-600">
              {respondingTo.hospital_name} &bull; Needs {respondingTo.required_blood_group} (
              {respondingTo.units_needed} unit{respondingTo.units_needed > 1 ? 's' : ''})
            </p>

            <form onSubmit={submitDonorResponse} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Blood Group</label>
                <select
                  value={responseForm.donor_blood_group}
                  onChange={(e) => setResponseForm((p) => ({ ...p, donor_blood_group: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-red-700"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Arrival (ETA)</label>
                <input
                  type="text"
                  required
                  value={responseForm.eta_text}
                  onChange={(e) => setResponseForm((p) => ({ ...p, eta_text: e.target.value }))}
                  placeholder="e.g. Within 45 minutes"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Message to Coordinator</label>
                <textarea
                  rows={3}
                  value={responseForm.message}
                  onChange={(e) => setResponseForm((p) => ({ ...p, message: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRespondingTo(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingResponse}
                  className="rounded-xl bg-red-600 px-5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {submittingResponse ? 'Sending...' : 'Confirm Response'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
