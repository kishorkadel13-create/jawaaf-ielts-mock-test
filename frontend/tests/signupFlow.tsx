import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Register from '../src/pages/RegisterPage';
import Verify from '../src/pages/VerifyEmailPage';
import Login from '../src/pages/LoginPage';
import Forgot from '../src/pages/ForgotPasswordPage';
import { useAuthStore } from '../src/store/authStore';
import { supabase } from '../src/services/supabase';

const mock = { signups: 0, resends: 0, attempts: [] as string[], resets: 0, claims: 0, exits: 0, mode: '', role: 'student' };
Object.assign(window, { mock, dataLayer: [] });
const user = { id: 'mock-id', email_confirmed_at: '2026-01-01' };
const ok = { data: { user, session: { access_token: 'mock-access' } }, error: null };
const limited = { error: { status: 429, code: 'over_email_send_rate_limit' } };
Object.assign(supabase.auth, {
  signUp: async () => {
    mock.signups++;
    await new Promise(resolve => setTimeout(resolve, 100));
    return mock.mode === 'limit' ? limited : { data: { session: null }, error: null };
  },
  resend: async () => { mock.resends++; return mock.mode === 'limit' ? limited : { error: null }; },
  verifyOtp: async ({token, type, email}) => {
    if (type !== 'signup' || email !== 'test@example.invalid') throw Error('unexpected verification payload');
    mock.attempts.push(token);
    return token === '12345678' ? ok : {error:{code:'otp_expired',status:403}};
  },
  signInWithPassword: async () => mock.mode === 'pending' ? { error: {message:'Email not confirmed'} }
    : mock.mode === 'bad' ? { error: {message:'Invalid login credentials'} } : ok,
  signOut: async () => { mock.exits++; return { error: null }; },
  resetPasswordForEmail: async () => { mock.resets++; return {error:null}; }
});
Object.assign(supabase, {from: () => ({select:()=>({eq:()=>({single:async()=>({data:{role:mock.role}})})})})});
window.fetch = async (url, opts) => {
  if (!String(url).endsWith('/auth/session/claim') || opts?.method !== 'POST') throw Error('Unexpected fetch');
  mock.claims++;
  return mock.mode === 'conflict'
    ? Response.json({error:'StudentLoginSessionConflict',message:'Session conflict',existing_session:{device:'Test'}},{status:409})
    : Response.json({});
};
useAuthStore.setState({isLoading:false,hasInitialized:true});
createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={[location.search.slice(1) || '/register']}>
    <Routes>
      <Route path="/register" element={<Register/>}/>
      <Route path="/verify-email" element={<Verify/>}/>
      <Route path="/login" element={<Login/>}/>
      <Route path="/forgot-password" element={<Forgot/>}/>
      {['dashboard','teacher','admin'].map(path=><Route key={path} path={'/'+path} element={<div id="destination">{path}</div>}/>)}
    </Routes>
  </MemoryRouter>
);
