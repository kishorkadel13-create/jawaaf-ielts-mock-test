import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { ShieldAlert, KeyRound, Mail, ArrowRight, Monitor, CheckSquare, BarChart2, Eye, EyeOff } from 'lucide-react';
import JawaafLogo from '../components/JawaafLogo';
import { useAuthDemoIntent } from '../utils/useAuthDemoIntent';
import { authDemoPath, clearDemoIntent, demoCinemaPath } from '../utils/demoIntent';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login, isAuthenticated, profile, user, isLoading: authLoading } = useAuthStore();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sessionConflict, setSessionConflict] = useState<any>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const demoIntent = useAuthDemoIntent();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && profile && !isSubmitting) {
      if (!(user?.email_confirmed_at || user?.confirmed_at)) {
        navigate(authDemoPath('/verify-email', demoIntent), { state: { email: user?.email }, replace: true });
        return;
      }
      if (demoIntent && profile.role === 'student') {
        clearDemoIntent();
        navigate(demoCinemaPath(demoIntent), { replace: true });
        return;
      }
      if (profile.role === 'admin' || profile.role === 'super_admin') {
        navigate('/admin');
      } else if (profile.role === 'teacher') {
        navigate('/teacher');
      } else if (profile.role === 'front_desk') {
        navigate('/front-desk');
      } else {
        navigate('/dashboard');
      }
    }
  }, [isAuthenticated, profile, user, isSubmitting, navigate, demoIntent]);

  const onSubmit = async (data: LoginFormValues) => {
    setSubmitError(null);
    setSessionConflict(null);
    const result = await login(data.email, data.password);
    if (result.sessionConflict) {
      setSessionConflict(result.sessionConflict);
      return;
    }
    if (!result.success) {
      if (result.emailUnverified) {
        navigate(authDemoPath('/verify-email', demoIntent), { state: { email: data.email } });
        return;
      }
      setSubmitError(result.error || 'Failed to login');
    }
  };

  return (
    <div className="min-h-screen flex bg-white font-sans overflow-hidden" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      
      {/* ── LEFT PANEL (Branding/Graphics) ── */}
      <div className="hidden lg:flex lg:w-[45%] relative bg-[#F8FAFC] flex-col justify-center items-center overflow-hidden border-r border-slate-100">
        {/* Navy arc — top left */}
        <div className="absolute top-0 left-0 w-[400px] h-[400px] pointer-events-none z-0">
          <div className="absolute inset-0 bg-[#0B2558] rounded-br-[200px] opacity-90" />
        </div>
        
        {/* Coral blob — bottom right */}
        <div
          className="absolute pointer-events-none z-0 opacity-80"
          style={{
            bottom: '-50px',
            right: '-50px',
            width: '300px',
            height: '300px',
            background: '#EE6055',
            borderRadius: '40%',
            transform: 'rotate(-25deg)',
          }}
        />

        <div className="relative z-10 p-12 max-w-[500px]">
          <h2 className="text-[40px] font-black leading-[1.1] tracking-[-1.5px] text-[#05162E] mb-6">
            Master your <span className="text-[#1E3A6E]">IELTS</span><br />
            skills today.
          </h2>
          <p className="text-slate-500 text-[15px] leading-relaxed mb-10">
            Log in to access your dashboard, track your progress, and continue your journey towards achieving your target band score.
          </p>

          <div className="space-y-6">
            {[
              { icon: <Monitor className="h-5 w-5" />, title: 'Real CBT Environment', desc: 'Practice with the exact interface you will see on test day.' },
              { icon: <CheckSquare className="h-5 w-5" />, title: 'Instant Evaluation', desc: 'Get immediate scores and detailed feedback on your answers.' },
              { icon: <BarChart2 className="h-5 w-5" />, title: 'Performance Tracking', desc: 'Monitor your improvement over time with analytics.' },
            ].map((feature, idx) => (
              <div key={idx} className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#1E3A6E] shrink-0">
                  {feature.icon}
                </div>
                <div>
                  <h4 className="text-[14px] font-bold text-[#05162E]">{feature.title}</h4>
                  <p className="text-[13px] text-slate-500 mt-0.5 leading-relaxed">{feature.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL (Form) ── */}
      <div className="w-full lg:w-[55%] flex flex-col justify-center items-center p-6 sm:p-12 relative z-10 bg-white">
        
        <div className="w-full max-w-[420px]">
          {/* Logo */}
          <div className="mb-10 text-center lg:text-left">
            <Link to="/" className="inline-block mb-6">
              <JawaafLogo className="h-20 w-auto mx-auto lg:mx-0 relative left-[-25px]" />
            </Link>
            <h2 className="text-[28px] font-black text-[#05162E] tracking-tight">Welcome back</h2>
            <p className="text-slate-500 text-[14px] mt-1.5">Please enter your details to sign in.</p>
          </div>

          {submitError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-[13px] rounded-xl flex items-start gap-3 shadow-sm">
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-red-500" />
              <span className="leading-relaxed font-medium">{submitError}</span>
            </div>
          )}

          {sessionConflict && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
              <section role="dialog" aria-modal="true" aria-labelledby="student-session-conflict-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700"><ShieldAlert className="h-5 w-5" /></div>
                <h2 id="student-session-conflict-title" className="text-xl font-black text-[#05162E]">Account Already Logged In</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Your account is currently active on another device. Please log out from your previous device before signing in here.</p>
                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs font-semibold text-slate-600">
                  <p>Device: {sessionConflict.device_category || 'Unknown'} · {sessionConflict.browser_name || 'Unknown browser'}</p>
                  {sessionConflict.logged_in_at && <p className="mt-1">Signed in: {new Date(sessionConflict.logged_in_at).toLocaleString()}</p>}
                  {sessionConflict.last_active_at && <p className="mt-1">Last active: {new Date(sessionConflict.last_active_at).toLocaleString()}</p>}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <Link to="/contact" className="text-sm font-bold text-[#1E3A6E] hover:underline">Contact Support</Link>
                  <button type="button" onClick={() => setSessionConflict(null)} className="rounded-xl bg-[#1E3A6E] px-4 py-2.5 text-sm font-bold text-white">Try Again</button>
                </div>
              </section>
            </div>
          )}

          {searchParams.get('verified') === '1' && (
            <div className="mb-6 p-4 bg-green-50 border border-green-100 text-green-700 text-[13px] rounded-xl flex items-start gap-3 shadow-sm">
              <CheckSquare className="h-5 w-5 shrink-0 mt-0.5 text-green-600" />
              <span className="leading-relaxed font-medium">Your email has been verified. You can now sign in normally.</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-[13px] font-bold text-[#05162E] mb-2">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <Mail className="h-5 w-5" />
                </span>
                <input
                  type="email"
                  placeholder="name@example.com"
                  className={`w-full pl-11 pr-4 py-3.5 bg-white border ${errors.email ? 'border-red-300 ring-4 ring-red-50' : 'border-slate-200 focus:border-[#1E3A6E] focus:ring-4 focus:ring-[#1E3A6E]/10'} rounded-xl text-[14px] text-[#05162E] placeholder-slate-400 outline-none transition-all duration-200`}
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="mt-2 text-[12px] font-medium text-red-500 flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-[13px] font-bold text-[#05162E]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[12px] font-bold text-[#1E3A6E] hover:text-[#EE6055] transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <KeyRound className="h-5 w-5" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className={`w-full pl-11 pr-12 py-3.5 bg-white border ${errors.password ? 'border-red-300 ring-4 ring-red-50' : 'border-slate-200 focus:border-[#1E3A6E] focus:ring-4 focus:ring-[#1E3A6E]/10'} rounded-xl text-[14px] text-[#05162E] placeholder-slate-400 outline-none transition-all duration-200`}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-[#1E3A6E] focus:outline-none focus:text-[#1E3A6E]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-2 text-[12px] font-medium text-red-500 flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || authLoading}
              className="w-full mt-2 py-3.5 bg-[#1E3A6E] hover:bg-[#162d57] disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-[14px] rounded-xl transition-all duration-200 shadow-[0_8px_24px_rgba(30,58,110,0.25)] flex items-center justify-center gap-2 group"
            >
              {(isSubmitting || authLoading) ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-300 border-t-white rounded-full animate-spin"></div>
                  Signing in...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Redirect prompt */}
          <p className="text-center mt-8 text-[14px] text-slate-500 font-medium">
            Don't have an account?{' '}
            <Link to={authDemoPath("/register", demoIntent)} className="text-[#EE6055] hover:text-[#d45248] font-bold transition-colors">
              Sign up for free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
