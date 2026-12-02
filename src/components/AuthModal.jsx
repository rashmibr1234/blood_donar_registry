import { useState } from 'react';
import { KeyRound, Shield, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, login, register } = useAuth();
  const [mode, setMode] = useState(authModalMode || 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('donor');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ full_name: fullName, email, password, role });
      }
      setFullName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail, demoPassword) => {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md rounded-2xl border border-red-100 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 text-red-700">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50">
            {mode === 'login' ? <KeyRound className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {mode === 'login' ? 'Authorized User Sign In' : 'Create Registry Account'}
            </h2>
            <p className="text-xs text-slate-500">
              Role-based access protects donor contact numbers and admin actions.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 rounded-xl bg-red-50/80 p-1">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'login' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'register' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Karthik Sharma"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Role *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
              >
                <option value="donor">Blood Donor</option>
                <option value="requester">Patient / Hospital Requester</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-60 transition"
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Demo Credentials Box for Testing */}
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
            <Shield className="h-3.5 w-3.5" /> Demo Testing Accounts (1-Click Sign In)
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickDemoLogin('donor@bloodregistry.demo', 'Donor@123')}
              className="rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-amber-100 transition"
            >
              Demo Donor
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickDemoLogin('requester@bloodregistry.demo', 'Requester@123')}
              className="rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-amber-100 transition"
            >
              Demo Requester
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickDemoLogin('admin@bloodregistry.demo', 'Admin@123')}
              className="rounded-lg border border-red-300 bg-red-50 px-2 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 transition"
            >
              Demo Admin
            </button>
          </div>
          <p className="mt-2 text-[10px] text-amber-900/80">
            Admin: admin@bloodregistry.demo / Admin@123
          </p>
        </div>
      </div>
    </div>
  );
}
