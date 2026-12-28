import { memo } from 'react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type AnimationEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useExamStore } from '../../store/examStore';
import { api } from '../../services/api';
import { supabase } from '../../services/supabase';
import { getSupportNotificationSoundEnabled, playInstructorMessageNotificationOnce, playStudentMessageNotificationOnce, setSupportNotificationSoundEnabled, unlockSupportNotificationAudio } from '../../utils/supportNotificationSound';
import { useHootyClearance } from './useHootyClearance';
import './HootyAssistant.css';

const HootyPanel = lazy(() => import('./HootyPanel'));
const MASCOT_URL = '/images/mascot/hooty-chatbot-640.webp';
const INTRO_COMPLETED_KEY = 'jawaaf_hooty_intro_completed';
const INTRO_INVITATION = 'Need help? 👋';
const INSTRUCTOR_REPLY = 'Your instructor has replied!';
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

function HootyAssistant() {
  const { pathname, search } = useLocation();
  const profile = useAuthStore(state => state.profile);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isExamActive = useExamStore(state => state.isActive && !state.isFinished);
  const [panelMounted, setPanelMounted] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const [nearFinalMascot, setNearFinalMascot] = useState(false);
  const [compactMockInvitation, setCompactMockInvitation] = useState(false);
  useEffect(() => {
    setCompactMockInvitation(false);
    if (pathname !== '/computer-based-ielts-mock-test') return;
    const timer = window.setTimeout(() => setCompactMockInvitation(true), 1500);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  useEffect(() => {
    setNearFinalMascot(false);
    if (pathname !== '/computer-based-ielts-mock-test' || !('IntersectionObserver' in window)) return;
    let observer: IntersectionObserver | undefined;
    const observe = () => {
      const mascot = document.getElementById('mock-final-hooty');
      if (!mascot) return false;
      observer = new IntersectionObserver(([entry]) => setNearFinalMascot(entry.isIntersecting), { threshold: 0.15 });
      observer.observe(mascot);
      return true;
    };
    // The route may still be loading its lazy page component.
    const mutations = new MutationObserver(() => { if (observe()) mutations.disconnect(); });
    if (!observe()) mutations.observe(document.body, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer?.disconnect(); };
  }, [pathname]);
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
  const [notificationConversationId, setNotificationConversationId] = useState<string|null>(null);
  const [reducedMotion, setReducedMotion] = useState(motionInitiallyReduced);
  const [movementPaused, setMovementPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(getSupportNotificationSoundEnabled);
  const lastAttentionRef = useRef<AnimationState | null>(null);
  const seenNotificationIds = useRef(new Set<string>());
  const seenInstructorMessageIds = useRef(new Set<string>());
  const lastInstructorSoundAt = useRef(0);
  const queuedReplyRef = useRef(false);
  const wasSuppressedRef = useRef(false);
  const handledDeepLinkRef = useRef<string | null>(null);
  const panelTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const bubbleExitTimerRef = useRef<number | null>(null);
  const animationTimerRef = useRef<number | null>(null);
  const hiddenRoute = /^\/(attempts\/[^/]+\/exam|demo-exam|admin|teacher)(\/|$)/.test(pathname);
  const activeExam = /^\/(attempts\/[^/]+\/exam|demo-exam)(\/|$)/.test(pathname) || isExamActive;
  const staffOnly = ['admin', 'super_admin', 'teacher'].includes(profile?.role || '');
  const unavailable = hiddenRoute || activeExam || staffOnly;

  const queryClient = useQueryClient();
  const refreshStudentUnread = useCallback(async (fresh = true) => {
    if (!isAuthenticated || profile?.role !== 'student' || !profile.id) return 0;
    try {
      const count = await queryClient.fetchQuery({
        queryKey: ['hooty-unread', profile.id],
        staleTime: fresh ? 0 : 5_000,
        gcTime: 15_000,
        retry: false,
        queryFn: async () => {
          const { data } = await api.get('/hooty/unread-count');
          return Number(data?.data?.unread_messages || 0);
        },
      });
      setUnreadCount(count);
      return count;
    } catch { return 0; }
  }, [isAuthenticated, profile?.role, profile?.id, queryClient]);

  useEffect(() => {
    if (unavailable) {
      wasSuppressedRef.current = true;
      return;
    }
    if (!wasSuppressedRef.current || !isAuthenticated || profile?.role !== 'student') return;
    wasSuppressedRef.current = false;
    void refreshStudentUnread().then(async count => {
      if (count <= 0) return;
      try {
        const {data} = await api.get('/hooty/conversations',{params:{limit:100,filter:'unread'}});
        const unread=(data?.data||[]).filter((item:{unread_count?:number})=>Number(item.unread_count)>0);
        setNotificationConversationId(unread.length===1?unread[0].id:null);
      } catch { /* The unread badge remains authoritative even if summary loading fails. */ }
      if(panelVisible||!pageVisible)return;
      if(!introComplete){queuedReplyRef.current=true;return;}
      setBubbleLeaving(false);
      setAnimation(reducedMotion?'idle':'notification');
      if(animationTimerRef.current!==null)window.clearTimeout(animationTimerRef.current);
      animationTimerRef.current=window.setTimeout(()=>{setAnimation('idle');setBubble(INSTRUCTOR_REPLY);},reducedMotion?0:1800);
    });
  },[unavailable,isAuthenticated,profile?.role,refreshStudentUnread,panelVisible,pageVisible,introComplete,reducedMotion]);

  const finishIntroduction = useCallback(() => {
    if (introComplete) return;
    markSessionKey(INTRO_COMPLETED_KEY);
    setIntroComplete(true);
    const hasReply=queuedReplyRef.current;
    queuedReplyRef.current=false;
    setAnimation(hasReply?'notification':'idle');
    if(hasReply){
      setBubble(null);
      if(animationTimerRef.current!==null)window.clearTimeout(animationTimerRef.current);
      animationTimerRef.current=window.setTimeout(()=>{setAnimation('idle');setBubble(INSTRUCTOR_REPLY);},reducedMotion?0:1800);
    }else setBubble(current => current === INSTRUCTOR_REPLY ? current : INTRO_INVITATION);
  }, [introComplete,reducedMotion]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  // This app-level component remains mounted across instructor dashboard routes.
  // It owns the one support-message INSERT subscription used for instructor audio
  // and relays events to the inbox page for its existing grouped toast.
  useEffect(() => {
    const instructor = ['teacher', 'admin', 'super_admin'].includes(profile?.role || '');
    if (!isAuthenticated || !profile?.id || !instructor) return undefined;

    const unlockFromGesture = () => {
      if (getSupportNotificationSoundEnabled('instructor', profile.id)) void unlockSupportNotificationAudio();
    };
    window.addEventListener('pointerdown', unlockFromGesture, { once: true, capture: true });
    window.addEventListener('keydown', unlockFromGesture, { once: true, capture: true });

    const playForMessage = (messageId: string) => {
      const now = Date.now();
      if (now - lastInstructorSoundAt.current < 4500) return;
      lastInstructorSoundAt.current = now;
      void playInstructorMessageNotificationOnce(messageId, profile.id);
    };
    const channel = supabase.channel(`instructor-support-notifications-${profile.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, payload => {
        const message = payload.new as { id?: string; conversation_id?: string; sender_id?: string; sender_role?: string };
        if (!message.id || !message.conversation_id || message.sender_id === profile.id || message.sender_role !== 'student') return;
        if (seenInstructorMessageIds.current.has(message.id)) return;
        seenInstructorMessageIds.current.add(message.id);
        if (seenInstructorMessageIds.current.size > 500) {
          seenInstructorMessageIds.current.delete(seenInstructorMessageIds.current.values().next().value as string);
        }
        window.dispatchEvent(new CustomEvent('jawaaf:instructor-support-message', { detail: message }));
        playForMessage(message.id);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, payload => {
        const notification = payload.new as { id?: string; user_id?: string; actor_id?: string; type?: string; title?: string; metadata?: { conversation_id?: string } };
        const conversationId = notification.metadata?.conversation_id;
        const isStudentMessage = notification.title === 'New student question' || notification.title === 'Student replied';
        if (!notification.id || notification.user_id !== profile.id || notification.type !== 'support_message' || !isStudentMessage || !conversationId || notification.actor_id === profile.id) return;
        // Notifications are created after the message is persisted. This second
        // event path covers deployments where message-row Realtime visibility is
        // restricted; the shared cooldown prevents a double sound when both arrive.
        playForMessage(notification.id);
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[instructor-notifications] Realtime channel status:', status);
        }
      });

    return () => {
      window.removeEventListener('pointerdown', unlockFromGesture, true);
      window.removeEventListener('keydown', unlockFromGesture, true);
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, profile?.id, profile?.role]);

  useEffect(() => {
    if (!isAuthenticated || !profile?.id || profile.role !== 'student') return undefined;
    const unlockFromGesture = () => {
      if (getSupportNotificationSoundEnabled('student')) void unlockSupportNotificationAudio();
    };
    window.addEventListener('pointerdown', unlockFromGesture, { once: true, capture: true });
    window.addEventListener('keydown', unlockFromGesture, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlockFromGesture, true);
      window.removeEventListener('keydown', unlockFromGesture, true);
    };
  }, [isAuthenticated, profile?.id, profile?.role]);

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
      ...(__HOOTY_ASSEMBLY_AVAILABLE__ ? ASSEMBLY_LAYER_PATHS.map(([, src]) => preload(src)) : [])
    ]).then(results => {
      if (cancelled) return;
      setAssemblyLayersReady(__HOOTY_ASSEMBLY_AVAILABLE__ && results.slice(1).every(Boolean));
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

    const refreshUnread = () => { void refreshStudentUnread(); };
    void refreshStudentUnread(false);
    const refreshTimer = window.setInterval(() => {
      if (!document.hidden) refreshUnread();
    }, 60000);

    const replyDelay = (messageId:string, conversationId:string) => {
      setNotificationConversationId(null);
      window.setTimeout(async()=>{
        try{
          const {data}=await api.get('/hooty/conversations',{params:{limit:100,filter:'unread'}});
          const unread=(data?.data||[]).filter((item:{id?:string;unread_count?:number})=>Number(item.unread_count)>0);
          setNotificationConversationId(unread.length===1?unread[0].id:null);
        }catch{ /* Opening Hooty still prioritizes the instructor tab from unreadCount. */ }
      },250);
      // Sound is intentionally independent from the decorative animation and
      // grouped visual reply bubble. The helper deduplicates tabs and bursts.
      void playStudentMessageNotificationOnce(messageId, profile.id);
      if(!introComplete){queuedReplyRef.current=true;return;}
      if(panelVisible||!pageVisible)return;
      setBubbleLeaving(false);
      if(animationTimerRef.current!==null)window.clearTimeout(animationTimerRef.current);
      setAnimation('notification');
      animationTimerRef.current=window.setTimeout(()=>{setAnimation('idle');setBubble(INSTRUCTOR_REPLY);},reducedMotion?0:1800);
    };

    const channel = supabase
      .channel(`hooty-notifications-${profile.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'support_messages'
      }, payload => {
        const message=payload.new as {id?:string;conversation_id?:string;sender_id?:string;sender_role?:string};
        if(!message?.id||!message.conversation_id||message.sender_id===profile.id||!['teacher','admin','super_admin'].includes(message.sender_role||'')||seenNotificationIds.current.has(message.id))return;
        seenNotificationIds.current.add(message.id);
        refreshUnread();
        replyDelay(message.id, message.conversation_id);
      })
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'support_conversation_reads', filter: `user_id=eq.${profile.id}`
      }, refreshUnread)
      .on('postgres_changes', {event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${profile.id}`},refreshUnread)
      .subscribe(status=>{if(status==='SUBSCRIBED')void refreshStudentUnread(false);});

    return () => {
      window.clearInterval(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, profile?.id, profile?.role, unavailable, panelVisible, pageVisible, reducedMotion, introComplete,refreshStudentUnread]);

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

  useEffect(() => {
    if (pathname !== '/pricing' || !panelVisible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      closePanel();
      document.querySelector<HTMLButtonElement>('.hooty-mascot-button')?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pathname, panelVisible, closePanel]);

  const togglePanel = useCallback((conversationId: string | null = notificationConversationId) => {
    dismissBubble();
    if(conversationId)setNotificationConversationId(conversationId);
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
  }, [dismissBubble, introComplete, notificationConversationId, panelVisible, reducedMotion, closePanel]);

  useEffect(() => {
    if (profile?.role !== 'student' || unavailable) return;
    const conversationId = new URLSearchParams(search).get('supportConversation');
    if (!conversationId || handledDeepLinkRef.current === conversationId) return;
    handledDeepLinkRef.current = conversationId;
    setNotificationConversationId(conversationId);
    togglePanel(conversationId);
  }, [search, profile?.role, unavailable, togglePanel]);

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

  const launcherRef = useHootyClearance(!unavailable && !panelMounted, pathname);
  if (unavailable) return null;
  const imageAnimation = animation === 'idle' && panelVisible ? 'chat-open' : animation;

  return <>
    {panelMounted && <Suspense fallback={null}><HootyPanel visible={panelVisible} onClose={closePanel} movementPaused={movementPaused} onToggleMovement={() => setMovementPaused(value => !value)} initialConversationId={notificationConversationId} unreadCount={unreadCount} preferInstructorTab={!panelVisible&&unreadCount>0} onUnreadChange={refreshStudentUnread} soundEnabled={soundEnabled} onToggleSound={()=>{const next=!soundEnabled;setSupportNotificationSoundEnabled(next);setSoundEnabled(next);if(next)void unlockSupportNotificationAudio();}} /></Suspense>}
    <div ref={launcherRef} className={`hooty-launcher fixed z-[90] ${nearFinalMascot ? 'is-near-final' : ''} ${compactMockInvitation ? 'is-mock-compact' : ''}`}>
      {nearFinalMascot && <button type="button" className="hooty-section-launcher"
        aria-label={panelVisible ? 'Close Ask Hooty' : 'Open Ask Hooty'} aria-haspopup="dialog"
        aria-expanded={panelVisible} onClick={() => togglePanel()}>
        {panelVisible ? 'Close chat' : 'Ask Hooty'} <span aria-hidden="true">→</span>
      </button>}
      {!panelVisible && (bubble || introComplete) && <div key={bubble || 'compact'} className={`hooty-speech-bubble ${bubble ? 'is-invitation' : 'is-compact'} ${bubbleLeaving?'is-leaving':''} ${bubble===INTRO_INVITATION?'is-intro':''}`} role="status" aria-live="polite">
        <button type="button" className="hooty-invitation-cta" onClick={()=>togglePanel(bubble===INSTRUCTOR_REPLY?notificationConversationId:null)}>
          <span className="hooty-bubble-copy">{bubble === INSTRUCTOR_REPLY && unreadCount>1 ? `You have ${unreadCount} new replies!` : bubble ? bubble : <>Ask Hooty <span aria-hidden="true">→</span></>}{compactMockInvitation && bubble === INTRO_INVITATION && <span className="mock-compact-hooty-label">Ask Hooty</span>}{bubble === INTRO_INVITATION && <span className="hooty-bubble-subtitle">Have any IELTS questions?</span>}{bubble===INSTRUCTOR_REPLY&&<span className="hooty-bubble-subtitle">You have a new response to your question.</span>}</span>
          {bubble && <span className="hooty-bubble-action">{bubble===INSTRUCTOR_REPLY?(unreadCount>1?'View Messages':'View Reply'):'Ask Hooty'} <span aria-hidden="true">→</span></span>}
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
        onClick={() => togglePanel()}
      >
        <span className={`hooty-animation-wrapper hooty-${imageAnimation} ${movementPaused?'hooty-paused':''}`} onAnimationEnd={completeAnimation}>
          {animation === 'assembling' && assemblyLayersReady ? <span className="hooty-assembly-canvas" aria-hidden="true">
            {ASSEMBLY_LAYER_PATHS.map(([name, src]) => <img key={name} src={src} alt="" className={`hooty-assembly-layer hooty-layer-${name}`} draggable={false} />)}
            <img src={MASCOT_URL} alt="" className="hooty-complete-image hooty-assembly-reveal" onAnimationEnd={completeAnimation} draggable={false} />
          </span> : <img src={MASCOT_URL} alt="Hooty, your Jawaaf IELTS helper" className={`hooty-mascot-image ${animation === 'preloading' ? 'hooty-image-preloading' : ''} ${animation === 'assembling' ? 'hooty-fallback-assembly' : ''}`} onAnimationEnd={completeAnimation} draggable={false} />}
        </span>
        {unreadCount > 0 && <span className="hooty-unread-badge" aria-label={`${unreadCount} unread messages`}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
    </div>
  </>;
}

export default memo(HootyAssistant);
