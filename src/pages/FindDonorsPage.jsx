import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Clock,
  Lock,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { BLOOD_GROUPS, STATE_DISTRICTS, STATES } from '../data/locations';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function FindDonorsPage() {
  const { user, openAuthModal, notify } = useAuth();
  const [filters, setFilters] = useState({
    blood_group: '',
    state: '',
    district: '',
    city: '',
    pincode: '',
    include_compatible: false,
    available_only: false,
    verified_only: false,
  });
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revealedContacts, setRevealedContacts] = useState({});
  const [loadingContactId, setLoadingContactId] = useState(null);

  const runSearch = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const res = await api.donors.list({
        blood_group: activeFilters.blood_group,
        state: activeFilters.state,
        district: activeFilters.district,
        city: activeFilters.city,
        pincode: activeFilters.pincode,
        include_compatible: activeFilters.include_compatible,
        availability: activeFilters.available_only ? 'Available' : '',
        verified_only: activeFilters.verified_only,
      });
      setDonors(res.donors || []);
    } catch (err) {
      notify(err.message || 'Failed to load donors.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch(filters);
    const unsub = api.subscribeRealtime((eventType) => {
      if (eventType === 'donor_updated') {
        runSearch(filters);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'state') next.district = '';
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(filters);
  };

  const handleReset = () => {
    const empty = {
      blood_group: '',
      state: '',
      district: '',
      city: '',
      pincode: '',
      include_compatible: false,
      available_only: false,
      verified_only: false,
    };
    setFilters(empty);
    runSearch(empty);
  };

  const handleRevealContact = async (donorId) => {
    if (!user) {
      notify('Please sign in as an authorized user to view donor contact information.', 'info');
      openAuthModal('login');
      return;
    }
    setLoadingContactId(donorId);
    try {
      const res = await api.donors.getContact(donorId);
      setRevealedContacts((prev) => ({ ...prev, [donorId]: res.contact }));
    } catch (err) {
      notify(err.message || 'Unable to fetch donor contact.', 'error');
    } finally {
      setLoadingContactId(null);
    }
  };

  const districts = filters.state ? STATE_DISTRICTS[filters.state] || [] : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
            <Search className="h-3.5 w-3.5" /> Donor Directory
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Find Nearby Eligible Blood Donors
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Filter by blood group, state, district, city, or pincode. Contact numbers are protected and
            shown only to authorized signed-in users.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 transition"
          >
            <Lock className="h-4 w-4" />
            Sign In to Unlock Donor Contacts
          </button>
        )}
      </div>

      {/* Search & Filter Panel */}
      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-2xl border border-red-100 bg-white p-5 sm:p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group</label>
            <select
              value={filters.blood_group}
              onChange={(e) => handleFilterChange('blood_group', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-red-700 focus:border-red-500 focus:outline-none"
            >
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
            <select
              value={filters.state}
              onChange={(e) => handleFilterChange('state', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            >
              <option value="">All States</option>
              {STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
            {districts.length > 0 ? (
              <select
                value={filters.district}
                onChange={(e) => handleFilterChange('district', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
              >
                <option value="">All Districts</option>
                {districts.map((dist) => (
                  <option key={dist} value={dist}>{dist}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={filters.district}
                onChange={(e) => handleFilterChange('district', e.target.value)}
                placeholder="Any district"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
            <input
              type="text"
              value={filters.city}
              onChange={(e) => handleFilterChange('city', e.target.value)}
              placeholder="e.g. Bengaluru"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
            <input
              type="text"
              maxLength={6}
              value={filters.pincode}
              onChange={(e) => handleFilterChange('pincode', e.target.value)}
              placeholder="e.g. 560001"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-red-50 pt-4">
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.include_compatible}
                onChange={(e) => handleFilterChange('include_compatible', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              Include compatible donor blood groups
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.available_only}
                onChange={(e) => handleFilterChange('available_only', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              Available donors only
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.verified_only}
                onChange={(e) => handleFilterChange('verified_only', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              Verified donors only
            </label>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700 transition"
            >
              <Search className="h-3.5 w-3.5" /> Search Donors
            </button>
          </div>
        </div>
      </form>

      {/* Results Count */}
      <div className="mt-6 flex items-center justify-between text-xs text-slate-600">
        <span>
          Showing <strong className="text-slate-900">{donors.length}</strong> matching donor
          {donors.length === 1 ? '' : 's'}
        </span>
        {user && (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
            <UserCheck className="h-3.5 w-3.5" /> Signed in as {user.full_name} ({user.role})
          </span>
        )}
      </div>

      {/* Donor Cards Grid */}
      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-2xl border border-red-100 bg-white p-5" />
          ))}
        </div>
      ) : donors.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-red-100 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-800">No donors matched your search filters.</p>
          <p className="mt-1 text-xs text-slate-500">
            Try enabling "Include compatible donor blood groups" or clearing city/pincode filters.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {donors.map((donor) => {
            const revealed = revealedContacts[donor.id];
            const isAvailable = donor.availability_status === 'Available';
            return (
              <div
                key={donor.id}
                className="flex flex-col justify-between rounded-2xl border border-red-100 bg-white p-5 shadow-xs hover:border-red-200 hover:shadow-md transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-600 text-base font-extrabold text-white shadow-xs">
                        {donor.blood_group}
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{donor.full_name}</h3>
                        <p className="text-xs text-slate-500">
                          Age {donor.age}
                          {donor.gender ? ` • ${donor.gender}` : ''}
                        </p>
                      </div>
                    </div>
                    {donor.is_demo && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        DEMO DATA
                      </span>
                    )}
                  </div>

                  {/* Verification + Availability Badges */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        isAvailable
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {donor.availability_status}
                    </span>

                    {donor.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-700">
                        <BadgeCheck className="h-3.5 w-3.5" /> Verified Donor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        <ShieldAlert className="h-3.5 w-3.5" /> Pending Verification
                      </span>
                    )}
                  </div>

                  {/* Location */}
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5 font-medium text-slate-800">
                      <MapPin className="h-3.5 w-3.5 text-red-500 shrink-0" />
                      {donor.city}, {donor.district}
                    </p>
                    <p className="pl-5 text-slate-500">
                      {donor.state} &bull; Pincode: {donor.pincode}
                    </p>
                    {donor.last_donation_date && (
                      <p className="pl-5 text-slate-500">
                        Last Donation: {donor.last_donation_date}
                      </p>
                    )}
                  </div>
                </div>

                {/* Authorized Contact Box */}
                <div className="mt-5 border-t border-red-50 pt-4">
                  {revealed ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-emerald-900">
                        <Phone className="h-3.5 w-3.5" />
                        <a href={`tel:${revealed.mobile}`} className="hover:underline">
                          {revealed.mobile}
                        </a>
                      </p>
                      {revealed.email && (
                        <p className="flex items-center gap-1.5 text-emerald-800 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0" /> {revealed.email}
                        </p>
                      )}
                      <p className="text-[11px] text-emerald-700">{revealed.address}</p>
                    </div>
                  ) : user ? (
                    <button
                      type="button"
                      disabled={loadingContactId === donor.id}
                      onClick={() => handleRevealContact(donor.id)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-600 hover:text-white transition"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {loadingContactId === donor.id ? 'Loading Contact...' : 'Contact Donor'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-red-200 hover:text-red-700 transition"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Sign In to View Contact
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
