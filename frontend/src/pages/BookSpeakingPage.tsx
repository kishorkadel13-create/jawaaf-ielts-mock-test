import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Mail,
  Menu,
  Mic,
  Sparkles,
  UserCheck
} from 'lucide-react';
import StudentSidebar from '../components/StudentSidebar';
import MobileBottomNav from '../components/MobileBottomNav';
import NotificationBell from '../components/NotificationBell';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';

interface SpeakingBooking {
  id: string;
  booking_date: string;
  time_slot: string;
  is_demo: boolean;
  status: string;
  notes?: string | null;
  created_at: string;
}

const TIME_SLOTS = [
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM'
];

const toISODate = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function BookSpeakingPage() {
  const { profile } = useAuthStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [totalQuota, setTotalQuota] = useState(1);
  const [usedCount, setUsedCount] = useState(0);
  const [remainingCount, setRemainingCount] = useState(1);
  const [isLocked, setIsLocked] = useState(false);
  const [bookings, setBookings] = useState<SpeakingBooking[]>([]);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const defaultSelectableDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 1); // At least 1 day in advance
    if (d.getDay() === 6) {
      d.setDate(d.getDate() + 1);
    }
    return toISODate(d);
  }, [today]);

  const [calendarMonth, setCalendarMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string>(() => defaultSelectableDate);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [studentName, setStudentName] = useState(() => profile?.full_name || '');
  const [studentPhone, setStudentPhone] = useState(() => (profile as any)?.phone || '');
  const [studentEmail, setStudentEmail] = useState(() => profile?.email || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/speaking/status');
      setIsPremium(Boolean(data.isPremium));
      setTotalQuota(Number(data.totalQuota ?? 1));
      setUsedCount(Number(data.usedCount ?? 0));
      setRemainingCount(Number(data.remainingCount ?? 0));
      setIsLocked(Boolean(data.isLocked));
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (err) {
      console.error('Failed to load speaking status:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSlotsForDate = async (dateStr: string) => {
    try {
      setSlotsLoading(true);
      const { data } = await api.get(`/speaking/slots?date=${dateStr}`);
      setBookedSlots(Array.isArray(data.bookedSlots) ? data.bookedSlots : []);
    } catch (err) {
      console.error('Failed to load slots:', err);
      setBookedSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    setSelectedSlot(null);
    fetchSlotsForDate(selectedDate);
  }, [selectedDate]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date | null; iso: string | null; isDisabled: boolean; isSaturday: boolean }> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ date: null, iso: null, isDisabled: false, isSaturday: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      d.setHours(0, 0, 0, 0);
      const isSaturday = d.getDay() === 6;
      cells.push({
        date: d,
        iso: toISODate(d),
        isDisabled: d.getTime() <= today.getTime() || isSaturday,
        isSaturday
      });
    }
    return cells;
  }, [calendarMonth, today]);

  const handleBookSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || !selectedDate || !selectedSlot) return;

    try {
      setSubmitting(true);
      setFeedback(null);
      const { data } = await api.post('/speaking/book', {
        booking_date: selectedDate,
        time_slot: selectedSlot,
        student_name: studentName,
        student_phone: studentPhone,
        student_email: studentEmail,
        notes
      });

      setBookings(prev => [...prev, data.booking]);
      setUsedCount(data.usedCount);
      setRemainingCount(data.remainingCount);
      setIsLocked(data.isLocked);
      setBookedSlots(prev => [...prev, selectedSlot]);
      setSelectedSlot(null);
      setNotes('');
      setFeedback({
        type: 'success',
        message: `Booked for ${data.booking.booking_date} at ${data.booking.time_slot}. Confirmation email sent to you, our instructors, and front desk!`
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.error || 'Could not complete booking. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = totalQuota > 0 ? Math.round((remainingCount / totalQuota) * 100) : 0;

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F8FAFC] pb-24 font-sans lg:h-screen lg:overflow-hidden lg:pb-0" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <StudentSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <main className="min-w-0 flex-1 overflow-x-hidden lg:h-screen lg:overflow-y-auto">
        <header className="sticky top-0 z-30 flex min-h-[68px] items-center justify-between gap-3 border-b border-slate-100 bg-white px-4 py-3 shadow-sm sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 text-slate-500 hover:text-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div>
              <h1 className="text-[18px] font-black text-[#05162E] leading-tight">Book Online Speaking</h1>
              <p className="text-[12px] font-medium text-slate-500 hidden sm:block">
                Schedule your 1-on-1 live IELTS Speaking interview with our instructors
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <NotificationBell
              className="relative grid h-[28px] w-[28px] place-items-center text-slate-400 transition-colors hover:text-slate-600"
              iconClassName="h-[18px] w-[18px]"
              badgeClassName="absolute -right-1 -top-1 flex h-[14px] min-w-[14px] items-center justify-center rounded-full border border-white bg-red-500 px-1 text-[9px] font-bold text-white"
            />
            <div className="h-8 w-8 rounded-full bg-[#05162E] text-white flex items-center justify-center text-[13px] font-bold shadow-sm">
              {profile?.full_name?.charAt(0).toUpperCase() || 'S'}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6 xl:p-8">
          {/* Quota & Status Hero Banner */}
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#05162E] via-[#0E2B5C] to-[#1E3A6E] p-6 text-white shadow-xl sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#EE6055]/20 blur-3xl" />
            <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-sky-200">
                  <Mic className="h-3.5 w-3.5 text-[#EE6055]" />
                  <span>{isPremium ? 'Premium Speaking Package (5 Sessions)' : 'Free Demo Speaking (1 Session)'}</span>
                </div>
                <h2 className="text-[24px] sm:text-[30px] font-black tracking-tight leading-tight">
                  1-on-1 Live IELTS Speaking Mock
                </h2>
                <p className="max-w-xl text-[13px] sm:text-[14px] text-blue-100/85 leading-relaxed">
                  {isPremium
                    ? 'As a registered Premium student, your package includes 5 live online speaking interviews with instant band feedback.'
                    : 'Try 1 free demo online speaking session with our certified IELTS instructor. Upgrade to Premium for 5 full sessions.'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold text-blue-100">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-emerald-400" /> Certified Instructor
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                    <Mail className="h-3.5 w-3.5 text-sky-300" /> Instant Email Confirmation
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200/80">Available Quota</p>
                      <p className="mt-1 text-[28px] font-black leading-none text-white">
                        {loading ? '...' : remainingCount}{' '}
                        <span className="text-[14px] font-bold text-blue-200/80">/ {totalQuota} Remaining</span>
                      </p>
                    </div>
                    <span className={`rounded-xl px-3 py-1.5 text-[11px] font-black uppercase tracking-wider ${
                      isLocked ? 'bg-rose-500/25 text-rose-200 border border-rose-400/30' : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    }`}>
                      {isLocked ? 'Locked' : 'Active'}
                    </span>
                  </div>

                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isLocked ? 'bg-rose-400' : 'bg-gradient-to-r from-[#EE6055] to-emerald-400'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] font-semibold text-blue-200/80">
                    {usedCount} of {totalQuota} {totalQuota === 1 ? 'session' : 'sessions'} booked
                  </p>
                </div>
              </div>
            </div>
          </div>

          {feedback && (
            <div className={`rounded-2xl border p-4 text-[13px] font-semibold flex items-center gap-3 ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}>
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Main Booking Area or Locked State */}
          {isLocked ? (
            <div className="rounded-[24px] border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-[#EE6055]">
                <Lock className="h-8 w-8" />
              </div>
              <h3 className="text-[22px] font-black text-[#05162E]">Speaking Booking Locked</h3>
              <p className="mx-auto mt-2 max-w-md text-[14px] text-slate-500">
                {isPremium
                  ? 'You have used all 5 online speaking sessions included in your Premium package.'
                  : 'You have used your 1 free demo online speaking session. Upgrade to Premium to unlock 5 full speaking sessions!'}
              </p>
              {!isPremium && (
                <Link
                  to="/access-request"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#EE6055] px-6 py-3 text-[13px] font-black text-white shadow-md hover:bg-[#dc4e43]"
                >
                  <Sparkles className="h-4 w-4" /> Upgrade to Premium (5 Sessions)
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={handleBookSlot} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Calendar Card */}
              <div className="lg:col-span-6 rounded-[22px] border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-[#1E3A6E]" />
                    <h3 className="text-[16px] font-black text-[#05162E]">1. Select Date</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      aria-label="Previous month"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[120px] text-center text-[13px] font-black text-[#05162E]">
                      {calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      aria-label="Next month"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold uppercase text-slate-400 mb-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                    <div key={d} className="py-1">{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarDays.map((cell, idx) => {
                    if (!cell.date || !cell.iso) {
                      return <div key={`empty-${idx}`} className="h-10" />;
                    }
                    const isSelected = selectedDate === cell.iso;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={cell.isDisabled}
                        onClick={() => setSelectedDate(cell.iso!)}
                        title={cell.isSaturday ? 'Closed on Saturdays' : undefined}
                        className={`h-10 rounded-xl text-[13px] font-bold transition-all ${
                          cell.isDisabled
                            ? 'cursor-not-allowed text-slate-300'
                            : isSelected
                            ? 'bg-[#162C5B] text-white shadow-md'
                            : 'bg-slate-50 text-[#05162E] hover:bg-blue-50 hover:text-[#1E3A6E]'
                        }`}
                      >
                        {cell.date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Slots Card */}
              <div className="lg:col-span-6 rounded-[22px] border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-[#EE6055]" />
                      <h3 className="text-[16px] font-black text-[#05162E]">2. Select Time Slot</h3>
                    </div>
                    <span className="text-[12px] font-bold text-slate-500">{selectedDate}</span>
                  </div>

                  {slotsLoading ? (
                    <div className="py-10 text-center text-[13px] font-semibold text-slate-400">
                      Checking available slots...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {TIME_SLOTS.map(slot => {
                        const isTaken = bookedSlots.includes(slot);
                        const isActive = selectedSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isTaken}
                            onClick={() => setSelectedSlot(slot)}
                            className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-[13px] font-bold transition-all ${
                              isTaken
                                ? 'cursor-not-allowed border-rose-100 bg-rose-50/60 text-rose-400'
                                : isActive
                                ? 'border-[#EE6055] bg-[#EE6055] text-white shadow-md'
                                : 'border-slate-200 bg-white text-[#05162E] hover:border-[#1E3A6E] hover:bg-blue-50/50'
                            }`}
                          >
                            <span className={isTaken ? 'line-through' : ''}>{slot}</span>
                            {isTaken && (
                              <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-black uppercase text-rose-600">
                                Slot Packed
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={studentName}
                        onChange={e => setStudentName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number *</label>
                      <input
                        type="tel"
                        required
                        value={studentPhone}
                        onChange={e => setStudentPhone(e.target.value)}
                        placeholder="e.g. 98XXXXXXXX"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={studentEmail}
                        onChange={e => setStudentEmail(e.target.value)}
                        placeholder="your@email.com"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-[12px] font-bold text-slate-600 mb-1.5">
                      Optional Note (e.g. Target Band / Topic)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="e.g. Need help with Cue Card Part 2"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[13px] text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!selectedSlot || submitting}
                  className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#162C5B] py-3 text-[14px] font-black text-white shadow-md transition-all hover:bg-[#1E3A6E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Confirming Booking...' : selectedSlot ? `Confirm Speaking (${selectedSlot})` : 'Select a Time Slot'}
                </button>
              </div>
            </form>
          )}

          {/* Booked Sessions History */}
          <div className="rounded-[22px] border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
            <h3 className="text-[16px] font-black text-[#05162E] mb-4">Your Scheduled Speaking Sessions</h3>
            {bookings.length === 0 ? (
              <p className="text-[13px] text-slate-500">You haven't booked any online speaking sessions yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {bookings.map(b => (
                  <div key={b.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-black text-[#05162E]">{b.booking_date}</p>
                      <p className="text-[12px] font-bold text-[#1E3A6E]">{b.time_slot}</p>
                      {b.notes && <p className="mt-1 text-[11px] text-slate-500 truncate max-w-[180px]">{b.notes}</p>}
                    </div>
                    <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-700">
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}
