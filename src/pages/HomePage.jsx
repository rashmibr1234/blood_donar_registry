import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Droplets,
  HeartHandshake,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Siren,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../services/api';

export default function HomePage() {
  const [stats, setStats] = useState({
    totalDonors: 0,
    verifiedDonors: 0,
    availableDonors: 0,
    totalRequests: 0,
    activeRequests: 0,
    completedRequests: 0,
  });
  const [activeRequests, setActiveRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [statsRes, reqRes] = await Promise.all([
        api.getStats(),
        api.requests.list({ status: 'active' }),
      ]);
      setStats(statsRes);
      setActiveRequests((reqRes.requests || []).slice(0, 3));
    } catch {
      // Keep graceful empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsubscribe = api.subscribeRealtime(() => {
      loadData();
    });
    return unsubscribe;
  }, []);

  const statCards = [
    {
      label: 'Registered Donors',
      value: stats.totalDonors,
      sub: `${stats.availableDonors} currently available`,
      icon: Users,
      accent: 'text-red-600 bg-red-50 border-red-100',
    },
    {
      label: 'Verified Donors',
      value: stats.verifiedDonors,
      sub: 'Admin-screened profiles',
      icon: ShieldCheck,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    },
    {
      label: 'Active Requests',
      value: stats.activeRequests,
      sub: 'Urgent hospital needs',
      icon: Siren,
      accent: 'text-rose-600 bg-rose-50 border-rose-200',
    },
    {
      label: 'Requests Fulfilled',
      value: stats.completedRequests,
      sub: `Out of ${stats.totalRequests} total`,
      icon: HeartHandshake,
      accent: 'text-amber-600 bg-amber-50 border-amber-100',
    },
  ];

  return (
    <div>
      {/* Hero Section with background image.jpeg */}
      <section className="relative overflow-hidden border-b border-red-100 bg-white">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-25 sm:opacity-35"
          style={{ backgroundImage: "url('/hero-bg.jpeg')" }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-red-50/70"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50/90 px-3.5 py-1.5 text-xs font-bold text-red-700 shadow-xs">
              <Droplets className="h-4 w-4 text-red-600" />
              Welcome to Community Blood Donor Registry &amp; Emergency Request System
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl leading-[1.12]">
              Every Drop Connects a Life.{' '}
              <span className="text-red-600">Find Verified Blood Donors</span> in Minutes.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
              Welcome! Our community platform bridges voluntary blood donors with patients and hospitals
              facing urgent blood shortages. Search eligible donors by blood group, district, city, or
              pincode—or broadcast a real-time emergency request immediately.
            </p>

            {/* Primary CTA Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/emergency-request"
                className="emergency-pulse inline-flex items-center gap-2.5 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-red-200 hover:bg-red-700 transition sm:text-base"
              >
                <Siren className="h-5 w-5" />
                Emergency Blood Request
              </Link>

              <Link
                to="/find-donors"
                className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3.5 text-sm font-bold text-red-700 shadow-xs hover:bg-red-50 transition sm:text-base"
              >
                <Search className="h-4 w-4" />
                Find Blood Donors
              </Link>

              <Link
                to="/register-donor"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-xs hover:border-red-200 hover:text-red-700 transition sm:text-base"
              >
                <UserPlus className="h-4 w-4" />
                Register as Donor
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Statistics Band */}
      <section className="mx-auto -mt-8 relative z-10 max-w-7xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-red-100 bg-white p-5 shadow-md shadow-red-100/40 transition hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {card.label}
                    </p>
                    <p className="mt-2 text-3xl font-extrabold text-slate-900">
                      {loading ? '—' : card.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
                  </div>
                  <div className={`rounded-xl border p-2.5 ${card.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Active Emergency Requests Preview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
              <Activity className="h-4 w-4" /> Real-Time Emergency Feed
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Active Emergency Blood Requests
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Respond directly to help patients in critical need at nearby hospitals.
            </p>
          </div>
          <Link
            to="/emergency-dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-red-600 hover:text-red-700"
          >
            View All Active Requests
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {activeRequests.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-red-100 bg-white p-8 text-center text-sm text-slate-600">
            No active emergency requests right now. Need urgent blood?{' '}
            <Link to="/emergency-request" className="font-bold text-red-600 underline">
              Submit an Emergency Request
            </Link>
            .
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {activeRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between rounded-2xl border border-red-100 bg-white p-5 shadow-sm hover:border-red-200 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-sm font-extrabold text-white">
                      {req.required_blood_group}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {req.is_demo && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          DEMO DATA
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          req.urgency === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : req.urgency === 'Urgent'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {req.urgency}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{req.hospital_name}</h3>
                  <p className="text-xs font-medium text-slate-500">
                    Patient: {req.patient_name} &bull; {req.units_needed} unit{req.units_needed > 1 ? 's' : ''} needed
                  </p>
                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {req.description}
                  </p>
                </div>

                <div className="mt-4 border-t border-red-50 pt-3 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-red-500" />
                    {req.city}, {req.district}
                  </span>
                  <Link
                    to="/emergency-dashboard"
                    className="font-bold text-red-600 hover:text-red-700"
                  >
                    Respond &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* How It Works & Security Highlights */}
      <section className="border-t border-red-100 bg-gradient-to-b from-red-50/50 to-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              How Our Registry Works Safely
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Designed for rapid emergency matching with strict donor data protection.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <UserPlus className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">1. Consent-Based Registration</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Eligible donors aged 18–65 register with blood group, location, last donation date,
                and availability status after granting explicit consent.
              </p>
            </div>

            <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">2. Verified &amp; Private Discovery</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Phone numbers are never exposed publicly. Only signed-in authorized users can view
                contact options, and unverified donors are never shown as verified.
              </p>
            </div>

            <div className="rounded-2xl border border-red-100 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">3. Real-Time Emergency Response</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Emergency requests appear live on the dashboard. Nearby donors can respond with
                their ETA while requesters manage and close fulfilled needs.
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-red-200 bg-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Ready to Save Lives in Your Community?</h3>
                <p className="mt-1 text-sm text-slate-600">
                  One voluntary blood donation can help save up to three lives. Register in under two minutes.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/register-donor"
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 transition"
              >
                Become a Donor
              </Link>
              <Link
                to="/about"
                className="rounded-xl border border-red-200 bg-red-50/50 px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 transition"
              >
                Eligibility Guide
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
