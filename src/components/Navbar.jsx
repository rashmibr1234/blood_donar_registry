import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Droplets,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Siren,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

const PRIMARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/register-donor', label: 'Register as Donor' },
  { to: '/find-donors', label: 'Find Donors' },
  { to: '/emergency-request', label: 'Emergency Request' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const { user, logout, openAuthModal } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-red-50 text-red-700 font-semibold'
        : 'text-slate-700 hover:bg-red-50/70 hover:text-red-700'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-red-100 bg-white/95 backdrop-blur-md shadow-xs">
      {/* Top Emergency & Live Strip */}
      <div className="bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <div className="flex items-center gap-2 font-medium">
            <span className="inline-flex h-2 w-2 rounded-full bg-white animate-pulse" />
            <span>24x7 Community Blood Donor Network • Verified Donors &amp; Real-Time Emergency Dispatch</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/emergency-dashboard"
              className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
            >
              <Activity className="h-3.5 w-3.5" />
              Live Emergency Dashboard
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Panel
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-md shadow-red-200 transition-transform group-hover:scale-105">
            <Droplets className="h-6 w-6" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
              Community Blood Donor Registry
            </span>
            <span className="block text-xs font-medium text-red-600">
              &amp; Emergency Request System
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main Navigation">
          {PRIMARY_LINKS.map((item) => (
            <NavLink key={item.to} to={item.to} className={navLinkClass} end={item.to === '/'}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5">
          <Link
            to="/emergency-request"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-red-200 hover:bg-red-700 transition"
          >
            <Siren className="h-4 w-4" />
            Urgent Blood
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <NotificationBell />
              <div className="flex items-center gap-2 rounded-lg border border-red-100 bg-red-50/60 px-3 py-1.5">
                <UserCheck className="h-4 w-4 text-red-600" />
                <div className="text-left leading-tight">
                  <p className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">{user.full_name}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-600">{user.role}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign Out"
                  className="ml-1 rounded-md p-1 text-slate-500 hover:bg-white hover:text-red-700 transition"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          )}
        </div>

        {/* Mobile Menu Button & Bell */}
        <div className="lg:hidden flex items-center gap-2">
          <NotificationBell />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-lg border border-red-100 p-2 text-slate-700 hover:bg-red-50"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-red-100 bg-white px-4 py-4 space-y-2">
          {PRIMARY_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive ? 'bg-red-50 text-red-700 font-semibold' : 'text-slate-700 hover:bg-red-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/emergency-dashboard"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-red-50 text-red-700 font-semibold' : 'text-slate-700 hover:bg-red-50'
              }`
            }
          >
            Emergency Request Dashboard
          </NavLink>
          <NavLink
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-red-50 text-red-700 font-semibold' : 'text-slate-700 hover:bg-red-50'
              }`
            }
          >
            Admin Dashboard
          </NavLink>

          <div className="pt-3 border-t border-red-100 flex items-center justify-between gap-2">
            {user ? (
              <>
                <div className="text-xs">
                  <span className="font-semibold text-slate-900">{user.full_name}</span>{' '}
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal('login');
                }}
                className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Sign In / Create Account
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
