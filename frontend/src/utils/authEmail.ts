import { useEffect, useState } from 'react';

type Purpose = 'signup' | 'reset';
const memory = new Map<string, number>();
const keyFor = (email: string, purpose: Purpose) =>
  'jawaaf.cooldown.' + purpose + '.' + email.trim().toLowerCase();

export function emailWait(email: string, purpose: Purpose = 'signup') {
  if (!email) return 0;
  const key = keyFor(email, purpose);
  let until = memory.get(key) || 0;
  try { until ||= Number(sessionStorage.getItem(key)); } catch { /* private browsing */ }
  const remaining = Math.ceil((until - Date.now()) / 1000);
  if (remaining > 0 && remaining <= 60) return remaining;

  return 0;
}

export function clearEmailWait(email: string, purpose: Purpose = 'signup') {
  const key = keyFor(email, purpose);
  memory.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* memory only */ }
}

export function startEmailWait(email: string, purpose: Purpose = 'signup') {
  const key = keyFor(email, purpose);
  const until = Date.now() + 60_000;
  memory.set(key, until);
  try { sessionStorage.setItem(key, String(until)); } catch { /* memory only */ }
}

export function useEmailWait(email: string, purpose: Purpose = 'signup') {
  const seconds = emailWait(email, purpose);
  const [, refresh] = useState(0);
  const active = seconds > 0;
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => refresh(n => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return seconds;
}

export function authEmailFailure(step: 'signup' | 'resend' | 'verify' | 'reset',
  error: {status?: number; code?: string; message?: string}) {
  const limited = error.status === 429 || error.code === 'over_email_send_rate_limit';
  const reason = limited ? 'rate_limit' : error.code === 'otp_expired' ? 'invalid_or_expired'
    : error.status === 0 ? 'network' : 'request_failed';
  const layer = (window as Window & { dataLayer?: unknown[] }).dataLayer;
  if (Array.isArray(layer)) layer.push({ event: 'auth_email_failure', step, reason });
  if (limited) return 'Too many requests. Wait at least a minute before trying again.';
  if (error.code === 'user_already_exists' || error.code === 'email_exists')
    return 'If you already have an account, sign in or reset your password.';
  if (reason === 'network') return 'Check your connection and try again.';
  if (step === 'verify') return reason === 'invalid_or_expired'
    ? 'This code is invalid or expired. Enter the latest code or request a new one.'
    : 'Could not verify your code. Check the latest email and try again.';
  return error.message || 'Could not request the email. Please try again later.';
}
