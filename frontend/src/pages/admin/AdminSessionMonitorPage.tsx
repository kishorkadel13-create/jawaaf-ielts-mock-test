import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LogOut, Monitor, ShieldCheck } from 'lucide-react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { api } from '../../services/api';

const StudentLoginSessionsPanel = () => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    try {
      const { data } = await api.get('/admin/student-login-sessions');
      setSessions(data || []);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Student login sessions could not be loaded.');
    }
  };

  useEffect(() => { void load(); }, []);

  const forceLogout = async (session: any) => {
    const studentName = session.profiles?.full_name || 'this student';
    if (!window.confirm(`Force logout ${studentName} from this active session?`)) return;
    setBusyId(session.id);
    try {
      await api.delete(`/admin/student-login-sessions/${session.id}`);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not revoke the student session.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] font-black"><LogOut className="h-5 w-5 text-[#294b77]" /> Student login sessions</h2>
          <p className="text-[12px] font-semibold text-slate-400">Students can use one login session at a time. Admin and staff logins are exempt.</p>
        </div>
        <button onClick={() => void load()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Refresh</button>
      </div>
      {error ? <p role="status" className="p-5 text-sm font-semibold text-amber-700">{error}</p> : sessions.length ? (
        <div className="divide-y divide-slate-100">
          {sessions.map(session => (
            <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-black">{session.profiles?.full_name || 'Student'} <span className="font-semibold text-slate-500">· {session.profiles?.email ? session.profiles.email.replace(/^(.).+(@.*)$/, '$1••••$2') : session.user_id.slice(0, 8)}</span></p>
                <p className="text-xs font-semibold text-slate-500">{session.device_category} · {session.browser_name} · {session.status} · Login {new Date(session.logged_in_at).toLocaleString()} · Last active {new Date(session.last_active_at).toLocaleString()}</p>
              </div>
              {session.status === 'active' && <button disabled={busyId === session.id} onClick={() => void forceLogout(session)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-black text-red-700 disabled:opacity-50">{busyId === session.id ? 'Revoking…' : 'Force Logout'}</button>}
            </div>
          ))}
        </div>
      ) : <p className="p-5 text-sm font-semibold text-slate-500">No recent student login sessions.</p>}
    </section>
  );
};

const PlaybackSessionsPanel = () => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [securityEventsError, setSecurityEventsError] = useState('');

  const load = async () => {
    const [sessionResult, eventResult] = await Promise.allSettled([
      api.get('/admin/course-playback-sessions'),
      api.get('/admin/course-playback-security-events'),
    ]);
    if (sessionResult.status === 'fulfilled') {
      setSessions(sessionResult.value.data || []);
      setError('');
    } else {
      setError((sessionResult.reason as any)?.response?.data?.message || 'Playback session list is unavailable.');
    }
    if (eventResult.status === 'fulfilled') {
      setSecurityEvents(eventResult.value.data || []);
      setSecurityEventsError('');
    } else {
      setSecurityEventsError((eventResult.reason as any)?.response?.data?.message || 'Security event history is unavailable.');
    }
  };

  useEffect(() => { void load(); }, []);

  const revoke = async (sessionId: string) => {
    try {
      await api.delete(`/admin/course-playback-sessions/${sessionId}`);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not revoke the playback session.');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] font-black"><Monitor className="h-5 w-5 text-[#294b77]" /> Course playback sessions</h2>
          <p className="text-[12px] font-semibold text-slate-400">Recent course video sessions with active, expired or revoked status.</p>
        </div>
        <button onClick={() => void load()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Refresh</button>
      </div>
      {error ? <p role="status" className="p-5 text-sm font-semibold text-amber-700">{error}</p> : sessions.length ? (
        <div className="divide-y divide-slate-100">
          {sessions.map(session => (
            <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-black">{session.profiles?.full_name || 'Student'} <span className="font-semibold text-slate-500">· {session.profiles?.email ? session.profiles.email.replace(/^(.).+(@.*)$/, '$1••••$2') : session.user_id.slice(0, 8)}</span></p>
                <p className="text-xs font-semibold text-slate-500">{session.course_lessons?.title || 'Lesson'} · {session.status || 'active'} · Started {new Date(session.created_at).toLocaleString()} · Last activity {new Date(session.last_heartbeat_at).toLocaleString()} · Expires {new Date(session.expires_at).toLocaleString()}</p>
              </div>
              {session.status === 'active' && <button onClick={() => void revoke(session.id)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-black text-red-700">Revoke session</button>}
            </div>
          ))}
        </div>
      ) : <p className="p-5 text-sm font-semibold text-slate-500">No recent playback sessions.</p>}
      <div className="border-t border-slate-100 p-5">
        <h3 className="text-sm font-black text-slate-800">Playback security events · last 30 days</h3>
        <p className="mt-1 text-xs font-semibold text-slate-400">Repeated failed requests and playback authorization limits. IPs are stored as keyed hashes.</p>
        {securityEventsError ? <p role="status" className="mt-3 text-sm font-semibold text-amber-700">{securityEventsError}</p> : securityEvents.length ? (
          <div className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100">
            {securityEvents.map(event => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-700">{event.event.replaceAll('_', ' ')} · {event.profiles?.full_name || (event.user_id ? `Account ${event.user_id.slice(0, 8)}` : 'Unauthenticated request')}</p>
                  <p className="text-[11px] font-semibold text-slate-500">{event.course_lessons?.title || (event.lesson_id ? `Lesson ${event.lesson_id.slice(0, 8)}` : 'Unknown lesson')} · {new Date(event.occurred_at).toLocaleString()}</p>
                </div>
                {event.ip_hash && <span title="Keyed IP fingerprint" className="rounded bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500">IP {event.ip_hash.slice(0, 10)}</span>}
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-xs font-semibold text-slate-500">No recorded playback security events.</p>}
      </div>
    </section>
  );
};

export default function AdminSessionMonitorPage() {
  return (
    <div className="flex min-h-screen bg-[#F8FAFC] font-sans text-[#111827]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <AdminSidebar activeTab="sessions" />
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[86px] items-center justify-between border-b border-slate-200 bg-white/95 px-5 shadow-sm backdrop-blur lg:px-10">
          <div className="flex items-center gap-4">
            <Link to="/admin" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Back to admin dashboard"><ArrowLeft className="h-5 w-5" /></Link>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#061A36] sm:text-2xl">Session Monitor</h1>
              <p className="text-xs font-semibold text-slate-500">Student sign-ins and recorded course video activity</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full bg-[#ef5f55] px-3 py-1.5 text-xs font-bold text-white shadow-sm md:flex"><ShieldCheck className="h-4 w-4" /><span>Active Console</span></div>
        </header>
        <div className="space-y-5 p-4 sm:p-6 lg:p-8">
          <StudentLoginSessionsPanel />
          <PlaybackSessionsPanel />
        </div>
      </main>
    </div>
  );
}
