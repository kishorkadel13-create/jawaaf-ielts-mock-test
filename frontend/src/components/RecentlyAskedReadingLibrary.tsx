import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, CalendarDays, ChevronDown, Clock3, Globe2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { getRecentlyAskedReadingCover, RECENTLY_ASKED_READING_BOOK, RECENTLY_ASKED_READING_FALLBACK, RECENTLY_ASKED_READING_HERO } from '../data/recentlyAskedReadingAssets';

type ReadingSection = {
  id: string;
  type: string;
  title?: string;
  duration?: number;
  question_count?: number;
  question_types?: string[];
  question_groups?: Array<{ question_types?: string[]; questions?: Array<{ question_type?: string }> }>;
};

type ReadingTest = {
  id: string;
  title: string;
  description?: string;
  created_at?: string;
  duration?: number;
  is_locked?: boolean;
  is_demo?: boolean;
  sections?: ReadingSection[];
};

type CompletedAttempt = { id: string; correct_count?: number; submitted_at?: string };

type Props = {
  tests: ReadingTest[];
  profileId?: string;
  completedAttemptsByTestId: Record<string, CompletedAttempt>;
  activeAttemptsByTestId: Map<string, string>;
  startingTestId: string | null;
  onStartTest: (testId: string) => void;
};

type ReadingMetadata = {
  isRecentlyAsked: boolean;
  askedDate: string;
  country: string;
  passageNumber: number | null;
  coverImageUrl: string;
  isFrequentlyReported: boolean;
};

const parseMetadata = (test: ReadingTest): ReadingMetadata => {
  try {
    const parsed = JSON.parse(test.description || '{}');
    const passageNumber = Number(parsed.passage_number || parsed.passageNumber) || null;
    return {
      isRecentlyAsked: Boolean(parsed.is_recently_asked),
      askedDate: String(parsed.asked_date || parsed.reported_exam_date || ''),
      country: String(parsed.reported_country || parsed.country || ''),
      passageNumber: passageNumber && passageNumber >= 1 && passageNumber <= 3 ? passageNumber : null,
      coverImageUrl: String(parsed.cover_image_url || ''),
      isFrequentlyReported: Boolean(parsed.is_frequently_reported),
    };
  } catch {
    return { isRecentlyAsked: false, askedDate: '', country: '', passageNumber: null, coverImageUrl: '', isFrequentlyReported: false };
  }
};

const questionTypeLabels: Record<string, string> = {
  TRUE_FALSE_NOT_GIVEN: 'True / False / Not Given',
  TFNG: 'True / False / Not Given',
  YES_NO_NOT_GIVEN: 'Yes / No / Not Given',
  YNNG: 'Yes / No / Not Given',
  MATCHING_HEADINGS: 'Matching Headings',
  MATCHING_INFORMATION: 'Matching Information',
  MATCHING_FEATURES: 'Matching Features',
  MATCHING: 'Matching Features',
  SENTENCE_COMPLETION: 'Sentence Completion',
  SENTENCE_COMPLETION_FIND_THE_TAIL: 'Sentence Completion / Find the Tail',
  SUMMARY_COMPLETION: 'Summary Completion',
  SUMMARY_COMPLETION_OPTIONS: 'Summary Completion with Options',
  SUMMARY_COMPLETION_WITH_OPTIONS: 'Summary Completion with Options',
  MULTIPLE_CHOICE: 'Multiple Choice',
  STANDARD_MULTIPLE_CHOICE: 'Multiple Choice (Single)',
  SINGLE_MCQ: 'Multiple Choice (Single)',
  MULTI_SELECT: 'Choose Two / Multi-Select',
  DIAGRAM_LABELLING: 'Diagram Labelling',
  DIAGRAM_LABELING: 'Diagram Labelling',
  SHORT_ANSWER: 'Short Answer',
  SHORT_ANSWER_QUESTION: 'Short Answer',
  FILL_IN_THE_BLANK: 'Fill in the Blanks',
  FILL_IN_THE_BLANKS: 'Fill in the Blanks',
  TABLE_COMPLETION: 'Table Completion',
  MAP_LABELLING: 'Map / Plan Labelling',
  NOTE_COMPLETION: 'Note Completion',
  FLOW_CHART_WITH_OPTIONS: 'Flow-chart Completion with Options',
  FLOW_CHART_COMPLETION: 'Flow-chart Completion',
  FORM_COMPLETION: 'Form Completion',
  FLOW_CHART: 'Flow-chart Completion',
};

const getQuestionTypeLabel = (value: string) => {
  const key = value.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  return questionTypeLabels[key] || value.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const countryFlags: Record<string, string> = {
  nepal: '🇳🇵', india: '🇮🇳', australia: '🇦🇺', 'united kingdom': '🇬🇧', uk: '🇬🇧', italy: '🇮🇹',
  canada: '🇨🇦', 'united states': '🇺🇸', usa: '🇺🇸', 'new zealand': '🇳🇿', pakistan: '🇵🇰',
  singapore: '🇸🇬', 'sri lanka': '🇱🇰', bangladesh: '🇧🇩',
};

const formatDate = (value: string) => {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getPassageNumber = (test: ReadingTest, metadata: ReadingMetadata) => {
  if (metadata.passageNumber) return metadata.passageNumber;
  try {
    const parsed = JSON.parse(test.description || '{}');
    const template = String(parsed.section_template || '');
    const match = template.match(/passage_([123])/);
    if (match) return Number(match[1]);
  } catch { /* legacy plain-text description */ }
  const match = `${test.title} ${test.sections?.[0]?.title || ''}`.match(/passage\s*([123])/i);
  return match ? Number(match[1]) : null;
};

const isWithinDays = (dateValue: string, days: number) => {
  const timestamp = Date.parse(dateValue);
  if (!Number.isFinite(timestamp)) return false;
  const age = Date.now() - timestamp;
  return age >= 0 && age <= days * 24 * 60 * 60 * 1000;
};

export default function RecentlyAskedReadingLibrary({ tests, profileId, completedAttemptsByTestId, activeAttemptsByTestId, startingTestId, onStartTest }: Props) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [passageFilter, setPassageFilter] = useState('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [sort, setSort] = useState('newest');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [visibleCount, setVisibleCount] = useState(9);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [expandedTypesId, setExpandedTypesId] = useState<string | null>(null);

  useEffect(() => {
    if (!profileId) { setSavedIds([]); return; }
    try {
      const stored = JSON.parse(localStorage.getItem(`jawaaf:recent-reading-saved:${profileId}`) || '[]');
      setSavedIds(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
    } catch { setSavedIds([]); }
  }, [profileId]);

  const passages = useMemo(() => tests
    .filter((test) => test.sections?.some((section) => section.type === 'reading'))
    .map((test) => {
      const metadata = parseMetadata(test);
      const section = test.sections?.find((item) => item.type === 'reading');
      // The API derives these ordered IDs from saved question groups. Keep each exact
      // identifier (including builder-specific variants) and remove repeated IDs only.
      const groupTypeIds = (section?.question_groups || []).flatMap((group) => group.question_types?.length
        ? group.question_types
        : (group.questions || []).map((question) => question.question_type || ''));
      const seenTypeIds = new Set<string>();
      const types = groupTypeIds.filter((typeId) => {
        const id = typeId.trim().toUpperCase();
        if (!id || seenTypeIds.has(id)) return false;
        seenTypeIds.add(id);
        return true;
      }).map(getQuestionTypeLabel);
      const passageNumber = getPassageNumber(test, metadata);
      const attempt = completedAttemptsByTestId[test.id];
      const createdAt = test.created_at || '';
      return {
        test,
        metadata,
        section,
        types,
        passageNumber,
        attempt,
        cover: metadata.coverImageUrl || getRecentlyAskedReadingCover(test.title),
        date: metadata.askedDate,
        publishedAt: createdAt,
      };
    }), [completedAttemptsByTestId, tests]);

  const countries = useMemo(() => [...new Set(passages.map((item) => item.metadata.country).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [passages]);

  const filtered = useMemo(() => {
    const result = passages.filter((item) => {
      if (search && !item.test.title.toLowerCase().includes(search.trim().toLowerCase())) return false;
      if (countryFilter !== 'all' && item.metadata.country !== countryFilter) return false;
      if (passageFilter !== 'all' && String(item.passageNumber) !== passageFilter) return false;
      if (savedOnly && !savedIds.includes(item.test.id)) return false;
      if (dateFilter === '7' && !isWithinDays(item.date, 7)) return false;
      if (dateFilter === '30' && !isWithinDays(item.date, 30)) return false;
      if (dateFilter === '90' && !isWithinDays(item.date, 90)) return false;
      if (dateFilter === 'custom') {
        if (customFrom && item.date < customFrom) return false;
        if (customTo && item.date > customTo) return false;
      }
      return true;
    });
    return result.sort((a, b) => {
      if (sort === 'title-asc') return a.test.title.localeCompare(b.test.title);
      if (sort === 'title-desc') return b.test.title.localeCompare(a.test.title);
      const dateCompare = (a.date || '').localeCompare(b.date || '');
      const publishedCompare = (a.publishedAt || '').localeCompare(b.publishedAt || '');
      const newestCompare = dateCompare || publishedCompare;
      return sort === 'oldest' ? newestCompare : -newestCompare;
    });
  }, [countryFilter, customFrom, customTo, dateFilter, passageFilter, passages, savedIds, savedOnly, search, sort]);

  const toggleSaved = (testId: string) => {
    const next = savedIds.includes(testId) ? savedIds.filter((id) => id !== testId) : [...savedIds, testId];
    setSavedIds(next);
    if (profileId) localStorage.setItem(`jawaaf:recent-reading-saved:${profileId}`, JSON.stringify(next));
  };

  const clearFilters = () => {
    setSearch(''); setDateFilter('all'); setCountryFilter('all'); setPassageFilter('all'); setSavedOnly(false);
    setCustomFrom(''); setCustomTo(''); setVisibleCount(9);
  };

  const hasFilters = Boolean(search || dateFilter !== 'all' || countryFilter !== 'all' || passageFilter !== 'all' || savedOnly);

  return (
    <div className="min-h-[calc(100dvh-80px)] bg-[#EDF5FC] px-2 pb-10 pt-4 sm:px-4">
      <div className="mx-auto grid w-full grid-cols-1 max-w-[1680px] gap-4">
        <section className="relative isolate flex min-h-[172px] items-center overflow-hidden rounded-[20px] border border-[#D4E2F2] bg-[#DDEEFF] px-5 py-5 shadow-sm sm:px-8 lg:min-h-[188px]">
          <img src={RECENTLY_ASKED_READING_HERO} alt="" aria-hidden="true" className="absolute right-0 top-1/2 -z-20 hidden w-[840px] max-w-none -translate-y-1/2 [mask-image:linear-gradient(transparent_29%,black_34%,black_66%,transparent_71%)] md:block" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#EAF5FF] via-[#EAF5FF]/90 to-transparent" />
          <img src={RECENTLY_ASKED_READING_BOOK} alt="" aria-hidden="true" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="mr-4 hidden h-[96px] w-[112px] shrink-0 object-contain drop-shadow-sm sm:block lg:mr-6 lg:h-[112px] lg:w-[120px]" />
          <div className="relative z-10 min-w-0 py-2 sm:py-0 md:mr-[220px]">
            <h1 className="text-[27px] font-black leading-tight tracking-tight text-[#0B1935] sm:text-[32px] 2xl:text-[38px]">Recently Asked Reading Questions</h1>
            <p className="mt-2 max-w-[610px] text-[14px] font-semibold leading-6 text-[#294C79] sm:text-[16px]">Practice passages reconstructed from recent test taker reports.</p>
          </div>
        </section>

        <section aria-label="Search and filter reading passages" className="grid grid-cols-1 gap-2 rounded-[14px] border border-[#D4E2F2] bg-white p-2 shadow-sm min-[440px]:grid-cols-2 xl:grid-cols-[minmax(200px,1.9fr)_minmax(160px,.9fr)_minmax(150px,1fr)_minmax(140px,.9fr)_auto]">
          <label className="min-[440px]:col-span-2 xl:col-span-1 flex h-11 min-w-0 items-center gap-2 rounded-[10px] border border-[#D4E2F2] px-3 text-[#294C79] focus-within:border-[#7192BB] focus-within:ring-2 focus-within:ring-blue-100">
            <Search className="h-[18px] w-[18px] shrink-0" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(9); }} placeholder="Search passage titles" className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#0B1935] outline-none placeholder:text-slate-400" />
            {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>}
          </label>
          <label className="relative flex h-11 min-w-0 items-center gap-2 rounded-[10px] border border-[#D4E2F2] px-3 text-[#294C79]">
            <CalendarDays className="h-[17px] w-[17px] shrink-0" />
            <select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Filter by reported exam date" className="min-w-0 flex-1 truncate appearance-none bg-transparent pr-4 text-[13px] font-bold text-[#0B1935] outline-none">
              <option value="all">Exam date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom range</option>
            </select><ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" />
          </label>
          <label className="relative flex h-11 min-w-0 items-center gap-2 rounded-[10px] border border-[#D4E2F2] px-3 text-[#294C79]">
            <Globe2 className="h-[17px] w-[17px] shrink-0" />
            <select value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)} aria-label="Filter by country" className="min-w-0 flex-1 truncate appearance-none bg-transparent pr-4 text-[13px] font-bold text-[#0B1935] outline-none">
              <option value="all">Country</option>{countries.map((country) => <option key={country} value={country}>{country}</option>)}
            </select><ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" />
          </label>
          <label className="relative flex h-11 min-w-0 items-center gap-2 rounded-[10px] border border-[#D4E2F2] px-3 text-[#294C79]">
            <SlidersHorizontal className="h-[17px] w-[17px] shrink-0" />
            <select value={passageFilter} onChange={(event) => setPassageFilter(event.target.value)} aria-label="Filter by passage number" className="min-w-0 flex-1 truncate appearance-none bg-transparent pr-4 text-[13px] font-bold text-[#0B1935] outline-none">
              <option value="all">Passage</option><option value="1">Passage 1</option><option value="2">Passage 2</option><option value="3">Passage 3</option>
            </select><ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" />
          </label>
          <button type="button" onClick={() => setSavedOnly((value) => !value)} aria-pressed={savedOnly} className={`flex h-11 items-center justify-center gap-2 rounded-[10px] border px-4 text-[13px] font-bold transition-colors ${savedOnly ? 'border-[#294C79] bg-[#EAF2FC] text-[#1E3A6E]' : 'border-[#D4E2F2] bg-white text-[#0B1935] hover:bg-slate-50'}`}>
            <Bookmark className={`h-[17px] w-[17px] ${savedOnly ? 'fill-current' : ''}`} /> Saved
          </button>
        </section>
        {dateFilter === 'custom' && <div className="flex flex-col items-stretch gap-2 rounded-xl border border-[#D4E2F2] bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center text-sm text-[#294C79]">
          <span className="text-xs font-bold uppercase tracking-wide">Reported date</span><input aria-label="From date" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className="min-h-11 min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" /><span>to</span><input aria-label="To date" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className="min-h-11 min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
        </div>}

        <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
          <h2 className="text-[23px] font-black tracking-tight text-[#0B1935] sm:text-[26px]">Latest passages</h2>
          <label className="relative flex items-center gap-2 text-[13px] font-bold text-[#0B1935]">
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort passages" className="appearance-none bg-transparent py-2 pr-6 outline-none"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title-asc">Title A–Z</option><option value="title-desc">Title Z–A</option></select><ChevronDown className="pointer-events-none absolute right-0 h-4 w-4" />
          </label>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#D4E2F2] bg-white px-5 py-14 text-center shadow-sm">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-[#EEF5FC] text-[#294C79]"><Search className="h-5 w-5" /></div>
            <h3 className="text-lg font-extrabold text-[#0B1935]">{savedOnly ? "You haven't saved any passages yet." : passages.length === 0 ? 'No reading passages available yet.' : 'No matching passages found.'}</h3>
            <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">{savedOnly ? 'Bookmark a passage to find it here.' : passages.length === 0 ? 'Newly published passages will appear here.' : 'Try changing your search or filters.'}</p>
            {hasFilters && <button type="button" onClick={clearFilters} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#294C79] px-4 text-sm font-bold text-white">Clear filters</button>}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
              {filtered.slice(0, visibleCount).map(({ test, metadata, section, types, passageNumber, attempt, cover, date }) => {
                const isSaved = savedIds.includes(test.id);
                const isNew = isWithinDays(test.created_at || '', 7);
                const badge = attempt ? 'Completed' : metadata.isFrequentlyReported ? 'Frequently reported' : isNew ? 'New' : '';
                const correctCount = attempt?.correct_count;
                const questionCount = section?.question_count || 0;
                return (
                  <article key={test.id} className="group flex min-w-0 flex-col overflow-hidden rounded-[17px] border border-[#D7E4F1] bg-white p-2 shadow-[0_3px_12px_rgba(25,62,105,0.07)] transition-shadow hover:shadow-[0_8px_22px_rgba(25,62,105,0.12)]">
                    <div className="relative aspect-[3.2/1] overflow-hidden rounded-[11px] bg-[#EEF5FC]">
                      <img src={cover} alt={`${test.title} reading passage cover`} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = RECENTLY_ASKED_READING_FALLBACK; }} className="h-full w-full object-cover" />
                      {badge && <span className={`absolute left-2.5 top-2.5 rounded-full px-3 py-1 text-[10px] font-extrabold text-white shadow-sm ${badge === 'New' || badge === 'Completed' ? 'bg-[#22A447]' : 'bg-[#EC8B17]'}`}>{badge}</span>}
                      <button type="button" onClick={() => toggleSaved(test.id)} aria-label={isSaved ? `Remove ${test.title} from saved passages` : `Save ${test.title}`} aria-pressed={isSaved} className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-white text-[#203C68] shadow-md transition-transform hover:scale-105">
                        <Bookmark className={`h-[17px] w-[17px] ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <div className="flex flex-1 flex-col px-2 pb-1 pt-2.5">
                      <div className="flex min-h-5 flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#213B63]">
                        <span>{countryFlags[metadata.country.toLowerCase()] || (metadata.country ? '🌐' : '')}</span>
                        {metadata.country && <span>{metadata.country}</span>}
                        {metadata.country && date && <span className="text-slate-400">•</span>}
                        {date && <time dateTime={date}>{formatDate(date)}</time>}
                      </div>
                      <h3 className="mt-1 line-clamp-2 break-words min-h-[48px] text-[19px] font-extrabold leading-6 text-[#0B1935]">{test.title}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12px] font-semibold text-[#294C79]">
                        <span>{passageNumber ? `Passage ${passageNumber}` : 'Reading Passage'}</span><span className="text-slate-300">•</span><span>{questionCount} questions</span><span className="text-slate-300">•</span><span><Clock3 className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />{section?.duration || test.duration || 20} min</span>
                      </div>
                      <div className="mt-2 flex min-h-[28px] flex-wrap gap-1.5">
                        {types.slice(0, 2).map((type) => <span key={type} className="max-w-full truncate rounded-full bg-[#E8F0FC] px-2.5 py-1 text-[10px] font-bold text-[#294C79]">{type}</span>)}
                        {types.length > 2 && <span className="contents">
                          <button type="button" aria-expanded={expandedTypesId === test.id} aria-label={`${types.length - 2} more question types`} aria-controls={`question-types-${test.id}`} onClick={() => setExpandedTypesId((current) => current === test.id ? null : test.id)} className="rounded-full bg-[#E8F0FC] px-2.5 py-1 text-[10px] font-bold text-[#294C79] hover:bg-[#DCE9FA]">+{types.length - 2}</button>
                          {expandedTypesId === test.id && <span id={`question-types-${test.id}`} role="tooltip" className="flex w-full min-w-0 break-words flex-col gap-1 rounded-lg border border-[#D4E2F2] bg-white p-2.5 text-[11px] font-semibold text-[#294C79] shadow-lg">
                            {types.slice(2).map((type) => <span key={type}>{type}</span>)}
                          </span>}
                        </span>}
                      </div>
                      {attempt ? (
                        <div className="mt-3 flex gap-2">
                          <button type="button" onClick={() => navigate(`/attempts/${attempt.id}/result`)} className="flex min-h-11 min-w-0 flex-1 items-center justify-between rounded-[10px] border border-[#294C79] px-3 text-[12px] font-extrabold text-[#172C4F] transition-colors hover:bg-[#F3F7FC]">
                            <span className="flex items-center gap-2">Review Answers <ArrowRight className="h-4 w-4" /></span><span className="border-l border-[#D4E2F2] pl-3">{typeof correctCount === 'number' ? `${correctCount}/${questionCount}` : 'View score'}</span>
                          </button>
                          <button type="button" disabled={startingTestId === test.id} onClick={() => onStartTest(test.id)} aria-label={`Practise ${test.title} again`} title="Practise again" className="grid min-h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-[#D4E2F2] text-[#294C79] transition-colors hover:bg-[#F3F7FC] disabled:opacity-50"><RotateCcw className="h-4 w-4" /></button>
                        </div>
                      ) : test.is_locked ? (
                        <button type="button" onClick={() => navigate('/access-request')} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-slate-100 px-3 text-[12px] font-bold text-slate-500">Unlock Practice <ArrowRight className="h-4 w-4" /></button>
                      ) : (
                        <button type="button" disabled={startingTestId === test.id} onClick={() => onStartTest(test.id)} className="mt-3 inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-[10px] bg-[#FF5B50] px-4 text-[12px] font-extrabold text-white shadow-sm transition-colors hover:bg-[#ed4d44] disabled:cursor-wait disabled:opacity-60">
                          {startingTestId === test.id ? 'Preparing…' : activeAttemptsByTestId.has(test.id) ? 'Continue Practice' : 'Start Practice'} <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {filtered.length > visibleCount && <div className="flex justify-center pt-2"><button type="button" onClick={() => setVisibleCount((count) => count + 9)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C9D9EB] bg-white px-5 text-sm font-extrabold text-[#294C79] shadow-sm hover:bg-[#F5F9FD]">Load more passages <ArrowRight className="h-4 w-4" /></button></div>}
          </>
        )}
      </div>
    </div>
  );
}
