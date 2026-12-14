const PREFERENCE_KEY = 'jawaaf_support_notification_sound';

export const getSupportNotificationSoundEnabled = () => {
  try { return window.localStorage.getItem(PREFERENCE_KEY) === 'true'; } catch { return false; }
};

export const setSupportNotificationSoundEnabled = (enabled: boolean) => {
  try { window.localStorage.setItem(PREFERENCE_KEY, String(enabled)); } catch { /* Private browsing can block storage. */ }
};

export const playSupportNotificationSound = () => {
  if (!getSupportNotificationSoundEnabled() || typeof window === 'undefined') return;
  try {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    const context = new AudioContextConstructor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(740, context.currentTime);
    oscillator.frequency.setValueAtTime(988, context.currentTime + 0.11);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.28);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.3);
    oscillator.onended = () => { void context.close(); };
  } catch { /* Audio is optional and may be blocked by browser policy. */ }
};
