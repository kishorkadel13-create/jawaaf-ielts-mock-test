// Only for UI refreshes. Exam timers and security heartbeats must run independently.
export function visiblePoll(refresh: () => void, interval: number) {
  const tick = () => { if (!document.hidden && navigator.onLine) refresh(); };
  const timer = window.setInterval(tick, interval);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('online', tick);
  };
}
