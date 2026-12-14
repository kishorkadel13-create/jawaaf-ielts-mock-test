import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useExamStore } from '../../store/examStore';

const HootyPanel = lazy(() => import('./HootyPanel'));

export default function HootyAssistant() {
  const { pathname } = useLocation();
  const { profile, isAuthenticated } = useAuthStore();
  const isExamActive = useExamStore(state => state.isActive && !state.isFinished);
  const [open, setOpen] = useState(false);
  const [bounce, setBounce] = useState(false);
  const hiddenRoute = /^\/(attempts\/[^/]+\/exam|demo-exam|admin|teacher)(\/|$)/.test(pathname);
  const activeExam = /^\/(attempts\/[^/]+\/exam|demo-exam)(\/|$)/.test(pathname) || isExamActive;
  const staffOnly = ['admin','super_admin','teacher'].includes(profile?.role || '');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setBounce(true);
      window.setTimeout(() => setBounce(false), 800);
    }, 22000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { if (hiddenRoute || activeExam || staffOnly) setOpen(false); }, [hiddenRoute, activeExam, staffOnly]);

  if (hiddenRoute || activeExam || staffOnly) return null;
  return <>
    {open && <Suspense fallback={null}><HootyPanel onClose={() => setOpen(false)} /></Suspense>}
    <div className="fixed bottom-5 right-4 z-[90] flex items-end gap-3 sm:bottom-7 sm:right-7">
      {!open && <div className="hidden rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#1E3A6E] shadow-lg sm:block">Need a hand? Ask Hooty 🦉</div>}
      <button type="button" aria-label={open ? 'Close Ask Hooty' : 'Open Ask Hooty'} onClick={() => setOpen(v => !v)} className={`relative grid h-[68px] w-[68px] place-items-center rounded-full border-2 border-white bg-[#EAF2FC] shadow-[0_8px_30px_rgba(30,58,110,.25)] transition-transform hover:scale-105 ${bounce?'hooty-bounce':''}`}>
        {open ? <X className="h-7 w-7 text-[#1E3A6E]"/> : <img src="/images/Reading%20Practice/hooty's%20moscot-clean.png" alt="Hooty" className="h-14 w-14 object-contain"/>}
        {!open && isAuthenticated && <span className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full border-2 border-white bg-[#ef5f55]"/>}
      </button>
    </div>
    <style>{`@keyframes hooty-bounce{0%,100%{transform:translateY(0)}35%{transform:translateY(-12px)}70%{transform:translateY(-3px)}}.hooty-bounce{animation:hooty-bounce .8s ease-in-out}`}</style>
  </>;
}
