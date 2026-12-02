import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, ExternalLink, MapPin, Settings, Siren } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function NotificationBell() {
  const { user, notify } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef(null);

  const loadNotifications = async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.notifications.list();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // ignore quietly on background refresh
    }
  };

  useEffect(() => {
    loadNotifications();
    if (!user) return undefined;

    const unsubscribe = api.subscribeRealtime((eventType) => {
      if (
        eventType === 'notification_created' ||
        eventType === 'notification_updated' ||
        eventType === 'request_updated'
      ) {
        loadNotifications();
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  const handleMarkRead = async (id) => {
    try {
      await api.notifications.markRead(id);
      await loadNotifications();
    } catch (err) {
      notify(err.message || 'Could not mark notification as read.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      await loadNotifications();
      notify('All notifications marked as read.');
    } catch (err) {
      notify(err.message || 'Could not update notifications.', 'error');
    }
  };

  const handleViewRequest = async (notif) => {
    if (!notif.is_read) {
      try {
        await api.notifications.markRead(notif.id);
        await loadNotifications();
      } catch {
        // continue navigation
      }
    }
    setOpen(false);
    navigate(`/emergency-dashboard?requestId=${notif.emergency_request_id}`);
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex items-center justify-center rounded-lg border border-red-100 bg-white p-2 text-slate-700 hover:bg-red-50 hover:text-red-700 transition"
        aria-label="Donor Notifications"
        title="Donor Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            data-testid="unread-bell-count"
            className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white shadow-xs"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-red-100 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-red-100 bg-red-50/60 px-4 py-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                Emergency Alerts ({unreadCount} Unread)
              </h3>
              <p className="text-[11px] text-slate-500">Real-time matching blood requests</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-red-200 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-50"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-red-50">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No emergency notifications yet. Enable alerts in your notification settings to get notified
                when a nearby patient needs your blood group.
              </div>
            ) : (
              notifications.slice(0, 8).map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 transition ${n.is_read ? 'bg-white' : 'bg-red-50/40'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-extrabold text-white">
                        {n.blood_group}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          n.urgency === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : n.urgency === 'Urgent'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        <Siren className="h-3 w-3" /> {n.urgency}
                      </span>
                    </div>
                    {!n.is_read && (
                      <span className="h-2 w-2 rounded-full bg-red-600" title="Unread" />
                    )}
                  </div>

                  <p className="mt-1.5 text-xs font-bold text-slate-900">{n.hospital_name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600">
                    <MapPin className="h-3 w-3 text-red-500 shrink-0" />
                    {n.city}, {n.district} &bull; {n.units_needed} unit(s)
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleViewRequest(n)}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                    >
                      <ExternalLink className="h-3 w-3" /> View Request
                    </button>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Check className="h-3 w-3" /> Mark as Read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-red-100 bg-slate-50 px-4 py-2.5 text-xs">
            <Link
              to="/donor-notifications"
              onClick={() => setOpen(false)}
              className="font-bold text-red-700 hover:underline"
            >
              View All Notifications
            </Link>
            <Link
              to="/donor-notifications#settings"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-red-700"
            >
              <Settings className="h-3.5 w-3.5" /> Settings
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
