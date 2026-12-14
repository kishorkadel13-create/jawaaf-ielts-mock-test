import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useExamStore } from '../store/examStore';
import { useAuthStore } from '../store/authStore';
import { api } from '../services/api';
import { QuestionRenderer } from '../components/QuestionRenderer';
import { SummaryCompletionGroup, isSummaryCompletionQuestion } from '../components/SummaryCompletionGroup';
import { ListeningMatchingTextGroup, isListeningMatchingTextBlock, isListeningMatchingTextQuestion } from '../components/ListeningMatchingTextGroup';
import { MultiSelectAnswerGroup, isMultiSelectAnswerGroup } from '../components/MultiSelectAnswerGroup';
import { isListeningLetterDiagramQuestion, isListeningMapPlanQuestion, ListeningVisualSelectionMatrix } from '../components/ListeningVisualSelectionMatrix';
import { isListeningFlowChartQuestion, ListeningFlowChartOptions } from '../components/ListeningFlowChartOptions';
import { renderFormattedBlockText, renderFormattedText, splitQuestionInstruction } from '../utils/renderFormattedText';
import { normalizePassageHtml } from '../utils/passageHtml';
import { getMatchingHeadingQuestion, getMatchingHeadingQuestions, getMatchingHeadingGapMapping, getMatchingHeadingSectionLabel, isMatchingHeadingsQuestion, normalizeMatchingQuestionType, renderMatchingHeadingPassage, toRoman, type MatchingHeadingZoneGroup } from '../utils/matchingHeadings';
import { applyHighlightTarget, clearTextAnnotations, getAnnotationRange, getHighlightTarget, getPassageTextOffsetAtPoint, renderTextAnnotations, type HighlightTarget } from '../utils/textHighlighter';
import { supabase } from '../services/supabase';
import { resolveListeningAudioUrl } from '../utils/audioUrl';
import JawaafLogo from '../components/JawaafLogo';
import {
  Award, Timer, Flag, Save, CheckCircle2, Play, Pause, Headphones, Volume2,
  PenLine, ClipboardX, Loader2, ChevronUp, ChevronDown, ChevronRight,
  RefreshCw, WifiOff, Maximize2, Minimize2, LogOut, Info, FileText, Clock,
  Wifi, Menu, StickyNote, Highlighter, X, ArrowLeft, ArrowRight
} from 'lucide-react';

type OrderedQuestionBlock = {
  id: string;
  kind: 'matching' | 'reading-matching' | 'listening-matching' | 'flow-chart' | 'summary' | 'standard';
  instruction: string;
  questions: any[];
};

const sortQuestionsByNumber = (questions: any[] = []) => (
  [...questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0))
);

const getQuestionInstruction = (question: any) => {
  const instruction = question?.extra_data_json?.bulk_instruction || question?.instruction || '';
  if (
    question?.question_type === 'MATCHING'
    && /match each statement with the correct (?:person|person or entity)/i.test(instruction)
  ) {
    return 'Look at the following people and the list of statements below.\nMatch each person with the correct statement.';
  }
  return instruction;
};

const isListeningTypedTextInputQuestion = (question: any) => (
  ['FILL_IN_THE_BLANK', 'FORM_COMPLETION', 'SUMMARY_COMPLETION', 'TABLE_COMPLETION', 'NOTE_COMPLETION', 'FLOW_CHART_COMPLETION', 'SHORT_ANSWER'].includes(question?.question_type)
  || (question?.question_type === 'SENTENCE_COMPLETION' && !(question.options_json || []).length)
);

const getReadingMatchingQuestionText = (question: any) => {
  const savedText = String(question?.question_text || '').trim();
  const questionNumber = Number(question?.question_number);
  if (!/^question\s+\d+$/i.test(savedText) || !Number.isFinite(questionNumber)) return savedText;

  const source = String(question?.extra_data_json?.bulk_source || '');
  const escapedNumber = String(questionNumber).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const numberedItem = new RegExp(`^\\s*${escapedNumber}[.)]?\\s+(.+?)\\s*$`, 'm').exec(source);
  return numberedItem?.[1]?.trim() || savedText;
};

const getQuestionBlockKey = (question: any, kind: OrderedQuestionBlock['kind'], sectionType = '') => {
  if (kind === 'flow-chart') return question?.extra_data_json?.flow_chart_group_id || `flow-chart:${question?.id}`;
  if (kind === 'listening-matching' || (sectionType === 'listening' && isListeningMatchingTextQuestion(question))) {
    const optionsHash = Array.isArray(question.options_json) ? question.options_json.join('|') : '';
    return question?.extra_data_json?.bulk_batch_id || `listening-matching:${optionsHash}`;
  }

  if (sectionType === 'listening' && (isListeningMapPlanQuestion(question) || isListeningLetterDiagramQuestion(question))) {
    return [
      'listening-visual-matrix',
      question?.question_type,
      question?.extra_data_json?.bulk_batch_id || question?.extra_data_json?.bulk_source || question?.extra_data_json?.bulk_id,
      question?.extra_data_json?.map_image_url || question?.extra_data_json?.plan_image_url || question?.extra_data_json?.diagram_image_url || question?.extra_data_json?.image_url || '',
      getQuestionInstruction(question),
      JSON.stringify(question?.options_json || []),
    ].filter(Boolean).join('|');
  }

  if (kind === 'reading-matching') {
    return [
      kind,
      question?.question_type,
      question?.extra_data_json?.bulk_source,
      getQuestionInstruction(question),
      JSON.stringify(question?.options_json || []),
    ].filter(Boolean).join('|');
  }

  return (
    [
      kind,
      question?.extra_data_json?.bulk_source,
      getQuestionInstruction(question),
      question?.extra_data_json?.bulk_id,
    ].filter(Boolean).join('|') || `${kind}-${question?.id}`
  );
};

const getQuestionKind = (question: any, groupInstruction = '', sectionType = ''): OrderedQuestionBlock['kind'] => {
  if (sectionType === 'listening' && isListeningFlowChartQuestion(question)) return 'flow-chart';
  if (isMatchingHeadingsQuestion(question, groupInstruction)) return 'matching';
  if (sectionType === 'reading' && ['MATCHING', 'MATCHING_INFORMATION'].includes(question?.question_type)) return 'reading-matching';
  if (sectionType === 'listening' && isListeningMatchingTextQuestion(question)) return 'listening-matching';
  if (isSummaryCompletionQuestion(question)) return 'summary';
  return 'standard';
};

const buildOrderedQuestionBlocks = (questions: any[] = [], groupInstruction = '', sectionType = ''): OrderedQuestionBlock[] => {
  const sorted = sortQuestionsByNumber(questions);
  const blocks: OrderedQuestionBlock[] = [];
  const used = new Set<string>();

  sorted.forEach((question) => {
    if (used.has(question.id)) return;

    const kind = getQuestionKind(question, groupInstruction, sectionType);
    const blockKey = getQuestionBlockKey(question, kind, sectionType);
    const blockQuestions = sorted.filter((candidate) => (
      !used.has(candidate.id) &&
      getQuestionKind(candidate, groupInstruction, sectionType) === kind &&
      getQuestionBlockKey(candidate, kind, sectionType) === blockKey
    ));

    blockQuestions.forEach((candidate) => used.add(candidate.id));

    blocks.push({
      id: blockKey,
      kind,
      instruction: getQuestionInstruction(question),
      questions: blockQuestions,
    });
  });

  return blocks;
};

type ReadingPart = {
  id: string;
  title: string;
  groups: any[];
  passage: string;
  imageUrl: string;
  questions: any[];
};

const buildReadingParts = (sections: any[] = []): ReadingPart[] => {
  const parts: ReadingPart[] = [];

  sections.filter((section) => section?.type === 'reading').forEach((section) => {
    const groups = [...(section.question_groups || [])].sort((a, b) => Number(a.order_no || 0) - Number(b.order_no || 0));
    const sectionParts = new Map<string, ReadingPart>();

    groups.forEach((group, groupIndex) => {
      const passage = normalizePassageHtml(group.passage || '');
      const partKey = passage ? `${section.id || 'reading'}:${passage}` : `${section.id || 'reading'}:empty`;
      let part = sectionParts.get(partKey);

      if (!part) {
        const sectionTitle = String(section.title || '');
        const groupTitle = String(group.title || '');
        const title = /passage\s*\d/i.test(sectionTitle)
          ? sectionTitle
          : /passage\s*\d/i.test(groupTitle)
            ? groupTitle
            : '';
        part = {
          id: `${section.id || 'reading'}-${group.id || groupIndex}`,
          title,
          groups: [],
          passage,
          imageUrl: group.image_url || '',
          questions: [],
        };
        sectionParts.set(partKey, part);
      }

      part.groups.push(group);
      part.questions.push(...(group.questions || []));
      if (!part.imageUrl && group.image_url) part.imageUrl = group.image_url;
    });

    parts.push(...sectionParts.values());
  });

  return parts.map((part, index) => ({
    ...part,
    title: part.title || `Reading Passage ${index + 1}`,
    questions: part.questions.sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0)),
  }));
};

const QuestionInstructionCard = ({ instruction }: { instruction: string }) => {
  if (!instruction) return null;

  const { heading, body } = splitQuestionInstruction(instruction);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm font-times">
      {heading && (
        <h3 className="text-[17px] font-bold mb-2 text-[#05162E]">
          {renderFormattedText(heading, 'question-instruction-heading')}
        </h3>
      )}
      <div className="text-[14px] leading-[1.25] text-[#05162E] whitespace-pre-wrap">
        {renderFormattedText(body || instruction, 'question-instruction-body')}
      </div>
    </div>
  );
};

const isStatementChoiceQuestion = (question: any) => (
  ['TRUE_FALSE_NOT_GIVEN', 'YES_NO_NOT_GIVEN'].includes(question?.question_type)
);

const QuestionGroupHeader = ({ instruction }: { instruction: string }) => {
  if (!instruction) return null;
  const { heading, body } = splitQuestionInstruction(instruction);

  return (
    <div className="mb-4 font-sans text-[14px] leading-6 text-[#111827]">
      {heading && <h3 className="font-bold">{renderFormattedText(heading, 'statement-choice-instruction-heading')}</h3>}
      <div className="whitespace-pre-wrap">{renderFormattedText(body || instruction, 'statement-choice-instruction-body')}</div>
    </div>
  );
};

const PassageIntroCard = ({ title, instruction }: { title: string; instruction?: string }) => (
  <div className="mb-6 rounded-2xl border border-[#cfe0f7] bg-[#EFF4FB] p-5 font-sans shadow-sm">
    <h3 className="text-[18px] font-black uppercase tracking-wide text-[#05162E]">
      {title}
    </h3>
    {instruction && (
      <div className="mt-3 border-t border-[#cfe0f7] pt-3 text-[14px] font-semibold leading-7 text-[#1E3A6E]">
        {renderFormattedText(instruction, `passage-intro-${title}`)}
      </div>
    )}
  </div>
);

export default function ExamInterface() {
  const { id } = useParams(); // attempt_id
  const navigate = useNavigate();
  const location = useLocation();
  const isDemoMode = id === 'demo' || location.pathname === '/demo-exam';
  const [demoAttemptId] = useState(() => {
    if (!isDemoMode) return null;
    const key = 'jawaaf_demo_attempt_id';
    try {
      const existingId = sessionStorage.getItem(key);
      if (existingId) return existingId;
      const newId = `demo-${typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
      sessionStorage.setItem(key, newId);
      return newId;
    } catch {
      return `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  });

  const {
    activeTest,
    attemptId,
    answers,
    secondsRemaining,
    isActive,
    activeSectionIndex,
    flaggedQuestions,
    autosaveStatus,
    isFinished,
    isSubmitting,
    startExam,
    beginExam,
    setAnswer,
    toggleFlag,
    tick,
    autosave,
    submitExam,
    setActiveSection,
    setSectionTimeRemaining,
    resetExam
  } = useExamStore();
  const activeSection = activeTest?.sections?.[activeSectionIndex];

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const hasExamProgress = isActive || Object.keys(answers || {}).length > 0;
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [activeWritingTaskIndex, setActiveWritingTaskIndex] = useState(0);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [sectionSecondsRemaining, setSectionSecondsRemaining] = useState<number | null>(null);
  const [clipboardMessage, setClipboardMessage] = useState('');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [reconnectMessage, setReconnectMessage] = useState('');
  const internalClipboardRef = useRef<{ text: string; taskId: string | null } | null>(null);
  const ensureFreshSession = useAuthStore((state) => state.ensureFreshSession);
  const testTakerId = useAuthStore((state) => state.user?.id);

  // Mobile detection for warning banner (does NOT block access)
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  useEffect(() => {
    const checkMobile = () => {
      const ua = navigator.userAgent;
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
      setIsMobileDevice(isMobile);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (activeQuestionId) {
      const el = document.getElementById(`question-${activeQuestionId}`)
        || document.querySelector<HTMLElement>(`[data-question-id="${activeQuestionId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const answerInput = el.matches('[data-reading-numbered-answer="true"]')
          ? el
          : el.querySelector<HTMLElement>('[data-reading-numbered-answer="true"]');
        answerInput?.focus({ preventScroll: true });
      }
    }
  }, [activeQuestionId]);

  // Custom Audio parameters
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [audioLoadingMessage, setAudioLoadingMessage] = useState('Loading listening audio...');
  const [audioLoadError, setAudioLoadError] = useState('');
  const [startGateRequired, setStartGateRequired] = useState(false);
  const [examStartedByStudent, setExamStartedByStudent] = useState(false);
  const [audioCheckPlaying, setAudioCheckPlaying] = useState(false);
  const [audioCheckProgress, setAudioCheckProgress] = useState(0);
  const [audioCheckComplete, setAudioCheckComplete] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioHasEnded, setAudioHasEnded] = useState(false);
  const [listeningTimeline, setListeningTimeline] = useState<any>(null);
  const [listeningReviewSeconds, setListeningReviewSeconds] = useState(0);
  const [listeningCompletionPopupOpen, setListeningCompletionPopupOpen] = useState(false);
  const [listeningNoticeAcknowledged, setListeningNoticeAcknowledged] = useState(false);
  const [isStartingListeningExam, setIsStartingListeningExam] = useState(false);
  const [listeningStartError, setListeningStartError] = useState('');
  const [listeningNotesOpen, setListeningNotesOpen] = useState(false);
  const [listeningNotes, setListeningNotes] = useState<ReadingAnnotation[]>([]);
  const [activeListeningNoteId, setActiveListeningNoteId] = useState<string | null>(null);
  const [annotationsLoadedForListeningAttempt, setAnnotationsLoadedForListeningAttempt] = useState<string | null>(null);
  const [listeningIsOnline, setListeningIsOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [isAdvancingSection, setIsAdvancingSection] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [isExamMenuOpen, setIsExamMenuOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const serverClockAnchorRef = useRef<{ serverNow: number; monotonicNow: number } | null>(null);
  const listeningStartLockRef = useRef(false);
  const listeningResumeSyncedRef = useRef<string | null>(null);
  const listeningExpiryHandledRef = useRef<string | null>(null);
  const listeningQuestionPanelRef = useRef<HTMLElement>(null);
  const activeListeningNoteInputRef = useRef<HTMLTextAreaElement>(null);
  const pendingListeningNoteRef = useRef<ReadingAnnotation | null>(null);
  const knownListeningAnnotationIds = useRef<Set<string>>(new Set());
  const deletedListeningAnnotationIds = useRef<Set<string>>(new Set());
  const sectionSecondsRef = useRef<number | null>(null);
  const sectionTransitionInProgressRef = useRef(false);
  const expiredSectionIdRef = useRef<string | null>(null);
  const isFullMockAttempt = (activeTest?.sections?.length || 0) > 1;

  useEffect(() => {
    const updateOnline = () => setListeningIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#exam-menu-btn') && !target.closest('#exam-menu')) {
        setIsExamMenuOpen(false);
      }
    };
    if (isExamMenuOpen) {
      window.addEventListener('click', handleClickOutside);
      return () => window.removeEventListener('click', handleClickOutside);
    }
  }, [isExamMenuOpen]);

  // Load attempt and test on mount
  useEffect(() => {
    const fetchExamDetails = async () => {
      try {
        setLoading(true);
        setLoadError('');

        let test: any = null;
        let attemptObj: any = null;
        let resumedState: any = null;

        if (isDemoMode) {
          const { data } = await api.get('/tests/public/demo');
          test = data;
          attemptObj = { id: demoAttemptId || 'demo', mock_test_id: test.id };
        } else {
          // 1. Fetch active attempt
          const { data: attempt } = await api.get(`/attempts/${id}/review`).catch(async () => {
            // If no review exists, it means the attempt is in progress. Fetching current active attempt state.
            const { data: list } = await api.get('/attempts/history');
            const current = list.find((a: any) => a.id === id);
            return { data: { attempt: current } } as any;
          });
          attemptObj = attempt.attempt;
          if (Array.isArray(attempt.answers)) {
            resumedState = {
              answers: Object.fromEntries(attempt.answers.map((answer: any) => [answer.question_id, answer.student_answer]))
            };
          }

          // 2. Fetch full test details
          const { data: testData } = await api.get(`/tests/${attemptObj.mock_test_id}`);
          test = testData;
        }

        let restoredListeningTimeline: any = null;
        if (!isDemoMode && attemptObj?.status === 'completed') {
          navigate(`/attempts/${id}/result`, { replace: true });
          return;
        }
        if (!isDemoMode && test.sections?.some((section: any) => section.type === 'listening')) {
          const { data: timeline } = await api.get(`/attempts/${id}/listening/timeline`);
          restoredListeningTimeline = timeline;
          setListeningTimeline(timeline);
          serverClockAnchorRef.current = { serverNow: Date.parse(timeline.server_now), monotonicNow: performance.now() };
        }

        // Map DB types back to UI 13-types for student view
        if (test.sections) {
          test.sections.forEach((sec: any) => {
            sec.question_groups?.forEach((grp: any) => {
              grp.questions?.forEach((q: any) => {
                if (q.extra_data_json?.original_type) {
                  q.question_type = q.extra_data_json.original_type;
                }
                normalizeMatchingQuestionType(q, grp.instruction || '');
              });
            });
          });
        }

        if (Array.isArray(test.sections) && test.sections.length > 1) {
          const sectionOrder: Record<string, number> = { listening: 0, reading: 1, writing: 2 };
          test = {
            ...test,
            sections: test.sections
              .map((section: any, index: number) => ({ section, index }))
              .sort((a: any, b: any) => (
                (sectionOrder[a.section.type] ?? 3) - (sectionOrder[b.section.type] ?? 3)
                || a.index - b.index
              ))
              .map(({ section }: any) => section)
          };
        }

        const firstSection = test.sections?.[0];
        const firstSectionNeedsAudio = firstSection?.type === 'listening';

        // 3. Initialize Zustand store. Listening tests wait for audio preload before the clock starts.
        const listeningAlreadyStarted = Boolean(restoredListeningTimeline?.audio_started_at);
        startExam(test, attemptObj, resumedState, {
          isActive: firstSectionNeedsAudio ? listeningAlreadyStarted : true,
          waitForListening: firstSectionNeedsAudio && !listeningAlreadyStarted,
        });
        let restoredSectionIndex = useExamStore.getState().activeSectionIndex;
        const restoredAnswers = useExamStore.getState().answers;
        // A cached section index without any saved answers is stale navigation state.
        // Start that empty mock attempt from its first section instead of dropping the student into Writing.
        if (
          test.sections?.length > 1 &&
          restoredSectionIndex > 0 &&
          Object.keys(restoredAnswers || {}).length === 0
        ) {
          useExamStore.getState().setActiveSection(0);
          restoredSectionIndex = 0;
        }
        const shouldShowListeningGate = firstSectionNeedsAudio && restoredSectionIndex === 0 && !listeningAlreadyStarted;
        setStartGateRequired(shouldShowListeningGate);
        setExamStartedByStudent(firstSectionNeedsAudio ? listeningAlreadyStarted : true);
        if (restoredListeningTimeline?.completion_notice_acknowledged_at) {
          setListeningCompletionPopupOpen(false);
        } else if (restoredListeningTimeline?.phase === 'answer_review') {
          setListeningCompletionPopupOpen(true);
        }
        if (restoredListeningTimeline?.phase === 'section_completed' && test.sections?.length > 1 && restoredSectionIndex === 0) {
          useExamStore.getState().setActiveSection(1);
        }
        setLoading(false);
      } catch (err) {
        console.error('Failed to initialize exam interface:', err);
        setLoadError('Could not load the exam because the connection or session was interrupted.');
        setLoading(false);
      }
    };
    fetchExamDetails();

    return () => {
      resetExam();
    };
  }, [id, startExam, resetExam, isDemoMode, demoAttemptId]);

  // Unified Countdown timer loop
  useEffect(() => {
    if (!isActive || isFinished || isFullMockAttempt || activeSection?.type === 'listening') return;
    const interval = setInterval(() => {
      tick();
    }, 1000);
    return () => clearInterval(interval);
  }, [activeSection?.type, isActive, isFinished, isFullMockAttempt, tick]);

  // Unified Autosave loop (every 10 seconds)
  useEffect(() => {
    if (!isActive || isFinished) return;
    const interval = setInterval(() => {
      autosave();
    }, activeSection?.type === 'listening' ? 2000 : 10000);
    return () => clearInterval(interval);
  }, [activeSection?.type, isActive, isFinished, autosave]);

  // Floating Highlighter logic for Reading passages
  const passageRef = useRef<HTMLDivElement>(null);
  const highlightTargetRef = useRef<HighlightTarget | null>(null);
  const selectedPassageTextRef = useRef('');
  const [highlightCoords, setHighlightCoords] = useState<{ top: number, left: number } | null>(null);
  const [highlightedPassages, setHighlightedPassages] = useState<Record<string, string>>({});

  const handleSelection = (event?: React.SyntheticEvent<HTMLElement>) => {
    const eventTarget = event?.target;
    if (activeSection?.type === 'listening' && eventTarget instanceof Element && eventTarget.closest('input, textarea, select, [contenteditable="true"], [data-listening-annotation-ui="true"]')) {
      highlightTargetRef.current = null;
      selectedPassageTextRef.current = '';
      setHighlightCoords(null);
      return;
    }
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;

    const text = selection.toString().trim();
    const anchorNode = selection.anchorNode;
    const focusNode = selection.focusNode;

    if (
      text.length > 0 &&
      anchorNode &&
      focusNode &&
      passageRef.current?.contains(anchorNode) &&
      passageRef.current?.contains(focusNode)
    ) {
      const range = selection.getRangeAt(0);
      const passageEl = activeSection?.type === 'listening'
        ? (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)?.closest<HTMLElement>('[data-listening-annotation-root]')
        : range.commonAncestorContainer.parentElement?.closest<HTMLElement>('[data-passage-id]');
      const endRoot = activeSection?.type === 'listening'
        ? (range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement)?.closest<HTMLElement>('[data-listening-annotation-root]')
        : passageEl;

      if (!passageEl || endRoot !== passageEl) {
        highlightTargetRef.current = null;
        setHighlightCoords(null);
        return;
      }

      const target = getHighlightTarget(range, passageEl);

      if (!target) {
        highlightTargetRef.current = null;
        setHighlightCoords(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      highlightTargetRef.current = target;
      selectedPassageTextRef.current = text;

      const toolbarWidth = 180;
      setHighlightCoords({
        top: Math.max(64, Math.min(window.innerHeight - 64, rect.top - 48)),
        left: Math.max(toolbarWidth / 2 + 8, Math.min(window.innerWidth - toolbarWidth / 2 - 8, rect.left + rect.width / 2)),
      });
    } else {
      highlightTargetRef.current = null;
      selectedPassageTextRef.current = '';
      setHighlightCoords(null);
    }
  };

  const applyHighlight = (event?: React.MouseEvent | React.PointerEvent) => {
    event?.preventDefault();
    event?.stopPropagation();

    const target = highlightTargetRef.current;

    if (!target) return;

    if (activeSection?.type === 'listening') {
      const groupId = String(target.passageId || '');
      if (!groupId) return;
      const existing = listeningNotes.find((item) => item.type === 'highlight' && item.partId === groupId && item.anchor.start === target.start && item.anchor.end === target.end && item.selectedText === selectedPassageTextRef.current);
      if (existing) {
        deletedListeningAnnotationIds.current.add(existing.id);
        setListeningNotes((current) => current.filter((item) => item.id !== existing.id));
      } else {
      const annotation: ReadingAnnotation = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `annotation-${Date.now()}`,
        partId: groupId,
        rootId: groupId,
        type: 'highlight',
        selectedText: selectedPassageTextRef.current,
        anchor: target,
        content: '',
        createdAt: new Date().toISOString(),
      };
      setListeningNotes((current) => [...current, annotation]);
      }
      window.getSelection()?.removeAllRanges();
      highlightTargetRef.current = null;
      selectedPassageTextRef.current = '';
      setHighlightCoords(null);
      return;
    }

    const passageEl = passageRef.current?.querySelector<HTMLElement>(`[data-passage-id="${target.passageId}"]`);

    try {
      if (passageEl && applyHighlightTarget(target, passageEl)) {
        setHighlightedPassages((current) => ({
          ...current,
          [target.passageId]: passageEl.innerHTML,
        }));
      }

      window.getSelection()?.removeAllRanges();
    } catch (e) {
      console.warn('Text selection highlight could not be applied.', e);
    }

    highlightTargetRef.current = null;
    selectedPassageTextRef.current = '';
    setHighlightCoords(null);
  };

  const addListeningNote = (event?: React.MouseEvent | React.PointerEvent) => {
    event?.preventDefault();
    event?.stopPropagation();
    const target = highlightTargetRef.current;
    const groupId = String(target?.passageId || '');
    const selectedText = selectedPassageTextRef.current;
    if (!target || !groupId || !selectedText) return;
    const annotation: ReadingAnnotation = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `annotation-${Date.now()}`,
      partId: groupId,
      rootId: groupId,
      type: 'note',
      selectedText,
      anchor: target,
      content: '',
      createdAt: new Date().toISOString(),
    };
    setListeningNotes((current) => [...current, annotation]);
    setActiveListeningNoteId(annotation.id);
    setListeningNotesOpen(true);
    window.getSelection()?.removeAllRanges();
    highlightTargetRef.current = null;
    selectedPassageTextRef.current = '';
    setHighlightCoords(null);
  };

  useEffect(() => {
    if (!listeningNotesOpen || !activeListeningNoteId) return;
    const frame = window.requestAnimationFrame(() => activeListeningNoteInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [activeListeningNoteId, listeningNotesOpen]);

  const copySelectedPassageText = async (event?: React.MouseEvent | React.PointerEvent) => {
    event?.preventDefault();
    event?.stopPropagation();

    const selectedText = selectedPassageTextRef.current || window.getSelection()?.toString().trim() || '';
    if (!selectedText) return;

    try {
      await navigator.clipboard.writeText(selectedText);
      setClipboardMessage('Copied from passage. You can paste it into an answer blank.');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = selectedText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setClipboardMessage('Copied from passage. You can paste it into an answer blank.');
    }

    window.setTimeout(() => setClipboardMessage(''), 1800);
    window.getSelection()?.removeAllRanges();
    highlightTargetRef.current = null;
    selectedPassageTextRef.current = '';
    setHighlightCoords(null);
  };

  const currentSectionTypeForClipboard = activeTest?.sections?.[activeSectionIndex]?.type;

  const blockClipboard = (event: React.ClipboardEvent) => {
    event.preventDefault();
  };

  const showClipboardWarning = useCallback(() => {
    setClipboardMessage('External content cannot be pasted during the writing test.');
    window.setTimeout(() => setClipboardMessage(''), 2800);
  }, []);

  const showReadingClipboardWarning = useCallback(() => {
    setClipboardMessage('Only text copied from the reading passage can be pasted into answers.');
    window.setTimeout(() => setClipboardMessage(''), 2800);
  }, []);

  const handleReadingAnswerPaste = useCallback((
    event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const pastedText = event.clipboardData.getData('text/plain').trim();
    const passageText = passageRef.current?.innerText || '';
    const normalizedPassageText = passageText.replace(/\s+/g, ' ').trim();
    const normalizedPastedText = pastedText.replace(/\s+/g, ' ').trim();
    const wasCopiedFromPassage = Boolean(
      normalizedPastedText &&
      normalizedPassageText.includes(normalizedPastedText)
    );

    if (!wasCopiedFromPassage) {
      showReadingClipboardWarning();
      return null;
    }

    setClipboardMessage('');
    return pastedText;
  }, [showReadingClipboardWarning]);

  const getSelectedTextareaText = (textarea: HTMLTextAreaElement) => (
    textarea.value.slice(textarea.selectionStart, textarea.selectionEnd)
  );

  const replaceTextareaSelection = (
    textarea: HTMLTextAreaElement,
    replacement: string,
    questionId: string
  ) => {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.setRangeText(replacement, start, end, 'end');
    setAnswer(questionId, textarea.value);
  };

  const handleWritingCopy = useCallback((event: React.ClipboardEvent<HTMLTextAreaElement>, questionId: string) => {
    event.preventDefault();
    event.stopPropagation();

    const selectedText = getSelectedTextareaText(event.currentTarget);
    if (!selectedText) return;

    internalClipboardRef.current = { text: selectedText, taskId: questionId };
    setClipboardMessage('');
  }, []);

  const handleWritingCut = useCallback((event: React.ClipboardEvent<HTMLTextAreaElement>, questionId: string) => {
    event.preventDefault();
    event.stopPropagation();

    const textarea = event.currentTarget;
    const selectedText = getSelectedTextareaText(textarea);
    if (!selectedText) return;

    internalClipboardRef.current = { text: selectedText, taskId: questionId };
    replaceTextareaSelection(textarea, '', questionId);
    setClipboardMessage('');
  }, [setAnswer]);

  const handleWritingPaste = useCallback((event: React.ClipboardEvent<HTMLTextAreaElement>, questionId: string) => {
    event.preventDefault();
    event.stopPropagation();

    const internalClipboard = internalClipboardRef.current;
    if (!internalClipboard?.text || internalClipboard.taskId !== questionId) {
      showClipboardWarning();
      return;
    }

    replaceTextareaSelection(event.currentTarget, internalClipboard.text, questionId);
    setClipboardMessage('');
  }, [setAnswer, showClipboardWarning]);

  const handleWritingDrop = useCallback((event: React.DragEvent<HTMLTextAreaElement>) => {
    event.preventDefault();
    event.stopPropagation();
    showClipboardWarning();
  }, [showClipboardWarning]);

  const showExamUI = !(startGateRequired && !examStartedByStudent);
  const isFullMock = isFullMockAttempt;
  const isLastSection = activeSectionIndex >= ((activeTest?.sections?.length || 1) - 1);
  const nextSection = activeTest?.sections?.[activeSectionIndex + 1];
  const activeGroups = activeSection?.question_groups || [];
  const listeningAudioUrl = activeSection?.type === 'listening'
    ? resolveListeningAudioUrl(activeTest?.audio_file || activeSection?.audio_file || activeGroups.find((group: any) => group.audio_url)?.audio_url || '')
    : '';
  const sectionQuestions = activeGroups.flatMap((g: any) => g.questions || []).sort((a: any, b: any) => a.question_number - b.question_number);
  const writingTasks = activeSection?.type === 'writing'
    ? sectionQuestions
      .filter((question: any) => question.question_type === 'WRITING_TASK')
      .sort((a: any, b: any) => (Number(a.order_no) || 0) - (Number(b.order_no) || 0))
    : [];
  const activeWritingTask = writingTasks[activeWritingTaskIndex] || writingTasks[0] || null;
  const activeWritingGroup = activeSection?.type === 'writing'
    ? activeGroups.find((group: any) => group.questions?.some((question: any) => question.id === activeWritingTask?.id)) || activeGroups[0]
    : null;
  const activeWritingAnswer = activeWritingTask ? String(answers[activeWritingTask.id] || '') : '';
  const activeWritingWordCount = activeWritingAnswer.trim() ? activeWritingAnswer.trim().split(/\s+/).length : 0;
  const activePassages = useMemo(
    () => activeGroups.map((group: any) => ({
      ...group,
      normalizedPassage: normalizePassageHtml(group.passage),
    })),
    [activeGroups]
  );
  const readingParts = useMemo(
    () => buildReadingParts(activeTest?.sections || []),
    [activeTest?.sections]
  );

  useEffect(() => {
    if (!activeQuestionId && sectionQuestions.length > 0) {
      let savedQuestionId: string | null = null;
      try {
        savedQuestionId = localStorage.getItem(`jawaaf_exam_active_question_${attemptId}`);
      } catch { /* Browser storage may be disabled. */ }
      const savedQuestion = sectionQuestions.find((question: any) => String(question.id) === String(savedQuestionId));
      setActiveQuestionId(savedQuestion?.id || sectionQuestions[0].id);
    }
  }, [sectionQuestions, activeQuestionId, attemptId]);

  useEffect(() => {
    if (!activeQuestionId || !attemptId) return;
    try {
      localStorage.setItem(`jawaaf_exam_active_question_${attemptId}`, String(activeQuestionId));
    } catch { /* Browser storage may be disabled. */ }
  }, [activeQuestionId, attemptId]);

  useEffect(() => {
    if (!activeTest || isFinished || isSubmitting || !hasExamProgress) return;
    const warning = 'Your exam progress may not have synced yet. Are you sure you want to leave?';
    const currentExamUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    let allowNextBack = false;
    window.history.pushState({ ...window.history.state, jawaafExamExitGuard: true }, '', currentExamUrl);

    const handlePopState = () => {
      if (allowNextBack) {
        allowNextBack = false;
        return;
      }
      if (!window.confirm(warning)) {
        window.history.pushState({ ...window.history.state, jawaafExamExitGuard: true }, '', currentExamUrl);
        return;
      }
      // The first back consumes the guard entry (same exam URL); go back once
      // more after approval to reach the page the student intended to visit.
      allowNextBack = true;
      window.history.back();
    };
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = warning;
    };
    const handleRouteClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const destination = new URL(link.href, window.location.href);
      if (destination.origin === window.location.origin && destination.pathname === window.location.pathname) return;
      if (!window.confirm(warning)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };

    window.addEventListener('popstate', handlePopState, true);
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleRouteClick, true);
    return () => {
      window.removeEventListener('popstate', handlePopState, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleRouteClick, true);
    };
  }, [activeTest, hasExamProgress, isFinished, isSubmitting]);

  const activeQuestionIndex = Math.max(0, sectionQuestions.findIndex((q: any) => q.id === activeQuestionId));
  const activeQuestionNumber = sectionQuestions[activeQuestionIndex]?.question_number || (activeQuestionIndex + 1);

  const currentListeningGroupIndex = Math.max(
    0,
    activeGroups.findIndex((g: any) => g.questions?.some((q: any) => q.id === activeQuestionId))
  );
  const currentListeningPartNumber = currentListeningGroupIndex + 1;
  const studentTestTakerLabel = testTakerId ? String(testTakerId).slice(-12).toUpperCase() : 'Guest';

  useEffect(() => {
    if (activeSection?.type !== 'listening' || !attemptId) return;
    let cancelled = false;
    const load = async () => {
      const key = `jawaaf-listening-annotations:${attemptId}`;
      let cached: ReadingAnnotation[] = [];
      try {
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(saved)) cached = saved;
        const deleted = JSON.parse(localStorage.getItem(`${key}:deleted`) || '[]');
        deletedListeningAnnotationIds.current = new Set(Array.isArray(deleted) ? deleted.map(String) : []);
      } catch {
        cached = [];
        deletedListeningAnnotationIds.current = new Set();
      }
      if (!cancelled) setListeningNotes(cached);
      if (attemptId === 'demo' || attemptId.startsWith('demo-') || !UUID_PATTERN.test(attemptId)) {
        if (!cancelled) setAnnotationsLoadedForListeningAttempt(attemptId);
        return;
      }
      const { data, error } = await supabase.from('reading_annotations').select('*').eq('attempt_id', attemptId).order('created_at', { ascending: true });
      if (cancelled) return;
      if (error) {
        console.warn('Could not load Listening annotations; using this device’s saved copy.', error);
        setAnnotationsLoadedForListeningAttempt(attemptId);
        return;
      }
      const allowedGroups = new Set(activeGroups.map((group: any) => String(group.id)));
      const remote: ReadingAnnotation[] = (data || [])
        .filter((row: any) => allowedGroups.has(String(row.part_id)))
        .map((row: any) => ({ id: row.id, partId: row.part_id, rootId: row.content_root_id, type: row.annotation_type, selectedText: row.selected_text, anchor: row.anchor, content: row.note_content || '', createdAt: row.created_at }));
      knownListeningAnnotationIds.current = new Set(remote.map((item) => item.id));
      const merged = new Map(remote.map((item) => [item.id, item]));
      cached.forEach((item) => merged.set(item.id, item));
      deletedListeningAnnotationIds.current.forEach((deletedId) => merged.delete(deletedId));
      setListeningNotes([...merged.values()]);
      setAnnotationsLoadedForListeningAttempt(attemptId);
    };
    void load();
    return () => { cancelled = true; };
  }, [activeSection?.id, activeGroups, attemptId]);

  useEffect(() => {
    if (activeSection?.type !== 'listening' || !attemptId || annotationsLoadedForListeningAttempt !== attemptId) return;
    try {
      localStorage.setItem(`jawaaf-listening-annotations:${attemptId}`, JSON.stringify(listeningNotes));
      localStorage.setItem(`jawaaf-listening-annotations:${attemptId}:deleted`, JSON.stringify([...deletedListeningAnnotationIds.current]));
    } catch { /* Notes remain editable for the current session if storage is unavailable. */ }
    if (attemptId === 'demo' || attemptId.startsWith('demo-') || !UUID_PATTERN.test(attemptId) || !listeningIsOnline) return;
    const timer = window.setTimeout(() => {
      const currentIds = new Set(listeningNotes.map((item) => item.id));
      const removed = [...new Set([
        ...[...knownListeningAnnotationIds.current].filter((id) => !currentIds.has(id)),
        ...deletedListeningAnnotationIds.current,
      ])];
      void (async () => {
        if (removed.length) {
          const { error } = await supabase.from('reading_annotations').delete().eq('attempt_id', attemptId).in('id', removed);
          if (error) throw error;
          removed.forEach((id) => { knownListeningAnnotationIds.current.delete(id); deletedListeningAnnotationIds.current.delete(id); });
        }
        if (listeningNotes.length) {
          const rows = listeningNotes.map((note) => ({ id: note.id, attempt_id: attemptId, part_id: note.partId, content_root_id: note.rootId, annotation_type: note.type, selected_text: note.selectedText, anchor: note.anchor, note_content: note.content, updated_at: new Date().toISOString() }));
          const { error } = await supabase.from('reading_annotations').upsert(rows, { onConflict: 'id' });
          if (error) throw error;
          listeningNotes.forEach((note) => knownListeningAnnotationIds.current.add(note.id));
        }
        try { localStorage.setItem(`jawaaf-listening-annotations:${attemptId}:deleted`, JSON.stringify([...deletedListeningAnnotationIds.current])); } catch { /* Remote copy is already saved. */ }
      })().catch((error) => console.warn('Could not sync Listening annotations; the device copy is retained.', error));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [activeSection?.id, attemptId, annotationsLoadedForListeningAttempt, listeningNotes, listeningIsOnline]);

  useLayoutEffect(() => {
    if (activeSection?.type !== 'listening') return;
    const roots = [...document.querySelectorAll<HTMLElement>('[data-annotation-root-id]')];
    const activeGroupId = String(activeGroups[currentListeningGroupIndex]?.id || '');
    renderTextAnnotations(roots, listeningNotes.filter((item) => item.partId === activeGroupId));
  }, [activeSection?.type, activeGroups, currentListeningGroupIndex, listeningNotes, activeQuestionId]);

  useLayoutEffect(() => {
    const note = pendingListeningNoteRef.current;
    if (!note || activeSection?.type !== 'listening' || !listeningQuestionPanelRef.current) return;
    const root = [...document.querySelectorAll<HTMLElement>('[data-annotation-root-id]')]
      .find((candidate) => candidate.dataset.annotationRootId === note.rootId);
    const range = root ? getAnnotationRange(note.anchor, root) : null;
    if (!root || !range) return;
    const rect = range.getClientRects()[0] || range.getBoundingClientRect();
    const panel = listeningQuestionPanelRef.current;
    panel.scrollTo({ top: Math.max(0, panel.scrollTop + rect.top - panel.getBoundingClientRect().top - 72), behavior: 'smooth' });
    pendingListeningNoteRef.current = null;
  }, [activeSection?.type, activeQuestionId, listeningNotes]);

  const getSectionDurationMinutes = useCallback((section: any) => {
    if (Number(section?.duration) > 0) return Number(section.duration);
    if (section?.type === 'listening') return 30;
    if (section?.type === 'reading') return 60;
    if (section?.type === 'writing') return 60;
    return 60;
  }, []);

  const completeCurrentSection = useCallback(async (automatic = false) => {
    if (sectionTransitionInProgressRef.current || isSubmitting || isFinished) return;

    if (!isLastSection) {
      if (!automatic) {
        const confirmSection = window.confirm(`Submit ${activeSection?.type || 'this'} section and continue to ${nextSection?.type || 'the next'} section? You can continue the same mock attempt.`);
        if (!confirmSection) return;
      }

    } else if (!automatic) {
      const confirmSubmit = window.confirm('Are you sure you want to submit your test? This will send your answers for scoring and teacher review.');
      if (!confirmSubmit) return;
    }

    sectionTransitionInProgressRef.current = true;
    setIsAdvancingSection(true);
    try {
      if (!isLastSection) {
        await autosave();
        if (attemptId !== 'demo' && useExamStore.getState().autosaveStatus === 'error') {
          throw new Error('The current section could not be saved.');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveSection(activeSectionIndex + 1);
        setActiveQuestionId(null);
        setActiveWritingTaskIndex(0);
        return;
      }

      await submitExam();
    } catch (error) {
      sectionTransitionInProgressRef.current = false;
      setIsAdvancingSection(false);
      throw error;
    }
  }, [activeSection?.type, activeSectionIndex, attemptId, autosave, isFinished, isLastSection, isSubmitting, nextSection?.type, setActiveSection, submitExam]);

  const handleSubmit = async () => {
    try {
      await completeCurrentSection(false);
    } catch (err) {
      if (isLastSection) {
        alert('Failed to submit exam. Check your connection.');
      } else {
        alert('Failed to save this section. Check your connection.');
      }
    }
  };

  const handleReconnectAndSave = async () => {
    try {
      setIsReconnecting(true);
      setReconnectMessage('');

      const session = await ensureFreshSession(300);
      if (!session?.access_token) {
        setReconnectMessage('Please sign in again in another tab, then return here and press Reconnect.');
        return;
      }

      await autosave();
      setReconnectMessage('Connection restored. Your latest answers are saved.');
      window.setTimeout(() => setReconnectMessage(''), 3000);
    } catch (err) {
      console.error('Reconnect failed:', err);
      setReconnectMessage('Reconnect failed. Keep this tab open; your answers are still saved on this device.');
    } finally {
      setIsReconnecting(false);
    }
  };

  useEffect(() => {
    if (!activeSection) return;
    const cachedSeconds = useExamStore.getState().sectionTimesRemaining?.[activeSection.id];
    const cachedAt = useExamStore.getState().sectionTimesUpdatedAt?.[activeSection.id];
    const elapsed = isActive && cachedAt ? Math.floor((Date.now() - cachedAt) / 1000) : 0;
    const sectionSeconds = typeof cachedSeconds === 'number'
      ? Math.max(0, cachedSeconds - elapsed)
      : getSectionDurationMinutes(activeSection) * 60;
    sectionSecondsRef.current = sectionSeconds;
    setSectionSecondsRemaining(sectionSeconds);
    setSectionTimeRemaining(activeSection.id, sectionSeconds);
    sectionTransitionInProgressRef.current = false;
    expiredSectionIdRef.current = null;
    setIsAdvancingSection(false);
  }, [activeSection?.id, getSectionDurationMinutes, setSectionTimeRemaining]);

  useEffect(() => {
    if (!isFullMock || !isActive || isFinished || !activeSection?.id || activeSection?.type === 'listening') return;

    const interval = setInterval(() => {
      const current = sectionSecondsRef.current;
      if (current === null) return;
      if (current <= 1) {
        sectionSecondsRef.current = 0;
        setSectionSecondsRemaining(0);
        if (expiredSectionIdRef.current !== activeSection.id && !sectionTransitionInProgressRef.current) {
          expiredSectionIdRef.current = activeSection.id;
          clearInterval(interval);
          completeCurrentSection(true).catch((err) => {
            console.error('Automatic section submission failed:', err);
          });
        }
        return;
      }
      sectionSecondsRef.current = current - 1;
      setSectionSecondsRemaining(current - 1);
      setSectionTimeRemaining(activeSection.id, current - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSection?.id, activeSection?.type, completeCurrentSection, isActive, isFinished, isFullMock, setSectionTimeRemaining]);

  useEffect(() => {
    if (isFinished) {
      if (isDemoMode) {
        navigate('/demo-result');
      } else {
        navigate(`/attempts/${id}/result`);
      }
    }
  }, [id, isFinished, navigate, isDemoMode]);

  useEffect(() => {
    setHighlightedPassages({});
  }, [activeSection?.id]);

  useEffect(() => {
    setActiveWritingTaskIndex(0);
  }, [activeSection?.id]);

  useEffect(() => {
    if (activeSection?.type !== 'listening' || !listeningAudioUrl || !audioRef.current || isFinished) return;

    setAudioProgress(0);
    setAudioPlaying(false);
    setAudioAutoplayBlocked(false);
    setAudioReady(false);
    setAudioLoadError('');
    setAudioCheckPlaying(false);
    setAudioCheckProgress(0);
    setAudioCheckComplete(false);
    setAudioHasEnded(false);
    setAudioLoadingMessage('Loading listening audio...');
    audioRef.current.currentTime = 0;
    audioRef.current.playbackRate = 1;
    audioRef.current.load();
  }, [activeSection?.id, activeSection?.type, listeningAudioUrl, isFinished]);

  useEffect(() => {
    if (!examStartedByStudent || activeSection?.type !== 'listening' || !listeningAudioUrl || !audioRef.current || isFinished) return;
    if (listeningTimeline?.phase && listeningTimeline.phase !== 'audio_playing') return;
    const timelineStartedAt = Date.parse(listeningTimeline?.audio_started_at || '');
    if (Number.isFinite(timelineStartedAt) && listeningResumeSyncedRef.current !== attemptId) {
      const anchor = serverClockAnchorRef.current;
      const serverNow = anchor ? anchor.serverNow + performance.now() - anchor.monotonicNow : Date.now();
      const expectedPosition = Math.max(0, (serverNow - timelineStartedAt) / 1000);
      const duration = Number(listeningTimeline?.audio_duration_seconds) || audioRef.current.duration || 0;
      if (duration && expectedPosition >= duration) return;
      audioRef.current.currentTime = expectedPosition;
      audioRef.current.playbackRate = 1;
      listeningResumeSyncedRef.current = attemptId;
    }
    if (!audioRef.current.paused) return;

    const playPromise = audioRef.current.play();
    if (playPromise) {
      playPromise
        .then(() => {
          setAudioPlaying(true);
          setAudioAutoplayBlocked(false);
        })
        .catch(() => {
          setAudioPlaying(false);
          setAudioAutoplayBlocked(true);
        });
    }
  }, [activeSection?.id, activeSection?.type, attemptId, examStartedByStudent, listeningAudioUrl, listeningTimeline, isFinished]);

  useEffect(() => {
    if (activeSection?.type !== 'listening' || !listeningTimeline?.audio_ends_at || !attemptId || isFinished) return;
    let cancelled = false;
    const updateTimeline = async () => {
      const anchor = serverClockAnchorRef.current;
      if (!anchor) return;
      const serverNow = anchor.serverNow + performance.now() - anchor.monotonicNow;
      const audioEndsAt = Date.parse(listeningTimeline.audio_ends_at);
      const reviewEndsAt = Date.parse(listeningTimeline.review_ends_at || '');
      if (listeningTimeline.phase === 'audio_playing' && serverNow >= audioEndsAt) {
        audioRef.current?.pause();
        setAudioPlaying(false);
        setAudioHasEnded(true);
        const nextTimeline = { ...listeningTimeline, phase: 'answer_review' };
        setListeningTimeline(nextTimeline);
        setListeningCompletionPopupOpen(!listeningTimeline.completion_notice_acknowledged_at);
        api.get(`/attempts/${attemptId}/listening/timeline`).then(({ data }) => {
          if (cancelled) return;
          setListeningTimeline(data);
          serverClockAnchorRef.current = { serverNow: Date.parse(data.server_now), monotonicNow: performance.now() };
        }).catch((error) => console.warn('Listening phase sync will retry:', error));
      }
      if (Number.isFinite(reviewEndsAt)) {
        const remaining = Math.max(0, Math.ceil((reviewEndsAt - serverNow) / 1000));
        setListeningReviewSeconds(remaining);
        if (remaining === 0 && listeningExpiryHandledRef.current !== attemptId) {
          listeningExpiryHandledRef.current = attemptId;
          setListeningTimeline((current: any) => current ? { ...current, phase: 'section_completed' } : current);
          setListeningCompletionPopupOpen(false);
          if (isFullMockAttempt) {
            completeCurrentSection(true).catch((error) => {
              console.error('Could not advance after Listening review expired:', error);
              window.setTimeout(() => { listeningExpiryHandledRef.current = null; }, 3000);
            });
          } else {
            submitExam(true).catch((error) => {
              console.error('Automatic Listening submission will retry:', error);
              window.setTimeout(() => { listeningExpiryHandledRef.current = null; }, 3000);
            });
          }
        }
      }
    };
    updateTimeline();
    const interval = window.setInterval(updateTimeline, 250);
    const syncInterval = window.setInterval(async () => {
      try {
        const { data } = await api.get(`/attempts/${attemptId}/listening/timeline`);
        if (cancelled) return;
        setListeningTimeline(data);
        serverClockAnchorRef.current = { serverNow: Date.parse(data.server_now), monotonicNow: performance.now() };
        if (data.phase === 'answer_review' && !data.completion_notice_acknowledged_at) setListeningCompletionPopupOpen(true);
        if (data.phase === 'submitted') useExamStore.setState({ isFinished: true, isActive: false });
      } catch (error) {
        console.warn('Listening timeline refresh failed; local deadline remains active:', error);
      }
    }, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearInterval(syncInterval);
    };
  }, [activeSection?.type, attemptId, listeningTimeline?.audio_ends_at, listeningTimeline?.review_ends_at, listeningTimeline?.phase, listeningTimeline?.completion_notice_acknowledged_at, isFinished, isFullMockAttempt, completeCurrentSection, submitExam]);

  {/* Mobile warning banner — does NOT block access, just advises desktop for best experience */}
  {isMobileDevice && (
    <div className="fixed top-0 left-0 right-0 z-50 bg-amber-50 border-b border-amber-200 p-4 sm:p-6 text-center">
      <div className="max-w-xl mx-auto flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
          <span className="text-xl">⚠️</span>
        </div>
        <div className="flex-1">
          <p className="text-sm sm:text-base font-bold text-amber-800 mb-1">
            Best Experience on Desktop
          </p>
          <p className="text-xs sm:text-sm text-amber-700">
            Real IELTS exam simulation works best on a computer or laptop with a
            proper keyboard and screen. You can still practice on mobile, but for
            the full timed mock exam experience, please use a desktop.
          </p>
        </div>
      </div>
    </div>
  )}

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-slate-800 border-t-[#1E3A6E] rounded-full animate-spin"></div>
        <p className="mt-4 text-xs text-slate-400 font-medium">Loading IELTS Mock Exam Environment...</p>
      </div>
    );
  }

  if (!activeTest) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-5 py-10 text-[#05162E]">
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <WifiOff className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-[22px] font-black">Exam session needs reconnecting</h1>
          <p className="mt-3 text-[13px] font-semibold leading-6 text-slate-500">
            {loadError || 'Your exam could not be loaded. Keep this tab open and reconnect your session.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#294b77] px-5 text-[12px] font-black text-white shadow-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Reload Exam
          </button>
        </div>
      </div>
    );
  }

  // Audio playback is intentionally locked for IELTS-style listening.
  const startLockedAudio = () => {
    if (!audioRef.current) return;
    if (listeningTimeline?.phase === 'audio_playing' && listeningTimeline.audio_started_at) {
      const anchor = serverClockAnchorRef.current;
      const serverNow = anchor ? anchor.serverNow + performance.now() - anchor.monotonicNow : Date.now();
      const expectedPosition = Math.max(0, (serverNow - Date.parse(listeningTimeline.audio_started_at)) / 1000);
      const audioDuration = Number(listeningTimeline.audio_duration_seconds) || audioRef.current.duration || 0;
      if (audioDuration && expectedPosition < audioDuration && Math.abs(audioRef.current.currentTime - expectedPosition) > 1) audioRef.current.currentTime = expectedPosition;
      audioRef.current.playbackRate = 1;
      listeningResumeSyncedRef.current = attemptId;
    }
    audioRef.current.play()
      .then(() => {
        setAudioPlaying(true);
        setAudioAutoplayBlocked(false);
      })
      .catch(() => setAudioAutoplayBlocked(true));
  };

  const acknowledgeListeningReview = async () => {
    if (!listeningTimeline?.review_ends_at) return;
    try {
      if (attemptId && attemptId !== 'demo' && !attemptId.startsWith('demo-')) {
        const { data } = await api.post(`/attempts/${attemptId}/listening/completion-acknowledged`);
        setListeningTimeline(data);
        serverClockAnchorRef.current = { serverNow: Date.parse(data.server_now), monotonicNow: performance.now() };
      } else {
        setListeningTimeline((current: any) => ({ ...current, completion_notice_acknowledged_at: new Date().toISOString() }));
      }
      setListeningCompletionPopupOpen(false);
    } catch (error) {
      console.error('Could not save Listening completion notice acknowledgement:', error);
      setListeningStartError('Could not save this acknowledgement. Check your connection and try again.');
    }
  };

  const stopAudioCheck = (completed = false) => {
    const audio = audioRef.current;

    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    setAudioPlaying(false);
    setAudioAutoplayBlocked(false);
    setAudioCheckPlaying(false);
    setAudioCheckProgress(completed ? 100 : 0);
    if (completed) setAudioCheckComplete(true);
  };

  const startAudioCheck = () => {
    const audio = audioRef.current;
    if (!audio || !audioReady) return;

    setAudioLoadError('');
    setAudioAutoplayBlocked(false);
    setAudioCheckComplete(false);
    setAudioCheckProgress(0);
    audio.pause();
    audio.currentTime = 0;
    audio.playbackRate = 1;

    audio.play()
      .then(() => {
        setAudioPlaying(true);
        setAudioCheckPlaying(true);
      })
      .catch((error) => {
        setAudioCheckPlaying(false);
        setAudioAutoplayBlocked(true);
        setAudioLoadError(error?.message || 'Audio check could not start. Try again after checking your browser audio settings.');
      });
  };

  const updateAudioProgress = () => {
    if (!audioRef.current) return;
    const cur = audioRef.current.currentTime || 0;
    const dur = audioRef.current.duration || 0;
    setAudioCurrentTime(cur);
    if (dur && !isNaN(dur) && dur > 0) {
      setAudioDuration(dur);
    }
    if (audioCheckPlaying) {
      const sampleProgress = Math.min((cur / 15) * 100, 100);
      setAudioCheckProgress(sampleProgress);
      if (cur >= 15) {
        stopAudioCheck(true);
      }
      return;
    }
    if (dur && !isNaN(dur) && dur > 0) {
      setAudioProgress((cur / dur) * 100);
    }
  };

  const handleAudioSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !audioDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    audioRef.current.currentTime = pct * audioDuration;
    setAudioProgress(pct * 100);
    setAudioCurrentTime(pct * audioDuration);
  };

  const toggleAudioPlayback = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.play().then(() => {
        setAudioPlaying(true);
        setAudioAutoplayBlocked(false);
      }).catch(() => setAudioAutoplayBlocked(true));
    } else {
      audioRef.current.pause();
      setAudioPlaying(false);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => { });
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => { });
    }
  };

  const formatTime = (secs: number) => {
    const totalSecs = Math.max(0, Math.floor(Number(secs) || 0));
    const mins = Math.floor(totalSecs / 60);
    const remainingSecs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  const handleAudioReady = () => {
    const audio = audioRef.current;
    if (!audio) return;

    const bufferedEnd = audio.buffered.length > 0 ? audio.buffered.end(audio.buffered.length - 1) : 0;
    const bufferedPercent = audio.duration ? (bufferedEnd / audio.duration) * 100 : 0;
    setAudioProgress(Math.max(0, Math.min(100, bufferedPercent)));

    if (audio.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA || bufferedPercent >= 90) {
      setAudioReady(true);
      setAudioLoadingMessage('Listening audio is ready.');
    } else if (bufferedPercent > 0) {
      setAudioLoadingMessage(`Buffering listening audio... ${Math.round(bufferedPercent)}%`);
    }
  };

  const handleStartExam = async () => {
    if (activeSection?.type === 'listening' && (!listeningAudioUrl || !audioReady || !listeningNoticeAcknowledged)) return;
    if (listeningStartLockRef.current) return;
    listeningStartLockRef.current = true;
    setIsStartingListeningExam(true);
    setListeningStartError('');
    stopAudioCheck(false);
    try {
      if (activeSection?.type === 'listening' && attemptId && attemptId !== 'demo' && !attemptId.startsWith('demo-')) {
        const { data: timeline } = await api.post(`/attempts/${attemptId}/listening/start`);
        setListeningTimeline(timeline);
        serverClockAnchorRef.current = { serverNow: Date.parse(timeline.server_now), monotonicNow: performance.now() };
        listeningResumeSyncedRef.current = null;
      }
      if (activeSection?.type === 'listening' && audioRef.current) {
        audioRef.current.currentTime = 0;
      }
      beginExam();
      setExamStartedByStudent(true);
      if (activeSection?.type === 'listening') startLockedAudio();
    } catch (error: any) {
      console.error('Could not start Listening exam:', error);
      setListeningStartError(error.response?.data?.message || 'Could not verify the audio and start the exam. Please reconnect and try again.');
    } finally {
      listeningStartLockRef.current = false;
      setIsStartingListeningExam(false);
    }
  };

  const handleStartFreshAttempt = async () => {
    if (!activeTest?.id || !attemptId || !UUID_PATTERN.test(attemptId)) return;
    try {
      const { data } = await api.post('/attempts/start', {
        mock_test_id: activeTest.id,
        new_attempt: true,
      });
      navigate(`/attempts/${data.attempt.id}/exam`, { replace: true });
    } catch (error: any) {
      console.error('Failed to start a fresh attempt:', error);
      window.alert(error.response?.data?.message || 'Could not start a new attempt. Please try again.');
    }
  };

  const submitButtonLabel = !isLastSection
    ? `Submit ${activeSection?.type || 'Section'}`
    : isFullMock
      ? 'Final Submit'
      : 'Submit Test';

  if (activeSection?.type === 'reading') {
    return (
      <ReadingExamWorkspace
        testTitle={activeTest.title}
        testTakerId={testTakerId || attemptId || 'Guest'}
        attemptId={attemptId || 'demo'}
        parts={readingParts}
        answers={answers}
        readOnly={isFinished}
        activeQuestionId={activeQuestionId}
        onActivateQuestion={setActiveQuestionId}
        onAnswer={setAnswer}
        onPasteText={handleReadingAnswerPaste}
        passageRef={passageRef}
        timeRemaining={isFullMock ? (sectionSecondsRemaining ?? secondsRemaining) : secondsRemaining}
        autosaveStatus={autosaveStatus}
        onSubmit={handleSubmit}
        onStartFreshAttempt={handleStartFreshAttempt}
        isSubmitting={isSubmitting || isAdvancingSection}
        formatTime={formatTime}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-0 flex flex-col bg-[#F8FAFC] select-none sm:overflow-y-auto"
      style={{ height: '100dvh', width: '100vw', overflow: isMobileDevice ? 'auto' : 'hidden' }}
      onCopy={currentSectionTypeForClipboard === 'writing' ? blockClipboard : undefined}
      onCut={blockClipboard}
      onPaste={blockClipboard}
    >
      {listeningAudioUrl && (
        <audio
          ref={audioRef}
          src={listeningAudioUrl}
          preload="auto"
          controls={false}
          controlsList="nodownload noplaybackrate noremoteplayback"
          onCanPlayThrough={handleAudioReady}
          onProgress={handleAudioReady}
          onLoadedData={handleAudioReady}
          onPlay={() => { setAudioPlaying(true); setAudioAutoplayBlocked(false); }}
          onPlaying={() => {
            const audio = audioRef.current;
            const anchor = serverClockAnchorRef.current;
            if (audio && anchor && listeningTimeline?.phase === 'audio_playing' && listeningTimeline.audio_started_at) {
              const expectedPosition = Math.max(0, (anchor.serverNow + performance.now() - anchor.monotonicNow - Date.parse(listeningTimeline.audio_started_at)) / 1000);
              if (Math.abs(audio.currentTime - expectedPosition) > 2 && expectedPosition < Number(listeningTimeline.audio_duration_seconds)) audio.currentTime = expectedPosition;
            }
            setAudioPlaying(true);
            setAudioAutoplayBlocked(false);
          }}
          onWaiting={() => { setAudioPlaying(false); setAudioLoadingMessage('Buffering listening audio...'); }}
          onError={() => {
            setAudioLoadError('Listening audio could not be loaded. Ask the admin to upload the file again.');
            setAudioReady(false);
          }}
          onTimeUpdate={updateAudioProgress}
          onEnded={() => {
            setAudioPlaying(false);
            const anchor = serverClockAnchorRef.current;
            const now = anchor ? anchor.serverNow + performance.now() - anchor.monotonicNow : Date.now();
            const audioEnd = Date.parse(listeningTimeline?.audio_ends_at || '');
            setAudioHasEnded(!Number.isFinite(audioEnd) || now >= audioEnd);
          }}
          onRateChange={() => {
            if (audioRef.current && audioRef.current.playbackRate !== 1) {
              audioRef.current.playbackRate = 1;
            }
          }}
          onPause={() => {
            if (examStartedByStudent && !audioRef.current?.ended && !isFinished) {
              setAudioPlaying(false);
              audioRef.current?.play().catch(() => setAudioAutoplayBlocked(true));
            }
          }}
          className="hidden"
        />
      )}

      {startGateRequired && !examStartedByStudent && (
        <div className="absolute inset-0 z-[100] flex flex-col overflow-hidden bg-[#F8FAFC] text-[#05162E]">
          {/* Compact header */}
          <div
            className="h-[56px] sm:h-[64px] text-white px-4 sm:px-6 flex items-center justify-between shrink-0 border-b border-[#294b77]/40"
            style={{ background: 'linear-gradient(to right, #294b77 0%, #294b77 100%)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <JawaafLogo isWhite className="h-7 sm:h-8 w-auto shrink-0" />
              <div className="min-w-0">
                <h2 className="truncate text-[13px] sm:text-[15px] font-black tracking-wide">{activeTest?.title || 'Listening Test'}</h2>
                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.18em] text-white/65 mt-0.5">
                  Audio Readiness Check
                  {(() => {
                    try {
                      const desc = activeTest?.description;
                      if (desc && desc.trim().startsWith('{')) {
                        const p = JSON.parse(desc);
                        if (p.is_recently_asked && p.asked_date) {
                          const d = new Date(`${p.asked_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                          return ` • Exam Date: ${d}`;
                        }
                      }
                    } catch {}
                    return '';
                  })()}
                </p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] sm:text-[11px] font-bold text-white/85">
              <Headphones className="h-3 sm:h-4 w-3 sm:w-4 text-emerald-300" /> IELTS Listening
            </div>
          </div>

          {/* Scrollable content — full screen questions below audio */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 md:px-10 md:py-10">
            <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 md:p-6">
                <div className="flex flex-col items-center text-center gap-3 sm:gap-4">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-[#EFF4FB] border border-[#2C4B78]/20 text-[#2C4B78] flex items-center justify-center shadow-sm">
                    <Headphones className="h-8 sm:h-10 w-8 sm:w-10" />
                  </div>
                  <div>
                    <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Before You Begin</p>
                    <h1 className="mt-1 sm:mt-2 text-[22px] sm:text-[26px] md:text-[32px] font-black text-[#05162E] leading-tight">Important Listening Test Instructions</h1>
                    <p className="mt-2 sm:mt-3 text-[12px] sm:text-[13px] font-semibold leading-relaxed text-slate-600">Please read the following instructions carefully before starting your Listening test.</p>
                  </div>
                </div>

                <div className="mt-3 sm:mt-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3 sm:gap-4">
                    <div>
                      <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400">Audio Status</p>
                      <p className={`mt-1 text-[12px] sm:text-[13px] font-black ${audioLoadError ? 'text-[#EE6055]' : audioReady ? 'text-[#2C4B78]' : 'text-[#1E3A6E]'}`}>
                        {audioLoadError || (listeningAudioUrl ? audioLoadingMessage : 'Listening audio has not been uploaded.')}
                      </p>
                    </div>
                    <div className={`h-8 sm:h-9 w-8 sm:w-9 rounded-xl flex items-center justify-center shrink-0 ${audioReady ? 'bg-[#EFF4FB] text-[#2C4B78]' : audioLoadError ? 'bg-[#FFF3F2] text-[#EE6055]' : 'bg-[#EFF4FB] text-[#1E3A6E]'
                      }`}>
                      {listeningAudioUrl && !audioReady && !audioLoadError && <Loader2 className="h-3 sm:h-4 w-3 sm:w-4 animate-spin" />}
                      {audioReady && <CheckCircle2 className="h-3 sm:h-4 w-3 sm:w-4" />}
                      {audioLoadError && <ClipboardX className="h-3 sm:h-4 w-3 sm:w-4" />}
                    </div>
                  </div>
                  <div className="mt-2 sm:mt-3 h-2 sm:h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${audioReady ? 100 : Math.max(audioProgress, 8)}%` }}
                      className="h-full bg-[#2C4B78] transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="mt-3 sm:mt-4 rounded-2xl border border-[#294b77]/15 bg-white p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                    <div className="min-w-0">
                      <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400">Headphone Check</p>
                      <p className="mt-1 text-[12px] sm:text-[13px] font-black text-[#05162E]">
                        {audioCheckPlaying
                          ? 'Playing a 15-second audio sample...'
                          : audioCheckComplete
                            ? 'Audio check complete. You can start the exam.'
                            : 'Play a short sample before starting the exam.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={audioCheckPlaying ? () => stopAudioCheck(false) : startAudioCheck}
                      disabled={!audioReady}
                      className="w-full sm:w-auto px-3 sm:px-4 py-2 sm:py-2.5 bg-[#EEF4FB] hover:bg-[#E5EEF9] disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-[#294b77] rounded-xl text-[11px] sm:text-[12px] font-black flex items-center justify-center gap-1 sm:gap-1.5 border border-[#294b77]/10"
                    >
                      {audioCheckPlaying ? <Volume2 className="h-3 sm:h-4 w-3 sm:w-4" /> : <Play className="h-3 sm:h-4 w-3 sm:w-4 fill-current" />}
                      {audioCheckPlaying ? 'Stop Check' : 'Play Audio Check'}
                    </button>
                  </div>
                  <div className="mt-2 sm:mt-3 h-2 sm:h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${audioCheckProgress}%` }}
                      className="h-full bg-[#EE6055] transition-all duration-300"
                    />
                  </div>
                  <p className="mt-2 text-[10px] sm:text-[11px] font-bold text-slate-500">
                    This check does not start the timer. The exam recording will restart from the beginning after Start Exam.
                  </p>
                </div>

                {listeningStartError && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold leading-5 text-rose-800">{listeningStartError}</p>}
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#294b77]/20 bg-[#F8FAFC] p-4 text-left text-xs font-semibold leading-5 text-slate-700 sm:text-sm">
                  <input type="checkbox" checked={listeningNoticeAcknowledged} onChange={(event) => setListeningNoticeAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#294b77]" />
                  <span>I have read and understood the examination instructions. I understand that once the test begins, it cannot be paused, restarted or cancelled by closing the browser.</span>
                </label>
                <div className="mt-3 sm:mt-5 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={handleStartExam}
                    disabled={!listeningAudioUrl || !audioReady || !listeningNoticeAcknowledged || isStartingListeningExam}
                    className="w-full sm:w-auto px-4 sm:px-5 py-2 sm:py-3 bg-[#2C4B78] hover:bg-[#1E3A6E] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-xl text-[12px] sm:text-[13px] font-black flex items-center justify-center gap-1 sm:gap-2 shadow-sm shadow-[#2C4B78]/20"
                  >
                    {isStartingListeningExam ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3 sm:h-4 w-3 sm:w-4 fill-current" />} {isStartingListeningExam ? 'Preparing Listening Test…' : 'Start Listening Test'}
                  </button>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400">Audio timeline begins only after the server verifies the test and you start.</p>
                </div>
              </section>

              <aside
                className="text-white rounded-2xl border border-[#294b77]/30 shadow-sm p-4 sm:p-5 md:p-6"
                style={{ background: 'linear-gradient(to right, #294b77 0%, #294b77 100%)' }}
              >
                <div className="mb-3 sm:mb-4 flex items-start gap-2">
                  <div className="h-7 w-1 rounded-full bg-[#EE6055]" />
                  <div>
                    <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.18em] text-[#EE6055]">Listening Rules</p>
                    <h3 className="mt-0.5 text-[15px] sm:text-[18px] font-black">Terms and Conditions</h3>
                  </div>
                </div>
                <div className="mt-3 sm:mt-4 space-y-3 text-[11px] sm:text-[12px] font-semibold leading-5 text-slate-300">
                  {[
                    'The Listening audio will play only once.',
                    'Once the test begins, it cannot be paused, restarted or reset.',
                    'The test duration depends on the actual length of the Listening audio.',
                    'Refreshing, closing your browser, switching tabs or leaving the exam will not stop or pause its timeline.',
                    'If you return, audio resumes at the current exam position. Missed audio cannot be replayed.',
                    'When the audio finishes, you will have exactly 3 minutes to check your answers.',
                    'The examination submits automatically when review time expires.',
                    'Your score is generated from answers successfully saved before the deadline.',
                    'Check your internet connection and headphones before starting.',
                  ].map((rule, index) => (
                    <div key={rule} className="grid grid-cols-[24px_1fr] gap-2">
                      <span className="h-6 w-6 rounded-lg bg-[#2C4B78]/45 border border-white/10 text-[#EE6055] flex items-center justify-center text-[10px] font-black">
                        {index + 1}
                      </span>
                      <p className="leading-tight">{rule}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-xl border border-rose-300/30 bg-rose-950/25 p-3 text-[11px] sm:text-xs font-bold leading-5 text-white">
                  <p className="text-[#ffaaa3]">Important Notice</p>
                  <p className="mt-1">Once you start, the examination continues even if you refresh, close your browser or leave. It submits automatically at the deadline, and the score uses your saved answers. Leaving does not cancel the attempt or prevent scoring.</p>
                </div>
              </aside>
            </div>
          </div>
        </div>
      )}

      {activeSection?.type === 'listening' && listeningCompletionPopupOpen && listeningTimeline?.phase === 'answer_review' && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="listening-complete-title" className="w-full max-w-[620px] rounded-2xl bg-white p-6 text-center text-[#05162E] shadow-2xl sm:p-9">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EFF4FB] text-[#294b77]"><Headphones className="h-7 w-7" /></div>
            <h2 id="listening-complete-title" className="mt-5 text-2xl font-black sm:text-3xl">Listening Audio Completed</h2>
            <p className="mt-2 text-sm font-medium text-slate-600">The listening audio has now finished.</p>
            <p className="mt-6 text-sm font-bold text-[#294b77]">You now have 3 minutes to check your answers.</p>
            <div className={`my-4 font-mono text-5xl font-black tabular-nums sm:text-6xl ${listeningReviewSeconds <= 30 ? 'text-rose-600' : listeningReviewSeconds <= 60 ? 'text-amber-600' : 'text-[#294b77]'}`}>{formatTime(listeningReviewSeconds)}</div>
            <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">Please review your answers before the test is automatically submitted. The review countdown continues while this notice is open.</p>
            {listeningStartError && <p role="alert" className="mt-4 text-xs font-semibold text-rose-700">{listeningStartError}</p>}
            <button type="button" onClick={acknowledgeListeningReview} className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#294b77] px-6 text-sm font-black text-white shadow-sm hover:bg-[#1E3A6E] sm:w-auto">Review My Answers</button>
          </section>
        </div>
      )}

      {activeSection?.type === 'listening' && listeningTimeline?.phase === 'section_completed' && isSubmitting && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4">
          <section role="status" className="w-full max-w-md rounded-2xl bg-white p-7 text-center text-[#05162E] shadow-2xl">
            <h2 className="text-2xl font-black">Time is up!</h2>
            <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">Your Listening test is being submitted automatically.</p>
            <Loader2 className="mx-auto mt-5 h-6 w-6 animate-spin text-[#294b77]" />
          </section>
        </div>
      )}

      {/* 1. Header Toolbar — only renders once the audio check is cleared */}
      {showExamUI && (
        <>
        {activeSection?.type === 'listening' ? (
        <header className="relative z-30 flex h-[56px] shrink-0 items-center justify-between border-b border-[#c8c8c8] bg-white px-3 text-slate-800 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <JawaafLogo className="h-8 w-auto max-w-[104px] shrink-0" />
            <div className="min-w-0 border-l border-slate-200 pl-3 sm:pl-5">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500 sm:text-[10px]">Test taker ID</p>
              <p className="text-[11px] font-semibold text-slate-800 sm:text-xs">{studentTestTakerLabel}</p>
              <span className="inline-flex items-center gap-1 text-[9px] font-semibold leading-none sm:text-[10px]" aria-live="polite">
                {audioLoadError ? <WifiOff className="h-3 w-3 text-rose-600" /> : audioPlaying ? <Volume2 className="h-3 w-3 text-emerald-600" /> : <Headphones className="h-3 w-3 text-slate-500" />}
                <span className={audioLoadError ? 'text-rose-700' : audioPlaying ? 'text-emerald-700' : 'text-slate-600'}>
                  {audioLoadError ? 'Audio error' : listeningTimeline?.phase === 'answer_review' || listeningTimeline?.phase === 'section_completed' ? 'Audio Completed' : audioHasEnded ? 'Audio Completed' : audioPlaying ? 'Audio is Playing' : audioAutoplayBlocked ? 'Audio needs attention' : audioReady ? 'Audio ready' : 'Audio loading'}
                </span>
                {audioAutoplayBlocked && examStartedByStudent && listeningTimeline?.phase === 'audio_playing' && <button type="button" onClick={startLockedAudio} className="ml-1 underline">Resume Audio</button>}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <div className="hidden items-center gap-1.5 px-1 text-[10px] font-semibold text-slate-600 sm:flex" title={listeningIsOnline ? 'Connected' : 'Offline'}>
              {listeningIsOnline ? <Wifi className="h-5 w-5 text-slate-700" /> : <WifiOff className="h-5 w-5 text-rose-600" />}
              <span className="hidden lg:inline">{listeningIsOnline ? 'Connected' : 'Offline'}</span>
            </div>
            {activeSection?.type === 'listening'
              ? listeningTimeline?.phase === 'answer_review' && (
                <div className={`rounded-md border px-2 py-1 text-right sm:px-3 ${listeningReviewSeconds <= 30 ? 'border-rose-300 bg-rose-50 text-rose-700' : listeningReviewSeconds <= 60 ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-300 text-slate-800'}`} aria-label={`Review time remaining ${formatTime(listeningReviewSeconds)}`}>
                  <span className="block text-[8px] font-semibold leading-tight sm:text-[9px]">Review Time Remaining</span>
                  <span className="font-mono text-xs font-bold tabular-nums sm:text-sm">{formatTime(listeningReviewSeconds)}</span>
                </div>
              )
              : <div className="rounded-md border border-slate-300 px-2 py-1 font-mono text-xs font-bold tabular-nums text-slate-800 sm:px-3 sm:text-sm" aria-label={`Time remaining ${formatTime(isFullMock ? (sectionSecondsRemaining ?? secondsRemaining) : secondsRemaining)}`}>
                {formatTime(isFullMock ? (sectionSecondsRemaining ?? secondsRemaining) : secondsRemaining)}
              </div>}
            <button type="button" onClick={() => setListeningNotesOpen((open) => !open)} aria-label={listeningNotesOpen ? 'Close notes' : 'Open notes'} aria-pressed={listeningNotesOpen} className={`flex h-9 w-9 items-center justify-center rounded-md ${listeningNotesOpen ? 'bg-slate-100 text-[#294b77]' : 'text-slate-500 hover:bg-slate-100'}`}>
              <StickyNote className="h-5 w-5" />
            </button>
            <div className="relative">
              <button id="exam-menu-btn" type="button" onClick={() => setIsExamMenuOpen((open) => !open)} aria-label="Examination menu" aria-expanded={isExamMenuOpen} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100">
                {isExamMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              {isExamMenuOpen && <div id="exam-menu" className="absolute right-0 top-11 z-50 w-48 border border-slate-200 bg-white p-2 shadow-lg">
                <button type="button" onClick={() => { setIsExamMenuOpen(false); toggleFullscreen(); }} className="w-full rounded px-2 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50">{isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}</button>
                <button type="button" onClick={() => { setIsExamMenuOpen(false); void handleSubmit(); }} disabled={isSubmitting || isAdvancingSection} className="mt-1 w-full rounded px-2 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{isSubmitting ? 'Ending test…' : isAdvancingSection ? 'Saving…' : 'End test'}</button>
              </div>}
            </div>
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-30 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-slate-900 px-4 py-3 text-slate-200 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Award className="h-5 w-5 text-[#1E3A6E] shrink-0" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-wide text-white">{activeTest.title}</h1>
              <span className="text-[10px] text-slate-400 font-semibold uppercase">
                {activeSection?.type} Section
                {(() => {
                  try {
                    const desc = activeTest?.description;
                    if (desc && desc.trim().startsWith('{')) {
                      const p = JSON.parse(desc);
                      if (p.is_recently_asked && p.asked_date) {
                        const d = new Date(`${p.asked_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        return ` • Asked: ${d}`;
                      }
                    }
                  } catch {}
                  return '';
                })()}
              </span>
            </div>
          </div>

          {/* Section Navigation Tabs */}
          <div className="order-3 flex w-full gap-1 overflow-x-auto rounded-xl border border-white/5 bg-slate-950 p-1 sm:order-none sm:w-auto">
            {activeSection?.type === 'writing' && writingTasks.length > 0 ? (
              writingTasks.map((task: any, idx: number) => (
                <button
                  key={task.id}
                  onClick={() => setActiveWritingTaskIndex(idx)}
                  className={`min-h-9 shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${activeWritingTaskIndex === idx
                    ? 'bg-[#1E3A6E] text-white'
                    : 'text-slate-400 hover:text-white'
                    }`}
                >
                  {task.extra_data_json?.task_type || `Task ${idx + 1}`}
                </button>
              ))
            ) : (
              activeTest.sections.map((sec: any, idx: number) => (
                <button
                  key={sec.id}
                  type="button"
                  disabled={isFullMock}
                  onClick={() => {
                    if (!isFullMock) setActiveSection(idx);
                  }}
                  className={`min-h-9 shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${activeSectionIndex === idx
                    ? 'bg-[#1E3A6E] text-white'
                    : isFullMock
                      ? 'text-slate-600'
                      : 'text-slate-400 hover:text-white'
                    }`}
                >
                  {sec.title}
                </button>
              ))
            )}
          </div>

          {/* Timer & Submit controls */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-6">
            <div className="hidden md:flex items-center gap-1.5 text-[10px] text-slate-500">
              <Save className={`h-3.5 w-3.5 ${autosaveStatus === 'saving' ? 'animate-spin text-[#1E3A6E]' : ''}`} />
              <span>
                {autosaveStatus === 'saving' ? 'Saving progress...' :
                  autosaveStatus === 'saved' ? 'Progress autosaved' :
                    autosaveStatus === 'error' ? 'Connection dropped!' : 'Exam Active'}
              </span>
            </div>

            <div className={`px-4 py-1.5 bg-slate-950 border rounded-xl flex items-center gap-2 font-mono text-sm font-bold ${(isFullMock ? (sectionSecondsRemaining || 0) : secondsRemaining) < 300 ? 'text-[#EE6055] border-[#EE6055]/30 bg-[#EE6055]/5' : 'text-emerald-400 border-emerald-500/30'
              }`}>
              <Timer className="h-4 w-4 animate-pulse" />
              <span>{formatTime(isFullMock ? (sectionSecondsRemaining ?? secondsRemaining) : secondsRemaining)}</span>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isAdvancingSection}
              className="flex min-h-10 items-center justify-center rounded-xl bg-[#1E3A6E] px-3 text-[12px] font-black text-white shadow-sm disabled:opacity-60 sm:hidden"
            >
              {isSubmitting ? 'Submitting...' : isAdvancingSection ? 'Saving...' : 'Submit'}
            </button>
          </div>
        </header>
      )}
      </>
      )}

      {showExamUI && (autosaveStatus === 'error' || reconnectMessage) && (
        <div className="z-20 flex shrink-0 flex-col gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-[#05162E] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-start gap-2">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="text-[12px] font-black">
                {autosaveStatus === 'error' ? 'Connection/session needs attention' : 'Exam recovery status'}
              </p>
              <p className="mt-0.5 text-[11px] font-bold text-amber-800">
                {reconnectMessage || 'Do not refresh or close this tab. Your answers are saved locally on this device while we reconnect.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReconnectAndSave}
            disabled={isReconnecting}
            className="flex min-h-9 items-center justify-center gap-2 rounded-xl bg-[#294b77] px-4 text-[11px] font-black text-white shadow-sm disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isReconnecting ? 'animate-spin' : ''}`} />
            {isReconnecting ? 'Reconnecting...' : 'Reconnect & Save'}
          </button>
        </div>
      )}

      {/* 2. Main CBT Split Screen Layout — only renders once the audio check is cleared */}
      {showExamUI && (
        <>
        {activeSection?.type === 'listening' ? (() => {
          const part = activeGroups[currentListeningGroupIndex];
          const partQuestions = sortQuestionsByNumber(part?.questions || []);
          const firstNumber = partQuestions[0]?.question_number;
          const lastNumber = partQuestions[partQuestions.length - 1]?.question_number;
          const rangeText = firstNumber && lastNumber
            ? `questions ${firstNumber}${firstNumber === lastNumber ? '' : `–${lastNumber}`}`
            : 'the questions below';
          const goToQuestion = (direction: -1 | 1) => {
            const next = sectionQuestions[activeQuestionIndex + direction];
            if (next) setActiveQuestionId(next.id);
          };

          return (
            <div className="relative flex min-h-0 flex-1 flex-col bg-white text-[#05162E]">
              <style>{`
                [data-listening-selection-scope], [data-listening-selection-scope] * { -webkit-user-select: text !important; user-select: text !important; }
                [data-listening-selection-scope] { scrollbar-width: none; -ms-overflow-style: none; }
                [data-listening-selection-scope]::-webkit-scrollbar { display: none; width: 0; height: 0; }
                [data-listening-selection-scope] * { font-family: inherit !important; }
                [data-listening-selection-scope] [style*="font-size"] { font-size: 1em !important; }
                [data-listening-summary-group] > div { border: 0 !important; border-radius: 0 !important; box-shadow: none !important; padding: 0 !important; }
              `}</style>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
                <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                  <section className="mx-3 mt-3 shrink-0 rounded-sm border border-[#d7d7d7] bg-[#f1f2ec] px-4 py-2 sm:mx-4 sm:px-5">
                    <h2 className="text-sm font-bold leading-5 text-black sm:text-base">Part {currentListeningPartNumber}</h2>
                    <p className="text-[13px] leading-5 text-black sm:text-[15px]">Listen and answer {rangeText}.</p>
                  </section>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
                  <main
                    ref={(node) => { listeningQuestionPanelRef.current = node; }}
                    className={`relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-5 pt-5 font-sans text-[15px] leading-6 text-black sm:px-6 ${listeningTimeline?.phase === 'section_completed' ? 'pointer-events-none select-none' : ''}`}
                    onMouseUp={handleSelection}
                    onKeyUp={handleSelection}
                    data-listening-selection-scope
                  >
                    <div ref={passageRef} className="min-w-0 w-full max-w-full">
                  {part ? (
                    <section id={`group-${part.id}`} data-passage-id={String(part.id)} data-annotation-root-id={String(part.id)} data-listening-annotation-root="true" className="scroll-mt-5">
                      {part.title && !/^part\s+\d+$/i.test(String(part.title).trim()) && <h3 className="mb-4 border-b border-slate-200 pb-2 text-base font-bold">{renderFormattedText(part.title)}</h3>}
                      {part.instruction && (
                        <div className="mb-5 text-[15px] leading-6">
                          {renderFormattedText(part.instruction)}
                        </div>
                      )}
                      <div className="space-y-5">
                        {buildOrderedQuestionBlocks(partQuestions, part.instruction || '', 'listening').map((block) => {
                          if (block.kind === 'flow-chart') return <ListeningFlowChartOptions key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} />;
                          if (block.kind === 'listening-matching' || isListeningMatchingTextBlock(block.questions)) {
                            return <div key={block.id} className="font-sans"><ListeningMatchingTextGroup questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} /></div>;
                          }
                          if (block.questions.length > 0 && block.questions.every(isListeningMapPlanQuestion)) {
                            return <ListeningVisualSelectionMatrix key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} kind="map" />;
                          }
                          if (block.questions.length > 0 && block.questions.every(isListeningLetterDiagramQuestion)) {
                            return <ListeningVisualSelectionMatrix key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} kind="diagram" />;
                          }
                          if (block.kind === 'summary') {
                            return <div key={block.id} data-listening-summary-group className="font-sans"><SummaryCompletionGroup questions={block.questions} values={answers} onChange={setAnswer} mode="light" onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} groupInstruction={part.instruction || ''} numberedListeningInputs /></div>;
                          }
                          return (
                            <div key={block.id} className="space-y-4 font-sans">
                              {isMultiSelectAnswerGroup(block.questions) ? (
                                <MultiSelectAnswerGroup questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} listeningExamStyle activeQuestionId={activeQuestionId} />
                              ) : (
                                <>
                                  {block.instruction && <div className="mb-3 text-[15px] leading-6">{renderFormattedText(block.instruction, `listening-instruction-${block.id}`)}</div>}
                                  {block.questions[0]?.question_type === 'MAP_LABELLING' && block.questions[0]?.extra_data_json?.map_image_url && (
                                    <img src={block.questions[0].extra_data_json.map_image_url} alt="Map to label" className="mx-auto max-h-[65vh] max-w-full object-contain" />
                                  )}
                                  {block.questions.map((question: any) => (
                                    <div key={question.id} id={`question-${question.id}`} data-question-id={question.id} className={`scroll-mt-6 py-3 ${activeQuestionId === question.id && !['MULTI_SELECT', 'SINGLE_MCQ'].includes(question.question_type) ? 'outline outline-1 outline-[#294b77]/25 outline-offset-4' : ''}`} onClick={() => setActiveQuestionId(question.id)}>
                                      <div className="min-w-0">
                                        <QuestionRenderer question={question} value={answers[question.id]} onChange={(value) => setAnswer(question.id, value)} mode="light" onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} listeningExamStyle={isListeningTypedTextInputQuestion(question) || ['MULTI_SELECT', 'SINGLE_MCQ'].includes(question.question_type)} />
                                      </div>
                                    </div>
                                  ))}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {partQuestions.length === 0 && <p className="text-sm text-slate-500">Questions for this Part are not available.</p>}
                    </section>
                  ) : <p className="text-sm text-slate-500">No Listening question groups are available.</p>}
                    </div>
                  </main>
                <nav data-listening-annotation-ui="true" aria-label="Question navigation" className="flex h-[64px] shrink-0 items-center justify-end gap-2 px-3 pb-2 md:h-auto md:w-[128px] md:items-end md:px-3 md:pb-5 md:pt-3">
                    <button type="button" disabled={activeQuestionIndex <= 0} onClick={() => goToQuestion(-1)} aria-label="Previous question" className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#4b4b4b] text-white hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft className="h-6 w-6" /></button>
                    <button type="button" disabled={activeQuestionIndex >= sectionQuestions.length - 1} onClick={() => goToQuestion(1)} aria-label="Next question" className="flex h-12 w-12 items-center justify-center rounded-sm bg-black text-white hover:bg-[#222] disabled:cursor-not-allowed disabled:opacity-40"><ArrowRight className="h-6 w-6" /></button>
                </nav>
                </div>
                  <footer className="z-20 flex min-h-[62px] shrink-0 items-center gap-1 border-t border-[#c8c8c8] bg-[#f8f8f8] px-2 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-4" aria-label="Listening question and part navigation">
                    <nav className="grid min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap" style={{ gridTemplateColumns: `repeat(${Math.max(activeGroups.length, 1)}, minmax(0, 1fr))` }} aria-label="Listening parts">
                      {activeGroups.map((group: any, index: number) => {
                        const questions = sortQuestionsByNumber(group.questions || []);
                        const answered = questions.filter((question: any) => {
                          const value = answers[question.id];
                          return Array.isArray(value) ? value.some((item) => String(item ?? '').trim()) : String(value ?? '').trim().length > 0;
                        }).length;
                        const isActive = index === currentListeningGroupIndex;
                        return <div key={group.id} className="flex h-[52px] min-w-0 items-center justify-center border-r border-slate-200 px-1.5 last:border-r-0 sm:px-2">
                          {isActive ? <div className="flex w-full min-w-0 items-center justify-center gap-1">
                            <div className="flex shrink-0 flex-col items-center leading-tight"><span className="text-[10px] font-bold text-black sm:text-xs">Part {index + 1}</span><span className="mt-0.5 text-[9px] text-slate-500">{answered} of {questions.length}</span></div>
                            <div className="flex min-w-0 flex-1 items-center justify-center gap-0 overflow-x-auto" aria-label={`Part ${index + 1} question navigator`}>
                              {questions.map((question: any) => {
                                const value = answers[question.id];
                                const isAnswered = Array.isArray(value) ? value.some((item) => String(item ?? '').trim()) : String(value ?? '').trim().length > 0;
                                const isCurrent = question.id === activeQuestionId;
                                return <div key={question.id} className="flex shrink-0 flex-col items-center gap-0.5"><span aria-hidden="true" className={`h-[3px] w-4 sm:w-[18px] ${isAnswered ? 'bg-[#258a2c]' : 'bg-[#d5d5d5]'}`} /><button type="button" onClick={() => setActiveQuestionId(question.id)} aria-current={isCurrent ? 'location' : undefined} aria-label={`Question ${question.question_number}${isAnswered ? ', answered' : ', unanswered'}`} className={`flex h-7 min-w-7 items-center justify-center rounded-sm px-1 text-[11px] font-medium tabular-nums sm:text-xs ${isCurrent ? 'border-2 border-[#3f91d0] bg-white text-slate-900' : 'border border-transparent text-slate-800 hover:border-slate-300'}`}>{question.question_number}</button></div>;
                              })}
                            </div>
                          </div> : <button type="button" onClick={() => questions[0] && setActiveQuestionId(questions[0].id)} className="flex min-w-0 items-center justify-center gap-1.5 text-[10px] text-slate-700 hover:text-[#1E3A6E] sm:gap-2 sm:text-xs"><span className="font-medium">Part {index + 1}</span><span className="text-slate-500">{answered} of {questions.length}</span></button>}
                        </div>;
                      })}
                    </nav>
                    <button type="button" onClick={() => { setIsExamMenuOpen(false); void handleSubmit(); }} disabled={isSubmitting || isAdvancingSection} aria-label="End listening test" className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#eeeeee] text-slate-700 hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60">{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}</button>
                  </footer>
                </div>
                {listeningNotesOpen && (
                  <aside className="flex max-h-[35vh] w-full shrink-0 flex-col border-t border-slate-300 bg-[#e9e9e9] md:max-h-none md:w-[280px] md:border-l md:border-t-0" aria-label="Notes">
                    <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-slate-300 bg-white px-4">
                      <h3 className="text-base font-medium text-slate-900">Notes</h3>
                      <button type="button" onClick={() => setListeningNotesOpen(false)} className="flex h-8 w-8 items-center justify-center rounded text-slate-700 hover:bg-slate-100" aria-label="Close notes"><X className="h-5 w-5" /></button>
                    </div>
                    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-1">
                      {listeningNotes.filter((note) => note.type === 'note').map((note) => {
                        const partIndex = activeGroups.findIndex((group: any) => String(group.id) === note.partId);
                        const noteQuestions = sortQuestionsByNumber(activeGroups[partIndex]?.questions || []);
                        const first = noteQuestions[0]?.question_number;
                        const last = noteQuestions[noteQuestions.length - 1]?.question_number;
                        const range = first && last ? `${first}${first === last ? '' : `–${last}`}` : '—';
                        const isActiveNote = activeListeningNoteId === note.id;
                        return <article key={note.id} className={`p-3 shadow-sm ${isActiveNote ? 'bg-[#2046cc] text-white' : 'bg-white text-slate-900'}`}>
                          <button type="button" onClick={() => {
                            pendingListeningNoteRef.current = note;
                            setActiveListeningNoteId(note.id);
                            if (noteQuestions[0]) setActiveQuestionId(noteQuestions[0].id);
                          }} className="mb-2 flex w-full items-baseline gap-2 text-left">
                            <strong className="shrink-0 text-sm">{range}</strong><span className={`line-clamp-2 text-sm italic ${isActiveNote ? 'text-white/90' : 'text-slate-700'}`}>{note.selectedText}</span>
                          </button>
                          <textarea ref={isActiveNote ? activeListeningNoteInputRef : null} value={note.content} onClick={(event) => event.stopPropagation()} onChange={(event) => setListeningNotes((current) => current.map((item) => item.id === note.id ? { ...item, content: event.target.value } : item))} placeholder="Start typing your note" aria-label={`Note for questions ${range}`} className="min-h-[72px] w-full resize-y rounded-sm border border-[#999] bg-white p-2 text-sm leading-5 text-slate-900 outline-none focus:border-[#294b77]" />
                          <div className="mt-2 flex justify-end"><button type="button" onClick={() => { deletedListeningAnnotationIds.current.add(note.id); setListeningNotes((current) => current.filter((item) => item.id !== note.id)); if (isActiveNote) setActiveListeningNoteId(null); }} className={`px-1 py-1 text-sm font-medium hover:underline ${isActiveNote ? 'text-white' : 'text-[#064b88]'}`}>Delete</button></div>
                        </article>;
                      })}
                      {listeningNotes.filter((note) => note.type === 'note').length === 0 && <p className="p-4 text-sm text-slate-500">Select text in a question and choose Note to add a private note.</p>}
                    </div>
                  </aside>
                )}
              </div>

              {highlightCoords && activeSection?.type === 'listening' && (
                <div data-listening-annotation-ui="true" style={{ top: highlightCoords.top, left: highlightCoords.left }} className="fixed z-50 flex -translate-x-1/2 overflow-hidden rounded border border-slate-900/10 bg-slate-950 text-xs font-bold text-white shadow-lg">
                  <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={addListeningNote} className="px-3 py-2 hover:bg-[#294b77]">Note</button>
                  <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={applyHighlight} className="border-l border-white/15 bg-[#7b3f48] px-3 py-2 hover:bg-[#65333b]">Highlight</button>
                </div>
              )}
            </div>
          );
        })() : (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto pb-20 lg:flex-row lg:overflow-hidden lg:pb-0">

          {/* Highlighter Tooltip overlay */}
          {highlightCoords && (
            <div
              style={{ top: highlightCoords.top, left: highlightCoords.left }}
              className="fixed z-50 flex overflow-hidden rounded-lg border border-slate-900/10 bg-slate-950 text-xs font-black text-white shadow-lg"
            >
              <button
                type="button"
                onPointerDown={copySelectedPassageText}
                onMouseDown={copySelectedPassageText}
                className="px-3 py-1.5 hover:bg-[#294b77] transition-colors"
              >
                Copy
              </button>
              <button
                type="button"
                onPointerDown={applyHighlight}
                onMouseDown={applyHighlight}
                className="border-l border-white/15 bg-yellow-300 px-3 py-1.5 text-slate-950 hover:bg-yellow-200 transition-colors"
              >
                Highlight
              </button>
            </div>
          )}

          {/* LEFT COLUMN: Passage (Reading) or Audio Deck (Listening) */}
          <div
            className="relative min-h-0 w-full shrink-0 overflow-y-visible border-b border-slate-200 bg-[#fbfbfa] px-4 py-5 sm:px-6 sm:py-6 lg:h-full lg:w-1/2 lg:flex-[0_0_50%] lg:overflow-y-scroll lg:border-b-0 lg:border-r lg:px-8 lg:py-7"
            onMouseUp={handleSelection}
            onKeyUp={handleSelection}
          >
            {activeSection?.type === 'listening' ? (
              /* Premium Listening Audio Interface */
              <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-6 py-8 text-center lg:gap-8 lg:py-12">
                <div className="w-24 h-24 rounded-full bg-[#1E3A6E]/10 border border-[#1E3A6E]/20 text-[#1E3A6E] flex items-center justify-center animate-pulse">
                  <Headphones className="h-10 w-10" />
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-[#05162E] font-serif">Simulated Listening Session</h2>
                  <p className="text-sm text-slate-500 leading-relaxed mt-2">
                    The full listening audio plays as one locked track. Continue answering the questions on the right as the recording progresses.
                  </p>
                </div>

                {/* Listening Audio Track Element */}
                {listeningAudioUrl ? (
                  <div className="sticky top-0 z-20 flex w-full flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5 lg:static">
                    <div className="w-12 h-12 rounded-full bg-[#1E3A6E] text-white flex items-center justify-center shrink-0 shadow-md">
                      {audioPlaying ? <Volume2 className="h-5 w-5" /> : <Play className="h-5 w-5 ml-1 fill-current" />}
                    </div>
                    <div className="flex-1 text-left space-y-2">
                      <span className="text-[11px] text-slate-500 font-bold uppercase tracking-widest block">
                        {audioAutoplayBlocked ? 'Browser blocked autoplay' : 'Audio playing automatically'}
                      </span>
                      <div className="relative w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${audioProgress}%` }}
                          className="absolute h-full bg-[#1E3A6E] rounded-full transition-all duration-300"
                        ></div>
                      </div>
                    </div>
                    {audioAutoplayBlocked && (
                      <button
                        type="button"
                        onClick={startLockedAudio}
                        className="px-3 py-2 bg-[#1E3A6E] hover:bg-[#162d57] text-white rounded-xl text-[11px] font-black flex items-center gap-2 shrink-0"
                      >
                        <Volume2 className="h-4 w-4" /> Start
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="w-full bg-amber-50 border border-amber-100 p-5 rounded-2xl text-[13px] font-bold text-amber-800">
                    Listening audio has not been uploaded for this section yet.
                  </div>
                )}
              </div>
            ) : activeSection?.type === 'writing' ? (
              <div className="flex flex-1 flex-col gap-5 py-2 sm:gap-6 sm:py-6">
                {activeWritingTask ? (
                  <>
                    <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
                      <div className="min-w-0">
                        <span className="px-2.5 py-1 bg-[#EFF4FB] text-[#1E3A6E] text-[10px] font-black uppercase tracking-wider rounded-md">
                          {activeWritingTask.extra_data_json?.task_type || 'Writing Task'}
                        </span>
                        <h2 className="mt-3 break-words text-xl font-extrabold leading-tight text-[#05162E] sm:text-2xl">
                          {activeWritingTask.extra_data_json?.task_title || activeWritingTask.extra_data_json?.task_type || 'Writing Task'}
                        </h2>
                        <p className="text-[12px] font-bold text-slate-500 mt-2">
                          Recommendation: {activeWritingTask.extra_data_json?.suggested_minutes || 40} minutes • Minimum {activeWritingTask.extra_data_json?.minimum_words || 250} words
                        </p>
                      </div>
                      <PenLine className="h-7 w-7 text-[#1E3A6E] shrink-0" />
                    </div>

                    {activeWritingTask.instruction && (
                      <div className="bg-[#EFF4FB] border border-[#1E3A6E]/10 rounded-2xl p-5 text-[13px] font-semibold text-[#1E3A6E] leading-relaxed">
                        {activeWritingTask.instruction}
                      </div>
                    )}

                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-[12px] font-black uppercase tracking-widest text-slate-400 mb-3">Prompt</h3>
                      <div className="text-[15px] font-semibold text-[#05162E] leading-relaxed whitespace-pre-wrap">
                        {renderFormattedBlockText(activeWritingTask.question_text, `writing-prompt-${activeWritingTask.id}`)}
                      </div>
                    </div>

                    {activeWritingTask.extra_data_json?.task_type === 'Task 1' && activeWritingGroup?.image_url && (
                      <img
                        src={activeWritingGroup.image_url}
                        alt="Task 1 visual"
                        loading="lazy"
                        className="w-full max-h-[420px] object-contain bg-white border border-slate-200 rounded-2xl shadow-sm"
                      />
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400">
                    <PenLine className="h-14 w-14 mb-4 text-slate-300" />
                    <h2 className="text-xl font-black text-[#05162E]">Writing tasks are not ready</h2>
                    <p className="text-sm font-semibold mt-2">Ask the admin to create Task 1 and Task 2 before publishing this test.</p>
                  </div>
                )}
              </div>
            ) : (
              /* Reading Passage HTML Render */
              <div ref={passageRef} className="ielts-passage-shell mb-12">
                <h2 className="ielts-passage-title text-[#05162E] border-b border-slate-200 pb-4">{activeSection?.title || 'Reading Passage'}</h2>
                <div className="space-y-10">
                  {activePassages.length > 0 ? activePassages.map((group: any, index: number) => (
                    <section key={group.id || index} className="scroll-mt-6">
                      <PassageIntroCard
                        title={group.title || `Reading Passage ${index + 1}`}
                        instruction={group.instruction}
                      />
                      {group.image_url && (
                        <img
                          src={group.image_url}
                          alt={`${group.title || 'Reading passage'} reference`}
                          loading="lazy"
                          className="mx-auto mb-6 h-auto w-full max-w-2xl rounded-xl border border-slate-200 shadow-sm"
                        />
                      )}
                      {group.normalizedPassage ? (
                        <div
                          data-passage-id={group.id || `active-passage-${index}`}
                          className="ielts-passage focus:outline-none select-text"
                          dangerouslySetInnerHTML={{ __html: highlightedPassages[group.id] ?? group.normalizedPassage }}
                        />
                      ) : (
                        <p className="text-[14px] font-semibold text-slate-400">No passage text uploaded for this group yet.</p>
                      )}
                    </section>
                  )) : (
                    <p className="text-[14px] font-semibold text-slate-400">No reading passage uploaded.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Interactive Questions column */}
          <div
            className="min-h-0 w-full min-w-0 bg-[#F8FAFC] p-4 sm:p-6 lg:h-full lg:w-1/2 lg:flex-[0_0_50%] lg:overflow-y-scroll lg:p-8 font-times"
          >
            <div style={{ display: 'none' }} aria-hidden="true" data-reading-layout-marker="split-scroll-active" />
            {activeSection?.type === 'writing' ? (
              <div className="flex h-full flex-col gap-5">
                <div className="sticky top-0 z-20 flex gap-2 rounded-2xl bg-[#F8FAFC]/95 py-2 backdrop-blur lg:static lg:bg-transparent lg:py-0">
                  {writingTasks.map((task: any, idx: number) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => setActiveWritingTaskIndex(idx)}
                      className={`min-h-11 flex-1 rounded-xl border py-3 text-[13px] font-black transition-all ${activeWritingTaskIndex === idx
                        ? 'bg-[#1E3A6E] border-[#1E3A6E] text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                    >
                      {task.extra_data_json?.task_type || `Task ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {activeWritingTask ? (
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex-1 flex flex-col overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-black text-[15px] text-[#05162E]">Writing Editor</h3>
                        <p className="text-[11px] font-bold text-slate-400 mt-1">
                          Internal copy, cut, and paste are allowed. External paste is blocked.
                        </p>
                      </div>
                      <div className={`px-3 py-1.5 rounded-xl text-[12px] font-black ${activeWritingWordCount >= (activeWritingTask.extra_data_json?.minimum_words || 250)
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-amber-50 text-amber-700'
                        }`}>
                        {activeWritingWordCount} words
                      </div>
                    </div>
                    {clipboardMessage && (
                      <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-[#EE6055]/20 bg-[#FFF3F2] px-4 py-3 text-[12px] font-black text-[#EE6055]">
                        <ClipboardX className="h-4 w-4 shrink-0" />
                        {clipboardMessage}
                      </div>
                    )}
                    <textarea
                      value={activeWritingAnswer}
                      onChange={(event) => setAnswer(activeWritingTask.id, event.target.value)}
                      onCopy={(event) => handleWritingCopy(event, activeWritingTask.id)}
                      onCut={(event) => handleWritingCut(event, activeWritingTask.id)}
                      onPaste={(event) => handleWritingPaste(event, activeWritingTask.id)}
                      onDrop={handleWritingDrop}
                      onContextMenu={(event) => event.preventDefault()}
                      placeholder="Write your answer here..."
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="off"
                      autoComplete="off"
                      data-gramm="false"
                      data-gramm_editor="false"
                      data-enable-grammarly="false"
                      className="min-h-[50vh] w-full flex-1 resize-none select-text bg-white p-4 text-[15px] leading-7 text-[#05162E] outline-none sm:min-h-[420px] sm:p-6"
                    />
                    <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-slate-100 bg-white px-5 py-3 text-[11px] font-bold text-slate-400">
                      <span>Minimum {activeWritingTask.extra_data_json?.minimum_words || 250} words</span>
                      <span>{autosaveStatus === 'saving' ? 'Saving...' : autosaveStatus === 'saved' ? 'Autosaved' : 'Autosave active'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 font-bold">
                    No writing tasks available.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-10">
                {activeSection?.type === 'reading' && clipboardMessage && (
                  <div className="sticky top-0 z-20 flex items-center gap-2 rounded-xl border border-[#EE6055]/20 bg-[#FFF3F2] px-4 py-3 text-[12px] font-black text-[#EE6055] shadow-sm">
                    <ClipboardX className="h-4 w-4 shrink-0" />
                    {clipboardMessage}
                  </div>
                )}
                {activeGroups.map((group: any) => (
                  <div key={group.id} className="space-y-6 mb-10">
                    {/* Group instruction banner */}
                    {!(group.questions?.length && group.questions.every((question: any) => question.question_type === 'SUMMARY_COMPLETION_OPTIONS')) && (
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <h3 className="font-extrabold text-[16px] text-[#05162E]">{group.title}</h3>
                        {group.instruction && (
                          <div className="mt-3 p-3 bg-blue-50 border border-blue-100 rounded-xl text-blue-800 text-[13px] font-medium">
                            <p>{renderFormattedText(group.instruction)}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Render questions inside group */}
                    <div className="space-y-6">
                      {buildOrderedQuestionBlocks(group.questions || [], group.instruction || '', activeSection?.type).map((block) => {
                          if (block.kind === 'flow-chart' && activeSection?.type === 'listening') return <ListeningFlowChartOptions key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} />;
                        if (block.kind === 'matching') {
                          const headingQuestion = getMatchingHeadingQuestion(block.questions, block.instruction || group.instruction || '');
                          if (headingQuestion) {
                            return (
                              <MatchingHeadingsGroup
                                key={block.id}
                                questions={block.questions}
                                instruction={block.instruction || group.instruction || ''}
                                answers={answers}
                                onAnswer={setAnswer}
                                onActivateQuestion={setActiveQuestionId}
                              />
                            );
                          }
                          // Fall through to standard rendering if options are missing
                        }

                        if (block.kind === 'summary') {
                          return (
                            <SummaryCompletionGroup
                              key={block.id}
                              questions={block.questions}
                              values={answers}
                              onChange={setAnswer}
                              mode="light"
                              onActivateQuestion={setActiveQuestionId}
                              activeQuestionId={activeQuestionId}
                              groupInstruction={group.instruction || ''}
                              onPasteText={activeSection?.type === 'reading' ? handleReadingAnswerPaste : undefined}
                              numberedReadingInputs={activeSection?.type === 'reading'}
                            />
                          );
                        }

                        if (block.kind === 'listening-matching' || (activeSection?.type === 'listening' && isListeningMatchingTextBlock(block.questions))) {
                          return (
                            <ListeningMatchingTextGroup
                              key={block.id}
                              questions={block.questions}
                              instruction={block.instruction}
                              values={answers}
                              onChange={setAnswer}
                              onActivateQuestion={setActiveQuestionId}
                            />
                          );
                        }

                        if (activeSection?.type === 'listening' && block.questions.length > 0 && block.questions.every(isListeningMapPlanQuestion)) {
                          return <ListeningVisualSelectionMatrix key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} kind="map" />;
                        }

                        if (activeSection?.type === 'listening' && block.questions.length > 0 && block.questions.every(isListeningLetterDiagramQuestion)) {
                          return <ListeningVisualSelectionMatrix key={block.id} questions={block.questions} instruction={block.instruction} values={answers} onChange={setAnswer} onActivateQuestion={setActiveQuestionId} activeQuestionId={activeQuestionId} kind="diagram" />;
                        }

                        return (
                          <div key={block.id} className="space-y-4">
                            {isMultiSelectAnswerGroup(block.questions) ? (
                              <MultiSelectAnswerGroup
                                questions={block.questions}
                                instruction={block.instruction}
                                values={answers}
                                onChange={setAnswer}
                                onActivateQuestion={setActiveQuestionId}
                                listeningExamStyle={activeSection?.type === 'listening'}
                                activeQuestionId={activeQuestionId}
                              />
                            ) : (
                              <>
                              {activeSection?.type === 'listening' && ['SINGLE_MCQ', 'MULTI_SELECT'].includes(block.questions[0]?.question_type)
                                ? block.instruction && <div className="mb-3 text-[15px] leading-6 text-black">{renderFormattedText(block.instruction, `listening-instruction-${block.id}`)}</div>
                                : <QuestionInstructionCard instruction={block.instruction} />}
                                {block.questions[0]?.question_type === 'MAP_LABELLING' && block.questions[0]?.extra_data_json?.map_image_url && (
                                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm my-4">
                                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-3">🗺️ Map / Plan — Label the locations</p>
                                    <img
                                      src={block.questions[0].extra_data_json.map_image_url}
                                      alt="Map to label"
                                      className="w-full max-h-96 object-contain rounded-xl border border-slate-100 bg-slate-50"
                                    />
                                  </div>
                                )}
                                {block.questions.map((question: any) => (
                                  <div
                                    key={question.id}
                                    id={`question-${question.id}`}
                                    className={`${activeSection?.type === 'listening' && ['SINGLE_MCQ', 'MULTI_SELECT'].includes(question.question_type)
                                      ? 'scroll-mt-6 py-3'
                                      : `flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm transition-all sm:flex-row sm:items-start sm:p-6 ${activeQuestionId === question.id
                                      ? 'border-[#1E3A6E]/50'
                                      : 'border-slate-200'
                                      }`}`}
                                    onClick={() => setActiveQuestionId(question.id)}
                                  >
                                    {!(activeSection?.type === 'listening' && ['SINGLE_MCQ', 'MULTI_SELECT'].includes(question.question_type)) && <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E3A6E] text-[13px] font-black text-white shadow-md">{question.question_number}</div>}

                                    <div className="min-w-0 flex-1">
                                      {!(activeSection?.type === 'listening' && ['SINGLE_MCQ', 'MULTI_SELECT'].includes(question.question_type)) && <div className="flex justify-end mb-2">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFlag(question.id);
                                          }}
                                          className={`p-1.5 rounded-lg transition-colors ${flaggedQuestions.includes(question.id)
                                            ? 'text-amber-500 bg-amber-500/10'
                                            : 'text-slate-400 hover:text-[#1E3A6E] hover:bg-[#EFF4FB]'
                                            }`}
                                          title="Flag for review"
                                        >
                                          <Flag className="h-4 w-4 fill-current" />
                                        </button>
                                      </div>}

                                      <QuestionRenderer
                                        question={question}
                                        value={answers[question.id]}
                                        onChange={(val) => setAnswer(question.id, val)}
                                        mode="light"
                                        onPasteText={activeSection?.type === 'reading' ? handleReadingAnswerPaste : undefined}
                                        listeningExamStyle={activeSection?.type === 'listening' && ['SINGLE_MCQ', 'MULTI_SELECT'].includes(question.question_type)}
                                        activeQuestionId={activeQuestionId}
                                        onActivateQuestion={setActiveQuestionId}
                                      />
                                    </div>
                                  </div>
                                ))}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}
        </>
      )}

      {/* 3. Bottom Palette Navigation Dock — only renders once the audio check is cleared */}
      {showExamUI && (
        <>
        {activeSection?.type === 'listening' ? null : (
        <footer className={`fixed inset-x-0 bottom-0 z-40 flex max-h-[72dvh] shrink-0 select-none flex-col gap-4 overflow-hidden border-t border-slate-200 bg-white px-4 pb-4 pt-2 text-slate-500 shadow-[0_-4px_20px_rgba(15,23,42,0.10)] transition-transform duration-300 lg:static lg:max-h-none lg:translate-y-0 lg:flex-row lg:items-center lg:justify-between lg:overflow-visible lg:px-6 lg:py-4 ${isPaletteOpen ? 'translate-y-0' : 'translate-y-[calc(100%-56px)]'
          }`}>
          <button
            type="button"
            onClick={() => setIsPaletteOpen(current => !current)}
            className="flex min-h-11 w-full items-center justify-between rounded-xl bg-[#F8FAFC] px-4 text-[12px] font-black uppercase tracking-wide text-[#05162E] lg:hidden"
            aria-expanded={isPaletteOpen}
          >
            <span>Question Palette</span>
            <ChevronUp className={`h-4 w-4 transition-transform ${isPaletteOpen ? 'rotate-180' : ''}`} />
          </button>

          <div className="flex max-w-full flex-wrap gap-2 overflow-x-auto py-1">
            {(activeSection?.type === 'writing' ? writingTasks : sectionQuestions).map((q: any, idx: number) => {
              const isAnswered = answers[q.id] !== undefined && answers[q.id] !== '';
              const isFlagged = flaggedQuestions.includes(q.id);
              const isActiveQ = activeSection?.type === 'writing' ? activeWritingTaskIndex === idx : activeQuestionId === q.id;

              return (
                <button
                  key={q.id}
                  onClick={() => {
                    if (activeSection?.type === 'writing') {
                      setActiveWritingTaskIndex(idx);
                    } else {
                      setActiveQuestionId(q.id);
                    }
                    setIsPaletteOpen(false);
                  }}
                  className={`${activeSection?.type === 'writing' ? 'px-4 w-auto' : 'w-9'} flex h-9 min-w-9 items-center justify-center rounded-xl text-[13px] font-bold transition-all ${isActiveQ ? 'ring-2 ring-[#1E3A6E]/30 scale-110 z-10 shadow-lg' : ''
                    } ${isFlagged
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : isAnswered
                        ? 'bg-[#1E3A6E] text-white hover:bg-[#162d57]'
                        : 'bg-white border border-slate-300 text-slate-500 hover:bg-[#F8FAFC]'
                    }`}
                >
                  {activeSection?.type === 'writing' ? (q.extra_data_json?.task_type || `Task ${idx + 1}`) : q.question_number}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex shrink-0 flex-wrap gap-3 text-[10px] font-black uppercase tracking-widest text-slate-500 sm:gap-5">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-[#1E3A6E]"></div>
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-amber-500"></div>
              <span>Flagged</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-white border border-slate-300"></div>
              <span>Unanswered</span>
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={isSubmitting || isAdvancingSection}
            className="flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#1E3A6E] px-8 py-3 text-[14px] font-black uppercase tracking-wide text-white shadow-md transition-all hover:bg-[#162d57] sm:w-auto"
          >
            <CheckCircle2 className="h-5 w-5" /> {isAdvancingSection ? 'Saving section...' : submitButtonLabel}
          </button>
        </footer>
      )}
        </>
      )}

    </div>
  );
}

const getLetterLabel = (index: number) => String.fromCharCode(65 + index);

const cleanMatchingRangeFromInstruction = (instruction: string) => instruction
  .replace(/\s*\(\s*questions?\s+\d+\s*[-–]\s*\d+\s*\)/gi, '')
  .replace(/^\s*questions?\s+\d+\s*[-–]\s*\d+\s*/gim, '')
  .trim();

const getMatchingOptionListTitle = (question: any, instruction: string) => {
  const savedTitle = question?.extra_data_json?.list_title
    || question?.extra_data_json?.box_title
    || question?.extra_data_json?.options_title;
  if (savedTitle && !(question?.question_type === 'MATCHING' && /^list of options$/i.test(savedTitle))) return savedTitle;

  const listMatch = instruction.match(/\blist of (?:the )?([a-z][a-z -]*?)(?=\s+(?:below|above|following)\b|[.,;!?\n]|$)/i);
  if (listMatch?.[1]) {
    const label = listMatch[1].trim().replace(/\s+/g, ' ');
    return `List of ${label.replace(/\b\w/g, (letter) => letter.toUpperCase())}`;
  }
  return 'List of Statements';
};

const ReadingMatchingMatrixGroup = ({
  questions,
  instruction,
  answers,
  onAnswer,
  onActivateQuestion,
  activeQuestionId,
}: {
  questions: any[];
  instruction: string;
  answers: Record<string, any>;
  onAnswer: (questionId: string, value: any) => void;
  onActivateQuestion: (questionId: string) => void;
  activeQuestionId: string | null;
}) => {
  const orderedQuestions = sortQuestionsByNumber(questions);
  const options: string[] = orderedQuestions.find((question) => Array.isArray(question.options_json) && question.options_json.length)?.options_json || [];
  const first = orderedQuestions[0]?.question_number;
  const last = orderedQuestions[orderedQuestions.length - 1]?.question_number;
  const range = first && last ? (first === last ? `Question ${first}` : `Questions ${first}–${last}`) : 'Questions';
  const isInformation = orderedQuestions[0]?.question_type === 'MATCHING_INFORMATION';
  const isFeatures = orderedQuestions[0]?.question_type === 'MATCHING';
  const visibleInstruction = isFeatures ? cleanMatchingRangeFromInstruction(instruction) : instruction;
  const isPassageLabels = options.length > 0 && options.every((option) => /^(?:paragraph|section)\s+[a-z0-9]+$/i.test(String(option).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()));
  const optionTitle = isFeatures
    ? getMatchingOptionListTitle(orderedQuestions[0], instruction)
    : orderedQuestions[0]?.extra_data_json?.list_title || orderedQuestions[0]?.extra_data_json?.box_title || orderedQuestions[0]?.extra_data_json?.options_title || 'List of Options';
  const showOptionList = options.length > 0 && !(isInformation && isPassageLabels);

  return (
    <section className={`mb-6 scroll-mt-4 text-[14px] leading-[1.35] text-black ${isFeatures ? 'font-sans' : 'font-times'}`}>
      <h4 className="mb-2 text-[16px] font-bold">{range}</h4>
      {visibleInstruction && (
        <div className="mb-3 whitespace-pre-wrap text-[14px] leading-[1.35]">
          {renderFormattedBlockText(visibleInstruction, `reading-matching-instruction-${orderedQuestions[0]?.id || 'group'}`)}
        </div>
      )}
      <div className="max-w-full overflow-x-auto border border-[#777] bg-white">
        <table
          className="w-full table-fixed border-collapse"
          style={{ minWidth: `${Math.max(520, 280 + options.length * 44)}px` }}
          aria-label={`${range} matching answers`}
        >
          <thead>
            <tr className="h-10 border-b-2 border-black">
              <th scope="col" style={{ width: `calc(100% - ${options.length * 44}px)` }} className="min-w-[220px] px-3 py-2 text-left font-normal sm:min-w-[280px]" />
              {options.map((_, index) => (
                <th key={index} scope="col" className="w-12 min-w-11 border-l border-[#777] px-2 py-2 text-center text-[14px] font-bold">
                  {getLetterLabel(index)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orderedQuestions.map((question) => (
              <tr key={question.id} id={`question-${question.id}`} className="border-b border-[#777] last:border-b-0" onClick={() => onActivateQuestion(question.id)}>
                <th scope="row" style={{ width: `calc(100% - ${options.length * 44}px)` }} className="min-w-[220px] break-words px-3 py-2.5 text-left font-normal sm:min-w-[280px]">
                  <span className={`mr-2 inline-block px-1 font-bold ${activeQuestionId === question.id ? 'outline outline-2 outline-[#4389c8] outline-offset-2' : ''}`}>{question.question_number}</span>
                  <span className="font-normal" data-annotation-root-id={`question-${question.id}`}>
                    {renderFormattedBlockText(getReadingMatchingQuestionText(question), `reading-matching-question-${question.id}`)}
                  </span>
                </th>
                {options.map((option, index) => {
                  const letter = getLetterLabel(index);
                  const selectedValue = answers[question.id];
                  const selected = selectedValue === option || selectedValue === letter || selectedValue === `${letter}.`;
                  return (
                    <td key={`${question.id}-${index}`} className="w-12 min-w-11 border-l border-[#777] px-2 py-2 text-center align-middle">
                      <input
                        type="radio"
                        name={`reading-matching-${question.id}`}
                        value={letter}
                        aria-label={`Question ${question.question_number}, option ${letter}`}
                        checked={selected}
                        onFocus={() => onActivateQuestion(question.id)}
                        onChange={() => onAnswer(question.id, option)}
                        className="h-4 w-4 cursor-pointer accent-[#1E3A6E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4389c8]"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showOptionList && (
        <div className="mt-4 w-fit max-w-full overflow-x-auto border border-[#777] bg-white">
          <h5 className="border-b border-[#777] px-3 py-2 text-left font-bold">{optionTitle}</h5>
          <table className="w-full border-collapse">
            <tbody>
              {options.map((option, index) => (
                <tr key={`${index}-${option}`} className="border-b border-[#aaa] last:border-b-0">
                  <th scope="row" className="w-12 border-r border-[#aaa] px-3 py-2 text-left align-top font-bold">{getLetterLabel(index)}</th>
                  <td className="px-3 py-2">{renderFormattedBlockText(option, `reading-matching-option-${orderedQuestions[0]?.id}-${index}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

const MatchingHeadingsList = ({ questions, instruction }: { questions: any[]; instruction: string }) => {
  const headingQuestion = getMatchingHeadingQuestion(questions, instruction);

  if (!headingQuestion) return null;

  return (
    <div className="bg-[#EFF4FB] border border-[#1E3A6E]/20 rounded-2xl p-5 shadow-sm">
      <h3 className="text-center font-black text-[#1E3A6E] text-[15px] mb-4">List of Headings</h3>
      <div className="grid gap-2 text-[14px] text-[#05162E]">
        {headingQuestion.options_json.map((option: string, index: number) => (
          <div key={index} className="grid grid-cols-[42px_1fr] gap-3 leading-snug">
            <span className="font-black">{toRoman(index + 1)}</span>
            <span>{option}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const MatchingHeadingsGroup = ({
  questions,
  instruction,
  answers,
  onAnswer,
  onActivateQuestion,
}: {
  questions: any[];
  instruction: string;
  answers: Record<string, any>;
  onAnswer: (questionId: string, value: any) => void;
  onActivateQuestion: (questionId: string) => void;
}) => {
  const headingQuestion = getMatchingHeadingQuestion(questions, instruction);
  const headingQuestions = getMatchingHeadingQuestions(questions, instruction);

  if (!headingQuestion || headingQuestions.length === 0) return null;

  return (
    <div className="space-y-5">
      <MatchingHeadingsList questions={questions} instruction={instruction} />

      <div className="grid gap-3">
        {headingQuestions.map((question) => (
          <div
            key={question.id}
            id={`question-${question.id}`}
            className="grid grid-cols-[44px_minmax(120px,1fr)_104px] sm:grid-cols-[48px_minmax(150px,1fr)_120px] items-center gap-3 py-1.5"
            onClick={() => onActivateQuestion(question.id)}
          >
            <span className="text-[14px] font-bold text-[#05162E]">{question.question_number}</span>
            <span className="text-[14px] font-medium text-[#05162E] leading-snug">{renderFormattedText(question.question_text, `matching-heading-${question.id}`)}</span>
            <select
              value={answers[question.id] || ''}
              onChange={(event) => onAnswer(question.id, event.target.value)}
              className="w-full border border-slate-300 bg-white px-2 py-1.5 text-[13px] font-semibold text-[#05162E] outline-none focus:border-[#1E3A6E]"
            >
              <option value="">Select</option>
              {headingQuestion.options_json.map((_: string, index: number) => {
                const roman = toRoman(index + 1);
                return <option key={roman} value={roman}>{roman}</option>;
              })}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
};

const MATCHING_HEADING_DRAG_TYPE = 'application/x-jawaaf-reading-heading';

type MatchingHeadingDragPayload = {
  groupId: string;
  optionValue: string;
  sourceQuestionId: string | null;
};

type MatchingHeadingGroupView = {
  partId: string;
  groupId: string;
  instruction: string;
  questions: any[];
  options: string[];
};

const readMatchingHeadingDragPayload = (dataTransfer: DataTransfer): MatchingHeadingDragPayload | null => {
  try {
    const raw = dataTransfer.getData(MATCHING_HEADING_DRAG_TYPE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.groupId || !parsed?.optionValue) return null;
    return {
      groupId: String(parsed.groupId),
      optionValue: String(parsed.optionValue),
      sourceQuestionId: parsed.sourceQuestionId ? String(parsed.sourceQuestionId) : null,
    };
  } catch {
    return null;
  }
};

const getMatchingHeadingValue = (answer: unknown, options: string[]) => {
  const normalized = String(answer ?? '').trim().toLowerCase();
  if (!normalized) return '';
  const byRoman = options.findIndex((_, index) => toRoman(index + 1) === normalized);
  if (byRoman >= 0) return toRoman(byRoman + 1);
  const byText = options.findIndex((option) => option.trim().toLowerCase() === normalized);
  return byText >= 0 ? toRoman(byText + 1) : '';
};

const MatchingHeadingDragBank = ({
  group,
  answers,
  pendingHeading,
  onPickHeading,
  onDropBack,
  questionPanelRef,
}: {
  group: MatchingHeadingGroupView;
  answers: Record<string, any>;
  pendingHeading: MatchingHeadingDragPayload | null;
  onPickHeading: (payload: MatchingHeadingDragPayload | null) => void;
  onDropBack: (payload: MatchingHeadingDragPayload) => void;
  questionPanelRef: React.RefObject<HTMLDivElement | null>;
}) => {
  const usedValues = new Set(group.questions.map((question) => getMatchingHeadingValue(answers[question.id], group.options)).filter(Boolean));

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(MATCHING_HEADING_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    autoScrollAtPointer(questionPanelRef.current, event.clientY);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const payload = readMatchingHeadingDragPayload(event.dataTransfer);
    if (payload?.groupId === group.groupId && payload.sourceQuestionId) onDropBack(payload);
  };

  return (
    <section id={`matching-heading-bank-${group.groupId}`} className="mb-6 scroll-mt-4" aria-label="Matching Headings answer options">
      {group.instruction && <QuestionGroupHeader instruction={group.instruction} />}
      <h4 className="mb-3 font-sans text-[15px] font-bold text-black">List of Headings</h4>
      <div
        className="flex flex-col items-start gap-2"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        aria-describedby={`matching-heading-help-${group.groupId}`}
      >
        {group.options.map((option, index) => {
          const optionValue = toRoman(index + 1);
          const isUsed = usedValues.has(optionValue);
          if (isUsed) return null;
          const selected = pendingHeading?.groupId === group.groupId && pendingHeading.optionValue === optionValue;
          const payload: MatchingHeadingDragPayload = { groupId: group.groupId, optionValue, sourceQuestionId: null };
          return (
            <button
              key={`${optionValue}-${index}`}
              type="button"
              draggable
              aria-pressed={selected}
              data-matching-heading-option="true"
              aria-label={`Heading ${optionValue}: ${option}. Select this heading, then choose a passage gap.`}
              onClick={() => onPickHeading(selected ? null : payload)}
              onDragStart={(event) => {
                event.dataTransfer.setData(MATCHING_HEADING_DRAG_TYPE, JSON.stringify(payload));
                event.dataTransfer.setData('text/plain', option);
                event.dataTransfer.effectAllowed = 'move';
                onPickHeading(null);
              }}
              className={`max-w-full cursor-grab rounded-sm border border-[#999] bg-white px-2.5 py-1.5 text-left font-sans text-[15px] font-bold leading-5 text-black active:cursor-grabbing ${selected ? 'outline outline-2 outline-[#3f91d0]' : ''}`}
            >
              <span className="break-words">{option}</span>
            </button>
          );
        })}
      </div>
      <details id={`matching-heading-help-${group.groupId}`} className="mt-3 font-sans text-xs text-slate-600">
        <summary className="w-fit cursor-pointer text-[#064b88]">Help</summary>
        <p className="mt-1 max-w-sm leading-5">Drag a heading into a numbered passage gap. Keyboard: select a heading, then activate a gap. Press Escape to cancel. Click an assigned gap to return its heading.</p>
      </details>
    </section>
  );
};

const autoScrollAtPointer = (panel: HTMLElement | null, clientY: number) => {
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const edge = 64;
  if (clientY < rect.top + edge) panel.scrollBy({ top: -18, behavior: 'auto' });
  else if (clientY > rect.bottom - edge) panel.scrollBy({ top: 18, behavior: 'auto' });
};

type ReadingExamWorkspaceProps = {
  testTitle: string;
  testTakerId: string;
  attemptId: string;
  parts: ReadingPart[];
  answers: Record<string, any>;
  readOnly: boolean;
  activeQuestionId: string | null;
  onActivateQuestion: (questionId: string | null) => void;
  onAnswer: (questionId: string, value: any) => void;
  onPasteText: (event: React.ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => string | null;
  passageRef: React.RefObject<HTMLDivElement | null>;
  timeRemaining: number;
  autosaveStatus: string;
  onSubmit: () => void;
  onStartFreshAttempt: () => Promise<void>;
  isSubmitting: boolean;
  formatTime: (seconds: number) => string;
};

type PassageClickHandler = (event: React.MouseEvent<HTMLDivElement>) => void;

const ReadingPassageText = React.memo(({
  passage,
  passageId,
  clickHandlerRef,
  zones,
  passagePanelRef,
  onZoneClick,
  onZoneDrop,
  onHeadingDragStart,
}: {
  passage: string;
  passageId: string;
  clickHandlerRef: React.MutableRefObject<PassageClickHandler>;
  zones: MatchingHeadingZoneGroup[];
  passagePanelRef: React.RefObject<HTMLDivElement | null>;
  onZoneClick: (questionId: string, groupId: string, optionValue: string) => void;
  onZoneDrop: (questionId: string, groupId: string, payload: MatchingHeadingDragPayload) => void;
  onHeadingDragStart: () => void;
}) => {
  const { html } = useMemo(() => renderMatchingHeadingPassage(passage, zones), [passage, zones]);
  // Keep the dangerouslySetInnerHTML payload stable when the parent updates UI
  // state (for example, after mouseup opens the selection toolbar). A fresh
  // payload object makes React replace the passage subtree and breaks the
  // browser's native Selection anchor/focus boundaries.
  const passageMarkup = useMemo(() => ({ __html: html }), [html]);
  return (
    <div
      data-annotation-root-id={passageId}
      className="ielts-passage mx-auto max-w-3xl select-text font-sans text-[16px] leading-[1.62] text-black sm:text-[17px]"
      onClick={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (zone) {
          onZoneClick(zone.dataset.passageMatchingZone || '', zone.dataset.matchingHeadingGroup || '', zone.dataset.matchingHeadingOption || '');
          return;
        }
        clickHandlerRef.current(event);
      }}
      onDragStart={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone][draggable="true"]');
        if (!zone) return;
        const payload: MatchingHeadingDragPayload = {
          groupId: zone.dataset.matchingHeadingGroup || '',
          optionValue: zone.dataset.matchingHeadingOption || '',
          sourceQuestionId: zone.dataset.passageMatchingZone || null,
        };
        if (!payload.groupId || !payload.optionValue || !payload.sourceQuestionId) return;
        event.dataTransfer.setData(MATCHING_HEADING_DRAG_TYPE, JSON.stringify(payload));
        event.dataTransfer.setData('text/plain', zone.dataset.matchingHeadingDisplay || payload.optionValue);
        event.dataTransfer.effectAllowed = 'move';
        onHeadingDragStart();
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(MATCHING_HEADING_DRAG_TYPE)) return;
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (!zone) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        zone.setAttribute('data-drop-active', 'true');
        autoScrollAtPointer(passagePanelRef.current, event.clientY);
      }}
      onDragLeave={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        zone?.removeAttribute('data-drop-active');
      }}
      onDrop={(event) => {
        const zone = (event.target as Element).closest<HTMLElement>('[data-passage-matching-zone]');
        if (!zone) return;
        event.preventDefault();
        zone.removeAttribute('data-drop-active');
        const payload = readMatchingHeadingDragPayload(event.dataTransfer);
        if (payload) {
          onZoneDrop(zone.dataset.passageMatchingZone || '', zone.dataset.matchingHeadingGroup || '', payload);
        }
      }}
      onDragEnd={(event) => {
        (event.currentTarget as HTMLElement).querySelectorAll('[data-drop-active]').forEach((zone) => zone.removeAttribute('data-drop-active'));
      }}
      dangerouslySetInnerHTML={passageMarkup}
    />
  );
});

const NoteSelectedText = ({ text, partNumber, expanded, active, onToggle }: { text: string; partNumber: number; expanded: boolean; active: boolean; onToggle: () => void }) => {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [canExpand, setCanExpand] = useState(false);

  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element || expanded) return;
    const measure = () => setCanExpand(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [text, expanded]);

  return (
    <>
      <p ref={textRef} className={`mb-1 break-words text-sm leading-6 ${!expanded ? 'line-clamp-4' : ''} ${active ? 'text-white' : 'text-slate-900'}`}>
        <strong className="mr-2">Part {partNumber || '—'}</strong>
        <em>{text}</em>
      </p>
      {canExpand && (
        <button type="button" onClick={(event) => { event.stopPropagation(); onToggle(); }} className={`mb-3 text-sm ${active ? 'text-white' : 'text-[#064b88]'}`}>
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  );
};

type ReadingAnnotation = {
  id: string;
  partId: string;
  rootId: string;
  type: 'highlight' | 'note';
  selectedText: string;
  anchor: HighlightTarget;
  content: string;
  createdAt: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ReadingExamWorkspace = ({
  testTitle,
  testTakerId,
  attemptId,
  parts,
  answers,
  readOnly,
  activeQuestionId,
  onActivateQuestion,
  onAnswer,
  onPasteText,
  passageRef,
  timeRemaining,
  autosaveStatus,
  onSubmit,
  onStartFreshAttempt,
  isSubmitting,
  formatTime,
}: ReadingExamWorkspaceProps) => {
  const [activePartIndex, setActivePartIndex] = useState(0);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isResizing, setIsResizing] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'passage' | 'questions'>('passage');
  const [isOnline, setIsOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(() => new Set());
  const [annotations, setAnnotations] = useState<ReadingAnnotation[]>([]);
  const [pendingHeading, setPendingHeading] = useState<MatchingHeadingDragPayload | null>(null);
  const [selectionToolbar, setSelectionToolbar] = useState<{ target: HighlightTarget; text: string; partId: string; left: number; top: number } | null>(null);
  const [annotationSaveState, setAnnotationSaveState] = useState<'saved' | 'saving' | 'local' | 'error'>('saved');
  const [annotationsLoadedForAttempt, setAnnotationsLoadedForAttempt] = useState<string | null>(null);
  const selectionRef = useRef<{ target: HighlightTarget; text: string; partId: string } | null>(null);
  const knownAnnotationIds = useRef<Set<string>>(new Set());
  const locallyDeletedAnnotationIds = useRef<Set<string>>(new Set());
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const annotationsRef = useRef<ReadingAnnotation[]>([]);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const questionPanelRef = useRef<HTMLDivElement>(null);
  const notesListRef = useRef<HTMLDivElement>(null);
  const pendingNoteNavigation = useRef<ReadingAnnotation | null>(null);
  const passageNoteClickRef = useRef<PassageClickHandler>(() => undefined);
  const activePart = parts[activePartIndex];
  const questions = activePart?.questions || [];
  const matchingHeadingGroups = useMemo<MatchingHeadingGroupView[]>(() => parts.flatMap((part) => part.groups.flatMap((group: any) => (
    buildOrderedQuestionBlocks(group.questions || [], group.instruction || '', 'reading')
      .filter((block) => block.kind === 'matching' && Boolean(getMatchingHeadingQuestion(block.questions, block.instruction || group.instruction || '')))
      .map((block) => {
        const ordered = [...block.questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0));
        const headingQuestion = getMatchingHeadingQuestion(ordered, block.instruction || group.instruction || '');
        return {
          partId: part.id,
          groupId: String(ordered[0]?.id || headingQuestion?.id || block.id),
          instruction: block.instruction || group.instruction || '',
          questions: getMatchingHeadingQuestions(ordered, block.instruction || group.instruction || ''),
          options: headingQuestion?.options_json || [],
        };
      })
  ))), [parts]);
  const activeMatchingHeadingGroups = useMemo(
    () => matchingHeadingGroups.filter((group) => group.partId === activePart?.id),
    [matchingHeadingGroups, activePart?.id],
  );
  const matchingHeadingPassage = useMemo(() => renderMatchingHeadingPassage(
    activePart?.passage || '',
    matchingHeadingGroups.filter((group) => group.partId === activePart?.id).map((group) => ({
      groupId: group.groupId,
      zones: group.questions.map((question) => {
        const optionValue = getMatchingHeadingValue(answers[question.id], group.options);
        const optionIndex = group.options.findIndex((_, index) => toRoman(index + 1) === optionValue);
        return {
          questionId: String(question.id),
          questionNumber: question.question_number,
          ...getMatchingHeadingGapMapping(question),
          groupId: group.groupId,
          optionValue,
          optionText: optionIndex >= 0 ? group.options[optionIndex] : '',
          active: question.id === activeQuestionId,
        };
      }),
    }))
  ), [activePart?.id, activePart?.passage, matchingHeadingGroups, answers, activeQuestionId]);
  const allQuestions = parts.flatMap((part) => part.questions);
  const activeGlobalQuestionIndex = allQuestions.findIndex((question) => question.id === activeQuestionId);
  const firstQuestionNumber = questions[0]?.question_number ?? '—';
  const lastQuestionNumber = questions[questions.length - 1]?.question_number ?? '—';
  const answeredCount = questions.filter((question: any) => {
    const answer = answers[question.id];
    return Array.isArray(answer) ? answer.some((item) => String(item || '').trim()) : String(answer ?? '').trim().length > 0;
  }).length;
  const notes = annotations.filter((item) => item.type === 'note').sort((a, b) => {
    const partDifference = parts.findIndex((part) => part.id === a.partId) - parts.findIndex((part) => part.id === b.partId);
    return partDifference || a.anchor.start - b.anchor.start || a.createdAt.localeCompare(b.createdAt);
  });

  useEffect(() => {
    let cancelled = false;
    const loadAnnotations = async () => {
      const localKey = `jawaaf-reading-annotations:${attemptId}`;
      const deletedKey = `${localKey}:deleted`;
      let cached: ReadingAnnotation[] = [];
      let localChangesPending = false;
      try {
        const parsed = JSON.parse(localStorage.getItem(localKey) || '[]');
        if (Array.isArray(parsed)) cached = parsed as ReadingAnnotation[];
        const deleted = JSON.parse(localStorage.getItem(deletedKey) || '[]');
        locallyDeletedAnnotationIds.current = new Set(Array.isArray(deleted) ? deleted.map(String) : []);
        localChangesPending = localStorage.getItem(`${localKey}:pending`) === 'true';
      } catch {
        cached = [];
        locallyDeletedAnnotationIds.current = new Set();
      }
      if (!cancelled) {
        annotationsRef.current = cached;
        setAnnotations(cached);
      }
      if (attemptId === 'demo' || attemptId.startsWith('demo-')) {
        if (!cancelled) { setAnnotationsLoadedForAttempt(attemptId); setAnnotationSaveState('local'); }
        return;
      }
      if (!UUID_PATTERN.test(attemptId)) {
        if (!cancelled) { setAnnotationsLoadedForAttempt(attemptId); setAnnotationSaveState('local'); }
        return;
      }
      const { data, error } = await supabase.from('reading_annotations').select('*').eq('attempt_id', attemptId).order('created_at', { ascending: true });
      if (cancelled) return;
      if (error) {
        console.warn('Could not load Reading annotations; using this device’s saved copy.', error);
        try { localStorage.setItem(`${localKey}:pending`, 'true'); } catch { /* Local cache write reports storage availability. */ }
        setAnnotationsLoadedForAttempt(attemptId);
        setAnnotationSaveState('local');
        return;
      }
      const remote = (data || []).map((row: any) => ({ id: row.id, partId: row.part_id, rootId: row.content_root_id, type: row.annotation_type, selectedText: row.selected_text, anchor: row.anchor, content: row.note_content || '', createdAt: row.created_at } as ReadingAnnotation));
      knownAnnotationIds.current = new Set(remote.map((item) => item.id));
      const merged = new Map(remote.map((item) => [item.id, item]));
      for (const item of annotationsRef.current) {
        if (localChangesPending || !merged.has(item.id)) merged.set(item.id, item);
      }
      for (const id of locallyDeletedAnnotationIds.current) merged.delete(id);
      const next = [...merged.values()];
      annotationsRef.current = next;
      setAnnotations(next);
      setAnnotationsLoadedForAttempt(attemptId);
      setAnnotationSaveState('saved');
    };
    void loadAnnotations();
    return () => { cancelled = true; };
  }, [attemptId]);

  useEffect(() => { annotationsRef.current = annotations; }, [annotations]);

  useEffect(() => {
    if (annotationsLoadedForAttempt !== attemptId) return;
    const localKey = `jawaaf-reading-annotations:${attemptId}`;
    let localSaved = true;
    try {
      localStorage.setItem(localKey, JSON.stringify(annotations));
      localStorage.setItem(`${localKey}:deleted`, JSON.stringify([...locallyDeletedAnnotationIds.current]));
      localStorage.setItem(`${localKey}:pending`, 'true');
    } catch (error) {
      localSaved = false;
      console.error('Could not save Reading annotations on this device.', error);
    }
    if (attemptId === 'demo' || attemptId.startsWith('demo-') || !UUID_PATTERN.test(attemptId) || !isOnline) {
      setAnnotationSaveState(localSaved ? 'local' : 'error');
      return;
    }
    setAnnotationSaveState('saving');
    const timer = window.setTimeout(() => {
      const snapshot = annotationsRef.current;
      const currentIds = new Set(snapshot.map((annotation) => annotation.id));
      saveQueue.current = saveQueue.current.then(async () => {
        const removed = [...new Set([
          ...[...knownAnnotationIds.current].filter((id) => !currentIds.has(id)),
          ...locallyDeletedAnnotationIds.current,
        ])];
        if (removed.length) {
          const { error } = await supabase.from('reading_annotations').delete().eq('attempt_id', attemptId).in('id', removed);
          if (error) throw error;
          removed.forEach((id) => knownAnnotationIds.current.delete(id));
          removed.forEach((id) => locallyDeletedAnnotationIds.current.delete(id));
        }
        if (snapshot.length) {
          const rows = snapshot.map((annotation) => ({ id: annotation.id, attempt_id: attemptId, part_id: annotation.partId, content_root_id: annotation.rootId, annotation_type: annotation.type, selected_text: annotation.selectedText, anchor: annotation.anchor, note_content: annotation.content, updated_at: new Date().toISOString() }));
          const { error } = await supabase.from('reading_annotations').upsert(rows, { onConflict: 'id' });
          if (error) throw error;
          snapshot.forEach((annotation) => knownAnnotationIds.current.add(annotation.id));
        }
        try { localStorage.setItem(`${localKey}:deleted`, JSON.stringify([...locallyDeletedAnnotationIds.current])); } catch { /* Supabase save already succeeded. */ }
        try { localStorage.setItem(`${localKey}:pending`, 'false'); } catch { /* The synced data remains safe in Supabase. */ }
        setAnnotationSaveState('saved');
      }).catch((error) => {
        console.warn('Could not sync Reading annotations to Supabase; the device copy is retained.', error);
        setAnnotationSaveState(localSaved ? 'local' : 'error');
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [annotations, annotationsLoadedForAttempt, attemptId, isOnline]);

  // React replaces the passage's dangerouslySetInnerHTML subtree on renders, so
  // reapply saved marks after every commit (before paint) rather than only when
  // annotations or the active part changes. The helper is idempotent per anchor.
  useLayoutEffect(() => {
    const roots = [...document.querySelectorAll<HTMLElement>('[data-annotation-root-id]')];
    renderTextAnnotations(roots, annotations.filter((item) => item.partId === activePart?.id));
  });

  useLayoutEffect(() => {
    const note = pendingNoteNavigation.current;
    if (!note || note.partId !== activePart?.id) return;
    const didScroll = scrollPassageToNote(note);
    if (didScroll) pendingNoteNavigation.current = null;
  }, [activePart?.id, activePartIndex, annotations, passageRef]);

  const scrollPassageToNote = (note: ReadingAnnotation) => {
    const root = [...document.querySelectorAll<HTMLElement>('[data-annotation-root-id]')]
      .find((candidate) => candidate.dataset.annotationRootId === note.rootId);
    const range = root ? getAnnotationRange(note.anchor, root) : null;
    const panel = passageRef.current;
    if (!range || !panel) return false;
    const rect = range.getClientRects()[0] || range.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const top = panel.scrollTop + rect.top - panelRect.top - 72;
    panel.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    return true;
  };

  useEffect(() => () => clearTextAnnotations(), []);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(() => {
    if (!activeQuestionId) return;
    const frame = window.requestAnimationFrame(() => {
      const matchingGroup = activeMatchingHeadingGroups.find((group) => group.questions.some((question) => String(question.id) === String(activeQuestionId)));
      if (matchingGroup && matchingHeadingPassage.mappedGroupIds.has(matchingGroup.groupId)) {
        const zone = document.getElementById(`passage-matching-zone-${activeQuestionId}`);
        zone?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const bank = document.getElementById(`matching-heading-bank-${matchingGroup.groupId}`);
        if (bank && questionPanelRef.current?.contains(bank)) {
          bank.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }
      const questionElement = document.getElementById(`question-${activeQuestionId}`);
      if (questionElement && questionPanelRef.current?.contains(questionElement)) {
        questionElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeQuestionId, activePartIndex, activeMatchingHeadingGroups, matchingHeadingPassage.mappedGroupIds, mobilePanel]);

  const handleMatchingHeadingDrop = (targetQuestionId: string, targetGroupId: string, payload: MatchingHeadingDragPayload) => {
    const targetGroup = activeMatchingHeadingGroups.find((group) => group.groupId === targetGroupId);
    if (!targetGroup || payload.groupId !== targetGroupId || !targetGroup.options.length) return;
    const targetQuestion = targetGroup.questions.find((question) => String(question.id) === targetQuestionId);
    if (!targetQuestion || !targetGroup.options.some((_, index) => toRoman(index + 1) === payload.optionValue)) return;
    if (payload.sourceQuestionId === targetQuestionId) return;
    const targetCurrent = getMatchingHeadingValue(answers[targetQuestionId], targetGroup.options);
    const sourceQuestion = payload.sourceQuestionId
      ? targetGroup.questions.find((question) => String(question.id) === payload.sourceQuestionId)
      : null;
    if (payload.sourceQuestionId && !sourceQuestion) return;
    if (sourceQuestion) {
      onAnswer(String(sourceQuestion.id), targetCurrent || '');
    }
    onAnswer(targetQuestionId, payload.optionValue);
    setPendingHeading(null);
    onActivateQuestion(targetQuestionId);
    setMobilePanel('passage');
  };

  const handleMatchingHeadingZoneClick = (questionId: string, groupId: string, currentValue: string) => {
    if (pendingHeading?.groupId === groupId) {
      handleMatchingHeadingDrop(questionId, groupId, pendingHeading);
    } else if (currentValue) {
      onAnswer(questionId, '');
      setPendingHeading(null);
      onActivateQuestion(questionId);
    } else {
      onActivateQuestion(questionId);
    }
  };

  const handleMatchingHeadingBack = (payload: MatchingHeadingDragPayload) => {
    if (payload.sourceQuestionId) onAnswer(payload.sourceQuestionId, '');
    setPendingHeading(null);
  };

  const selectPart = (index: number) => {
    const nextPart = parts[index];
    if (!nextPart) return;
    if (passageRef.current) passageRef.current.scrollTop = 0;
    if (questionPanelRef.current) questionPanelRef.current.scrollTop = 0;
    setActivePartIndex(index);
    onActivateQuestion(nextPart.questions[0]?.id || null);
    setMobilePanel('passage');
  };

  const selectQuestion = (questionId: string) => {
    onActivateQuestion(questionId);
    const matchingGroup = activeMatchingHeadingGroups.find((group) => group.questions.some((question) => String(question.id) === String(questionId)));
    setMobilePanel(matchingGroup && matchingHeadingPassage.mappedGroupIds.has(matchingGroup.groupId) ? 'passage' : 'questions');
  };

  const scrollNotesToCard = (noteId: string) => {
    window.requestAnimationFrame(() => {
      const list = notesListRef.current;
      const card = document.getElementById(`reading-note-${noteId}`);
      if (!list || !card || !list.contains(card)) return;
      const listRect = list.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      list.scrollTo({ top: list.scrollTop + cardRect.top - listRect.top - 12, behavior: 'smooth' });
    });
  };

  const navigateToNote = (note: ReadingAnnotation) => {
    const partIndex = parts.findIndex((part) => part.id === note.partId);
    if (partIndex < 0) return;
    setActiveNoteId(note.id);
    setNotesOpen(true);
    setMobilePanel('passage');
    pendingNoteNavigation.current = note;
    if (partIndex !== activePartIndex) {
      setActivePartIndex(partIndex);
      onActivateQuestion(parts[partIndex].questions[0]?.id || null);
    } else {
      window.requestAnimationFrame(() => { scrollPassageToNote(note); });
    }
    scrollNotesToCard(note.id);
  };

  const activateNoteFromPassage = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!activePart) return;
    const root = [...document.querySelectorAll<HTMLElement>('[data-annotation-root-id]')]
      .find((candidate) => candidate.dataset.annotationRootId === activePart.groups[0]?.id || candidate.dataset.annotationRootId === activePart.id);
    if (!root) return;
    const offset = getPassageTextOffsetAtPoint(root, event.clientX, event.clientY);
    if (offset === null) return;
    const note = annotations.filter((item) => item.type === 'note' && item.partId === activePart.id && item.rootId === root.dataset.annotationRootId)
      .filter((item) => offset >= item.anchor.start && offset <= item.anchor.end)
      .sort((a, b) => (a.anchor.end - a.anchor.start) - (b.anchor.end - b.anchor.start))[0];
    if (note) navigateToNote(note);
  };
  passageNoteClickRef.current = activateNoteFromPassage;

  const navigateQuestion = (direction: -1 | 1) => {
    const nextQuestion = allQuestions[activeGlobalQuestionIndex + direction];
    if (!nextQuestion) return;
    const nextPartIndex = parts.findIndex((part) => part.questions.some((question) => question.id === nextQuestion.id));
    if (nextPartIndex !== activePartIndex) setActivePartIndex(nextPartIndex);
    onActivateQuestion(nextQuestion.id);
    const matchingGroup = matchingHeadingGroups.find((group) => group.questions.some((question) => String(question.id) === String(nextQuestion.id)));
    const mapped = matchingGroup && matchingGroup.partId === activePart?.id
      ? matchingHeadingPassage.mappedGroupIds.has(matchingGroup.groupId)
      : matchingGroup
        ? renderMatchingHeadingPassage(
          parts.find((part) => part.id === matchingGroup.partId)?.passage || '',
          [{
            groupId: matchingGroup.groupId,
            zones: matchingGroup.questions.map((question) => ({
              questionId: String(question.id),
              questionNumber: question.question_number,
              ...getMatchingHeadingGapMapping(question),
              groupId: matchingGroup.groupId,
              optionValue: '',
              optionText: '',
              active: false,
            })),
          }],
        ).mappedGroupIds.has(matchingGroup.groupId)
        : false;
    setMobilePanel(mapped ? 'passage' : 'questions');
  };

  const handleDividerPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizing(true);
  };

  const handleDividerPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!isResizing || !workspaceRef.current) return;
    const bounds = workspaceRef.current.getBoundingClientRect();
    const nextPercent = ((event.clientX - bounds.left) / bounds.width) * 100;
    setSplitPercent(Math.max(30, Math.min(70, nextPercent)));
  };

  const stopResizing = () => setIsResizing(false);
  const captureTextSelection = (event?: React.SyntheticEvent<HTMLElement>) => {
    const eventTarget = event?.target;
    if (eventTarget instanceof Element && eventTarget.closest('[data-annotation-ui="true"], [data-matching-heading-option]')) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim() || !selection.rangeCount) {
      setSelectionToolbar(null);
      selectionRef.current = null;
      return;
    }
    const range = selection.getRangeAt(0);
    const startElement = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
    const endElement = range.endContainer instanceof Element ? range.endContainer : range.endContainer.parentElement;
    const root = startElement?.closest<HTMLElement>('[data-annotation-root-id]');
    if (!root || !endElement || !root.contains(endElement)) {
      setSelectionToolbar(null);
      selectionRef.current = null;
      return;
    }
    const target = getHighlightTarget(range, root);
    if (!target) {
      setSelectionToolbar(null);
      selectionRef.current = null;
      return;
    }
    const bounds = range.getBoundingClientRect();
    const left = Math.max(90, Math.min(window.innerWidth - 90, bounds.left + bounds.width / 2));
    const top = Math.max(68, Math.min(window.innerHeight - 90, bounds.top - 54));
    const value = { target, text: selection.toString(), partId: activePart.id };
    selectionRef.current = value;
    setSelectionToolbar({ ...value, left, top });
  };
  const addAnnotation = (type: ReadingAnnotation['type']) => {
    const selected = selectionRef.current;
    if (!selected) return;
    if (type === 'highlight') {
      const existing = annotations.find((item) => item.type === 'highlight'
        && item.partId === selected.partId
        && item.rootId === selected.target.passageId
        && item.anchor.start === selected.target.start
        && item.anchor.end === selected.target.end
        && item.selectedText === selected.text);
      if (existing) {
        setAnnotations((current) => current.filter((item) => item.id !== existing.id));
        setSelectionToolbar(null);
        selectionRef.current = null;
        window.getSelection()?.removeAllRanges();
        return;
      }
    }
    const annotation: ReadingAnnotation = {
      id: crypto.randomUUID(), partId: selected.partId, rootId: selected.target.passageId,
      type, selectedText: selected.text, anchor: selected.target, content: '', createdAt: new Date().toISOString(),
    };
    setAnnotations((current) => [...current, annotation]);
    if (type === 'note') {
      setNotesOpen(true);
      setActiveNoteId(annotation.id);
    }
    setSelectionToolbar(null);
    selectionRef.current = null;
    window.getSelection()?.removeAllRanges();
  };
  const updateNote = (id: string, content: string) => setAnnotations((current) => current.map((item) => item.id === id ? { ...item, content } : item));
  const deleteNote = (id: string) => {
    locallyDeletedAnnotationIds.current.add(id);
    try { localStorage.setItem(`jawaaf-reading-annotations:${attemptId}:deleted`, JSON.stringify([...locallyDeletedAnnotationIds.current])); } catch { /* Reported by the next local backup attempt. */ }
    setAnnotations((current) => current.filter((item) => item.id !== id));
  };
  const getAnswerState = (question: any) => {
    const answer = answers[question.id];
    return Array.isArray(answer)
      ? answer.some((item) => String(item || '').trim())
      : String(answer ?? '').trim().length > 0;
  };

  return (
    <main data-reading-attempt-id={attemptId} onMouseUp={captureTextSelection} onKeyUp={captureTextSelection} onKeyDown={(event) => { if (event.key === 'Escape') setPendingHeading(null); }} className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-row overflow-hidden bg-white text-[#111827] ${isResizing ? 'select-none' : ''}`}>
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="relative z-30 flex h-[56px] shrink-0 items-center justify-between border-b border-[#c8c8c8] bg-white px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <JawaafLogo className="h-8 w-auto max-w-[104px] shrink-0" />
          <div className="min-w-0 border-l border-slate-200 pl-3 sm:pl-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Test taker ID</p>
            <p className="max-w-[150px] truncate text-[11px] font-semibold text-slate-800 sm:max-w-[240px] sm:text-xs">{String(testTakerId).slice(-12).toUpperCase()}</p>
          </div>
          <span className="hidden max-w-[220px] truncate text-xs font-medium text-slate-500 xl:block">{testTitle}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 sm:flex" title={autosaveStatus === 'error' || !isOnline ? 'Connection needs attention' : autosaveStatus === 'saving' ? 'Saving answers' : 'Connected'}>
            {isOnline && autosaveStatus !== 'error' ? <Wifi className="h-5 w-5 text-slate-700" /> : <WifiOff className="h-5 w-5 text-rose-600" />}
            <span>{autosaveStatus === 'saving' ? 'Saving' : autosaveStatus === 'error' ? 'Offline' : isOnline ? 'Connected' : 'Offline'}</span>
          </div>
          <div className="rounded-md border border-slate-300 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-800 sm:px-3 sm:text-sm" aria-label={`Time remaining ${formatTime(timeRemaining)}`}>
            {formatTime(timeRemaining)}
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen((open) => !open)}
            title="Open private notes"
            aria-label="Toggle private notes"
            aria-pressed={notesOpen}
            className={`flex h-9 w-9 items-center justify-center rounded-md ${notesOpen ? 'bg-slate-100 text-[#294b77]' : 'text-slate-500 hover:bg-slate-100'}`}
          >
            <StickyNote className="h-5 w-5" />
          </button>
          <div className="relative">
            <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Examination menu" aria-expanded={menuOpen} className="flex h-9 w-9 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100">
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-11 z-50 w-48 border border-slate-200 bg-white p-2 shadow-lg">
                <p className="px-2 py-1.5 text-[11px] font-semibold text-slate-500">{autosaveStatus === 'saving' ? 'Saving answers…' : autosaveStatus === 'saved' ? 'Answers saved' : 'Exam in progress'}</p>
                {UUID_PATTERN.test(attemptId) && (
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); void onStartFreshAttempt(); }}
                    className="mt-1 w-full rounded px-2 py-2 text-left text-xs font-bold text-[#1E3A6E] hover:bg-slate-50"
                  >
                    Start a new attempt
                    <span className="mt-0.5 block text-[10px] font-medium text-slate-500">This attempt stays saved.</span>
                  </button>
                )}
                <button type="button" disabled={isSubmitting} onClick={onSubmit} className="mt-1 w-full rounded px-2 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">End reading test</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="z-10 shrink-0 border-b border-[#d1d1d1] bg-[#f1f2ec] px-4 py-2 sm:px-6 sm:py-2.5" aria-live="polite">
        <h1 className="text-sm font-bold text-black sm:text-base">Part {activePartIndex + 1}</h1>
        <p className="mt-0.5 text-[13px] leading-5 text-black sm:text-[15px]">
          Read the text and answer questions {firstQuestionNumber}–{lastQuestionNumber}.
        </p>
      </section>

      <div className="flex shrink-0 border-b border-slate-200 bg-white p-1.5 md:hidden" role="tablist" aria-label="Reading panel">
        {(['passage', 'questions'] as const).map((panel) => (
          <button key={panel} type="button" role="tab" aria-selected={mobilePanel === panel} onClick={() => setMobilePanel(panel)} className={`min-h-9 flex-1 rounded px-3 text-xs font-bold capitalize ${mobilePanel === panel ? 'bg-[#294b77] text-white' : 'text-slate-600'}`}>
            {panel === 'passage' ? 'Passage' : `Questions (${answeredCount}/${questions.length})`}
          </button>
        ))}
      </div>

      <section
        ref={workspaceRef}
        className="relative flex min-h-0 flex-1 overflow-hidden md:grid"
        style={{ gridTemplateColumns: `minmax(0, ${splitPercent}fr) 12px minmax(0, ${100 - splitPercent}fr)` }}
        aria-label="Reading examination workspace"
      >
        <article className={`${mobilePanel === 'passage' ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-col overflow-hidden border-r border-slate-200 md:flex`}>
          <div ref={passageRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 md:px-7 md:py-6">
            <h2 className="mx-auto mb-5 max-w-3xl border-b border-slate-200 pb-3 text-lg font-bold leading-6 text-black sm:text-xl">{activePart?.title || `Reading Passage ${activePartIndex + 1}`}</h2>
            {activePart?.imageUrl && <img src={activePart.imageUrl} alt={`${activePart.title} illustration`} className="mx-auto mb-5 h-auto max-w-full" />}
            {activePart?.passage ? (
              <ReadingPassageText
                passage={activePart.passage}
                passageId={activePart.groups[0]?.id || activePart.id}
                clickHandlerRef={passageNoteClickRef}
                zones={activeMatchingHeadingGroups.filter((group) => matchingHeadingPassage.mappedGroupIds.has(group.groupId)).map((group) => ({
                  groupId: group.groupId,
                  zones: group.questions.map((question) => {
                    const optionValue = getMatchingHeadingValue(answers[question.id], group.options);
                    const optionIndex = group.options.findIndex((_, index) => toRoman(index + 1) === optionValue);
                    return { questionId: String(question.id), questionNumber: question.question_number, ...getMatchingHeadingGapMapping(question), groupId: group.groupId, optionValue, optionText: optionIndex >= 0 ? group.options[optionIndex] : '', active: question.id === activeQuestionId };
                  }),
                }))}
                passagePanelRef={passageRef}
                onZoneClick={handleMatchingHeadingZoneClick}
                onZoneDrop={handleMatchingHeadingDrop}
                onHeadingDragStart={() => setPendingHeading(null)}
              />
            ) : (
              <p className="mx-auto max-w-3xl text-sm text-slate-500">No passage text has been added for this part.</p>
            )}
          </div>
        </article>

        <button
          type="button"
          aria-label="Resize passage and question panels"
          title="Drag to resize panels"
          onPointerDown={handleDividerPointerDown}
          onPointerMove={handleDividerPointerMove}
          onPointerUp={stopResizing}
          onPointerCancel={stopResizing}
          className="group relative z-10 hidden h-full w-3 cursor-col-resize touch-none items-center justify-center bg-[#eeeeee] hover:bg-slate-300 md:flex"
        >
          <span className="absolute inset-y-0 w-px bg-slate-300 group-hover:bg-[#294b77]" />
          <span className="relative flex h-10 w-2 items-center justify-center rounded-full bg-slate-400 group-hover:bg-[#294b77]" />
        </button>

        <section className={`${mobilePanel === 'questions' ? 'flex' : 'hidden'} relative min-h-0 min-w-0 flex-col overflow-hidden bg-white md:flex`} aria-label="Questions">
          <div ref={questionPanelRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-5 sm:px-6 md:px-7 md:py-6">
            <div className="mx-auto max-w-3xl">
              {activePart?.groups.map((group: any, groupIndex: number) => {
                const sortedQuestions = [...(group.questions || [])].sort((a: any, b: any) => Number(a.question_number || 0) - Number(b.question_number || 0));
                const first = sortedQuestions[0]?.question_number;
                const last = sortedQuestions[sortedQuestions.length - 1]?.question_number;
                const range = first && last ? (first === last ? `Question ${first}` : `Questions ${first}–${last}`) : group.title || 'Question group';
                const optionsOnlySummaryGroup = sortedQuestions.length > 0 && sortedQuestions.every((question: any) => question.question_type === 'SUMMARY_COMPLETION_OPTIONS');
                const matchingFeaturesGroup = sortedQuestions.length > 0 && sortedQuestions.every((question: any) => (
                  question.question_type === 'MATCHING' && !isMatchingHeadingsQuestion(question, group.instruction || '')
                ));
                return (
                  <section key={group.id || groupIndex} className="mb-8 border-b border-slate-200 pb-7 last:border-b-0">
                    {!optionsOnlySummaryGroup && !matchingFeaturesGroup && (
                      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-[16px] font-bold text-black">{group.title || range}</h3>
                        {first && last && <span className="text-xs font-semibold text-slate-500">{range}</span>}
                      </div>
                    )}
                    {buildOrderedQuestionBlocks(sortedQuestions, group.instruction || '', 'reading').map((block) => {
                      if (block.kind === 'reading-matching') {
                        return (
                          <ReadingMatchingMatrixGroup
                            key={block.id}
                            questions={block.questions}
                            instruction={block.instruction || group.instruction || ''}
                            answers={answers}
                            onAnswer={onAnswer}
                            onActivateQuestion={onActivateQuestion}
                            activeQuestionId={activeQuestionId}
                          />
                        );
                      }

                      if (block.kind === 'summary') {
                        return (
                          <div key={block.id} className="mb-6 scroll-mt-4">
                            <SummaryCompletionGroup questions={block.questions} values={answers} onChange={onAnswer} mode="light" onActivateQuestion={onActivateQuestion} activeQuestionId={activeQuestionId} groupInstruction={group.instruction || ''} onPasteText={onPasteText} numberedReadingInputs readOnly={readOnly} />
                          </div>
                        );
                      }

                      if (block.kind === 'matching' && getMatchingHeadingQuestion(block.questions, block.instruction || group.instruction || '')) {
                        const headingQuestion = getMatchingHeadingQuestion(block.questions, block.instruction || group.instruction || '');
                        const dragGroup = activeMatchingHeadingGroups.find((item) => item.questions.some((question) => String(question.id) === String(headingQuestion?.id)));
                        return (
                          <div key={block.id} className="mb-6 scroll-mt-4">
                            {dragGroup && matchingHeadingPassage.mappedGroupIds.has(dragGroup.groupId) ? (
                              <MatchingHeadingDragBank group={dragGroup} answers={answers} pendingHeading={pendingHeading} onPickHeading={(payload) => {
                                setPendingHeading(payload);
                                if (!payload) return;
                                setMobilePanel('passage');
                                window.requestAnimationFrame(() => {
                                  const firstTarget = dragGroup.questions[0];
                                  if (firstTarget) document.getElementById(`passage-matching-zone-${firstTarget.id}`)?.focus();
                                });
                              }} onDropBack={handleMatchingHeadingBack} questionPanelRef={questionPanelRef} />
                            ) : (
                              <MatchingHeadingsGroup questions={block.questions} instruction={block.instruction || group.instruction || ''} answers={answers} onAnswer={onAnswer} onActivateQuestion={onActivateQuestion} />
                            )}
                          </div>
                        );
                      }

                      if (isMultiSelectAnswerGroup(block.questions)) {
                        return (
                          <div key={block.id} className="mb-6 scroll-mt-4">
                            <MultiSelectAnswerGroup questions={block.questions} instruction={block.instruction} values={answers} onChange={onAnswer} onActivateQuestion={onActivateQuestion} />
                          </div>
                        );
                      }

                      return (
                        <div key={block.id} className="mb-6">
                          {isStatementChoiceQuestion(block.questions[0])
                            ? <QuestionGroupHeader instruction={block.instruction} />
                            : block.instruction && <div className="mb-4 text-sm leading-6 text-slate-800">{renderFormattedText(block.instruction, `reading-instruction-${block.id}`)}</div>}
                          {block.questions.map((question: any) => {
                            const inlineReadingTextEntry = ['SHORT_ANSWER', 'DIAGRAM_LABELLING', 'NOTE_COMPLETION', 'FLOW_CHART_COMPLETION'].includes(question.question_type)
                              || (question.question_type === 'SENTENCE_COMPLETION' && !(question.options_json || []).length);
                            return (
                              <div key={question.id} id={inlineReadingTextEntry ? undefined : `question-${question.id}`} onFocus={() => onActivateQuestion(question.id)} onClick={() => onActivateQuestion(question.id)} className={`mb-5 scroll-mt-4 ${inlineReadingTextEntry ? 'font-sans text-[15px] leading-6 text-black' : `border-l-2 py-2 pl-3 transition-colors sm:pl-4 ${activeQuestionId === question.id ? 'border-[#294b77]' : 'border-transparent'}`}`}>
                              {!inlineReadingTextEntry && <div className="mb-3 flex items-start gap-3 text-[15px] leading-6 text-black">
                                <span className="shrink-0 font-bold">{question.question_number}.</span>
                                <div data-annotation-root-id={`question-${question.id}`} className="min-w-0 flex-1">{renderFormattedBlockText(question.question_text, `reading-question-${question.id}`)}</div>
                              </div>}
                              <div className={inlineReadingTextEntry ? '' : 'pl-7 sm:pl-8'}>
                                <QuestionRenderer
                                  question={question}
                                  value={answers[question.id]}
                                  onChange={(value) => onAnswer(question.id, value)}
                                  mode="light"
                                  onPasteText={onPasteText}
                                  onActivateQuestion={onActivateQuestion}
                                  readOnly={readOnly}
                                  showQuestionText={!isStatementChoiceQuestion(question) && !inlineReadingTextEntry}
                                  readingExamStyle
                                />
                              </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </div>
          <div className="z-20 flex h-12 shrink-0 items-center justify-end gap-1.5 border-t border-slate-100 bg-white px-3" aria-label="Question navigation">
            <button type="button" onClick={() => navigateQuestion(-1)} disabled={activeGlobalQuestionIndex <= 0} aria-label="Previous question" className="flex h-10 w-10 items-center justify-center rounded-sm bg-[#4b4b4b] text-white hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => navigateQuestion(1)} disabled={activeGlobalQuestionIndex < 0 || activeGlobalQuestionIndex >= allQuestions.length - 1} aria-label="Next question" className="flex h-10 w-10 items-center justify-center rounded-sm bg-black text-white hover:bg-[#222] disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>
      </section>

      <footer className="z-20 flex h-[62px] shrink-0 items-center gap-1 border-t border-[#c8c8c8] bg-[#f8f8f8] px-2 pb-[max(4px,env(safe-area-inset-bottom))] sm:px-4" aria-label="Reading question and part navigation">
        <nav className="grid min-w-0 flex-1 grid-cols-3 items-center overflow-hidden whitespace-nowrap" aria-label="Reading parts">
          {parts.map((part, index) => {
            const partAnswered = part.questions.filter((question: any) => getAnswerState(question)).length;
            const active = activePartIndex === index;
            return (
              <div key={part.id} className="flex h-[52px] min-w-0 items-center justify-center border-r border-slate-200 px-1.5 last:border-r-0 sm:px-2">
                {active ? (
                  <div className="flex w-full min-w-0 items-center justify-center gap-1">
                    <div className="flex shrink-0 flex-col items-center leading-tight">
                      <span className="text-[10px] font-bold text-black sm:text-xs">Part {index + 1}</span>
                      <span className="mt-0.5 text-[9px] text-slate-500">{partAnswered} of {part.questions.length}</span>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-center gap-0 overflow-x-auto" aria-label={`Part ${index + 1} question navigator`}>
                      {part.questions.map((question: any) => {
                        const answered = getAnswerState(question);
                        const current = question.id === activeQuestionId;
                        return (
                          <div key={question.id} className="flex shrink-0 flex-col items-center gap-0.5">
                            <span aria-hidden="true" className={`h-[3px] w-4 sm:w-[18px] ${answered ? 'bg-[#258a2c]' : 'bg-[#d5d5d5]'}`} />
                            <button type="button" onClick={() => selectQuestion(question.id)} aria-current={current ? 'location' : undefined} aria-label={`Question ${question.question_number}${answered ? ', answered' : ', unanswered'}`} className={`flex h-7 min-w-7 items-center justify-center rounded-sm px-1 text-[11px] font-medium tabular-nums sm:text-xs ${current ? 'border-2 border-[#3f91d0] bg-white text-slate-900' : 'border border-transparent text-slate-800 hover:border-slate-300'}`}>
                              {question.question_number}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => selectPart(index)} aria-current={undefined} className="flex min-w-0 items-center justify-center gap-1.5 text-[10px] text-slate-700 hover:text-[#1E3A6E] sm:gap-2 sm:text-xs">
                    <span className="font-medium">Part {index + 1}</span><span className="text-slate-500">{partAnswered} of {part.questions.length}</span>
                  </button>
                )}
              </div>
            );
          })}
        </nav>
        <button type="button" onClick={onSubmit} disabled={isSubmitting} aria-label="End test" className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[#eeeeee] text-slate-700 hover:bg-slate-200 disabled:cursor-wait disabled:opacity-60">
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
        </button>
      </footer>
      </div>

      {notesOpen && (
        <aside className="absolute bottom-[62px] right-0 top-[56px] z-40 flex w-[min(88vw,340px)] flex-col border-l border-slate-300 bg-[#e9e9e9] shadow-xl md:relative md:inset-auto md:w-[280px] md:shrink-0 md:shadow-none" aria-label="Private notes">
          <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-slate-300 bg-white px-4">
            <h2 className="text-base font-medium text-slate-900">Notes</h2>
            <button type="button" onClick={() => setNotesOpen(false)} aria-label="Close notes" className="flex h-8 w-8 items-center justify-center rounded text-slate-700 hover:bg-slate-100"><X className="h-5 w-5" /></button>
          </div>
          <div ref={notesListRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-1">
            {notes.map((note) => {
              const partNumber = parts.findIndex((part) => part.id === note.partId) + 1;
              const active = activeNoteId === note.id;
              const expanded = expandedNoteIds.has(note.id);
              return (
                <article
                  key={note.id}
                  id={`reading-note-${note.id}`}
                  tabIndex={0}
                  onClick={() => navigateToNote(note)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigateToNote(note); }
                  }}
                  className={`cursor-pointer p-4 shadow-sm ${active ? 'bg-[#2046cc] text-white' : 'bg-white text-slate-900'}`}
                >
                  <NoteSelectedText
                    text={note.selectedText}
                    partNumber={partNumber}
                    expanded={expanded}
                    active={active}
                    onToggle={() => setExpandedNoteIds((current) => {
                      const next = new Set(current);
                      if (next.has(note.id)) next.delete(note.id); else next.add(note.id);
                      return next;
                    })}
                  />
                  <textarea
                    value={note.content}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => updateNote(note.id, event.target.value)}
                    placeholder="Start typing your note"
                    aria-label={`Private note for Part ${partNumber}`}
                    className="min-h-[74px] w-full resize-y rounded-sm border border-[#999] bg-white p-2 text-sm leading-5 text-slate-900 outline-none focus:border-[#294b77]"
                  />
                  <div className="mt-3 flex items-center justify-between">
                    <span className={`text-[10px] ${annotationSaveState === 'error' ? 'text-rose-700' : active ? 'text-white/80' : 'text-slate-400'}`}>
                      {annotationSaveState === 'saving' ? 'Saving…' : annotationSaveState === 'error' ? 'Save failed' : annotationSaveState === 'local' ? 'Saved on this device' : 'Saved'}
                    </span>
                    <button type="button" onClick={(event) => { event.stopPropagation(); deleteNote(note.id); if (active) setActiveNoteId(null); }} className={`px-1 py-1 text-sm font-medium hover:underline ${active ? 'text-white' : 'text-[#064b88]'}`}>Delete</button>
                  </div>
                </article>
              );
            })}
            {notes.length === 0 && <p className="p-4 text-sm text-slate-500">Select passage text and choose Note to add a private note.</p>}
          </div>
        </aside>
      )}

      {selectionToolbar && (
        <div className="fixed z-[70] flex -translate-x-1/2 items-stretch border border-slate-300 bg-white shadow-md" style={{ left: selectionToolbar.left, top: selectionToolbar.top }} role="toolbar" aria-label="Selected text actions">
          <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => addAnnotation('note')} className="flex h-10 min-w-[72px] flex-col items-center justify-center gap-0.5 px-3 text-[11px] text-slate-700 hover:bg-slate-50"><StickyNote className="h-4 w-4" />Note</button>
          <span className="my-1 w-px bg-slate-200" />
          <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => addAnnotation('highlight')} className="flex h-10 min-w-[82px] flex-col items-center justify-center gap-0.5 px-3 text-[11px] text-slate-700 hover:bg-slate-50"><Highlighter className="h-4 w-4" />Highlight</button>
        </div>
      )}
    </main>
  );
};
