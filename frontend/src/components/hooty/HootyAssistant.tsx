import { lazy, Suspense, useCallback, useEffect, useRef, useState, type AnimationEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useExamStore } from '../../store/examStore';
import { api } from '../../services/api';
import { supabase } from '../../services/supabase';
import './HootyAssistant.css';

const HootyPanel = lazy(() => import('./HootyPanel'));
const MASCOT_URL = '/images/mascot/hooty-chatbot.png';
const INTRO_COMPLETED_KEY = 'jawaaf_hooty_intro_completed';
const INTRO_INVITATION = 'Need help? 👋';
const ASSEMBLY_LAYER_PATHS = [
  ['body', '/images/mascot/hooty/body.png'],
  ['head', '/images/mascot/hooty/head.png'],
  ['left-wing', '/images/mascot/hooty/left-wing.png'],
  ['right-wing', '/images/mascot/hooty/right-wing.png'],
  ['feet', '/images/mascot/hooty/feet.png'],
  ['glasses', '/images/mascot/hooty/glasses.png'],
  ['graduation-cap', '/images/mascot/hooty/graduation-cap.png']
] as const;
type AnimationState = 'preloading' | 'assembling' | 'idle' | 'attention' | 'wiggle' | 'somersault' | 'hover' | 'clicked' | 'chat-open' | 'notification';

const sessionKeyExists = (key: string) => {
  try { return sessionStorage.getItem(key) === '1'; } catch { return false; }
};
const markSessionKey = (key: string) => {
  try { sessionStorage.setItem(key, '1'); } catch { /* Session storage can be disabled. */ }
};

export default function HootyAssistant() {
  const { pathname } = useLocation();
  const { profile, isAuthenticated } = useAuthStore();
  const isExamActive = useExamStore(state => state.isActive && !state.isFinished);
  const [panelMounted, setPanelMounted] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const motionInitiallyReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const introWasCompleted = sessionKeyExists(INTRO_COMPLETED_KEY);
  if (motionInitiallyReduced && !introWasCompleted) markSessionKey(INTRO_COMPLETED_KEY);
  const introInitiallyComplete = introWasCompleted || motionInitiallyReduced;
  const [introComplete, setIntroComplete] = useState(introInitiallyComplete);
  const [assemblyLayersReady, setAssemblyLayersReady] = useState(false);
  const [animation, setAnimation] = useState<AnimationState>(introInitiallyComplete ? 'idle' : 'preloading');
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  const [bubble, setBubble] = useState<string | null>(motionInitiallyReduced && !introWasCompleted ? INTRO_INVITATION : null);
  const [bubbleLeaving, setBubbleLeaving] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(motionInitiallyReduced);
  const [movementPaused, setMovementPaused] = useState(false);
  const lastAttentionRef = useRef<AnimationState | null>(null);
  const seenNotificationIds = useRef(new Set<string>());
  const panelTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const bubbleExitTimerRef = useRef<number | null>(null);
  const animationTimerRef = useRef<number | null>(null);
  const hiddenRoute = /^\/(attempts\/[^/]+\/exam|demo-exam|admin|teacher)(\/|$)/.test(pathname);
  const activeExam = /^\/(attempts\/[^/]+\/exam|demo-exam)(\/|$)/.test(pathname) || isExamActive;
  const staffOnly = ['admin', 'super_admin', 'teacher'].includes(profile?.role || '');
  const unavailable = hiddenRoute || activeExam || staffOnly;

  const finishIntroduction = useCallback(() => {
    if (introComplete) return;
    markSessionKey(INTRO_COMPLETED_KEY);
    setIntroComplete(true);
    setAnimation('idle');
    setBubble(current => current === 'Your instructor has replied!' ? current : INTRO_INVITATION);
  }, [introComplete]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (introComplete || reducedMotion || unavailable) return undefined;
    let cancelled = false;
    const preload = (src: string) => new Promise<boolean>(resolve => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = src;
    });
    Promise.all([
      preload(MASCOT_URL),
      ...ASSEMBLY_LAYER_PATHS.map(([, src]) => preload(src))
    ]).then(results => {
      if (cancelled) return;
      setAssemblyLayersReady(results.slice(1).every(Boolean));
      setAnimation('assembling');
    });
    return () => { cancelled = true; };
  }, [introComplete, reducedMotion, unavailable]);

  useEffect(() => {
    if (reducedMotion && !introComplete) {
      markSessionKey(INTRO_COMPLETED_KEY);
      setIntroComplete(true);
      setAnimation('idle');
      setBubble(current => current || INTRO_INVITATION);
    }
  }, [reducedMotion, introComplete]);

  useEffect(() => {
    if (!unavailable || introComplete) return;
    markSessionKey(INTRO_COMPLETED_KEY);
    setIntroComplete(true);
    setAnimation('idle');
    setBubble(null);
  }, [unavailable, introComplete]);

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (animation !== 'assembling') return undefined;
    const fallback = window.setTimeout(finishIntroduction, 4300);
    return () => window.clearTimeout(fallback);
  }, [animation, finishIntroduction]);

  const dismissBubble = useCallback(() => {
    setBubbleLeaving(true);
    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    if (bubbleExitTimerRef.current !== null) window.clearTimeout(bubbleExitTimerRef.current);
    bubbleExitTimerRef.current = window.setTimeout(() => {
      setBubble(null);
      setBubbleLeaving(false);
    }, reducedMotion ? 0 : 220);
  }, [reducedMotion]);

  useEffect(() => {
    if (!bubble || panelVisible) return undefined;
    bubbleTimerRef.current = window.setTimeout(dismissBubble, bubble === 'Your instructor has replied!' ? 8000 : 6500);
    return () => {
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    };
  }, [bubble, reducedMotion, panelVisible, dismissBubble]);

  useEffect(() => {
    if (!isAuthenticated || profile?.role !== 'student' || unavailable) {
      setUnreadCount(0);
      return undefined;
    }

    let live = true;
    const refreshUnread = () => api.get('/notifications', { params: { limit: 1 } })
      .then(({ data }) => { if (live) setUnreadCount(Number(data?.unread_count || 0)); })
      .catch(() => undefined);
    refreshUnread();
    const refreshTimer = window.setInterval(refreshUnread, 60000);

    const channel = supabase
      .channel(`hooty-notifications-${profile.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}`
      }, payload => {
        const notification = payload.new as { id?: string; type?: string; title?: string };
        if (!notification?.id || seenNotificationIds.current.has(notification.id)) return;
        seenNotificationIds.current.add(notification.id);
        setUnreadCount(count => count + 1);
        if (notification.type === 'support_message' && /instructor replied/i.test(notification.title || '')) {
          if (!panelVisible) {
            setBubble('Your instructor has replied!');
            setBubbleLeaving(false);
            if (pageVisible && introComplete) {
              setAnimation('notification');
              if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current);
              animationTimerRef.current = window.setTimeout(() => setAnimation('idle'), reducedMotion ? 0 : 1800);
            }
          }
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}`
      }, refreshUnread)
      .subscribe();

    return () => {
      live = false;
      window.clearInterval(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, profile?.id, profile?.role, unavailable, panelVisible, pageVisible, reducedMotion, introComplete]);

  useEffect(() => {
    if (!introComplete || unavailable || panelVisible || !pageVisible || reducedMotion || movementPaused || animation !== 'idle') return undefined;
    const delay = 15000 + Math.random() * 10000;
    let finishTimer = 0;
    const timer = window.setTimeout(() => {
      const roll = Math.random();
      const options: AnimationState[] = roll < 0.50
        ? ['attention']
        : roll < 0.85
          ? ['wiggle']
          : ['somersault'];
      let next = options[0];
      if (next === lastAttentionRef.current) {
        const alternatives: AnimationState[] = ['attention', 'wiggle', 'somersault'].filter(value => value !== next) as AnimationState[];
        next = alternatives[Math.floor(Math.random() * alternatives.length)];
      }
      lastAttentionRef.current = next;
      setAnimation(next);
      finishTimer = window.setTimeout(() => setAnimation('idle'), next === 'somersault' ? 2050 : next === 'attention' ? 1800 : 1300);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [animation, panelVisible, pageVisible, reducedMotion, movementPaused, unavailable, introComplete]);

  useEffect(() => () => {
    if (panelTimerRef.current !== null) window.clearTimeout(panelTimerRef.current);
    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    if (bubbleExitTimerRef.current !== null) window.clearTimeout(bubbleExitTimerRef.current);
    if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current);
  }, []);

  const closePanel = useCallback(() => {
    if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current);
    setPanelVisible(false);
    setAnimation('clicked');
    if (panelTimerRef.current !== null) window.clearTimeout(panelTimerRef.current);
    panelTimerRef.current = window.setTimeout(() => {
      setPanelMounted(false);
      setAnimation('idle');
    }, reducedMotion ? 0 : 260);
  }, [reducedMotion]);

  const togglePanel = () => {
    dismissBubble();
    if (!introComplete) {
      markSessionKey(INTRO_COMPLETED_KEY);
      setIntroComplete(true);
    }
    if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current);
    if (panelVisible) {
      closePanel();
      return;
    }
    if (panelTimerRef.current !== null) window.clearTimeout(panelTimerRef.current);
    setAnimation('clicked');
    setPanelMounted(true);
    window.requestAnimationFrame(() => setPanelVisible(true));
    if (animationTimerRef.current !== null) window.clearTimeout(animationTimerRef.current);
    animationTimerRef.current = window.setTimeout(() => setAnimation('chat-open'), reducedMotion ? 0 : 480);
  };

  const completeAnimation = (event: AnimationEvent<HTMLElement>) => {
    // Layer animations bubble to the mascot wrapper. Only the element whose
    // animation actually ended may advance the intro sequence.
    if (event.target !== event.currentTarget) return;
    if (animation === 'assembling') {
      setAnimation('somersault');
      return;
    }
    if (animation === 'somersault' && !introComplete) {
      finishIntroduction();
      return;
    }
    if (animation === 'attention' || animation === 'wiggle' || animation === 'somersault') setAnimation('idle');
  };

  useEffect(() => {
    if (!unavailable || !panelMounted) return;
    closePanel();
  }, [unavailable, panelMounted, closePanel]);

  if (unavailable) return null;
  const imageAnimation = animation === 'idle' && panelVisible ? 'chat-open' : animation;

  return <>
    {panelMounted && <Suspense fallback={null}><HootyPanel visible={panelVisible} onClose={closePanel} movementPaused={movementPaused} onToggleMovement={() => setMovementPaused(value => !value)} /></Suspense>}
    <div className="hooty-launcher fixed z-[90]">
      {!panelVisible && (bubble || introComplete) && <div key={bubble || 'compact'} className={`hooty-speech-bubble ${bubble ? 'is-invitation' : 'is-compact'} ${bubbleLeaving?'is-leaving':''}`} role="status" aria-live="polite">
        <button type="button" className="hooty-invitation-cta" onClick={togglePanel}>
          <span className="hooty-bubble-copy">{bubble ? bubble : <>Ask Hooty <span aria-hidden="true">→</span></>}{bubble === INTRO_INVITATION && <span className="hooty-bubble-subtitle">Have any IELTS questions?</span>}</span>
          {bubble && <span className="hooty-bubble-action">Ask Hooty <span aria-hidden="true">→</span></span>}
        </button>
        {bubble && <button type="button" className="hooty-message-dismiss" onClick={dismissBubble} aria-label="Dismiss Hooty message">×</button>}
      </div>}
      <span className={`hooty-ground-shadow hooty-shadow-${imageAnimation} ${movementPaused?'hooty-paused':''}`} aria-hidden="true" />
      <button
        type="button"
        className="hooty-mascot-button"
        aria-label={panelVisible ? 'Close Ask Hooty' : 'Open Ask Hooty'}
        aria-haspopup="dialog"
        aria-expanded={panelVisible}
        title="Ask Hooty"
        onMouseEnter={() => { if (animation === 'idle') { setAnimation('hover'); if (!bubble) setBubble(INTRO_INVITATION); } }}
        onMouseLeave={() => { if (animation === 'hover') setAnimation('idle'); }}
        onFocus={() => { if (animation === 'idle') { setAnimation('hover'); if (!bubble) setBubble(INTRO_INVITATION); } }}
        onBlur={() => { if (animation === 'hover') setAnimation('idle'); }}
        onClick={togglePanel}
      >
        <span className={`hooty-animation-wrapper hooty-${imageAnimation} ${movementPaused?'hooty-paused':''}`} onAnimationEnd={completeAnimation}>
          {animation === 'assembling' && assemblyLayersReady ? <span className="hooty-assembly-canvas" aria-hidden="true">
            {ASSEMBLY_LAYER_PATHS.map(([name, src]) => <img key={name} src={src} alt="" className={`hooty-assembly-layer hooty-layer-${name}`} draggable={false} />)}
            <img src={MASCOT_URL} alt="" className="hooty-complete-image hooty-assembly-reveal" onAnimationEnd={completeAnimation} draggable={false} />
          </span> : <img src={MASCOT_URL} alt="Hooty, your Jawaaf IELTS helper" className={`hooty-mascot-image ${animation === 'preloading' ? 'hooty-image-preloading' : ''} ${animation === 'assembling' ? 'hooty-fallback-assembly' : ''}`} onAnimationEnd={completeAnimation} draggable={false} />}
        </span>
        {unreadCount > 0 && <span className="hooty-unread-badge" aria-label={`${unreadCount} unread notifications`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
    </div>
  </>;
}
