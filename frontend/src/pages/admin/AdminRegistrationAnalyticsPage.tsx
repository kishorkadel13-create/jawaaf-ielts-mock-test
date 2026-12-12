import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Clock3, Download, Menu, RefreshCw, Search, ShieldCheck, ShieldX, Users, UserRoundCheck, UserRoundPlus } from 'lucide-react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { api } from '../../services/api';

type DailyRegistration = {
  registration_date: string;
  total_registrations: number;
  approved: number;
  pending: number;
  rejected: number;
  premium_requests?: number;
  premium_requests_approved?: number;
  premium_requests_pending?: number;
  premium_requests_rejected?: number;
};

type RegistrationStudent = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  target_score: string | number | null;
  target_country: string | null;
  access_request_status: 'pending' | 'approved' | 'rejected' | null;
  registered_at: string;
  approval_status: 'approved' | 'pending' | 'rejected';
  current_package: string;
};

type Analytics = {
  today: number;
  yesterday: number;
  last_7_days: number;
  previous_7_days: number;
  last_30_days: number;
  previous_30_days: number;
  this_month: number;
  previous_month_equivalent: number;
  total_registered_students: number;
  premium_requests_total?: number;
  premium_requests_approved?: number;
  premium_requests_pending?: number;
  premium_requests_rejected?: number;
  daily: DailyRegistration[];
  timezone: string;
};

type RangePreset = 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'custom';

const timeZone = 'Asia/Kathmandu';
const getNepalDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value || '';
  return `${value('year')}-${value('month')}-${value('day')}`;
};
const shiftDate = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};
const displayDate = (date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(new Date(`${date}T12:00:00+05:45`));
const displayDateTime = (timestamp: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date(timestamp));
const escapeCsv = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const saveCsv = (name: string, rows: unknown[][]) => {
  const csv = rows.map(row => row.map(escapeCsv).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};

const getPresetRange = (preset: RangePreset, today: string) => {
  if (preset === 'today') return { start: today, end: today };
  if (preset === 'yesterday') {
    const yesterday = shiftDate(today, -1);
    return { start: yesterday, end: yesterday };
  }
  if (preset === 'last30') return { start: shiftDate(today, -29), end: today };
  if (preset === 'thisMonth') return { start: `${today.slice(0, 7)}-01`, end: today };
  if (preset === 'lastMonth') {
    const end = shiftDate(`${today.slice(0, 7)}-01`, -1);
    return { start: `${end.slice(0, 7)}-01`, end };
  }
  return { start: shiftDate(today, -6), end: today };
};

const changeLabel = (current: number, previous: number) => {
  if (previous === 0) return current === 0 ? 'No change from previous period' : 'New registrations this period';
  const delta = current - previous;
  if (delta === 0) return 'No change from previous period';
  const percent = Math.round((Math.abs(delta) / previous) * 100);
  return `${delta > 0 ? '↑' : '↓'} ${percent}% vs previous period`;
};

const SummaryCard = ({ title, value, comparison, icon: Icon, color }: {
  title: string;
  value: number | null;
  comparison?: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) => (
  <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-bold text-slate-500">{title}</p>
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
    </div>
    <p className="mt-3 text-3xl font-black tracking-tight text-[#061A36]">{value === null ? '—' : value.toLocaleString()}</p>
    {comparison && <p className="mt-1 text-xs font-semibold text-slate-500">{comparison}</p>}
  </div>
);

export default function AdminRegistrationAnalyticsPage() {
  const today = useMemo(() => getNepalDate(), []);
  const [preset, setPreset] = useState<RangePreset>('last7');
  const [range, setRange] = useState(() => getPresetRange('last7', getNepalDate()));
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [students, setStudents] = useState<RegistrationStudent[]>([]);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentSearch, setStudentSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [error, setError] = useState('');
  const [studentError, setStudentError] = useState('');
  const pageSize = 25;

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/registration-analytics', { params: { start: range.start, end: range.end } });
      setAnalytics(data);
      setError('');
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.message || 'Registration analytics could not be loaded.';
      setError(err?.diagnosticCode ? `${message} (API code: ${err.diagnosticCode})` : message);
    } finally {
      setLoading(false);
    }
  }, [range.start, range.end]);

  useEffect(() => { void loadAnalytics(); }, [loadAnalytics]);

  useEffect(() => {
    if (!selectedDate) return;
    const timer = window.setTimeout(async () => {
      setStudentsLoading(true);
      try {
        const { data } = await api.get(`/admin/registration-analytics/date/${selectedDate}`, {
          params: { search: studentSearch, page, pageSize },
        });
        setStudents(data?.students || []);
        setStudentTotal(data?.total || 0);
        setStudentError('');
      } catch (err: any) {
        setStudentError(err?.response?.data?.message || 'Student registrations could not be loaded.');
      } finally {
        setStudentsLoading(false);
      }
    }, studentSearch ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [selectedDate, studentSearch, page]);

  const setDatePreset = (nextPreset: RangePreset) => {
    setPreset(nextPreset);
    if (nextPreset !== 'custom') setRange(getPresetRange(nextPreset, today));
  };

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setStudentSearch('');
    setPage(1);
    window.setTimeout(() => document.getElementById('registration-date-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const changeRangeDate = (edge: 'start' | 'end', value: string) => {
    setPreset('custom');
    setRange(current => ({ ...current, [edge]: value }));
  };

  const exportSummary = () => {
    const rows: unknown[][] = [[
      'Registration Date (Nepal Time)', 'Total Registrations', 'Premium Requests', 'Requests Approved', 'Requests Pending', 'Requests Rejected', 'Not Requested',
    ]];
    (analytics?.daily || []).forEach(day => rows.push([
      displayDate(day.registration_date), day.total_registrations,
      day.premium_requests ?? '', day.premium_requests_approved ?? '', day.premium_requests_pending ?? '', day.premium_requests_rejected ?? '',
      day.premium_requests == null ? '' : Math.max(0, day.total_registrations - day.premium_requests),
    ]));
    saveCsv(`registration-summary-${range.start}-to-${range.end}.csv`, rows);
  };

  const exportStudents = async () => {
    setExporting(true);
    try {
      const rows: unknown[][] = [[
        'Student Name', 'Email', 'Phone', 'Target Score', 'Target Country', 'Premium Access Request', 'Registration Date (Nepal Time)', 'Registration Time (Nepal Time)', 'Approval Status', 'Current Package',
      ]];
      let exportPage = 1;
      let total = 0;
      do {
        const { data } = await api.get('/admin/registration-analytics/students', {
          params: {
            start: selectedDate || range.start,
            end: selectedDate || range.end,
            search: studentSearch,
            page: exportPage,
            pageSize: 100,
          },
        });
        total = data?.total || 0;
        (data?.students || []).forEach((student: RegistrationStudent) => {
          const registered = new Date(student.registered_at);
          rows.push([
            student.full_name,
            student.email,
            student.phone || '',
            student.target_score || '',
            student.target_country || '',
            student.access_request_status || 'Not requested',
            displayDate(getNepalDate(registered)),
            displayDateTime(student.registered_at),
            student.approval_status,
            student.current_package,
          ]);
        });
        exportPage += 1;
      } while ((exportPage - 1) * 100 < total);
      saveCsv(`student-registrations-${selectedDate || `${range.start}-to-${range.end}`}.csv`, rows);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not export student registrations.');
    } finally {
      setExporting(false);
    }
  };

  const chartData = useMemo(() => [...(analytics?.daily || [])].reverse(), [analytics?.daily]);
  const maxValue = Math.max(1, ...chartData.map(day => day.total_registrations));
  const previousMonthText = analytics?.previous_month_equivalent ?? 0;
  const notRequestedOverall = analytics && typeof analytics.premium_requests_total === 'number'
    ? Math.max(0, analytics.total_registered_students - analytics.premium_requests_total)
    : null;

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] font-sans text-[#111827]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <AdminSidebar activeTab="registration-analytics" isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-[86px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 py-3 shadow-sm backdrop-blur lg:px-10">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setIsSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open admin navigation"><Menu className="h-5 w-5" /></button>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#061A36] sm:text-2xl">Registration Analytics</h1>
              <p className="text-xs font-semibold text-slate-500">Student sign-ups by Nepal calendar date · Asia/Kathmandu</p>
            </div>
          </div>
          <button onClick={() => void loadAnalytics()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        <div className="space-y-6 p-4 sm:p-6 lg:p-8">
          {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-800">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SummaryCard title="Today's Registrations" value={analytics ? analytics.today : null} comparison={analytics ? changeLabel(analytics.today, analytics.yesterday) : undefined} icon={UserRoundPlus} color="bg-blue-50 text-[#294b77]" />
            <SummaryCard title="Yesterday's Registrations" value={analytics ? analytics.yesterday : null} icon={Users} color="bg-slate-100 text-slate-600" />
            <SummaryCard title="Last 7 Days" value={analytics ? analytics.last_7_days : null} comparison={analytics ? changeLabel(analytics.last_7_days, analytics.previous_7_days) : undefined} icon={BarChart3} color="bg-indigo-50 text-indigo-600" />
            <SummaryCard title="Last 30 Days" value={analytics ? analytics.last_30_days : null} comparison={analytics ? changeLabel(analytics.last_30_days, analytics.previous_30_days) : undefined} icon={BarChart3} color="bg-violet-50 text-violet-600" />
            <SummaryCard title="This Month" value={analytics ? analytics.this_month : null} comparison={analytics ? changeLabel(analytics.this_month, previousMonthText) : undefined} icon={UserRoundCheck} color="bg-emerald-50 text-emerald-600" />
            <SummaryCard title="Total Registered Students" value={analytics ? analytics.total_registered_students : null} icon={Users} color="bg-orange-50 text-orange-600" />
          </div>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-black text-[#061A36]">Premium Access Requests</h2>
              <p className="text-xs font-medium text-slate-500">All time · each student is counted once by their latest request status.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <SummaryCard title="Students Who Requested" value={analytics?.premium_requests_total ?? null} icon={UserRoundPlus} color="bg-blue-50 text-[#294b77]" />
              <SummaryCard title="Approved Requests" value={analytics?.premium_requests_approved ?? null} icon={ShieldCheck} color="bg-emerald-50 text-emerald-600" />
              <SummaryCard title="Pending Requests" value={analytics?.premium_requests_pending ?? null} icon={Clock3} color="bg-amber-50 text-amber-600" />
              <SummaryCard title="Rejected Requests" value={analytics?.premium_requests_rejected ?? null} icon={ShieldX} color="bg-rose-50 text-rose-600" />
              <SummaryCard title="Not Requested" value={notRequestedOverall} icon={Users} color="bg-slate-100 text-slate-600" />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-black text-[#061A36]"><BarChart3 className="h-5 w-5 text-[#294b77]" /> Daily registration trend</h2>
                <p className="mt-1 text-xs font-medium text-slate-500">Click any bar to view students registered that day.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Registration date range" value={preset} onChange={event => setDatePreset(event.target.value as RangePreset)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last7">Last 7 Days</option>
                  <option value="last30">Last 30 Days</option>
                  <option value="thisMonth">This Month</option>
                  <option value="lastMonth">Last Month</option>
                  <option value="custom">Custom Date Range</option>
                </select>
                {preset === 'custom' && <>
                  <input aria-label="Start date" type="date" value={range.start} max={range.end} onChange={event => changeRangeDate('start', event.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-sm" />
                  <span className="text-slate-400">to</span>
                  <input aria-label="End date" type="date" value={range.end} min={range.start} max={today} onChange={event => changeRangeDate('end', event.target.value)} className="rounded-lg border border-slate-200 px-2 py-2 text-sm" />
                </>}
                <button onClick={exportSummary} disabled={!analytics?.daily?.length} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50"><Download className="h-4 w-4" /> Summary CSV</button>
                <button onClick={() => void exportStudents()} disabled={exporting || !analytics?.daily?.length} className="inline-flex items-center gap-2 rounded-lg bg-[#294b77] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Download className="h-4 w-4" /> {exporting ? 'Exporting…' : 'Students CSV'}</button>
              </div>
            </div>

            {loading ? <div className="grid h-64 place-items-center text-sm font-semibold text-slate-400">Loading registration trend…</div> : chartData.length ? (
              <div className="mt-7 overflow-x-auto pb-2">
                <div className="flex min-w-[620px] gap-3">
                  <div className="flex h-64 w-9 shrink-0 flex-col justify-between pb-7 text-right text-[10px] font-semibold text-slate-400">
                    <span>{maxValue}</span><span>{Math.ceil(maxValue / 2)}</span><span>0</span>
                  </div>
                  {chartData.map(day => {
                    const selected = selectedDate === day.registration_date;
                    const barHeight = Math.max(day.total_registrations ? 8 : 2, (day.total_registrations / maxValue) * 190);
                    return (
                      <button key={day.registration_date} type="button" title={`${displayDate(day.registration_date)}: ${day.total_registrations} registrations`} onClick={() => selectDate(day.registration_date)} className="group flex h-64 min-w-[42px] flex-1 flex-col items-center justify-end gap-2 rounded-lg px-1 pb-0 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#294b77]">
                        <span className={`text-xs font-black ${selected ? 'text-[#294b77]' : 'text-slate-600'}`}>{day.total_registrations}</span>
                        <span className={`w-full max-w-10 rounded-t-md transition-colors ${selected ? 'bg-[#ef5f55]' : 'bg-[#294b77] group-hover:bg-[#ef5f55]'}`} style={{ height: `${barHeight}px` }} />
                        <span className="whitespace-nowrap text-[10px] font-semibold text-slate-500">{displayDate(day.registration_date, { day: 'numeric', month: 'short' })}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : <div className="grid h-64 place-items-center text-sm font-semibold text-slate-400">{error ? 'Registration data is unavailable until the API issue is fixed.' : loading ? 'Loading registrations…' : 'No registrations in this date range.'}</div>}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-black text-[#061A36]">Date-wise registrations</h2>
                <p className="text-xs font-medium text-slate-500">Premium request counts are grouped by the student's registration date and use their latest request status.</p>
              </div>
              <button onClick={() => void loadAnalytics()} className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 sm:self-auto"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr>
                  <th className="px-5 py-3 font-bold">Registration Date (Nepal)</th><th className="px-4 py-3 font-bold">Total</th><th className="px-4 py-3 font-bold">Premium Requested</th><th className="px-4 py-3 font-bold">Request Approved</th><th className="px-4 py-3 font-bold">Request Pending</th><th className="px-4 py-3 font-bold">Request Rejected</th><th className="px-4 py-3 font-bold">Not Requested</th><th className="px-5 py-3 text-right font-bold">Details</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(analytics?.daily || []).map(day => {
                    const notRequested = day.premium_requests == null ? null : Math.max(0, day.total_registrations - day.premium_requests);
                    return <tr key={day.registration_date} className={`cursor-pointer hover:bg-slate-50 ${selectedDate === day.registration_date ? 'bg-blue-50/60' : ''}`} onClick={() => selectDate(day.registration_date)}>
                      <td className="whitespace-nowrap px-5 py-3.5 font-bold text-slate-800">{displayDate(day.registration_date)}</td><td className="px-4 py-3.5 font-black text-[#294b77]">{day.total_registrations}</td><td className="px-4 py-3.5 font-black text-[#294b77]">{day.premium_requests ?? '—'}</td><td className="px-4 py-3.5 text-emerald-700">{day.premium_requests_approved ?? '—'}</td><td className="px-4 py-3.5 text-amber-700">{day.premium_requests_pending ?? '—'}</td><td className="px-4 py-3.5 text-rose-700">{day.premium_requests_rejected ?? '—'}</td><td className="px-4 py-3.5 font-semibold text-slate-600">{notRequested ?? '—'}</td><td className="px-5 py-3.5 text-right"><button onClick={event => { event.stopPropagation(); selectDate(day.registration_date); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#294b77] hover:border-[#294b77]">View Details</button></td>
                    </tr>;
                  })}
                  {!loading && !analytics?.daily?.length && <tr><td colSpan={8} className="px-5 py-12 text-center font-semibold text-slate-400">No dates found in this range.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {selectedDate && <section id="registration-date-details" className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-lg font-black text-[#061A36]">Registrations on {displayDate(selectedDate)}</h2>
                <p className="mt-1 text-sm font-semibold text-slate-500">Total Registrations: {studentTotal.toLocaleString()}</p>
              </div>
              <label className="relative block w-full lg:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={studentSearch} onChange={event => { setStudentSearch(event.target.value); setPage(1); }} placeholder="Search name, email, phone or student ID" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#294b77]" />
              </label>
            </div>
            {studentError && <p role="alert" className="p-5 text-sm font-semibold text-rose-700">{studentError}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1450px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">#</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Target Score</th><th className="px-4 py-3">Target Country</th><th className="px-4 py-3">Premium Access Request</th><th className="px-4 py-3">Registered (Nepal time)</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Package</th><th className="px-5 py-3 text-right">Profile</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {studentsLoading ? <tr><td colSpan={10} className="px-5 py-10 text-center font-semibold text-slate-400">Loading students…</td></tr> : students.map((student, index) => {
                    const managementPath = student.approval_status === 'approved' ? '/admin/students' : '/admin/registered-students';
                    const profileLink = `${managementPath}?studentId=${encodeURIComponent(student.id)}`;
                    const statusClass = student.approval_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : student.approval_status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';
                    const requestLabel = student.access_request_status || 'Not requested';
                    const requestClass = student.access_request_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : student.access_request_status === 'rejected' ? 'bg-rose-50 text-rose-700' : student.access_request_status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600';
                    return <tr key={student.id} className="hover:bg-slate-50"><td className="px-5 py-3.5 font-semibold text-slate-500">{(page - 1) * pageSize + index + 1}</td><td className="px-4 py-3.5"><p className="font-bold text-slate-800">{student.full_name}</p><a href={`mailto:${student.email}`} className="text-xs text-slate-500 hover:underline">{student.email}</a></td><td className="px-4 py-3.5 text-slate-600">{student.phone || '—'}</td><td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-700">{student.target_score ? `Band ${Number(student.target_score).toFixed(1)}` : '—'}</td><td className="px-4 py-3.5 text-slate-700">{student.target_country || '—'}</td><td className="px-4 py-3.5"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold capitalize ${requestClass}`}>{requestLabel}</span></td><td className="px-4 py-3.5 whitespace-nowrap text-slate-600">{displayDateTime(student.registered_at)}</td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusClass}`}>{student.approval_status}</span></td><td className="px-4 py-3.5 text-slate-600">{student.current_package}</td><td className="px-5 py-3.5 text-right"><Link to={profileLink} className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-[#294b77] hover:border-[#294b77]">View Student Profile</Link></td></tr>;
                  })}
                  {!studentsLoading && !studentError && !students.length && <tr><td colSpan={10} className="px-5 py-10 text-center font-semibold text-slate-400">No students match this date and search.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-sm">
              <p className="text-xs font-semibold text-slate-500">Page {page} of {Math.max(1, Math.ceil(studentTotal / pageSize))}</p>
              <div className="flex gap-2"><button disabled={page <= 1 || studentsLoading} onClick={() => setPage(value => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><button disabled={page >= Math.ceil(studentTotal / pageSize) || studentsLoading} onClick={() => setPage(value => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div>
            </div>
          </section>}
        </div>
      </main>
    </div>
  );
}
