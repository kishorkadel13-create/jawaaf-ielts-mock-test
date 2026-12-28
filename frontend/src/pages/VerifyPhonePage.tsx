import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, ShieldCheck } from 'lucide-react';
import JawaafLogo from '../components/JawaafLogo';
import { useAuthStore } from '../store/authStore';
import { api } from '../services/api';

export default function VerifyPhonePage() {
  const navigate = useNavigate();
  const { profile, user, logout } = useAuthStore();
  const [phone, setPhone] = useState(String(profile?.phone || user?.user_metadata?.phone || ''));
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [nextSendAt, setNextSendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!nextSendAt) return;
    const timer = window.setInterval(() => setSecondsLeft(Math.max(0, Math.ceil((nextSendAt - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [nextSendAt]);

  const sendCode = async () => {
    setError('');
    setMessage('');
    if (!/^9\d{9}$/.test(phone.trim())) {
      setError('Enter a valid 10-digit Nepali mobile number.');
      return;
    }
    if (Date.now() < nextSendAt) return;
    setBusy(true);
    try {
      await api.post('/phone-verification/send', { phone: phone.trim() });
      setSentTo(phone.trim());
      setCode('');
      setMessage('Code requested. Check your SMS. It expires in 5 minutes.');
      const until = Date.now() + 60_000;
      setNextSendAt(until);
      setSecondsLeft(60);
    } catch (err: any) {
      setError(err?.message || 'Could not send code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    setError('');
    setMessage('');
    const normalized = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      setError('Enter the 6-character code from SMS.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/phone-verification/verify', { code: normalized });
      const currentProfile = useAuthStore.getState().profile;
      if (currentProfile) useAuthStore.setState({
        profile: { ...currentProfile, phone: sentTo || currentProfile.phone, phone_verified_at: new Date().toISOString() }
      });
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Could not verify code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-[100svh] items-center justify-center bg-[#F4F7FB] px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-9">
        <JawaafLogo className="mx-auto mb-5 h-16 w-auto" />
        <div className="mb-5 flex justify-center text-[#1E3A6E]"><ShieldCheck size={40} /></div>
        <h1 className="text-center text-2xl font-bold text-[#1E3A6E]">Verify your mobile number</h1>
        <p className="mt-2 text-center text-sm text-slate-600">We will send a code to the number you provide. You can correct it here.</p>

        <label htmlFor="mobile-phone" className="mt-7 block text-sm font-semibold text-slate-800">Mobile number</label>
        <div className="relative mt-2">
          <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
          <input id="mobile-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10}
            value={phone} onChange={event => { setPhone(event.target.value.replace(/\D/g, '').slice(0, 10)); setSentTo(''); setCode(''); }}
            className="min-h-12 w-full rounded-xl border border-slate-300 pl-11 pr-4 text-base outline-none focus:border-[#1E3A6E]" placeholder="98XXXXXXXX" />
        </div>
        <button type="button" disabled={busy || secondsLeft > 0} onClick={sendCode}
          className="mt-4 min-h-12 w-full rounded-xl bg-[#1E3A6E] px-5 font-semibold text-white disabled:opacity-50">
          {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : sentTo ? 'Resend code' : 'Send code'}
        </button>

        {(
          <>
            <label htmlFor="mobile-code" className="mt-7 block text-sm font-semibold text-slate-800">SMS code</label>
            <input id="mobile-code" type="text" inputMode="text" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={event => setCode(event.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6))}
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 text-center text-xl font-bold tracking-[0.3em] uppercase outline-none focus:border-[#1E3A6E]" placeholder="ABC123" />
            <button type="button" disabled={busy} onClick={verifyCode}
              className="mt-4 min-h-12 w-full rounded-xl bg-[#F59E24] px-5 font-semibold text-[#1E3A6E] disabled:opacity-50">Verify and continue</button>
          </>
        )}
        {message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        <button type="button" onClick={async () => { await logout(); navigate('/login', { replace: true }); }}
          className="mt-6 min-h-11 w-full text-sm font-medium text-slate-500 underline">Sign out</button>
      </section>
    </main>
  );
}
