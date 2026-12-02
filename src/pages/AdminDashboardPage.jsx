import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Siren,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { AVAILABILITY_OPTIONS } from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboardPage() {
  const { user, openAuthModal, notify } = useAuth();
  const [overview, setOverview] = useState({
    stats: { totalDonors: 0, totalRequests: 0, activeRequests: 0, completedRequests: 0 },
    donors: [],
    requests: [],
    messages: [],
    duplicateDonorIds: [],
  });
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('donors');
  const [donorFilter, setDonorFilter] = useState('');

  const loadOverview = async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const data = await api.admin.getOverview();
      setOverview(data);
    } catch (err) {
      notify(err.message || 'Failed to load admin overview.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
    const unsub = api.subscribeRealtime(() => {
      loadOverview();
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Admin Access Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            The Admin Dashboard is protected by role-based access control. Sign in with an administrator
            account to verify donors, manage emergency requests, and remove duplicate or fake records.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-700 transition"
            >
              Sign In as Admin
            </button>
            <p className="text-xs text-slate-500">
              Demo Admin: <code className="rounded bg-red-50 px-1.5 py-0.5 text-red-700">admin@bloodregistry.demo</code> /{' '}
              <code className="rounded bg-red-50 px-1.5 py-0.5 text-red-700">Admin@123</code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const toggleVerifyDonor = async (donor) => {
    try {
      await api.donors.update(donor.id, { verified: !donor.verified });
      notify(donor.verified ? `${donor.full_name} marked unverified.` : `${donor.full_name} verified!`);
      loadOverview();
    } catch (err) {
      notify(err.message || 'Verification update failed.', 'error');
    }
  };

  const changeDonorAvailability = async (donorId, availability_status) => {
    try {
      await api.donors.update(donorId, { availability_status });
      notify('Donor availability updated.');
      loadOverview();
    } catch (err) {
      notify(err.message || 'Availability update failed.', 'error');
    }
  };

  const deleteDonor = async (donor) => {
    if (!window.confirm(`Remove donor record "${donor.full_name}"? This cannot be undone.`)) return;
    try {
      await api.donors.remove(donor.id);
      notify('Donor record removed.');
      loadOverview();
    } catch (err) {
      notify(err.message || 'Failed to delete donor record.', 'error');
    }
  };

  const updateRequestStatus = async (reqId, status) => {
    try {
      await api.requests.update(reqId, { status });
      notify(`Request marked as ${status}.`);
      loadOverview();
    } catch (err) {
      notify(err.message || 'Failed to update request.', 'error');
    }
  };

  const deleteRequest = async (reqItem) => {
    if (!window.confirm(`Delete emergency request for "${reqItem.patient_name}"?`)) return;
    try {
      await api.requests.remove(reqItem.id);
      notify('Emergency request deleted.');
      loadOverview();
    } catch (err) {
      notify(err.message || 'Failed to delete request.', 'error');
    }
  };

  const duplicateSet = new Set(overview.duplicateDonorIds || []);
  const filteredDonors = overview.donors.filter((d) => {
    if (!donorFilter.trim()) return true;
    const q = donorFilter.toLowerCase();
    return (
      d.full_name.toLowerCase().includes(q) ||
      d.blood_group.toLowerCase().includes(q) ||
      d.city.toLowerCase().includes(q) ||
      d.mobile.includes(q)
    );
  });

  const summaryCards = [
    { label: 'Total Registered Donors', value: overview.stats.totalDonors, icon: Users, color: 'text-red-600 bg-red-50' },
    { label: 'Total Emergency Requests', value: overview.stats.totalRequests, icon: Siren, color: 'text-rose-600 bg-rose-50' },
    { label: 'Active Requests', value: overview.stats.activeRequests, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
    { label: 'Completed Requests', value: overview.stats.completedRequests, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Administrator Console
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify donor registrations, audit duplicate/fake records, and manage emergency blood requests.
          </p>
        </div>

        {duplicateSet.size > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            {duplicateSet.size} potential duplicate donor record(s) flagged
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-2xl border border-red-100 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                  <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
                    {loading ? '—' : c.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${c.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-red-100 pb-3">
        <button
          type="button"
          onClick={() => setTab('donors')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'donors' ? 'bg-red-600 text-white' : 'bg-white text-slate-700 border border-red-100 hover:bg-red-50'
          }`}
        >
          Manage &amp; Verify Donors ({overview.donors.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'requests' ? 'bg-red-600 text-white' : 'bg-white text-slate-700 border border-red-100 hover:bg-red-50'
          }`}
        >
          Manage Emergency Requests ({overview.requests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('messages')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === 'messages' ? 'bg-red-600 text-white' : 'bg-white text-slate-700 border border-red-100 hover:bg-red-50'
          }`}
        >
          Contact Messages ({overview.messages.length})
        </button>
      </div>

      {/* Donors Tab */}
      {tab === 'donors' && (
        <div className="mt-6 rounded-2xl border border-red-100 bg-white p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-slate-900">Donor Registry Records</h2>
            <input
              type="text"
              value={donorFilter}
              onChange={(e) => setDonorFilter(e.target.value)}
              placeholder="Filter by name, blood group, city, phone..."
              className="w-full sm:w-72 rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-red-100 text-slate-500 uppercase">
                  <th className="py-3 pr-4">Donor</th>
                  <th className="py-3 pr-4">Blood</th>
                  <th className="py-3 pr-4">Location</th>
                  <th className="py-3 pr-4">Mobile</th>
                  <th className="py-3 pr-4">Availability</th>
                  <th className="py-3 pr-4">Verification</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-50">
                {filteredDonors.map((d) => {
                  const isDup = duplicateSet.has(d.id);
                  return (
                    <tr key={d.id} className={isDup ? 'bg-amber-50/50' : ''}>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          {d.full_name}
                          {d.is_demo && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                              DEMO
                            </span>
                          )}
                          {isDup && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] text-red-700">
                              DUPLICATE?
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500">Age {d.age} &bull; {d.email || 'No email'}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-lg bg-red-600 px-2 py-1 font-extrabold text-white">
                          {d.blood_group}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {d.city}, {d.district}
                        <span className="block text-[11px] text-slate-400">{d.state} - {d.pincode}</span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-700">{d.mobile}</td>
                      <td className="py-3 pr-4">
                        <select
                          value={d.availability_status}
                          onChange={(e) => changeDonorAvailability(d.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          {AVAILABILITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        {d.verified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                            <BadgeCheck className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800">
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleVerifyDonor(d)}
                          className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
                            d.verified
                              ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {d.verified ? 'Unverify' : 'Verify Donor'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDonor(d)}
                          title="Remove fake or duplicate record"
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-600 hover:text-white transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Requests Tab */}
      {tab === 'requests' && (
        <div className="mt-6 rounded-2xl border border-red-100 bg-white p-5 shadow-xs overflow-x-auto">
          <h2 className="text-base font-bold text-slate-900 mb-4">All Emergency Requests</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-red-100 text-slate-500 uppercase">
                <th className="py-3 pr-4">Patient &amp; Hospital</th>
                <th className="py-3 pr-4">Blood &amp; Units</th>
                <th className="py-3 pr-4">Location</th>
                <th className="py-3 pr-4">Contact</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-red-50">
              {overview.requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4">
                    <div className="font-bold text-slate-900">
                      {r.patient_name}{' '}
                      {r.is_demo && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">DEMO</span>
                      )}
                    </div>
                    <div className="text-slate-500">{r.hospital_name}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded bg-red-600 px-2 py-0.5 font-bold text-white">
                      {r.required_blood_group}
                    </span>{' '}
                    <span className="font-semibold">{r.units_needed} unit(s)</span>
                    <span className="block text-[11px] text-slate-500">{r.urgency}</span>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{r.city}, {r.district}</td>
                  <td className="py-3 pr-4 text-slate-700">
                    {r.contact_person}
                    <span className="block font-mono text-[11px]">{r.contact_mobile}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold uppercase text-[10px] ${
                        r.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.status === 'fulfilled'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                    {r.status !== 'fulfilled' && (
                      <button
                        type="button"
                        onClick={() => updateRequestStatus(r.id, 'fulfilled')}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                      >
                        Fulfill
                      </button>
                    )}
                    {r.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => updateRequestStatus(r.id, 'closed')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Close
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteRequest(r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Contact Messages Tab */}
      {tab === 'messages' && (
        <div className="mt-6 space-y-3">
          {overview.messages.length === 0 ? (
            <div className="rounded-2xl border border-red-100 bg-white p-8 text-center text-sm text-slate-500">
              No contact form messages submitted yet.
            </div>
          ) : (
            overview.messages.map((m) => (
              <div key={m.id} className="rounded-2xl border border-red-100 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-red-600" /> {m.subject}
                  </h3>
                  <span className="text-xs text-slate-400">{m.created_at}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  From: {m.name} ({m.email})
                </p>
                <p className="mt-2.5 text-sm text-slate-700">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
