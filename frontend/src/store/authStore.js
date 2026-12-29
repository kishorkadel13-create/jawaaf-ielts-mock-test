import { authEmailFailure, startEmailWait, clearEmailWait, emailWait } from '../utils/authEmail.ts';
import { create } from 'zustand';
import { supabase } from '../services/supabase.js';
import { authDemoPath, storedDemoIntent } from '../utils/demoIntent.ts';

let authSubscription = null;
let pendingLoginClaim = false;
let sessionRefreshPromise = null;

const requestLoginSessionApi = async (path, token, method = 'GET') => {
  const baseUrl = String(import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/auth/session${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}) },
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.message || 'Could not verify the active login session.');
    error.status = response.status;
    error.code = payload?.error;
    error.data = payload;
    throw error;
  }
  return payload;
};

const isLocalhostUrl = (url) => {
  try {
    const { hostname } = new URL(url);
    return ['localhost', '127.0.0.1', '::1'].includes(hostname);
  } catch {
    return false;
  }
};

const getAppUrl = () => {
  const configuredUrl = import.meta.env.VITE_APP_URL;
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  if (configuredUrl) {
    const normalizedUrl = configuredUrl.replace(/\/+$/, '');
    const shouldUseBrowserOrigin =
      import.meta.env.PROD &&
      browserOrigin &&
      !isLocalhostUrl(browserOrigin) &&
      isLocalhostUrl(normalizedUrl);

    return shouldUseBrowserOrigin ? browserOrigin : normalizedUrl;
  }

  if (browserOrigin) return browserOrigin;
  return 'http://localhost:5173';
};

const getAuthRedirectUrl = (path) => `${getAppUrl()}${path.startsWith('/') ? path : `/${path}`}`;

const clearAuthState = () => ({
  user: null,
  profile: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  hasInitialized: true,
  error: null
});

const normalizeProfileAccess = (profile) => {
  if (!profile) return profile;

  const premiumExpiry = profile.premium_access_expires_at ? new Date(profile.premium_access_expires_at) : null;
  const isExpired = premiumExpiry && premiumExpiry.getTime() <= Date.now();

  return {
    ...profile,
    has_full_access: Boolean(profile.has_full_access && !isExpired)
  };
};

export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  hasInitialized: false,
  error: null,
  pendingVerificationEmail: null,

  bindAuthListener: () => {
    if (authSubscription) return;

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        if (!session) return;
        if (event === 'SIGNED_IN' && pendingLoginClaim) return;
        set({
          user: session.user,
          token: session.access_token,
          isAuthenticated: true,
          hasInitialized: true,
          error: null
        });
        if (event === 'TOKEN_REFRESHED' && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('course-auth-refreshed'));
        }
      }

      if (event === 'SIGNED_OUT') {
        set({
          user: null,
          profile: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
          hasInitialized: true,
          error: null
        });
      }
    });

    authSubscription = data?.subscription || null;
  },

  isEmailVerified: () => {
    const user = get().user;
    return Boolean(user?.email_confirmed_at || user?.confirmed_at);
  },

  // Initialize session and set auth states
  initializeAuth: async (force = false) => {
    get().bindAuthListener();

    const current = get();
    if (!force && current.hasInitialized) {
      return;
    }

    try {
      set({ isLoading: true, error: null });
      
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session) {
        const { user, access_token } = session;

        try {
          await requestLoginSessionApi('', access_token, 'GET');
        } catch (sessionError) {
          if (sessionError.code === 'StudentLoginSessionInactive' || sessionError.code === 'StudentLoginSessionUnavailable') {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
            set({ ...clearAuthState(), error: sessionError.message });
            return;
          }
          throw sessionError;
        }
        
        // Fetch customized profile from db
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profileError) {
          console.warn('Profile retrieve warning:', profileError.message);
          await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
          set({ ...clearAuthState(), error: 'Could not verify your account profile.' });
          return;
        }

        set({
          user,
          profile: normalizeProfileAccess(profile),
          token: access_token,
          isAuthenticated: true,
          isLoading: false,
          hasInitialized: true
        });
      } else {
        set({ user: null, profile: null, token: null, isAuthenticated: false, isLoading: false, hasInitialized: true });
      }
    } catch (err) {
      console.error('initializeAuth Exception:', err);
      set({ error: err.message, isLoading: false, hasInitialized: true });
    }
  },

  ensureFreshSession: async (minValiditySeconds = 120) => {
    try {
      get().bindAuthListener();

      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session) return null;

      const expiresAtMs = Number(session.expires_at || 0) * 1000;
      const shouldRefresh = !expiresAtMs || expiresAtMs - Date.now() < minValiditySeconds * 1000;
      if (shouldRefresh && !sessionRefreshPromise) {
        sessionRefreshPromise = supabase.auth.refreshSession()
          .then(({ data, error }) => {
            if (error) throw error;
            return data.session;
          })
          .finally(() => { sessionRefreshPromise = null; });
      }
      const activeSession = shouldRefresh ? await sessionRefreshPromise : session;

      if (!activeSession?.access_token) return null;

      set({
        user: activeSession.user,
        token: activeSession.access_token,
        isAuthenticated: true,
        hasInitialized: true,
        error: null
      });

      return activeSession;
    } catch (err) {
      console.error('Session refresh failed:', err);
      set({ error: err.message || 'Session refresh failed' });
      return null;
    }
  },

  // Log in with Email and Password
  login: async (email, password) => {
    pendingLoginClaim = true;
    try {
      set({ isLoading: true, isAuthenticated: false, user: null, profile: null, token: null, error: null });
      
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      
      if (error) throw error;

      const { user, session } = data;
      const isVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

      try {
        await requestLoginSessionApi('/claim', session.access_token, 'POST');
      } catch (sessionError) {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
        set({ ...clearAuthState(), error: sessionError.message || 'Could not activate this login session.' });
        if (sessionError.code === 'StudentLoginSessionConflict') {
          return { success: false, error: sessionError.message, sessionConflict: sessionError.data?.existing_session || null };
        }
        return { success: false, error: sessionError.message || 'Could not activate this login session.' };
      }

      // Load corresponding custom database profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        await requestLoginSessionApi('', session.access_token, 'DELETE').catch(() => null);
        await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
        throw profileError || new Error('Could not verify your account profile.');
      }

      set({
        user,
        profile: normalizeProfileAccess(profile),
        token: session.access_token,
        isAuthenticated: true,
        isLoading: false,
        hasInitialized: true
      });
      return { success: true, profile, emailVerified: isVerified };
    } catch (err) {
      console.error('Login Store Error:', err.message || 'unknown');
      const message = err.message || 'Failed to login';
      const isUnverified = /email not confirmed|not confirmed/i.test(message);
      set({
        error: message,
        pendingVerificationEmail: isUnverified ? email : get().pendingVerificationEmail,
        isLoading: false
      });
      return { success: false, error: message, emailUnverified: isUnverified, email };
    } finally {
      pendingLoginClaim = false;
    }
  },

  // Register a new Student Account
  register: async (email, password, fullName, phone, interestedCountry, targetScore, admissionChoice = 'external', admissionClaim = null) => {
    const wait = emailWait(email, 'signup');
    if (wait) return { success: false, error: `Please wait ${wait} seconds before requesting another email.` };
    try {
      set({ isLoading: true, error: null });

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl(authDemoPath('/login?verified=1', storedDemoIntent())),
          data: {
            full_name: fullName,
            role: 'student',
            phone,
            interested_country: interestedCountry,
            target_score: targetScore,
            jawaaf_signup_choice: admissionChoice,
            jawaaf_admission_claim: admissionChoice === 'jawaaf' ? admissionClaim : null
          }
        }
      });

      if (error) throw error;

      // Keep the existing verification requirement even if auto-confirm is enabled.
      if (data.session) {
        await supabase.auth.signOut({ scope: 'local' });
      }
      startEmailWait(email);
      set({ ...clearAuthState(), pendingVerificationEmail: email });
      return { success: true, emailConfirmed: false, email };
    } catch (err) {
      const message = authEmailFailure('signup', err);
      if (err.status === 429) startEmailWait(email);
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  resendVerificationEmail: async (email) => {
    const wait = emailWait(email, 'signup');
    if (wait) return { success: false, error: `Please wait ${wait} seconds before requesting another email.` };
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: getAuthRedirectUrl(authDemoPath('/login?verified=1', storedDemoIntent()))
        }
      });

      if (error) throw error;

      startEmailWait(email, 'signup');
      set({ isLoading: false, pendingVerificationEmail: email });
      return { success: true };
    } catch (err) {
      if (err.status === 429) startEmailWait(email, 'signup');
      const message = authEmailFailure('resend', err);
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  verifySignupOtp: async (email, token) => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'signup'
      });

      if (error) throw error;

      if (data?.session) {
        await supabase.auth.signOut({ scope: 'local' });
      }

      clearEmailWait(email);
      set({
        ...clearAuthState(),
        pendingVerificationEmail: null
      });
      return { success: true };
    } catch (err) {
      const message = authEmailFailure('verify', err);
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  sendPasswordResetEmail: async (email) => {
    const wait = emailWait(email, 'reset');
    if (wait) return { success: false, error: `Please wait ${wait} seconds before requesting another email.` };
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getAuthRedirectUrl('/reset-password')
      });

      if (error) throw error;

      startEmailWait(email, 'reset');
      set({ isLoading: false });
      return { success: true };
    } catch (err) {
      if (err.status === 429) startEmailWait(email, 'reset');
      const message = authEmailFailure('reset', err);
      set({ error: message, isLoading: false });
      return { success: false, error: message };
    }
  },

  updatePassword: async (password) => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.auth.updateUser({ password });

      if (error) throw error;

      set({ isLoading: false });
      return { success: true };
    } catch (err) {
      console.error('Update Password Error:', err);
      set({ error: err.message, isLoading: false });
      return { success: false, error: err.message };
    }
  },

  updateProfileDetails: async ({ full_name }) => {
    try {
      const { profile } = get();
      if (!profile?.id) throw new Error('Profile not loaded');

      const cleanName = String(full_name || '').trim();
      if (cleanName.length < 2) throw new Error('Full name must be at least 2 characters');

      set({ isLoading: true, error: null });

      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: cleanName })
        .eq('id', profile.id)
        .select('*')
        .single();

      if (error) throw error;

      await supabase.auth.updateUser({
        data: { full_name: cleanName }
      });

      const normalizedProfile = normalizeProfileAccess(data);
      set({
        profile: normalizedProfile,
        isLoading: false
      });
      return { success: true, profile: normalizedProfile };
    } catch (err) {
      console.error('Update Profile Details Error:', err);
      set({ error: err.message, isLoading: false });
      return { success: false, error: err.message };
    }
  },

  // Log Out and clear session parameters
  logout: async () => {
    try {
      set({ isLoading: true });
      const { token } = get();
      if (token) await requestLoginSessionApi('', token, 'DELETE').catch((err) => {
        console.warn('Login session close failed:', err.code || 'request_failed');
      });
      await supabase.auth.signOut({ scope: 'local' });
      set({
        user: null,
        profile: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        hasInitialized: true,
        error: null,
        pendingVerificationEmail: null
      });
    } catch (err) {
      console.error('Logout Store Error:', err);
      set({ error: err.message, isLoading: false });
    }
  },

  // Admin access update profile helper
  updateProfileAccess: (hasAccess, premiumAccessExpiresAt = null) => {
    const { profile } = get();
    if (profile) {
      set({
        profile: normalizeProfileAccess({
          ...profile,
          has_full_access: hasAccess,
          premium_access_expires_at: premiumAccessExpiresAt
        })
      });
    }
  }
}));
