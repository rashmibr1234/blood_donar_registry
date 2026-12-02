import { Link } from 'react-router-dom';
import { Droplets, Lock, PhoneCall, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export default function Footer() {
  const mode = api.getBackendMode();

  return (
    <footer className="mt-16 border-t border-red-100 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Community Blood Donor Registry &amp; Emergency Request System
                </h3>
                <p className="text-xs text-red-600 font-medium">Connecting voluntary donors with patients in critical need</p>
              </div>
            </div>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-600">
              Built as a secure, real-time community platform to locate nearby compatible blood donors,
              coordinate hospital emergencies, and safeguard donor privacy through role-based access control.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 font-medium text-red-700">
                <Lock className="h-3.5 w-3.5" /> Protected Donor Contacts
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin Verified Registry
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
                Backend: {mode === 'supabase' ? 'Supabase Cloud' : 'Local SQLite + Real-time SSE'}
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Quick Navigation</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/" className="hover:text-red-600">Home</Link></li>
              <li><Link to="/register-donor" className="hover:text-red-600">Register as Donor</Link></li>
              <li><Link to="/find-donors" className="hover:text-red-600">Find Donors</Link></li>
              <li><Link to="/emergency-request" className="hover:text-red-600">Emergency Request</Link></li>
              <li><Link to="/emergency-dashboard" className="hover:text-red-600">Emergency Dashboard</Link></li>
              <li><Link to="/about" className="hover:text-red-600">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-red-600">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Emergency &amp; Support</h4>
            <div className="mt-3 space-y-2.5 text-sm text-slate-600">
              <p className="flex items-center gap-2 font-semibold text-red-700">
                <PhoneCall className="h-4 w-4" />
                National Blood Helpline: 104 / 108
              </p>
              <p>Email: support@communitybloodregistry.org</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Notice: Sample records labeled <span className="font-semibold text-amber-700">DEMO DATA</span> are
                pre-loaded for system testing and demonstration.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-red-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} Community Blood Donor Registry &amp; Emergency Request System.</p>
          <p>Consent-First Privacy &bull; Role-Based Access Control &bull; Real-Time Updates</p>
        </div>
      </div>
    </footer>
  );
}
