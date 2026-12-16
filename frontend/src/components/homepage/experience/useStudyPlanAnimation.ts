import { useEffect, useRef, useState } from 'react';
import { durations, generateStudyPlan, skills, type PlanAnswers, type StudyPlan } from './studyPlanEngine';

export type PlanPhase = 'input' | 'exiting' | 'goals' | 'schedule' | 'focus' | 'ready' | 'result' | 'error';
const next: Partial<Record<PlanPhase, PlanPhase>> = { exiting: 'goals', goals: 'schedule', schedule: 'focus', focus: 'ready', ready: 'result' };
const duration: Partial<Record<PlanPhase, number>> = { exiting: 220, goals: 800, schedule: 900, focus: 900, ready: 800 };
export const isGenerating = (phase: PlanPhase) => phase in duration;

function validAnswers(a: PlanAnswers) {
  const band = (n: number, min: number) => Number.isFinite(n) && n >= min && n <= 9 && Number.isInteger(n * 2);
  return (a.current === null || band(a.current, 4)) && band(a.target, 5)
    && durations.includes(a.weeks) && (a.priority === 'All Skills' || skills.includes(a.priority));
}

export function useStudyPlanAnimation() {
  const [phase, setPhase] = useState<PlanPhase>('input');
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const hasGenerated = useRef(false);

  useEffect(() => {
    if (!isGenerating(phase)) return;
    const timer = window.setTimeout(() => {
      const following = next[phase];
      if (following === 'result') busy.current = false;
      if (following) setPhase(following);
    }, duration[phase]);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => {
      if (media.matches && busy.current) {
        busy.current = false;
        setPhase('result');
      }
    };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  const generate = (answers: PlanAnswers) => {
    if (busy.current) return;
    if (!validAnswers(answers)) {
      setError('Please check your selections and try again.');
      setPhase('error');
      return;
    }
    busy.current = true;
    const snapshot = Object.freeze({ ...answers });
    try {
      const generated = generateStudyPlan(snapshot);
      setPlan(generated);
      setError('');
      const immediate = hasGenerated.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      hasGenerated.current = true;
      if (immediate) busy.current = false;
      setPhase(immediate ? 'result' : 'exiting');
    } catch {
      busy.current = false;
      setError('Your plan could not be generated. Please try again.');
      setPhase('error');
    }
  };
  const skip = () => {
    if (!busy.current || !plan) return;
    busy.current = false;
    setPhase('result');
  };
  const reset = () => {
    busy.current = false;
    setPlan(null);
    setError('');
    setPhase('input');
  };
  return { phase, plan, error, generate, skip, reset };
}
