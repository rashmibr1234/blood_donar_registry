import { Link } from 'react-router-dom';
import { CheckCircle2, Droplets, HeartPulse, Lock, ShieldCheck, Users } from 'lucide-react';
import { BLOOD_COMPATIBILITY } from '../data/locations';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-12">
      {/* Intro */}
      <section className="rounded-2xl border border-red-100 bg-gradient-to-br from-white via-red-50/70 to-white p-6 sm:p-10 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
          <HeartPulse className="h-3.5 w-3.5" /> About Our Mission
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          Building a Safer, Faster Community Blood Network
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
          The Community Blood Donor Registry &amp; Emergency Request System is a full-stack civic
          healthcare platform engineered to connect verified voluntary blood donors with patients and
          hospitals in critical need—without exposing private donor contact details to the open web.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-red-100 bg-white p-5">
            <Users className="h-6 w-6 text-red-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Community-Driven</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Location-aware search across state, district, city, and pincode narrows emergency response time.
            </p>
          </div>
          <div className="rounded-xl border border-red-100 bg-white p-5">
            <Lock className="h-6 w-6 text-red-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Privacy by Design</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Explicit donor consent is required, and phone numbers are never returned in public search results.
            </p>
          </div>
          <div className="rounded-xl border border-red-100 bg-white p-5">
            <ShieldCheck className="h-6 w-6 text-red-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Admin Verification</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Unverified registrations are clearly flagged as Pending Verification until vetted by an administrator.
            </p>
          </div>
        </div>
      </section>

      {/* Eligibility Criteria */}
      <section className="rounded-2xl border border-red-100 bg-white p-6 sm:p-8 shadow-xs">
        <h2 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Droplets className="h-6 w-6 text-red-600" /> Basic Blood Donation Eligibility
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            'Age between 18 and 65 years in good general health.',
            'Minimum body weight of 45 kg (or as advised by the blood bank physician).',
            'At least 90 days (3 months) gap since your previous whole blood donation.',
            'Normal hemoglobin levels, blood pressure, and pulse at time of screening.',
            'No recent major surgery, acute infection, or fever in the past 14 days.',
            'Carry a valid government photo ID when visiting the hospital blood bank.',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5 rounded-xl bg-red-50/50 p-3.5 text-sm text-slate-700">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Blood Compatibility Chart */}
      <section className="rounded-2xl border border-red-100 bg-white p-6 sm:p-8 shadow-xs">
        <h2 className="text-2xl font-extrabold text-slate-900">ABO &amp; Rh Blood Compatibility Chart</h2>
        <p className="mt-1 text-sm text-slate-600">
          Use this reference when searching for compatible donors on the Find Donors page.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-red-100 bg-red-50/60 text-xs uppercase text-slate-600">
                <th className="px-4 py-3">Blood Group</th>
                <th className="px-4 py-3">Can Donate Red Cells To</th>
                <th className="px-4 py-3">Can Receive Red Cells From</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-red-50">
              {BLOOD_COMPATIBILITY.map((row) => (
                <tr key={row.group}>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold text-white">
                      {row.group}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.canDonateTo.join(', ')}</td>
                  <td className="px-4 py-3 text-slate-700">{row.canReceiveFrom.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/register-donor"
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 transition"
          >
            Register as a Donor
          </Link>
          <Link
            to="/find-donors"
            className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 transition"
          >
            Search Compatible Donors
          </Link>
        </div>
      </section>
    </div>
  );
}
