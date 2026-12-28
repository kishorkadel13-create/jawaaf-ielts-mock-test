type SoundAudience = 'student' | 'instructor';

const STUDENT_PREFERENCE_KEY = 'jawaaf_support_notification_sound';
const instructorPreferenceKey = (userId: string) => `jawaaf_instructor_message_sound:${userId}`;

let audioContext: AudioContext | null = null;
let notificationBuffer: AudioBuffer | null = null;
let bufferRequest: Promise<AudioBuffer | null> | null = null;

const getContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;
  audioContext ??= new AudioContextConstructor();
  return audioContext;
};

const loadNotificationBuffer = async (context: AudioContext): Promise<AudioBuffer | null> => {
  if (notificationBuffer) return notificationBuffer;
  if (!bufferRequest) {
    bufferRequest = fetch('/sounds/instructor-message-bell.wav')
      .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error('Notification sound unavailable')))
      .then(data => context.decodeAudioData(data))
      .then(buffer => (notificationBuffer = buffer))
      .catch(() => null)
      .finally(() => { bufferRequest = null; });
  }
  return bufferRequest;
};

const preferenceKey = (audience: SoundAudience, userId?: string) =>
  audience === 'student' ? STUDENT_PREFERENCE_KEY : instructorPreferenceKey(userId || 'unknown');

export const getSupportNotificationSoundEnabled = (audience: SoundAudience = 'student', userId?: string) => {
  try {
    const stored = window.localStorage.getItem(preferenceKey(audience, userId));
    return stored === null ? true : stored === 'true';
  } catch { return true; }
};

export const setSupportNotificationSoundEnabled = (enabled: boolean, audience: SoundAudience = 'student', userId?: string) => {
  try { window.localStorage.setItem(preferenceKey(audience, userId), String(enabled)); } catch { /* Private browsing can block storage. */ }
};

/** Resume audio in the same user gesture that enables or tests instructor sounds. */
export const unlockSupportNotificationAudio = async (): Promise<boolean> => {
  try {
    const context = getContext();
    if (!context) return false;
    if (context.state !== 'running') await context.resume();
    // Unlock on interaction, fetch the bell only when a message arrives.
    return context.state === 'running';
  } catch { return false; }
};

export const playSupportNotificationSound = async (audience: SoundAudience = 'student', userId?: string): Promise<boolean> => {
  if (!getSupportNotificationSoundEnabled(audience, userId)) return false;
  try {
    const context = audioContext;
    if (!context) return false;
    if (context.state === 'suspended') await context.resume();
    if (context.state !== 'running') return false;
    const buffer = await loadNotificationBuffer(context);
    if (!buffer || context.state !== 'running') return false;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.72;
    source.connect(gain);
    gain.connect(context.destination);
    source.start();
    return true;
  } catch { return false; }
};

/** Only one tab plays a particular instructor message when Web Locks are available. */
export const playInstructorMessageNotificationOnce = async (messageId: string, instructorId: string): Promise<boolean> => {
  if (!getSupportNotificationSoundEnabled('instructor', instructorId)) return false;
  const key = `jawaaf_instructor_sound_seen:${instructorId}:${messageId}`;
  const cooldownKey = `jawaaf_instructor_sound_last_at:${instructorId}`;
  const playIfUnclaimed = async () => {
    try {
      const previous = Number(window.localStorage.getItem(key) || 0);
      if (previous && Date.now() - previous < 60_000) return false;
      const lastPlayed = Number(window.localStorage.getItem(cooldownKey) || 0);
      if (lastPlayed && Date.now() - lastPlayed < 4500) return false;
    } catch { /* The Web Lock still coordinates tabs when storage is disabled. */ }
    const played = await playSupportNotificationSound('instructor', instructorId);
    if (played) {
      try {
        const now = String(Date.now());
        window.localStorage.setItem(key, now);
        window.localStorage.setItem(cooldownKey, now);
      } catch { /* Audio remains functional when storage is disabled. */ }
    }
    return played;
  };

  try {
    const locks = (navigator as Navigator & { locks?: LockManager }).locks;
    if (locks) {
      return await locks.request(`jawaaf-instructor-message:${instructorId}`, { ifAvailable: true }, lock =>
        lock ? playIfUnclaimed() : Promise.resolve(false));
    }
  } catch { /* Fall back to the local storage claim where Web Locks are unavailable. */ }
  return playIfUnclaimed();
};

/** Play one student Hooty sound per incoming-message burst, across open tabs. */
export const playStudentMessageNotificationOnce = async (messageId: string, studentId: string): Promise<boolean> => {
  if (!getSupportNotificationSoundEnabled('student')) return false;
  const seenKey = `jawaaf_student_sound_seen:${studentId}:${messageId}`;
  const cooldownKey = `jawaaf_student_sound_last_at:${studentId}`;
  const playIfUnclaimed = async () => {
    try {
      const previous = Number(window.localStorage.getItem(seenKey) || 0);
      if (previous && Date.now() - previous < 60_000) return false;
      const lastPlayed = Number(window.localStorage.getItem(cooldownKey) || 0);
      if (lastPlayed && Date.now() - lastPlayed < 3000) return false;
      // Claim before awaiting playback so tabs without Web Locks cannot both play.
      window.localStorage.setItem(seenKey, String(Date.now()));
      window.localStorage.setItem(cooldownKey, String(Date.now()));
    } catch { /* Web Locks still coordinate supported browsers. */ }
    return playSupportNotificationSound('student');
  };

  try {
    const locks = (navigator as Navigator & { locks?: LockManager }).locks;
    if (locks) {
      return await locks.request(`jawaaf-student-message:${studentId}`, { ifAvailable: true }, lock =>
        lock ? playIfUnclaimed() : Promise.resolve(false));
    }
  } catch { /* Fall back to the local-storage claim where Web Locks are unavailable. */ }
  return playIfUnclaimed();
};
