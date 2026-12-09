import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useExamStore } from '../store/examStore';
import { useAuthStore } from '../store/authStore';
import { api } from '../services/api';
import { QuestionRenderer } from '../components/QuestionRenderer';
import { SummaryCompletionGroup, isSummaryCompletionQuestion } from '../components/SummaryCompletionGroup';
import { ListeningMatchingTextGroup, isListeningMatchingTextBlock, isListeningMatchingTextQuestion } from '../components/ListeningMatchingTextGroup';
import { MultiSelectAnswerGroup, isMultiSelectAnswerGroup } from '../components/MultiSelectAnswerGroup';
import { renderFormattedBlockText, renderFormattedText, splitQuestionInstruction } from '../utils/renderFormattedText';
import { normalizePassageHtml } from '../utils/passageHtml';
import { getMatchingHeadingQuestion, getMatchingHeadingQuestions, isMatchingHeadingsQuestion, normalizeMatchingQuestionType, toRoman } from '../utils/matchingHeadings';
import { applyHighlightTarget, getHighlightTarget, type HighlightTarget } from '../utils/textHighlighter';
import { resolveListeningAudioUrl } from '../utils/audioUrl';
import JawaafLogo from '../components/JawaafLogo';
import {
  Award, Timer, Flag, Save, CheckCircle2, Play, Pause, Headphones, Volume2,
  PenLine, ClipboardX, Loader2, ChevronUp, ChevronDown, ChevronRight,
  RefreshCw, WifiOff, Maximize2, Minimize2, LogOut, Info, FileText, Clock
} from 'lucide-react';

type OrderedQuestionBlock = {
  id: string;
  kind: 'matching' | 'listening-matching' | 'summary' | 'standard';
  instruction: string;
  questions: any[];
};

const sortQuestionsByNumber = (questions: any[] = []) => (
  [...questions].sort((a, b) => Number(a.question_number || 0) - Number(b.question_number || 0))
);

const getQuestionInstruction = (question: any) => (
  question?.extra_data_json?.bulk_instruction || question?.instruction || ''
);

const getQuestionBlockKey = (question: any, kind: OrderedQuestionBlock['kind'], sectionType = '') => {
  if (kind === 'listening-matching' || (sectionType === 'listening' && isListeningMatchingTextQuestion(question))) {
    const optionsHash = Array.isArray(question.options_json) ? question.options_json.join('|') : '';
    return question?.extra_data_json?.bulk_batch_id || `listening-matching:${optionsHash}`;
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
  if (isMatchingHeadingsQuestion(question, groupInstruction)) return 'matching';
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
    resetExam
  } = useExamStore();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [activeWritingTaskIndex, setActiveWritingTaskIndex] = useState(0);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [sectionSecondsRemaining, setSectionSecondsRemaining] = useState<number | null>(null);
  const [clipboardMessage, setClipboardMessage] = useState('');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [reconnectMessage, setReconnectMessage] = useState('');
  const internalClipboardRef = useRef<{ text: string; taskId: string | null } | null>(null);
  const ensureFreshSession = useAuthStore((state) => state.ensureFreshSession);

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
      const el = document.getElementById(`question-${activeQuestionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
  const [isAdvancingSection, setIsAdvancingSection] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [isPartDropdownOpen, setIsPartDropdownOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sectionSecondsRef = useRef<number | null>(null);
  const sectionTransitionInProgressRef = useRef(false);
  const expiredSectionIdRef = useRef<string | null>(null);
  const isFullMockAttempt = (activeTest?.sections?.length || 0) > 1;

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#part-dropdown-btn') && !target.closest('#part-dropdown-menu')) {
        setIsPartDropdownOpen(false);
      }
    };
    if (isPartDropdownOpen) {
      window.addEventListener('click', handleClickOutside);
      return () => window.removeEventListener('click', handleClickOutside);
    }
  }, [isPartDropdownOpen]);

  // Load attempt and test on mount
  useEffect(() => {
    const fetchExamDetails = async () => {
      try {
        setLoading(true);
        setLoadError('');

        let test: any = null;
        let attemptObj: any = null;

        if (isDemoMode) {
          const { data } = await api.get('/tests/public/demo');
          test = data;
          attemptObj = { id: 'demo', mock_test_id: test.id };
        } else {
          // 1. Fetch active attempt
          const { data: attempt } = await api.get(`/attempts/${id}/review`).catch(async () => {
            // If no review exists, it means the attempt is in progress. Fetching current active attempt state.
            const { data: list } = await api.get('/attempts/history');
            const current = list.find((a: any) => a.id === id);
            return { data: { attempt: current } } as any;
          });
          attemptObj = attempt.attempt;

          // 2. Fetch full test details
          const { data: testData } = await api.get(`/tests/${attemptObj.mock_test_id}`);
          test = testData;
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
        startExam(test, attemptObj, null, { isActive: !firstSectionNeedsAudio });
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
        const shouldShowListeningGate = firstSectionNeedsAudio && restoredSectionIndex === 0;
        setStartGateRequired(shouldShowListeningGate);
        setExamStartedByStudent(!shouldShowListeningGate);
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
  }, [id, startExam, resetExam, isDemoMode]);

  // Unified Countdown timer loop
  useEffect(() => {
    if (!isActive || isFinished || isFullMockAttempt) return;
    const interval = setInterval(() => {
      tick();
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, isFinished, isFullMockAttempt, tick]);

  // Unified Autosave loop (every 10 seconds)
  useEffect(() => {
    if (!isActive || isFinished) return;
    const interval = setInterval(() => {
      autosave();
    }, 10000);
    return () => clearInterval(interval);
  }, [isActive, isFinished, autosave]);

  // Floating Highlighter logic for Reading passages
  const passageRef = useRef<HTMLDivElement>(null);
  const highlightTargetRef = useRef<HighlightTarget | null>(null);
  const selectedPassageTextRef = useRef('');
  const [highlightCoords, setHighlightCoords] = useState<{ top: number, left: number } | null>(null);
  const [highlightedPassages, setHighlightedPassages] = useState<Record<string, string>>({});

  const handleSelection = () => {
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
      const passageEl = range.commonAncestorContainer.parentElement?.closest<HTMLElement>('[data-passage-id]');

      if (!passageEl) {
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

      setHighlightCoords({
        top: Math.max(72, rect.top - 42),
        left: Math.max(16, rect.left + rect.width / 2 - 42),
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

  const activeSection = activeTest?.sections?.[activeSectionIndex];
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

  useEffect(() => {
    if (!activeQuestionId && sectionQuestions.length > 0) {
      setActiveQuestionId(sectionQuestions[0].id);
    }
  }, [sectionQuestions, activeQuestionId]);

  const activeQuestionIndex = Math.max(0, sectionQuestions.findIndex((q: any) => q.id === activeQuestionId));
  const activeQuestionNumber = sectionQuestions[activeQuestionIndex]?.question_number || (activeQuestionIndex + 1);

  const currentListeningGroupIndex = Math.max(
    0,
    activeGroups.findIndex((g: any) => g.questions?.some((q: any) => q.id === activeQuestionId))
  );
  const currentListeningPartNumber = currentListeningGroupIndex + 1;
  const totalListeningParts = activeGroups.length || 4;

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
    const sectionSeconds = getSectionDurationMinutes(activeSection) * 60;
    sectionSecondsRef.current = sectionSeconds;
    setSectionSecondsRemaining(sectionSeconds);
    sectionTransitionInProgressRef.current = false;
    expiredSectionIdRef.current = null;
    setIsAdvancingSection(false);
  }, [activeSection?.id, activeSection, getSectionDurationMinutes]);

  useEffect(() => {
    if (!isFullMock || !isActive || isFinished || !activeSection?.id) return;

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
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSection?.id, completeCurrentSection, isActive, isFinished, isFullMock]);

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
    setAudioLoadingMessage('Loading listening audio...');
    audioRef.current.currentTime = 0;
    audioRef.current.playbackRate = 1;
    audioRef.current.load();
  }, [activeSection?.id, activeSection?.type, listeningAudioUrl, isFinished]);

  useEffect(() => {
    if (!examStartedByStudent || activeSection?.type !== 'listening' || !listeningAudioUrl || !audioRef.current || isFinished) return;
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
  }, [activeSection?.id, activeSection?.type, examStartedByStudent, listeningAudioUrl, isFinished]);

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
    audioRef.current.play()
      .then(() => {
        setAudioPlaying(true);
        setAudioAutoplayBlocked(false);
      })
      .catch(() => setAudioAutoplayBlocked(true));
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

  const handleStartExam = () => {
    if (activeSection?.type === 'listening' && (!listeningAudioUrl || !audioReady)) return;
    stopAudioCheck(false);
    if (activeSection?.type === 'listening' && audioRef.current) {
      audioRef.current.currentTime = 0;
      startLockedAudio();
    }
    beginExam();
    setExamStartedByStudent(true);
  };

  const submitButtonLabel = !isLastSection
    ? `Submit ${activeSection?.type || 'Section'}`
    : isFullMock
      ? 'Final Submit'
      : 'Submit Test';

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
          onWaiting={() => setAudioLoadingMessage('Buffering listening audio...')}
          onError={() => {
            setAudioLoadError('Listening audio could not be loaded. Ask the admin to upload the file again.');
            setAudioReady(false);
          }}
          onTimeUpdate={updateAudioProgress}
          onEnded={() => setAudioPlaying(false)}
          onRateChange={() => {
            if (audioRef.current && audioRef.current.playbackRate !== 1) {
              audioRef.current.playbackRate = 1;
            }
          }}
          onPause={() => {
            if (examStartedByStudent && !audioRef.current?.ended && !isFinished) {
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
                    <h1 className="mt-1 sm:mt-2 text-[22px] sm:text-[26px] md:text-[32px] font-black text-[#05162E] leading-tight">Listening Audio Check</h1>
                    <p className="mt-2 sm:mt-3 text-[12px] sm:text-[13px] font-semibold leading-relaxed text-slate-600">
                      Your exam will unlock only after the complete listening track is ready. Once you start, the recording plays continuously like the official computer-based test.
                    </p>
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

                <div className="mt-3 sm:mt-5 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={handleStartExam}
                    disabled={!listeningAudioUrl || !audioReady}
                    className="w-full sm:w-auto px-4 sm:px-5 py-2 sm:py-3 bg-[#2C4B78] hover:bg-[#1E3A6E] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white rounded-xl text-[12px] sm:text-[13px] font-black flex items-center justify-center gap-1 sm:gap-2 shadow-sm shadow-[#2C4B78]/20"
                  >
                    <Play className="h-3 sm:h-4 w-3 sm:w-4 fill-current" /> Start Exam
                  </button>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400">The timer starts after this button is pressed.</p>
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
                    'The recording will play once only and will continue until it finishes.',
                    'Pause, rewind, forward, seeking, speed control, and download are disabled.',
                    'Keep this tab open and do not refresh the page during the listening section.',
                    'Check your headphones and system volume before pressing Start Exam.',
                    'Answer questions while the audio is playing. The section timer starts with the exam.',
                  ].map((rule, index) => (
                    <div key={rule} className="grid grid-cols-[24px_1fr] gap-2">
                      <span className="h-6 w-6 rounded-lg bg-[#2C4B78]/45 border border-white/10 text-[#EE6055] flex items-center justify-center text-[10px] font-black">
                        {index + 1}
                      </span>
                      <p className="leading-tight">{rule}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 border-t border-white/10 pt-3 text-[10px] sm:text-[11px] font-bold leading-5 text-slate-400">
                  By starting the exam, you confirm that your audio device is ready and you understand the listening playback rules.
                </div>
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* 1. Header Toolbar — only renders once the audio check is cleared */}
      {showExamUI && (
        <>
        {activeSection?.type === 'listening' ? (
        <header className="sticky top-0 z-30 flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1528] px-4 py-2.5 sm:px-6 shadow-md text-slate-200">
          {/* Left: Brand Logo + Test Name */}
          <div className="flex min-w-0 items-center gap-3">
            <JawaafLogo isWhite className="h-8 w-auto shrink-0" />
            <div className="hidden sm:block h-6 w-px bg-white/15 mx-1" />
            <div className="min-w-0">
              <h1 className="truncate text-[14px] sm:text-[15px] font-bold tracking-wide text-white">
                {activeTest.title || 'IELTS Listening'}
              </h1>
              <p className="text-[11px] text-slate-400 font-medium leading-none mt-0.5">
                Full Mock Test
              </p>
            </div>
          </div>

          {/* Center & Right Controls */}
          <div className="flex items-center gap-3 sm:gap-6">
            {/* Part Selector Pill */}
            <div className="relative">
              <button
                id="part-dropdown-btn"
                type="button"
                onClick={() => setIsPartDropdownOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 transition-colors"
              >
                <span>Part {currentListeningPartNumber} of {totalListeningParts}</span>
                <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isPartDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isPartDropdownOpen && (
                <div
                  id="part-dropdown-menu"
                  className="absolute top-full mt-2 left-0 w-48 rounded-xl border border-slate-700 bg-[#0D224A] py-1.5 shadow-2xl z-50 overflow-hidden"
                >
                  {activeGroups.map((grp: any, gIdx: number) => {
                    const gQuestions = grp.questions || [];
                    const firstQ = gQuestions[0]?.question_number;
                    const lastQ = gQuestions[gQuestions.length - 1]?.question_number;
                    const qRange = firstQ && lastQ ? (firstQ === lastQ ? `Q${firstQ}` : `Q${firstQ}-${lastQ}`) : '';
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => {
                          if (gQuestions[0]?.id) {
                            setActiveQuestionId(gQuestions[0].id);
                            const el = document.getElementById(`group-${grp.id}`);
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                          }
                          setIsPartDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between transition-colors ${currentListeningGroupIndex === gIdx ? 'bg-blue-600/40 text-white font-bold' : 'text-slate-300 hover:bg-white/10'
                          }`}
                      >
                        <span>Part {gIdx + 1}</span>
                        {qRange && <span className="text-[11px] text-slate-400">{qRange}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Time Remaining */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full border border-slate-700/80 bg-slate-900/60 flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4 text-slate-300" />
              </div>
              <div className="flex flex-col text-left">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 leading-none">Time Remaining</span>
                <span className="text-[17px] font-black tracking-wide text-[#F59E0B] leading-tight font-mono">
                  {formatTime(isFullMock ? (sectionSecondsRemaining ?? secondsRemaining) : secondsRemaining)}
                </span>
              </div>
            </div>

            {/* Question Progress */}
            <div className="hidden md:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-200">
                Question {activeQuestionNumber} / {sectionQuestions.length || 40}
              </span>
              <div className="w-28 sm:w-32 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${((activeQuestionIndex + 1) / (sectionQuestions.length || 1)) * 100}%` }}
                />
              </div>
            </div>

            {/* Fullscreen Button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="hidden sm:flex h-8 w-8 rounded-lg border border-slate-700 bg-slate-900/60 text-slate-300 hover:text-white hover:bg-slate-800 items-center justify-center transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {/* End Test Button */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isAdvancingSection}
              className="flex items-center gap-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors active:scale-95 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Ending...' : isAdvancingSection ? 'Saving...' : 'End Test'}</span>
            </button>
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
        {activeSection?.type === 'listening' ? (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F4F7FB] pb-20 lg:flex-row lg:overflow-hidden lg:pb-0">
          {/* LEFT: Audio Deck Card - compact on mobile */}
          <div className="w-full lg:w-[44%] xl:w-[40%] flex-shrink-0 flex flex-col p-3 sm:p-4 lg:p-6 lg:pr-3">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col h-auto lg:h-[calc(100vh-156px)] sticky top-4">
              {/* Top Navy Banner - compact on mobile */}
              <div className="bg-[#0B1E48] text-white px-4 sm:px-5 py-2 sm:py-3 flex items-center gap-1 sm:gap-3 shrink-0">
                <div className="w-7 sm:w-8 h-7 sm:h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <Headphones className="h-3 sm:h-4 w-3 sm:w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-[12px] sm:text-[14px] text-white leading-tight">Listen and Answer</h3>
                  <p className="text-[9px] sm:text-[10px] text-blue-200/80 mt-0.5">You will hear a recording. Answer questions below.</p>
                </div>
              </div>

              {/* Center Player Widget */}
              <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3 flex flex-col items-center text-center">
                <div className="relative flex items-center justify-center my-1 sm:my-2">
                  {/* Outer Pulsing Ring - compact on mobile */}
                  <div className={`w-28 sm:w-36 h-28 sm:h-36 rounded-full bg-[#EBF3FE] border border-blue-100 flex items-center justify-center transition-all duration-700 ${audioPlaying ? 'scale-105 animate-pulse' : ''}`}>
                    {/* Middle Ring */}
                    <div className="w-20 sm:w-28 h-20 sm:h-28 rounded-full bg-[#D7E7FC]/80 flex items-center justify-center">
                      {/* Status / Play Button */}
                      <button
                        type="button"
                        onClick={() => {
                          if (!audioPlaying) {
                            startLockedAudio();
                          }
                        }}
                        className={`w-14 sm:w-16 h-14 sm:h-16 rounded-full bg-[#0D224A] text-white shadow-lg flex items-center justify-center transition-transform ${!audioPlaying ? 'hover:scale-105 active:scale-95 cursor-pointer' : 'cursor-default'
                          }`}
                        title={audioPlaying ? 'Audio Playing (Locked)' : 'Click to Start Audio'}
                      >
                        {audioPlaying ? (
                          <Volume2 className="h-4 sm:h-7 w-4 sm:w-7 text-white animate-pulse" />
                        ) : (
                          <Play className="h-4 sm:h-7 w-4 sm:w-7 text-white fill-current ml-0.5 sm:ml-1" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <p className="mt-1 sm:mt-1.5 text-[12px] sm:text-[15px] font-bold text-[#0D224A] tracking-tight leading-tight">
                  {audioPlaying ? 'Audio Playing...' : audioAutoplayBlocked ? 'Click to Start Audio' : 'Audio Ready'}
                </p>

                {/* Scrubber Progress Bar - compact on mobile */}
                <div className="w-full max-w-xs mt-2 sm:mt-3 space-y-1 select-none">
                  <div className="relative w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${audioProgress}%` }}
                      className="absolute h-full bg-[#0D224A] rounded-full transition-all duration-300"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 font-mono">
                    <span>{formatTime(audioCurrentTime)}</span>
                    <span>- {formatTime(Math.max(0, (audioDuration || 0) - audioCurrentTime))}</span>
                  </div>
                </div>

                {/* Notice Alert Banner */}
                <div className="w-full max-w-xs mt-3 bg-[#EFF6FF] border border-blue-200/70 rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-left">
                  <Info className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-slate-600 leading-tight">
                    The audio will play automatically. You cannot pause, rewind or fast-forward.
                  </p>
                </div>
              </div>

              {/* Bottom Landmark Illustration Banner (Seamless natural fit) */}
              <div className="relative w-full overflow-hidden shrink-0 select-none pointer-events-none" style={{ height: 'clamp(140px, 35%, 220px)' }}>
                <img
                  src="/banner-asset.png"
                  alt="Landmarks Banner"
                  className="w-full h-full object-cover object-bottom block"
                />
                {/* Soft gradient to seamlessly blend the top of illustration into white card background */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white via-white/50 to-transparent" />
              </div>
            </div>
          </div>

          {/* RIGHT: Questions Area */}
          <div className="w-full lg:w-[56%] xl:w-[60%] flex-1 p-4 lg:p-6 lg:pl-3 overflow-y-auto font-times">
            <div className="space-y-6">
              {activeGroups.map((group: any, gIdx: number) => {
                const gQuestions = group.questions || [];
                const sortedGQ = [...gQuestions].sort((a: any, b: any) => Number(a.question_number || 0) - Number(b.question_number || 0));
                const firstQ = sortedGQ[0]?.question_number;
                const lastQ = sortedGQ[sortedGQ.length - 1]?.question_number;
                const questionRange = firstQ && lastQ ? (firstQ === lastQ ? `Question ${firstQ}` : `Questions ${firstQ}-${lastQ}`) : '';

                return (
                  <div
                    key={group.id}
                    id={`group-${group.id}`}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5"
                  >
                    {/* Header Row: Part Badge & Question Range */}
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <span className="px-4 py-1.5 rounded-full bg-[#0D224A] text-white text-xs font-bold tracking-wide font-sans">
                        Part {gIdx + 1}
                      </span>
                      {questionRange && (
                        <span className="text-xs font-bold text-slate-500 font-sans">
                          {questionRange}
                        </span>
                      )}
                    </div>

                    {/* Instruction Box */}
                    {group.instruction && (
                      <div className="bg-[#EFF6FF] border border-blue-200/80 rounded-xl p-3 flex items-center gap-3 font-times">
                        <FileText className="h-4 w-4 text-[#2563EB] shrink-0" />
                        <span className="text-[14px] font-bold text-[#0D224A] leading-[1.25]">
                          {renderFormattedText(group.instruction)}
                        </span>
                      </div>
                    )}

                    {/* Group Questions */}
                    <div className="space-y-6 pt-1">
                      {buildOrderedQuestionBlocks(group.questions || [], group.instruction || '', activeSection?.type).map((block) => {
                        if (block.kind === 'listening-matching' || isListeningMatchingTextBlock(block.questions)) {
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

                        if (block.kind === 'summary') {
                          return (
                            <SummaryCompletionGroup
                              key={block.id}
                              questions={block.questions}
                              values={answers}
                              onChange={setAnswer}
                              mode="light"
                              onActivateQuestion={setActiveQuestionId}
                              groupInstruction={group.instruction || ''}
                            />
                          );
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
                              />
                            ) : (
                              <>
                                <QuestionInstructionCard instruction={block.instruction} />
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
                                    className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm transition-all sm:flex-row sm:items-start sm:p-6 ${activeQuestionId === question.id
                                      ? 'border-[#0D224A]/60 ring-1 ring-[#0D224A]/20'
                                      : 'border-slate-200'
                                      }`}
                                    onClick={() => setActiveQuestionId(question.id)}
                                  >
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0D224A] text-[13px] font-black text-white shadow-md">
                                      {question.question_number}
                                    </div>
                                    <div className="flex-1">
                                      <QuestionRenderer
                                        question={question}
                                        value={answers[question.id]}
                                        onChange={(val) => setAnswer(question.id, val)}
                                        mode="light"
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
                );
              })}
            </div>
          </div>
        </div>
      ) : (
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
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                      <h3 className="font-extrabold text-[16px] text-[#05162E]">{group.title}</h3>
                      {group.instruction && (
                        <div className="mt-3 p-3 bg-blue-50 border border-blue-100 rounded-xl text-blue-800 text-[13px] font-medium">
                          <p>{renderFormattedText(group.instruction)}</p>
                        </div>
                      )}
                    </div>

                    {/* Render questions inside group */}
                    <div className="space-y-6">
                      {buildOrderedQuestionBlocks(group.questions || [], group.instruction || '', activeSection?.type).map((block) => {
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
                              groupInstruction={group.instruction || ''}
                              onPasteText={activeSection?.type === 'reading' ? handleReadingAnswerPaste : undefined}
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

                        return (
                          <div key={block.id} className="space-y-4">
                            {isMultiSelectAnswerGroup(block.questions) ? (
                              <MultiSelectAnswerGroup
                                questions={block.questions}
                                instruction={block.instruction}
                                values={answers}
                                onChange={setAnswer}
                                onActivateQuestion={setActiveQuestionId}
                              />
                            ) : (
                              <>
                                <QuestionInstructionCard instruction={block.instruction} />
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
                                    className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm transition-all sm:flex-row sm:items-start sm:p-6 ${activeQuestionId === question.id
                                      ? 'border-[#1E3A6E]/50'
                                      : 'border-slate-200'
                                      }`}
                                    onClick={() => setActiveQuestionId(question.id)}
                                  >
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E3A6E] text-[13px] font-black text-white shadow-md">
                                      {question.question_number}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <div className="flex justify-end mb-2">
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
                                      </div>

                                      <QuestionRenderer
                                        question={question}
                                        value={answers[question.id]}
                                        onChange={(val) => setAnswer(question.id, val)}
                                        mode="light"
                                        onPasteText={activeSection?.type === 'reading' ? handleReadingAnswerPaste : undefined}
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
        {activeSection?.type === 'listening' ? (
        <footer className="sticky bottom-0 z-30 bg-white border-t border-slate-200 px-4 sm:px-6 py-2.5 sm:py-3 shrink-0 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 shadow-[0_-2px_10px_rgba(0,0,0,0.03)]">
          {/* Left: Two Rows of Question Number Chips */}
          <div className="flex flex-col gap-1.5 overflow-x-auto py-0.5">
            {/* Row 1: 1 to 25 */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              {sectionQuestions.slice(0, 25).map((q: any) => {
                const isAnswered = answers[q.id] !== undefined && answers[q.id] !== '';
                const isFlagged = flaggedQuestions.includes(q.id);
                const isActiveQ = activeQuestionId === q.id;

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveQuestionId(q.id)}
                    className={`h-7 min-w-7 px-1 sm:h-8 sm:min-w-8 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center transition-all ${isActiveQ
                      ? 'bg-[#0D224A] text-white ring-2 ring-[#0D224A]/40 shadow-sm'
                      : isFlagged
                        ? 'bg-[#F59E0B] text-white'
                        : isAnswered
                          ? 'bg-[#0D224A] text-white'
                          : 'bg-white text-slate-700 border border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                  >
                    {q.question_number}
                  </button>
                );
              })}
            </div>

            {/* Row 2: 26 to 40 */}
            {sectionQuestions.length > 25 && (
              <div className="flex items-center gap-1 sm:gap-1.5">
                {sectionQuestions.slice(25).map((q: any) => {
                  const isAnswered = answers[q.id] !== undefined && answers[q.id] !== '';
                  const isFlagged = flaggedQuestions.includes(q.id);
                  const isActiveQ = activeQuestionId === q.id;

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveQuestionId(q.id)}
                      className={`h-7 min-w-7 px-1 sm:h-8 sm:min-w-8 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center transition-all ${isActiveQ
                        ? 'bg-[#0D224A] text-white ring-2 ring-[#0D224A]/40 shadow-sm'
                        : isFlagged
                          ? 'bg-[#F59E0B] text-white'
                          : isAnswered
                            ? 'bg-[#0D224A] text-white'
                            : 'bg-white text-slate-700 border border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                    >
                      {q.question_number}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Legend and Action Buttons */}
          <div className="flex items-center justify-between xl:justify-end gap-4 sm:gap-6 shrink-0 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100">
            {/* Legend */}
            <div className="flex items-center gap-3 sm:gap-4 text-xs font-medium text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0D224A]"></span>
                <span className="text-[11px] sm:text-xs">Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span>
                <span className="text-[11px] sm:text-xs">Flagged</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-slate-400 bg-white"></span>
                <span className="text-[11px] sm:text-xs">Unanswered</span>
              </div>
            </div>

            {/* Actions: Flag & Next */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                disabled={isSubmitting || isAdvancingSection}
                onClick={() => {
                  if (activeQuestionId) toggleFlag(activeQuestionId);
                }}
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${activeQuestionId && flaggedQuestions.includes(activeQuestionId)
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
              >
                <Flag className="h-3.5 w-3.5 text-slate-500" />
                <span>Flag</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeQuestionIndex < sectionQuestions.length - 1) {
                    setActiveQuestionId(sectionQuestions[activeQuestionIndex + 1].id);
                  } else {
                    handleSubmit();
                  }
                }}
                className="px-5 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:cursor-wait disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
              >
                <span>{isAdvancingSection ? 'Saving...' : 'Next'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </footer>
      ) : (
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
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
      <MatchingHeadingsList questions={questions} instruction={instruction} />

      <div className="mt-5 grid gap-2">
        {headingQuestions.map((question) => (
          <div
            key={question.id}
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
