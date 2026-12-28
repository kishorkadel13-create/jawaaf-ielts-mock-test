import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, Volume2, VolumeX } from 'lucide-react';
import { api } from '../services/api';
import { supabase } from '../services/supabase';
import { useAuthStore } from '../store/authStore';
import { getSupportNotificationSoundEnabled, playSupportNotificationSound, setSupportNotificationSoundEnabled, unlockSupportNotificationAudio } from '../utils/supportNotificationSound';

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  read_at?: string | null;
  created_at: string;
};

type NotificationBellProps = {
  className?: string;
  iconClassName?: string;
  badgeClassName?: string;
  fallbackCount?: number;
};

const relativeTime = (value?: string) => {
  if (!value) return '';
  const created = new Date(value).getTime();
  if (!Number.isFinite(created)) return '';

  const seconds = Math.max(1, Math.floor((Date.now() - created) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function NotificationBell({
  className = 'relative grid h-11 w-11 place-items-center rounded-2xl text-[#294b77] transition-colors hover:bg-[#EFF4FB]',
  iconClassName = 'h-5 w-5',
  badgeClassName = 'absolute right-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#ef5f55] px-1 text-[10px] font-black text-white',
  fallbackCount = 0
}: NotificationBellProps) {
  const { profile, isAuthenticated } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(fallbackCount);
  const isInstructor = ['teacher', 'admin', 'super_admin'].includes(profile?.role || '');
  const [messageSoundEnabled, setMessageSoundEnabled] = useState(() => getSupportNotificationSoundEnabled('instructor', profile?.id));
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const queryClient = useQueryClient();
  const loadNotifications = useCallback(async (fresh = false) => {
    if (!isAuthenticated || !profile?.id) return;
    try {
      setLoading(true);
      const data = await queryClient.fetchQuery({
        queryKey: ['notifications', profile.id],
        staleTime: fresh ? 0 : 5_000,
        gcTime: 15_000,
        retry: false,
        queryFn: async () => (await api.get('/notifications', { params: { limit: 20 } })).data,
      });
      setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unread_count || 0));
    } catch (error) {
      console.warn('Failed to load notifications:', error);
      setUnreadCount(fallbackCount);
    } finally {
      setLoading(false);
    }
  }, [fallbackCount, isAuthenticated, profile?.id, queryClient]);

  useEffect(() => {
    if (!isAuthenticated || !profile?.id) return;
    void loadNotifications();
    const intervalId = window.setInterval(() => {
      if (!document.hidden) void loadNotifications();
    }, 60000);
    const channel = supabase.channel(`notification-bell-${profile.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, () => { void loadNotifications(true); })
      .subscribe(status => { if (status === 'SUBSCRIBED') void loadNotifications(); });
    return () => { window.clearInterval(intervalId); supabase.removeChannel(channel); };
  }, [loadNotifications, isAuthenticated, profile?.id]);

  useEffect(() => {
    if (!isInstructor || !profile?.id) return;
    setMessageSoundEnabled(getSupportNotificationSoundEnabled('instructor', profile.id));
    const syncPreference = (event: StorageEvent) => {
      if (event.key === `jawaaf_instructor_message_sound:${profile.id}`) {
        setMessageSoundEnabled(getSupportNotificationSoundEnabled('instructor', profile.id));
      }
    };
    window.addEventListener('storage', syncPreference);
    return () => window.removeEventListener('storage', syncPreference);
  }, [isInstructor, profile?.id]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOpen = () => {
    setOpen(current => !current);
    if (!open) {
      void loadNotifications(true);
    }
  };

  const markRead = async (notification: NotificationItem) => {
    if (notification.read_at) return;
    try {
      await api.patch(`/notifications/${notification.id}/read`);
      queryClient.removeQueries({ queryKey: ['notifications', profile?.id] });
      setNotifications(current => current.map(item => (
        item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
      )));
      setUnreadCount(count => Math.max(0, count - 1));
    } catch (error) {
      console.warn('Failed to mark notification read:', error);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      const readAt = new Date().toISOString();
      queryClient.removeQueries({ queryKey: ['notifications', profile?.id] });
      setNotifications(current => current.map(item => ({ ...item, read_at: item.read_at || readAt })));
      setUnreadCount(0);
    } catch (error) {
      console.warn('Failed to mark all notifications read:', error);
    }
  };

  const displayCount = unreadCount > 99 ? '99+' : String(unreadCount);
  const toggleMessageSound = () => {
    if (!profile?.id) return;
    const next = !messageSoundEnabled;
    setMessageSoundEnabled(next);
    setSupportNotificationSoundEnabled(next, 'instructor', profile.id);
    if (next) void unlockSupportNotificationAudio();
  };
  const testMessageSound = async () => {
    if (!profile?.id) return;
    if (!messageSoundEnabled) {
      setMessageSoundEnabled(true);
      setSupportNotificationSoundEnabled(true, 'instructor', profile.id);
    }
    await unlockSupportNotificationAudio();
    void playSupportNotificationSound('instructor', profile.id);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button type="button" onClick={toggleOpen} className={className} aria-label="Notifications">
        <Bell className={iconClassName} />
        {unreadCount > 0 && (
          <span className={badgeClassName}>{displayCount}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_48px_rgba(15,23,42,0.18)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-[14px] font-black text-[#061A36]">Notifications</h3>
              <p className="text-[11px] font-bold text-slate-400">{unreadCount} unread</p>
            </div>
            <button
              type="button"
              onClick={markAllRead}
              disabled={!unreadCount}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black text-[#294b77] hover:bg-[#EFF4FB] disabled:text-slate-300"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Read all
            </button>
          </div>

          {isInstructor && <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {messageSoundEnabled ? <Volume2 className="h-4 w-4 shrink-0 text-[#294b77]"/> : <VolumeX className="h-4 w-4 shrink-0 text-slate-400"/>}
                <span className="text-xs font-bold text-slate-700">Message notification sound</span>
              </div>
              <button type="button" onClick={toggleMessageSound} aria-pressed={messageSoundEnabled} className={`rounded-full px-3 py-1.5 text-[11px] font-black ${messageSoundEnabled?'bg-emerald-100 text-emerald-800':'bg-slate-200 text-slate-600'}`}>{messageSoundEnabled?'On':'Off'}</button>
            </div>
            <button type="button" onClick={testMessageSound} className="mt-2 text-xs font-bold text-[#294b77] hover:underline">Test notification sound</button>
          </div>}

          <div className="max-h-[420px] overflow-y-auto">
            {loading && !notifications.length ? (
              <div className="grid min-h-[140px] place-items-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : notifications.length ? (
              notifications.map(notification => {
                const content = (
                  <div className={`border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] ${notification.read_at ? 'bg-white' : 'bg-[#EFF4FB]/55'}`}>
                    <div className="flex items-start gap-3">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${notification.read_at ? 'bg-slate-200' : 'bg-[#ef5f55]'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-black leading-5 text-[#061A36]">{notification.title}</span>
                        <span className="mt-1 block text-[12px] font-semibold leading-5 text-slate-500">{notification.body}</span>
                        <span className="mt-1 block text-[11px] font-bold text-slate-400">{relativeTime(notification.created_at)}</span>
                      </span>
                    </div>
                  </div>
                );

                return notification.link ? (
                  <Link key={notification.id} to={notification.link} onClick={() => { markRead(notification); setOpen(false); }}>
                    {content}
                  </Link>
                ) : (
                  <button key={notification.id} type="button" onClick={() => markRead(notification)} className="block w-full">
                    {content}
                  </button>
                );
              })
            ) : (
              <div className="px-5 py-10 text-center">
                <Bell className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-[13px] font-bold text-slate-500">No notifications yet.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
