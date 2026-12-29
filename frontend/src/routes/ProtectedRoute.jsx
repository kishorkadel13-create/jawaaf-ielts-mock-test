import { useEffect } from 'react';
import { parseDemoIntent, authDemoPath } from '../utils/demoIntent';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

const getRoleHome = (role) => {
  if (role === 'admin' || role === 'super_admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  if (role === 'front_desk') return '/front-desk';
  return '/dashboard';
};

export default function ProtectedRoute({ children, adminOnly = false, roles = null }) {
  const { isAuthenticated, profile, user, isLoading, initializeAuth } = useAuthStore();
  const location = useLocation();

  // Try checking user session on mount
  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-academic-gradient flex flex-col items-center justify-center">
        <div className="relative w-16 h-16">
          <div className="absolute top-0 left-0 w-full h-full border-4 border-brand-500/20 rounded-full"></div>
          <div className="absolute top-0 left-0 w-full h-full border-4 border-t-brand-500 rounded-full animate-spin"></div>
        </div>
        <p className="mt-4 text-slate-400 font-sans tracking-wide animate-pulse">
          Securing session access...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const intent = location.pathname === '/courses' ? parseDemoIntent(new URLSearchParams(location.search).get('demo')) : null;
    return <Navigate to={authDemoPath('/login', intent)} replace />;
  }

  if (!(user?.email_confirmed_at || user?.confirmed_at)) {
    const intent = location.pathname === '/courses' ? parseDemoIntent(new URLSearchParams(location.search).get('demo')) : null;
    return (
      <Navigate
        to={authDemoPath('/verify-email', intent)}
        replace
        state={{ email: user?.email, from: location.pathname }}
      />
    );
  }

  if (adminOnly && !['admin', 'super_admin'].includes(profile?.role)) {
    console.warn('Unauthorized role access blocked. Redirecting to student portal.');
    return <Navigate to={getRoleHome(profile?.role)} replace />;
  }

  if (roles && !roles.includes(profile?.role) && !(profile?.role === 'super_admin' && roles.includes('admin'))) {
    console.warn('Unauthorized role access blocked. Redirecting to student portal.');
    return <Navigate to={getRoleHome(profile?.role)} replace />;
  }

  if (profile?.role === 'student') {
    const needsPhone = profile.phone_verification_required && !profile.phone_verified_at;
    if (needsPhone && location.pathname !== '/verify-phone') {
      return <Navigate to="/verify-phone" replace />;
    }
    if (!needsPhone && location.pathname === '/verify-phone') {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
