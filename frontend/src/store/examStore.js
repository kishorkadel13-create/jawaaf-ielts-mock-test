import { create } from 'zustand';
import { api } from '../services/api.js';

const isDemoAttempt = (attemptId) => attemptId === 'demo' || String(attemptId || '').startsWith('demo-');

export const useExamStore = create((set, get) => ({
  activeTest: null,
  attemptId: null,
  answers: {},             // Record<question_id, any>
  secondsRemaining: 0,
  isActive: false,
  activeSectionIndex: 0,
  sectionTimesRemaining: {},
  sectionTimesUpdatedAt: {},
  flaggedQuestions: [],   // list of question_ids
  autosaveStatus: 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  isSubmitting: false,
  isFinished: false,

  // Initialize a new/resumed test session
  startExam: (test, attempt, resumedState = null, options = {}) => {
    const localStorageKey = `jawaaf_exam_state_${attempt.id}`;
    let savedState = null;

    try {
      const serialized = localStorage.getItem(localStorageKey);
      if (serialized) {
        savedState = JSON.parse(serialized);
      }
    } catch (e) {
      console.warn('Failed to parse local storage cache:', e);
    }

    const sectionDurationTotal = Array.isArray(test.sections)
      ? test.sections.reduce((total, section) => total + (Number(section.duration) || 0), 0)
      : 0;
    const durationMinutes = Number(test.duration) || sectionDurationTotal || 60;
    const totalDurationSeconds = durationMinutes * 60;
    const validQuestionIds = new Set((test.sections || []).flatMap(section => (
      (section.question_groups || []).flatMap(group => (group.questions || []).map(question => String(question.id)))
    )));
    const keepValidAnswers = (candidate = {}) => Object.fromEntries(
      Object.entries(candidate).filter(([questionId]) => validQuestionIds.has(String(questionId)))
    );
    
    // Fallback: If resumed, calculate time elapsed or load cached values
    let answers = {};
    let secondsRemaining = totalDurationSeconds;
    let flaggedQuestions = [];
    let activeSectionIndex = 0;
    let sectionTimesRemaining = {};
    let sectionTimesUpdatedAt = {};

    if (savedState && savedState.attemptId === attempt.id) {
      answers = keepValidAnswers(savedState.answers || {});
      secondsRemaining = Math.min(savedState.secondsRemaining ?? totalDurationSeconds, totalDurationSeconds);
      flaggedQuestions = savedState.flaggedQuestions || [];
      activeSectionIndex = savedState.activeSectionIndex || 0;
      sectionTimesRemaining = savedState.sectionTimesRemaining || {};
      sectionTimesUpdatedAt = savedState.sectionTimesUpdatedAt || {};
      const elapsed = savedState.isActive && savedState.savedAt ? Math.floor((Date.now() - savedState.savedAt) / 1000) : 0;
      secondsRemaining = Math.max(0, secondsRemaining - elapsed);
    } else if (resumedState) {
      // Handle resuming state loaded directly from server if local storage is missing
      answers = keepValidAnswers(resumedState.answers || {});
      secondsRemaining = resumedState.secondsRemaining || totalDurationSeconds;
    }

    set({
      activeTest: test,
      attemptId: attempt.id,
      answers,
      secondsRemaining,
      flaggedQuestions,
      activeSectionIndex,
      sectionTimesRemaining,
      sectionTimesUpdatedAt,
      isActive: options.waitForListening && activeSectionIndex === 0
        ? false
        : (savedState?.isActive ?? options.isActive ?? true),
      isFinished: false,
      isSubmitting: false,
      autosaveStatus: 'idle'
    });

    // Write primary local storage key
    get().saveToCache();
  },

  beginExam: () => {
    set({ isActive: true });
    get().saveToCache();
  },

  // Save state to local storage cache for offline resilience
  saveToCache: () => {
    const { attemptId, answers, secondsRemaining, flaggedQuestions, activeSectionIndex, isActive, sectionTimesRemaining, sectionTimesUpdatedAt } = get();
    if (!attemptId) return;

    try {
      localStorage.setItem(`jawaaf_exam_state_${attemptId}`, JSON.stringify({
        attemptId,
        answers,
        secondsRemaining,
        flaggedQuestions,
        activeSectionIndex,
        isActive,
        savedAt: Date.now(),
        sectionTimesRemaining,
        sectionTimesUpdatedAt
      }));
    } catch (e) {
      console.warn('Failed to write to local storage cache:', e);
    }
  },

  // Update a student's answer in local state and cache
  setAnswer: (questionId, answer) => {
    const currentAnswers = { ...get().answers };
    
    // Clear key if answer is empty/blank
    if (answer === undefined || answer === null || answer === '') {
      delete currentAnswers[questionId];
    } else {
      currentAnswers[questionId] = answer;
    }

    set({ answers: currentAnswers });
    get().saveToCache();
  },

  // Toggle flagging status of a question
  toggleFlag: (questionId) => {
    const flagged = [...get().flaggedQuestions];
    const index = flagged.indexOf(questionId);
    
    if (index > -1) {
      flagged.splice(index, 1);
    } else {
      flagged.push(questionId);
    }

    set({ flaggedQuestions: flagged });
    get().saveToCache();
  },

  // Set the current section index
  setActiveSection: (index) => {
    set({ activeSectionIndex: index });
    get().saveToCache();
  },

  setSectionTimeRemaining: (sectionId, seconds) => {
    const sectionTimesRemaining = { ...get().sectionTimesRemaining, [sectionId]: seconds };
    const sectionTimesUpdatedAt = { ...get().sectionTimesUpdatedAt, [sectionId]: Date.now() };
    set({ sectionTimesRemaining, sectionTimesUpdatedAt });
    get().saveToCache();
  },

  // Tick timer countdown
  tick: () => {
    const { secondsRemaining, isActive, isFinished } = get();
    if (!isActive || isFinished) return;

    if (secondsRemaining <= 1) {
      set({ secondsRemaining: 0, isActive: false });
      get().saveToCache();
      get().autoSubmit(); // Auto-submit when time reaches zero
    } else {
      set({ secondsRemaining: secondsRemaining - 1 });
      // Cache time every 5 seconds to reduce Disk IO
      if (secondsRemaining % 5 === 0) {
        get().saveToCache();
      }
    }
  },

  // Auto-saves answers to database REST api
  autosave: async () => {
    const { attemptId, answers, autosaveStatus, isFinished } = get();
    if (!attemptId || isFinished) return;

    if (isDemoAttempt(attemptId)) {
      try {
        localStorage.setItem(`jawaaf_demo_exam_state_${attemptId}`, JSON.stringify({
          answers,
          secondsRemaining: get().secondsRemaining,
          activeSectionIndex: get().activeSectionIndex
        }));
        set({ autosaveStatus: 'saved' });
      } catch (err) {
        set({ autosaveStatus: 'error' });
      }
      return;
    }

    try {
      set({ autosaveStatus: 'saving' });

      // Transform Record map into list format expected by API
      const formattedAnswers = Object.entries(answers).map(([qId, val]) => ({
        question_id: qId,
        answer: val
      }));

      await api.put(`/attempts/${attemptId}/save`, { answers: formattedAnswers });
      set({ autosaveStatus: 'saved' });
    } catch (err) {
      console.error('Autosave sync failed:', err);
      set({ autosaveStatus: 'error' });
    }
  },

  // Auto-submit triggers when timer expires
  autoSubmit: async () => {
    console.log('⏰ Timer expired! Triggering auto-submit...');
    await get().submitExam(true);
  },

  // Core submit exam method
  submitExam: async (isAutomatic = false) => {
    const { attemptId, answers, isSubmitting, isFinished } = get();
    if (!attemptId || isSubmitting || isFinished) return null;

    if (isDemoAttempt(attemptId)) {
      try {
        set({ isSubmitting: true, isActive: false });
        const { activeTest } = get();
        localStorage.setItem('jawaaf_demo_submission', JSON.stringify({
          testId: activeTest?.id || 'd0242c49-4214-4578-b7d2-1b10f3fdfca3',
          testTitle: activeTest?.title || 'IELTS Demo Mock Test',
          answers,
          submittedAt: new Date().toISOString()
        }));
        set({
          isFinished: true,
          isSubmitting: false
        });
        return { isDemo: true };
      } catch (err) {
        set({ isSubmitting: false, isActive: true });
        throw err;
      }
    }

    try {
      set({ isSubmitting: true, isActive: false });

      // 1. Force final save of all current answers first
      const formattedAnswers = Object.entries(answers).map(([qId, val]) => ({
        question_id: qId,
        answer: val
      }));

      await api.put(`/attempts/${attemptId}/save`, { answers: formattedAnswers });

      // 2. Trigger final submit & score grading API
      const { data } = await api.post(`/attempts/${attemptId}/submit`);

      set({
        isFinished: true,
        isSubmitting: false
      });

      // 3. Clear Local cache to prevent reload loop
      try {
        localStorage.removeItem(`jawaaf_exam_state_${attemptId}`);
      } catch (e) {
        // ignore
      }

      return data;
    } catch (err) {
      console.error('Submit Exam failed:', err);
      set({ isSubmitting: false, isActive: true }); // Unlock timer if submit failed
      throw err;
    }
  },

  // Resets store state
  resetExam: () => {
    set({
      activeTest: null,
      attemptId: null,
      answers: {},
      secondsRemaining: 0,
      isActive: false,
      activeSectionIndex: 0,
      sectionTimesRemaining: {},
      sectionTimesUpdatedAt: {},
      flaggedQuestions: [],
      autosaveStatus: 'idle',
      isSubmitting: false,
      isFinished: false
    });
  }
}));
