import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import HomePage from './pages/HomePage';
import DonorRegistrationPage from './pages/DonorRegistrationPage';
import FindDonorsPage from './pages/FindDonorsPage';
import EmergencyRequestPage from './pages/EmergencyRequestPage';
import EmergencyDashboardPage from './pages/EmergencyDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import DonorNotificationsPage from './pages/DonorNotificationsPage';

function ToastBanner() {
  const { toast, clearToast } = useAuth();
  if (!toast) return null;

  const styles =
    toast.type === 'error'
      ? 'border-red-300 bg-red-600 text-white'
      : toast.type === 'info'
      ? 'border-slate-700 bg-slate-900 text-white'
      : 'border-emerald-300 bg-emerald-600 text-white';

  const Icon = toast.type === 'error' ? AlertCircle : toast.type === 'info' ? Info : CheckCircle2;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm">
      <div className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${styles}`}>
        <Icon className="h-4 w-4 shrink-0" />
        <span className="flex-1">{toast.message}</span>
        <button type="button" onClick={clearToast} className="opacity-80 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#fffafa]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/register-donor" element={<DonorRegistrationPage />} />
              <Route path="/find-donors" element={<FindDonorsPage />} />
              <Route path="/emergency-request" element={<EmergencyRequestPage />} />
              <Route path="/emergency-dashboard" element={<EmergencyDashboardPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/donor-notifications" element={<DonorNotificationsPage />} />
            </Routes>
          </main>
          <Footer />
          <AuthModal />
          <ToastBanner />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
