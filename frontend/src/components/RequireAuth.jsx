import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

export default function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
          <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <span>Verifying portal session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const homeRoute =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'teacher'
        ? '/teacher'
        : '/student';

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="portal-card max-w-md w-full p-8 text-center">
          <div className="mb-4 flex justify-center">
            <BrandLogo size="sm" />
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 mb-1">
            HTTP 403 · Access Denied
          </span>
          <h1 className="text-xl font-bold mb-2">Restricted Portal Area</h1>
          <p className="text-sm text-[var(--text-secondary)] mb-6">
            Signed in as <strong className="text-[var(--text-primary)]">{user.name}</strong> (
            <span className="font-mono-num">{user.rollNumber}</span> · {user.role}). You do not
            have permission to access <code className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">{location.pathname}</code>.
          </p>
          <Link
            to={homeRoute}
            className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Your Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
