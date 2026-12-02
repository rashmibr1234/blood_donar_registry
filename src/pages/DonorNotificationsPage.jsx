import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquare,
  Save,
  Settings,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { AVAILABILITY_OPTIONS } from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function DonorNotificationsPage() {
  const { user, openAuthModal, notify } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [includeAllTypes, setIncludeAllTypes] = useState(false);
  const [loadingNotifs, setLoadingNotifs] = useState(true);

  const [donorProfiles, setDonorProfiles] = useState([]);
  const [selectedDonorId, setSelectedDonorId] = useState(null);
  const [prefsForm, setPrefsForm] = useState(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadData = async () => {
    if (!user) {
      setLoadingNotifs(false);
      return;
    }
    try {
      const [notifRes, prefRes] = await Promise.all([
        api.notifications.list({ unread_only: unreadOnly, include_all_types: includeAllTypes }),
        api.donors.getPreferences(),
      ]);
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount || 0);
      const profiles = prefRes.donors || [];
      setDonorProfiles(profiles);
      if (profiles.length > 0) {
        const target =
          profiles.find((p) => p.id === selectedDonorId) || profiles[0];
        setSelectedDonorId(target.id);
        setPrefsForm({
          mobile: target.mobile || '',
          email: target.email || '',
          availability_status: target.availability_status || 'Available',
          notifications_enabled: Boolean(target.notifications_enabled),
          receive_emergency_alerts: Boolean(target.receive_emergency_alerts),
          notify_in_app: Boolean(target.notify_in_app),
          notify_sms: Boolean(target.notify_sms),
          notify_email: Boolean(target.notify_email),
          sms_consent: Boolean(target.sms_consent),
        });
      }
    } catch (err) {
      notify(err.message || 'Failed to load donor notifications.', 'error');
    } finally {
      setLoadingNotifs(false);
    }
  };

  useEffect(() => {
    loadData();
    if (!user) return undefined;
    const unsub = api.subscribeRealtime((eventType) => {
      if (
        eventType === 'notification_created' ||
        eventType === 'notification_updated' ||
        eventType === 'request_updated'
      ) {
        loadData();
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, unreadOnly, includeAllTypes]);

  const handleSelectProfile = (id) => {
    const numId = Number(id);
    const target = donorProfiles.find((p) => p.id === numId);
    if (!target) return;
    setSelectedDonorId(target.id);
    setPrefsForm({
      mobile: target.mobile || '',
      email: target.email || '',
      availability_status: target.availability_status || 'Available',
      notifications_enabled: Boolean(target.notifications_enabled),
      receive_emergency_alerts: Boolean(target.receive_emergency_alerts),
      notify_in_app: Boolean(target.notify_in_app),
      notify_sms: Boolean(target.notify_sms),
      notify_email: Boolean(target.notify_email),
      sms_consent: Boolean(target.sms_consent),
    });
  };

  const handleMarkRead = async (id) => {
    try {
      await api.notifications.markRead(id);
      loadData();
    } catch (err) {
      notify(err.message || 'Could not mark notification as read.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      notify('All notifications marked as read.');
      loadData();
    } catch (err) {
      notify(err.message || 'Failed to mark all as read.', 'error');
    }
  };

  const handleViewRequest = async (notif) => {
    if (!notif.is_read) {
      try {
        await api.notifications.markRead(notif.id);
      } catch {
        // ignore
      }
    }
    navigate(`/emergency-dashboard?requestId=${notif.emergency_request_id}`);
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    if (!selectedDonorId || !prefsForm) return;
    if (prefsForm.notify_sms && !prefsForm.sms_consent) {
      notify('Please confirm SMS consent before enabling SMS alerts.', 'error');
      return;
    }
    if (prefsForm.notify_email && !prefsForm.email.trim()) {
      notify('Please enter an email address before enabling email alerts.', 'error');
      return;
    }
    setSavingPrefs(true);
    try {
      const res = await api.donors.updatePreferences(selectedDonorId, prefsForm);
      notify(res.message || 'Notification settings saved!');
      loadData();
    } catch (err) {
      notify(err.message || 'Could not save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-100 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <BellRing className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Donor Notifications &amp; Preferences</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to view emergency blood alerts matched to your blood group and manage your SMS, email,
            and in-app notification settings.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="mt-6 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-700 transition"
          >
            Sign In to View Alerts
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
            <Bell className="h-3.5 w-3.5" /> Donor Notification Center
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Emergency Alerts &amp; Notification Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time alerts are dispatched automatically when an emergency request matches your blood group,
            location, availability, and opt-in preferences.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50"
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Notifications Inbox */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-100 bg-white p-4 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              In-App Notifications ({notifications.length})
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-red-600"
                />
                Unread only
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAllTypes}
                  onChange={(e) => setIncludeAllTypes(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-red-600"
                />
                Include SMS &amp; Email logs
              </label>
            </div>
          </div>

          {loadingNotifs ? (
            <div className="h-44 animate-pulse rounded-2xl border border-red-100 bg-white" />
          ) : donorProfiles.length === 0 ? (
            <div className="rounded-2xl border border-red-100 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-800">No donor profile linked to this account yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Register as a blood donor while signed in to receive matching emergency alerts.
              </p>
              <Link
                to="/register-donor"
                className="mt-4 inline-block rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700"
              >
                Register as Donor
              </Link>
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-red-100 bg-white p-8 text-center text-sm text-slate-500">
              No notifications match your current filter.
            </div>
          ) : (
            <div className="space-y-3.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-5 shadow-xs transition ${
                    n.is_read
                      ? 'border-red-100 bg-white'
                      : 'border-red-300 bg-red-50/40 ring-1 ring-red-100'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold text-white">
                        {n.blood_group}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          n.urgency === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : n.urgency === 'Urgent'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        <Siren className="h-3 w-3" /> {n.urgency}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                        {n.notification_type.replace('_', '-')} &bull; {n.delivery_status}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">{n.created_at}</span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">{n.hospital_name}</h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-red-500" />
                    {n.city}, {n.district} &bull; {n.units_needed} unit(s) needed &bull; Request: {n.request_status}
                  </p>

                  <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-red-100 bg-white/90 p-3 font-sans text-xs leading-relaxed text-slate-700">
                    {n.message}
                  </pre>

                  {n.delivery_detail && n.notification_type !== 'in_app' && (
                    <p className="mt-2 text-[11px] text-slate-500">
                      Delivery note: {n.delivery_detail}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleViewRequest(n)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> View Request
                    </button>

                    {n.is_read ? (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                        <Check className="h-3.5 w-3.5" /> Read
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark as Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Donor Notification Settings */}
        <div id="settings" className="lg:col-span-5">
          <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-sm sticky top-24">
            <div className="flex items-center gap-2 text-slate-900">
              <Settings className="h-5 w-5 text-red-600" />
              <h2 className="text-lg font-bold">Donor Notification Settings</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Control your alert channels, availability status, and contact information.
            </p>

            {donorProfiles.length === 0 || !prefsForm ? (
              <p className="mt-4 text-xs text-slate-500">
                Register a donor profile first to configure notification settings.
              </p>
            ) : (
              <form onSubmit={handleSavePreferences} className="mt-5 space-y-4">
                {donorProfiles.length > 1 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Donor Profile
                    </label>
                    <select
                      value={selectedDonorId || ''}
                      onChange={(e) => handleSelectProfile(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {donorProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.blood_group} - {p.city})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="rounded-xl border border-red-100 bg-red-50/50 p-3.5 space-y-2.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-bold text-slate-900">Enable Notifications</span>
                    <input
                      type="checkbox"
                      checked={prefsForm.notifications_enabled}
                      onChange={(e) =>
                        setPrefsForm((p) => ({ ...p, notifications_enabled: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-red-300 text-red-600"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">Receive Emergency Alerts</span>
                    <input
                      type="checkbox"
                      checked={prefsForm.receive_emergency_alerts}
                      onChange={(e) =>
                        setPrefsForm((p) => ({ ...p, receive_emergency_alerts: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-red-300 text-red-600"
                    />
                  </label>
                </div>

                {/* Channels */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-slate-800">Notification Channels</p>

                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefsForm.notify_in_app}
                      onChange={(e) => setPrefsForm((p) => ({ ...p, notify_in_app: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 text-red-600"
                    />
                    <Bell className="h-4 w-4 text-red-600" />
                    <span className="text-xs font-semibold text-slate-800">In-App Dashboard Alerts</span>
                  </label>

                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefsForm.notify_email}
                      onChange={(e) => setPrefsForm((p) => ({ ...p, notify_email: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 text-red-600"
                    />
                    <Mail className="h-4 w-4 text-red-600" />
                    <span className="text-xs font-semibold text-slate-800">Email Alerts</span>
                  </label>

                  <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prefsForm.notify_sms}
                        onChange={(e) => setPrefsForm((p) => ({ ...p, notify_sms: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 text-red-600"
                      />
                      <MessageSquare className="h-4 w-4 text-red-600" />
                      <span className="text-xs font-semibold text-slate-800">SMS Alerts (MSG91)</span>
                    </label>

                    <label className="flex items-start gap-2 pl-6 cursor-pointer text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={prefsForm.sms_consent}
                        onChange={(e) => setPrefsForm((p) => ({ ...p, sms_consent: e.target.checked }))}
                        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-red-600"
                      />
                      <span>I explicitly consent to receiving urgent blood request SMS messages.</span>
                    </label>
                  </div>
                </div>

                {/* Contact & Availability */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Availability Status
                  </label>
                  <select
                    value={prefsForm.availability_status}
                    onChange={(e) =>
                      setPrefsForm((p) => ({ ...p, availability_status: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  >
                    {AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={prefsForm.mobile}
                    onChange={(e) => setPrefsForm((p) => ({ ...p, mobile: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={prefsForm.email}
                    onChange={(e) => setPrefsForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="donor@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  Unavailable donors are never notified, and duplicate alerts are blocked automatically.
                </p>

                <button
                  type="submit"
                  disabled={savingPrefs}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60 transition"
                >
                  <Save className="h-4 w-4" />
                  {savingPrefs ? 'Saving Settings...' : 'Save Notification Settings'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
