import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { 
  Award, BookOpen, ShieldCheck, Plus, 
  Trash2, Copy, Edit, ToggleLeft, ToggleRight, Clock, Eye, 
  EyeOff, ChevronRight, X, PenLine, Grid2X2, Target, Sparkles, Search, Headphones,
  UsersRound, BarChart3, Settings, History, Menu, LogOut
} from 'lucide-react';
import JawaafLogo from '../../components/JawaafLogo';
import NotificationBell from '../../components/NotificationBell';

interface MockTest {
  id: string;
  title: string;
  description: string;
  duration: number;
  is_demo: boolean;
  is_published: boolean;
  created_at?: string;
  sections?: Array<{
    id: string;
    type: 'reading' | 'listening' | 'writing';
    title: string;
    duration?: number;
    order_no?: number;
    question_count?: number;
    group_count?: number;
  }>;
}

type SectionTemplate = 'full_mock' | 'reading' | 'reading_passage_1' | 'reading_passage_2' | 'reading_passage_3' | 'listening' | 'writing' | 'writing_task_1' | 'writing_task_2';
type ReadingCoverImage = { filename: string; label: string; url: string };

const parseTestDescription = (raw: string | null | undefined) => {
  const description = String(raw || '').trim();
  if (!description.startsWith('{')) return { text: description, metadata: {} as Record<string, any> };
  try {
    const parsed = JSON.parse(description);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { text: typeof parsed.text === 'string' ? parsed.text.trim() : '', metadata: parsed as Record<string, any> };
    }
  } catch {
    const looksLikeBrokenMetadata = /"(?:is_recently_asked|section_template|cover_image_url|star_rating|asked_date)"\s*:/.test(description);
    if (looksLikeBrokenMetadata) return { text: '', metadata: {} as Record<string, any> };
  }
  return { text: description, metadata: {} as Record<string, any> };
};

const categoryFromTest = (test: MockTest): string => {
  const { metadata } = parseTestDescription(test.description);
  const template = metadata.section_template || (test as any).section_template;
  const validTemplates = ['reading', 'reading_passage_1', 'reading_passage_2', 'reading_passage_3', 'listening', 'writing', 'writing_task_1', 'writing_task_2'];
  if (validTemplates.includes(template)) return template;

  const sections = test.sections || [];
  if (sections.length > 1) {
    const types = new Set<string>(sections.map((section) => section.type));
    return ['reading', 'listening', 'writing'].every((type) => types.has(type)) ? 'full_mock' : 'unclassified';
  }
  if (sections.length !== 1) return 'unclassified';
  const section = sections[0];
  const sectionTitle = String(section.title || '').trim();
  const passageMatch = /^reading passage\s*([1-3])(?:\s|$)/i.exec(sectionTitle);
  if (section.type === 'reading') return passageMatch ? `reading_passage_${passageMatch[1]}` : 'reading';
  if (section.type === 'listening') return 'listening';
  if (section.type === 'writing') {
    if (/task\s*1/i.test(sectionTitle)) return 'writing_task_1';
    if (/task\s*2/i.test(sectionTitle)) return 'writing_task_2';
    return 'writing';
  }
  return 'unclassified';
};

const RECENT_CATEGORY_KEYS = ['reading', 'reading_passage_1', 'reading_passage_2', 'reading_passage_3', 'listening', 'writing', 'writing_task_1', 'writing_task_2'];

export default function AdminTestsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, isLoading: authLoading, logout } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tests, setTests] = useState<MockTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [createContext, setCreateContext] = useState<'mock' | 'practice'>('mock');
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  
  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [chartCategory, setChartCategory] = useState('Bar graph');
  const [isWritingTask1Edit, setIsWritingTask1Edit] = useState(false);
  const [essayCategory, setEssayCategory] = useState('Opinion Essay');
  const [difficulty, setDifficulty] = useState('Medium');
  const [isWritingTask2Edit, setIsWritingTask2Edit] = useState(false);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [starRating, setStarRating] = useState(4);
  const [isDemo, setIsDemo] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [isRecentlyAsked, setIsRecentlyAsked] = useState(false);
  const [askedDate, setAskedDate] = useState('');
  const [reportedCountry, setReportedCountry] = useState('');
  const [reportedPassageNumber, setReportedPassageNumber] = useState('');
  const [recentCoverImageUrl, setRecentCoverImageUrl] = useState('');
  const [recentCoverImages, setRecentCoverImages] = useState<ReadingCoverImage[]>([]);
  const [coverSearch, setCoverSearch] = useState('');
  const [isFrequentlyReported, setIsFrequentlyReported] = useState(false);
  const [duration, setDuration] = useState(60);
  const [sectionTemplate, setSectionTemplate] = useState<SectionTemplate>('full_mock');
  const [submitting, setSubmitting] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [librarySearch, setLibrarySearch] = useState('');
  const [testSearch, setTestSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'premium'>('all');
  const [testSort, setTestSort] = useState<'newest' | 'oldest' | 'updated' | 'title_asc' | 'title_desc' | 'reported'>('newest');
  const [countryFilter, setCountryFilter] = useState('all');
  const [pageSize, setPageSize] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);
  const [isCategoryChooserOpen, setIsCategoryChooserOpen] = useState(false);
  const [chooserTemplate, setChooserTemplate] = useState<SectionTemplate | ''>('');

  useEffect(() => {
    if (!isModalOpen || !isRecentlyAsked || !sectionTemplate.startsWith('reading')) return;
    const controller = new AbortController();
    fetch('/images/recently-asked/reading/manifest.json', { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Cover manifest request failed (${response.status})`);
        return response.json();
      })
      .then((manifest: ReadingCoverImage[]) => setRecentCoverImages(Array.isArray(manifest) ? manifest : []))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== 'AbortError') console.error('Could not load reading cover images:', error);
      });
    return () => controller.abort();
  }, [isModalOpen, isRecentlyAsked, sectionTemplate]);

  const filteredRecentCoverImages = recentCoverImages.filter((cover) =>
    `${cover.filename} ${cover.label}`.toLowerCase().includes(coverSearch.trim().toLowerCase()),
  );
  const isRecentlyAskedLibrary = location.pathname.startsWith('/admin/recently-asked-questions');
  const pageMode = isRecentlyAskedLibrary
    ? 'recent'
    : location.pathname.startsWith('/admin/practice-tests') || searchParams.get('mode') === 'practice' || searchParams.get('create') === 'practice'
      ? 'practice'
      : 'mock';
  const routeCategory = (() => {
    const root = isRecentlyAskedLibrary ? '/admin/recently-asked-questions' : '/admin/practice-tests';
    const slug = location.pathname.startsWith(root) ? location.pathname.slice(root.length).replace(/^\/+|\/+$/g, '') : '';
    const pathCategoryMap: Record<string, string> = {
      'reading/full': 'reading', 'reading/passage-1': 'reading_passage_1',
      'reading/passage-2': 'reading_passage_2', 'reading/passage-3': 'reading_passage_3',
      'reading': 'reading', 'listening': 'listening', 'writing/full': 'writing',
      'writing/task-1': 'writing_task_1', 'writing/task-2': 'writing_task_2',
      'writing/task1': 'writing_task_1', 'writing/task2': 'writing_task_2',
      'needs-classification': 'unclassified',
      'full-mock': 'full_mock',
    };
    if (isRecentlyAskedLibrary && slug === 'reading') return 'reading_all';
    return pathCategoryMap[slug] || searchParams.get('category') || 'all';
  })();
  const activeRouteCategory = routeCategory === 'all' ? activeCategory : routeCategory;
  const isLibraryLanding = (pageMode === 'practice' || pageMode === 'recent') && activeRouteCategory === 'all' && !searchParams.get('create');

  const PRACTICE_TEMPLATE_OPTIONS = [
    { key: 'reading' as SectionTemplate, title: 'Reading Practice (Full)', note: 'Shows under Complete Set', icon: BookOpen, durationValue: 60 },
    { key: 'reading_passage_1' as SectionTemplate, title: 'Reading Passage 1', note: 'Shows under Passage 1', icon: BookOpen, durationValue: 20 },
    { key: 'reading_passage_2' as SectionTemplate, title: 'Reading Passage 2', note: 'Shows under Passage 2', icon: BookOpen, durationValue: 20 },
    { key: 'reading_passage_3' as SectionTemplate, title: 'Reading Passage 3', note: 'Shows under Passage 3', icon: BookOpen, durationValue: 20 },
    { key: 'listening' as SectionTemplate, title: 'Listening Practice', note: 'Single listening section', icon: Award, durationValue: 30 },
    { key: 'writing' as SectionTemplate, title: 'Writing Practice (Full)', note: 'Task 1 + Task 2', icon: PenLine, durationValue: 60 },
    { key: 'writing_task_1' as SectionTemplate, title: 'Writing Task 1 Practice', note: 'Task 1 only', icon: PenLine, durationValue: 30 },
    { key: 'writing_task_2' as SectionTemplate, title: 'Writing Task 2 Practice', note: 'Task 2 only', icon: PenLine, durationValue: 50 },
  ];

  const getDefaultDurationForTemplate = (template: SectionTemplate) => (
    template === 'full_mock' ? 150
      : template.startsWith('reading_passage_') ? 20
      : template === 'listening' ? 30
      : template === 'writing_task_1' ? 30
      : template === 'writing_task_2' ? 50
      : 60
  );

  const getEditablePracticeTemplates = () => {
    if (sectionTemplate.startsWith('reading')) {
      return PRACTICE_TEMPLATE_OPTIONS.filter(template => template.key.startsWith('reading'));
    }
    if (sectionTemplate === 'listening') {
      return PRACTICE_TEMPLATE_OPTIONS.filter(template => template.key === 'listening');
    }
    if (sectionTemplate.startsWith('writing')) {
      return PRACTICE_TEMPLATE_OPTIONS.filter(template => template.key.startsWith('writing'));
    }
    return PRACTICE_TEMPLATE_OPTIONS;
  };

  const selectSectionTemplate = (template: SectionTemplate, durationValue = getDefaultDurationForTemplate(template)) => {
    setSectionTemplate(template);
    setDuration(durationValue);
  };

  const fetchTests = async () => {
    if (authLoading) return;

    if (!token) {
      setTests([]);
      setLoading(false);
      setFetchError('Your admin session is not ready. Please refresh or log in again.');
      return;
    }

    try {
      setLoading(true);
      setFetchError(null);
      const { data } = await api.get('/tests', {
        params: { summary: '1', _: Date.now() },
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!Array.isArray(data)) {
        throw new Error('Mock tests response was not a list.');
      }
      setTests(data);
    } catch (err: any) {
      console.error('Failed to fetch tests:', err);
      setTests([]);
      setFetchError(err.message || 'Failed to load mock tests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTests();
  }, [authLoading, token]);

  const openCreateModal = (template: SectionTemplate = 'full_mock') => {
    setIsCategoryChooserOpen(false);
    setModalMode('create');
    setCreateContext(template === 'full_mock' ? 'mock' : 'practice');
    setTitle('');
    setDescription('');
    setCoverImageUrl('');
    setStarRating(4);
    setDifficulty(template.startsWith('reading') ? 'Standard' : 'Medium');
    setChartCategory('Bar graph');
    setEssayCategory('Opinion Essay');
    setIsWritingTask1Edit(false);
    setIsWritingTask2Edit(false);
    setIsDemo(false);
    setIsPublished(false);
    setIsRecentlyAsked(pageMode === 'recent');
    setAskedDate('');
    setReportedCountry('');
    setReportedPassageNumber(pageMode === 'recent' && template.startsWith('reading_passage_') ? template.slice(-1) : '');
    setRecentCoverImageUrl('');
    setIsFrequentlyReported(false);
    setSectionTemplate(template);
    setDuration(getDefaultDurationForTemplate(template));
    setIsModalOpen(true);
  };

  useEffect(() => {
    const createMode = searchParams.get('create');
    if (createMode === 'mock') {
      openCreateModal('full_mock');
      setSearchParams({ mode: 'mock' });
    }
    if (createMode === 'practice') {
      openCreateModal('reading');
      setSearchParams({ mode: 'practice' });
    }
  }, [searchParams, setSearchParams]);

  const openEditModal = (test: MockTest) => {
    setModalMode('edit');
    const inferredCategory = getTestCategory(test) as SectionTemplate;
    const inferredIsPractice = isPracticeTest(test) || inferredCategory !== 'full_mock';
    setCreateContext(inferredIsPractice ? 'practice' : 'mock');
    setEditingTestId(test.id);
    setTitle(test.title);
    
    let parsedDesc = test.description || '';
    let parsedCategory = 'Bar graph';
    let isTask1 = false;
    let parsedEssayCategory = 'Opinion Essay';
    let parsedDifficulty = 'Medium';
    let isTask2 = false;
    let parsedCover = '';
    let parsedStars = 4;
    let parsedRecentlyAsked = false;
    let parsedAskedDate = '';
    let parsedReportedCountry = '';
    let parsedReportedPassageNumber = '';
    let parsedRecentCoverImageUrl = '';
    let parsedFrequentlyReported = false;

    try {
      if (parsedDesc.trim().startsWith('{')) {
        const parsed = JSON.parse(parsedDesc);
        parsedDesc = parsed.text || '';
        if (parsed.chartCategory) {
          parsedCategory = parsed.chartCategory;
          isTask1 = true;
        } else if (parsed.essayCategory) {
          parsedEssayCategory = parsed.essayCategory;
          isTask2 = true;
        }
        parsedDifficulty = parsed.difficulty || parsedDifficulty;
        if (parsed.cover_image_url) {
          parsedCover = parsed.cover_image_url;
        }
        if (parsed.star_rating !== undefined) {
          parsedStars = parsed.star_rating;
        }
        if (parsed.is_recently_asked) {
          parsedRecentlyAsked = true;
        }
        if (parsed.asked_date) {
          parsedAskedDate = String(parsed.asked_date);
        }
        parsedReportedCountry = String(parsed.reported_country || parsed.country || '');
        parsedReportedPassageNumber = String(parsed.passage_number || parsed.passageNumber || '');
        parsedRecentCoverImageUrl = String(parsed.cover_image_url || '');
        parsedFrequentlyReported = Boolean(parsed.is_frequently_reported);
      }
    } catch (e) {}

    if (!isTask1 && !isTask2 && searchParams.get('mode') === 'practice') {
      const titleLower = test.title.toLowerCase();
      if (/graph|table|pie|map|diagram|process|task\s*1|mixed/i.test(titleLower) && !/task\s*2/i.test(titleLower)) {
        isTask1 = true;
        if (titleLower.includes('line graph')) parsedCategory = 'Line graph';
        else if (titleLower.includes('bar graph')) parsedCategory = 'Bar graph';
        else if (titleLower.includes('table')) parsedCategory = 'Table';
        else if (titleLower.includes('pie')) parsedCategory = 'Pie-chart';
        else if (titleLower.includes('diagram') || titleLower.includes('process')) parsedCategory = 'Diagram';
        else if (titleLower.includes('map')) parsedCategory = 'Maps';
        else if (titleLower.includes('mixed')) parsedCategory = 'Mixed questions';
      } else if (/opinion|discussion|mixed|task\s*2/i.test(titleLower)) {
        isTask2 = true;
      }
    }

    setDescription(parsedDesc);
    setChartCategory(parsedCategory);
    setIsWritingTask1Edit(isTask1);
    setEssayCategory(parsedEssayCategory);
    setDifficulty(parsedDifficulty);
    setIsWritingTask2Edit(isTask2);
    setCoverImageUrl(parsedCover);
    setStarRating(parsedStars);
    setIsRecentlyAsked(parsedRecentlyAsked);
    setAskedDate(parsedAskedDate);
    setReportedCountry(parsedReportedCountry);
    setReportedPassageNumber(parsedReportedPassageNumber);
    setRecentCoverImageUrl(parsedRecentCoverImageUrl);
    setIsFrequentlyReported(parsedFrequentlyReported);
    
    setIsDemo(test.is_demo);
    setIsPublished(test.is_published);
    setDuration(test.duration);
    setSectionTemplate(inferredIsPractice ? inferredCategory : 'full_mock');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      
      const isWritingTask1 = sectionTemplate === 'writing_task_1' || (modalMode === 'edit' && isWritingTask1Edit);
      const isWritingTask2 = sectionTemplate === 'writing_task_2' || (modalMode === 'edit' && isWritingTask2Edit);
      const isReadingPractice = createContext === 'practice' && sectionTemplate.startsWith('reading');
      const shouldBeRecentlyAsked = isRecentlyAsked || pageMode === 'recent';
      
      const baseDescObj = isWritingTask1
        ? { text: description, chartCategory, section_template: sectionTemplate }
        : isWritingTask2
          ? { text: description, essayCategory, difficulty, section_template: sectionTemplate }
          : isReadingPractice
            ? { text: description, cover_image_url: coverImageUrl, star_rating: starRating, section_template: sectionTemplate, difficulty }
            : { text: description, ...(createContext === 'practice' ? { section_template: sectionTemplate } : {}) };

      const existingMetadata = modalMode === 'edit'
        ? parseTestDescription(tests.find((test) => test.id === editingTestId)?.description).metadata
        : {};
      const { is_recently_asked: _previousRecentFlag, ...preservedMetadata } = existingMetadata;
      const finalDescription = (isWritingTask1 || isWritingTask2 || isReadingPractice || shouldBeRecentlyAsked || createContext === 'practice' || Object.keys(existingMetadata).length > 0)
        ? JSON.stringify({
            ...preservedMetadata,
            ...baseDescObj,
            ...(shouldBeRecentlyAsked ? {
              is_recently_asked: true,
              asked_date: askedDate || '',
              reported_country: reportedCountry.trim(),
              is_frequently_reported: isFrequentlyReported,
              ...(sectionTemplate.startsWith('reading') ? {
                passage_number: reportedPassageNumber ? Number(reportedPassageNumber) : null,
                cover_image_url: recentCoverImageUrl,
              } : {}),
            } : {}),
          })
        : description;

      const payload = {
        title,
        description: finalDescription,
        is_demo: isDemo,
        is_published: isPublished,
        duration: Number(duration),
        ...(createContext === 'practice' ? { section_template: sectionTemplate } : modalMode === 'create' ? { section_template: sectionTemplate } : {}),
      };

      if (modalMode === 'create') {
        await api.post('/tests', payload);
        fetchTests();
      } else {
        await api.put(`/tests/${editingTestId}`, payload);
        await fetchTests();
      }

      setIsModalOpen(false);
      setIsCategoryChooserOpen(false);
      setSubmitting(false);
    } catch (err: any) {
      console.error('Failed to submit test form:', err);
      alert(err.message || 'Operation failed.');
      setSubmitting(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      if (!confirm('Are you sure you want to duplicate this entire test structure?')) return;
      const { data } = await api.post(`/tests/${id}/duplicate`);
      alert(data.message || 'Test duplicated successfully!');
      fetchTests();
    } catch (err: any) {
      console.error('Failed to duplicate test:', err);
      alert(err.message || 'Duplication failed.');
    }
  };

  const handleDelete = async (id: string, testTitle = 'this test') => {
    try {
      if (!confirm(`Delete “${testTitle}”? This permanently removes its sections, questions, and associated student attempts. This action cannot be undone.`)) return;
      await api.delete(`/tests/${id}`);
      setTests(prev => prev.filter(t => t.id !== id));
      setCurrentPage((page) => Math.min(page, Math.max(1, Math.ceil(Math.max(0, filteredCategoryTests.length - 1) / pageSize))));
    } catch (err: any) {
      console.error('Failed to delete test:', err);
      alert(err.message || 'Deletion failed.');
    }
  };

  const togglePublish = async (test: MockTest) => {
    try {
      const payload = {
        title: test.title,
        description: test.description,
        is_demo: test.is_demo,
        is_published: !test.is_published,
        duration: test.duration
      };
      const { data } = await api.put(`/tests/${test.id}`, payload);
      setTests(prev => prev.map(t => t.id === test.id ? { ...t, ...data, sections: data.sections || t.sections } : t));
    } catch (err: any) {
      console.error('Failed to toggle publish:', err);
      alert(err.message || 'Update failed.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isPracticeTest = (test: MockTest) => {
    const sections = (test as any).sections || [];
    const sectionTypes = new Set(sections.map((section: any) => section.type));
    return sections.length === 1 || sectionTypes.size === 1;
  };

  const getTestCategory = (test: MockTest): string => {
    return categoryFromTest(test);
  };

  const visibleTests = tests
    .filter(test => {
      const { metadata } = parseTestDescription(test.description);
      const isRecent = Boolean(metadata.is_recently_asked);
      if (pageMode === 'recent') {
        if (!isRecent) return false;
        if (activeRouteCategory === 'all') return true;
        if (activeRouteCategory === 'reading_all') return RECENT_CATEGORY_KEYS.filter(key => key.startsWith('reading')).includes(getTestCategory(test));
        return getTestCategory(test) === activeRouteCategory;
      }
      if (pageMode === 'practice') {
        if (!isPracticeTest(test)) return false;
        if (activeRouteCategory === 'all') return true;
        return getTestCategory(test) === activeRouteCategory;
      } else {
        return !isPracticeTest(test);
      }
    })
    .sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (testSort === 'title_asc') return a.title.localeCompare(b.title);
      if (testSort === 'title_desc') return b.title.localeCompare(a.title);
      if (testSort === 'oldest') return dateA - dateB;
      if (testSort === 'updated') return new Date((b as any).updated_at || b.created_at || 0).getTime() - new Date((a as any).updated_at || a.created_at || 0).getTime();
      if (testSort === 'reported') {
        const askedA = parseTestDescription(a.description).metadata.asked_date || a.created_at || 0;
        const askedB = parseTestDescription(b.description).metadata.asked_date || b.created_at || 0;
        return new Date(askedB).getTime() - new Date(askedA).getTime();
      }
      return dateB - dateA;
    });

  const categoryLabelByKey: Record<string, string> = {
    reading: 'Reading Practice (Full)', reading_passage_1: 'Reading Passage 1',
    reading_passage_2: 'Reading Passage 2', reading_passage_3: 'Reading Passage 3',
    listening: 'Listening Practice', writing: 'Writing Practice (Full)',
    writing_task_1: 'Writing Task 1', writing_task_2: 'Writing Task 2',
    reading_all: 'All Reading Passages', unclassified: 'Needs Classification',
    full_mock: 'Full IELTS Mock Test',
  };
  const libraryTests = tests.filter((test) => {
    const isRecent = Boolean(parseTestDescription(test.description).metadata.is_recently_asked);
    return pageMode === 'recent' ? isRecent : isPracticeTest(test);
  });
  const libraryStats = {
    total: libraryTests.length,
    published: libraryTests.filter((test) => test.is_published).length,
    draft: libraryTests.filter((test) => !test.is_published).length,
  };
  const categorySections = (pageMode === 'recent' ? [
    { title: 'READING', keys: ['reading_all', 'reading_passage_1', 'reading_passage_2', 'reading_passage_3'] },
    { title: 'LISTENING', keys: ['listening'] },
    { title: 'WRITING', keys: ['writing_task_1', 'writing_task_2'] },
  ] : [
    { title: 'READING', keys: ['reading', 'reading_passage_1', 'reading_passage_2', 'reading_passage_3'] },
    { title: 'LISTENING', keys: ['listening'] },
    { title: 'WRITING', keys: ['writing', 'writing_task_1', 'writing_task_2'] },
  ] as Array<{ title: string; keys: string[] }>).map((group) => group.title === 'WRITING' && pageMode === 'recent' && libraryTests.some((test) => getTestCategory(test) === 'writing') ? { ...group, keys: ['writing', ...group.keys] } : group).concat(libraryTests.some((test) => getTestCategory(test) === 'full_mock') ? [{ title: 'FULL TESTS', keys: ['full_mock'] }] : [], libraryTests.some((test) => getTestCategory(test) === 'unclassified') ? [{ title: 'NEEDS CLASSIFICATION', keys: ['unclassified'] }] : []);
  const librarySearchResults = libraryTests.filter((test) => {
    const { text, metadata } = parseTestDescription(test.description);
    const query = librarySearch.trim().toLowerCase();
    return query && `${test.title} ${text} ${metadata.reported_country || metadata.country || ''}`.toLowerCase().includes(query);
  });
  const filteredCategoryTests = visibleTests.filter((test) => {
    const { text, metadata } = parseTestDescription(test.description);
    const query = testSearch.trim().toLowerCase();
    const matchesSearch = !query || `${test.title} ${text} ${metadata.reported_country || metadata.country || ''}`.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'published' ? test.is_published : !test.is_published);
    const matchesAccess = accessFilter === 'all' || (accessFilter === 'free' ? test.is_demo : !test.is_demo);
    const country = String(metadata.reported_country || metadata.country || '').trim();
    const matchesCountry = countryFilter === 'all' || country === countryFilter;
    return matchesSearch && matchesStatus && matchesAccess && matchesCountry;
  });
  const totalPages = Math.max(1, Math.ceil(filteredCategoryTests.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTests = pageMode === 'mock' ? filteredCategoryTests : filteredCategoryTests.slice((safePage - 1) * pageSize, safePage * pageSize);
  const categoryRoute = (key: string) => {
    const root = pageMode === 'recent' ? '/admin/recently-asked-questions' : '/admin/practice-tests';
    const pathMap: Record<string, string> = {
      reading: '/reading/full', reading_all: '/reading', reading_passage_1: '/reading/passage-1',
      reading_passage_2: '/reading/passage-2', reading_passage_3: '/reading/passage-3',
      listening: '/listening', writing: '/writing/full', writing_task_1: '/writing/task-1', writing_task_2: '/writing/task-2',
      unclassified: '/needs-classification',
      full_mock: '/full-mock',
    };
    return `${root}${pathMap[key] || ''}`;
  };
  const countForCategory = (key: string) => libraryTests.filter((test) => {
    const category = getTestCategory(test);
    if (key === 'reading_all') return category.startsWith('reading');
    return category === key;
  });
  const reportedCountries = Array.from(new Set(visibleTests.map((test) => {
    const metadata = parseTestDescription(test.description).metadata;
    return String(metadata.reported_country || metadata.country || '').trim();
  }).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827] font-sans" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      <div className="flex min-h-screen">
        <aside
          className="hidden w-[318px] shrink-0 flex-col text-white lg:flex"
          style={{ background: '#172338' }}
        >
          <div className="px-9 pt-10 pb-10">
            <Link to="/" className="inline-flex">
              <JawaafLogo isWhite className="h-[58px] w-auto" />
            </Link>
          </div>

          <nav className="flex-1 px-5">
            <Link to="/admin" className="flex items-center gap-4 rounded-xl px-5 py-4 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <Grid2X2 className="h-5 w-5" /> Dashboard
            </Link>

            <p className="px-4 pt-10 pb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-slate-400">Test Management</p>
            <Link to="/admin/tests?mode=mock" className={`flex items-center gap-4 rounded-xl px-5 py-4 text-[16px] ${pageMode === 'mock' ? 'bg-[#F9544F] font-bold shadow-lg shadow-[#F9544F]/20' : 'font-semibold text-slate-200 hover:bg-[#243047] hover:text-white'}`}>
              <BookOpen className="h-5 w-5" /> Mock Tests
            </Link>
            <Link to="/admin/tests?mode=practice" className={`flex items-center gap-4 rounded-xl px-5 py-4 text-[16px] ${pageMode === 'practice' ? 'bg-[#F9544F] font-bold shadow-lg shadow-[#F9544F]/20' : 'font-semibold text-slate-200 hover:bg-[#243047] hover:text-white'}`}>
              <Target className="h-5 w-5" /> Practice Tests
            </Link>
            <Link to="/admin/recently-asked-questions" className={`flex items-center gap-4 rounded-xl px-5 py-4 text-[16px] ${pageMode === 'recent' ? 'bg-[#F9544F] font-bold shadow-lg shadow-[#F9544F]/20' : 'font-semibold text-slate-200 hover:bg-[#243047] hover:text-white'}`}>
              <Sparkles className="h-5 w-5" /> Recently Asked Questions
            </Link>

            <p className="px-4 pt-8 pb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-slate-400">User Management</p>
            <Link to="/admin/students" className="flex items-center gap-4 rounded-xl px-5 py-3.5 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <UsersRound className="h-5 w-5" /> Approved Students
            </Link>
            <Link to="/admin" className="flex items-center gap-4 rounded-xl px-5 py-3.5 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <UsersRound className="h-5 w-5" /> Teachers
            </Link>

            <p className="px-4 pt-8 pb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-slate-400">Other</p>
            <Link to="/admin/submissions" className="flex items-center gap-4 rounded-xl px-5 py-3.5 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <BarChart3 className="h-5 w-5" /> Reports
            </Link>
            <Link to="/admin" className="flex items-center gap-4 rounded-xl px-5 py-3.5 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <Settings className="h-5 w-5" /> Settings
            </Link>
            <Link to="/admin" className="flex items-center gap-4 rounded-xl px-5 py-3.5 text-[16px] font-semibold text-slate-200 hover:bg-[#243047] hover:text-white">
              <History className="h-5 w-5" /> Activity Log
            </Link>
          </nav>

          <div className="p-5">
            <button onClick={handleLogout} className="w-full border-t border-slate-600/40 p-4 text-left hover:bg-[#243047]">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF1FB] text-[16px] font-black text-[#1E3A6E]">A</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-black text-white">Admin</p>
                  <p className="text-[12px] font-medium text-slate-400">Super Admin</p>
                </div>
                <LogOut className="h-4 w-4 text-slate-400" />
              </div>
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-[86px] items-center justify-between border-b border-slate-200 bg-white/95 px-5 shadow-sm backdrop-blur lg:px-10">
            <div className="flex items-center gap-5">
              <button className="grid h-11 w-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden">
                <Menu className="h-6 w-6" />
              </button>
              <button className="hidden h-11 w-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:grid">
                <Menu className="h-6 w-6" />
              </button>
              <h1 className="text-[24px] font-black tracking-tight text-[#061A36]">{pageMode === 'practice' ? 'Practice Tests' : pageMode === 'recent' ? 'Recently Asked Questions' : 'Mock Tests'}</h1>
            </div>

            <div className="flex items-center gap-5">
              <NotificationBell
                className="relative hidden h-11 w-11 place-items-center rounded-xl text-[#061A36] hover:bg-slate-100 sm:grid"
                iconClassName="h-6 w-6"
                badgeClassName="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#F59E24] px-1 text-[10px] font-black text-white"
              />
              <div className="h-8 w-px bg-slate-200 hidden sm:block" />
              <button onClick={handleLogout} className="flex items-center gap-3 rounded-2xl px-2 py-1 hover:bg-slate-100">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-[#EAF1FB] text-[15px] font-black text-[#1E3A6E]">A</div>
                <div className="hidden text-left sm:block">
                  <p className="text-[14px] font-black text-[#061A36]">Admin</p>
                  <p className="text-[12px] font-bold text-slate-500">Super Admin</p>
                </div>
                <LogOut className="hidden h-4 w-4 text-slate-500 sm:block" />
              </button>
            </div>
          </header>

          <main className="flex-1 p-6 md:p-10 flex flex-col gap-8 overflow-y-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/50 pb-5">
              <div>
                <h1 className="text-[28px] md:text-[32px] font-black text-[#05162E] tracking-tight">{isLibraryLanding ? pageMode === 'recent' ? 'Recently Asked Questions' : 'Practice Tests' : pageMode === 'mock' ? 'Mock Tests' : categoryLabelByKey[activeRouteCategory] || 'Unclassified Tests'}</h1>
                <p className="text-[14px] text-slate-500 mt-1">
                  {isLibraryLanding ? pageMode === 'recent' ? 'Manage and publish recently reported IELTS examination questions.' : 'Manage and organize your IELTS practice test library.' : pageMode === 'mock' ? 'Create and manage full IELTS mock exams only.' : `Manage ${pageMode === 'recent' ? 'recently asked' : 'practice'} ${categoryLabelByKey[activeRouteCategory] || 'tests'}.`}
                </p>
              </div>
              
              <button
                onClick={() => {
                  if (pageMode === 'mock') openCreateModal('full_mock');
                  else if (isLibraryLanding || activeRouteCategory === 'reading_all' || activeRouteCategory === 'all') { setChooserTemplate(''); setIsCategoryChooserOpen(true); }
                  else openCreateModal(activeRouteCategory as SectionTemplate);
                }}
                className="px-5 py-2.5 bg-[#1E3A6E] hover:bg-[#162d57] text-white text-[13px] font-bold rounded-xl flex items-center gap-2 transition-all shadow-sm shadow-[#1E3A6E]/20"
              >
                <Plus className="h-4 w-4" /> {pageMode === 'practice' ? 'Add Practice Test' : pageMode === 'recent' ? 'Add Recent Question' : 'Add Mock Test'}
              </button>
            </div>

            {(pageMode === 'practice' || pageMode === 'recent') && isLibraryLanding && (
              <section className="space-y-7">
                {fetchError && <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"><span>{fetchError}</span><button onClick={fetchTests} className="font-extrabold underline">Retry</button></div>}
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { label: 'Total Tests', value: libraryStats.total, color: 'text-[#1E3A6E]' },
                    { label: 'Published Tests', value: libraryStats.published, color: 'text-emerald-700' },
                    { label: 'Draft Tests', value: libraryStats.draft, color: 'text-amber-700' },
                  ].map((stat) => <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{stat.label}</p><p className={`mt-1 text-2xl font-black ${stat.color}`}>{loading ? '—' : stat.value}</p></div>)}
                </div>
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row">
                  <label className="flex min-h-12 flex-1 items-center gap-3 rounded-xl border border-slate-200 px-4 text-slate-400"><Search className="h-5 w-5 shrink-0" /><input value={librarySearch} onChange={(event) => setLibrarySearch(event.target.value)} placeholder={pageMode === 'recent' ? 'Search recently asked questions…' : 'Search all practice tests…'} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-700 outline-none placeholder:text-slate-400" />{librarySearch && <button type="button" onClick={() => setLibrarySearch('')} className="text-xs font-bold text-[#1E3A6E]">Clear</button>}</label>
                </div>
                {librarySearch.trim() ? (
                  <div>
                    <h2 className="mb-3 text-lg font-black text-[#05162E]">Search results <span className="text-sm font-semibold text-slate-500">({librarySearchResults.length})</span></h2>
                    {librarySearchResults.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{librarySearchResults.map((test) => <Link key={test.id} to={categoryRoute(getTestCategory(test))} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1E3A6E]/30 hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><p className="font-extrabold text-[#05162E]">{test.title}</p><p className="mt-1 text-xs font-semibold text-slate-500">{categoryLabelByKey[getTestCategory(test)] || 'Needs Classification'}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${test.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{test.is_published ? 'Published' : 'Draft'}</span></div></Link>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="font-bold text-slate-700">No matching tests found.</p><p className="mt-1 text-sm text-slate-500">Try changing your search.</p><button onClick={() => setLibrarySearch('')} className="mt-3 text-sm font-bold text-[#1E3A6E]">Clear search</button></div>}
                  </div>
                ) : (
                  categorySections.map((group) => <div key={group.title}><div className="mb-3 flex items-center gap-3"><h2 className="text-xs font-black tracking-[0.16em] text-slate-500">{group.title}</h2><div className="h-px flex-1 bg-slate-200" /></div><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{group.keys.map((key) => { const categoryTests = countForCategory(key); const categoryTitle = categoryLabelByKey[key]; const Icon = group.title === 'LISTENING' ? Headphones : group.title === 'WRITING' ? PenLine : BookOpen; const tint = group.title === 'READING' ? 'text-blue-700 bg-blue-50' : group.title === 'LISTENING' ? 'text-emerald-700 bg-emerald-50' : 'text-violet-700 bg-violet-50'; return <Link key={key} to={categoryRoute(key)} className="group flex min-h-[182px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1E3A6E]/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A6E]"><span className={`grid h-10 w-10 place-items-center rounded-xl ${tint}`}><Icon className="h-5 w-5" /></span><span className="mt-4 text-base font-black text-[#05162E]">{categoryTitle}</span><span className="mt-1 text-xs font-semibold text-slate-500">{loading ? 'Loading counts…' : `${categoryTests.length} tests · ${categoryTests.filter((test) => test.is_published).length} published · ${categoryTests.filter((test) => !test.is_published).length} drafts`}</span><span className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-extrabold text-[#1E3A6E]">Manage Tests <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span></Link>; })}</div></div>)
                )}
              </section>
            )}

            {(pageMode === 'practice' || pageMode === 'recent') && !isLibraryLanding && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500"><Link to={pageMode === 'recent' ? '/admin/recently-asked-questions' : '/admin/practice-tests'} className="hover:text-[#1E3A6E]">{pageMode === 'recent' ? 'Recently Asked Questions' : 'Practice Tests'}</Link><ChevronRight className="h-3.5 w-3.5" /><span>{categoryLabelByKey[activeRouteCategory] || 'Unclassified'}</span></div>
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:flex-row">
                  <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 text-slate-400"><Search className="h-4 w-4" /><input value={testSearch} onChange={(event) => { setTestSearch(event.target.value); setCurrentPage(1); }} placeholder="Search tests in this category…" className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-700 outline-none" />{testSearch && <button onClick={() => setTestSearch('')} className="text-xs font-bold text-[#1E3A6E]">Clear</button>}</label>
                  <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as any); setCurrentPage(1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"><option value="all">All Status</option><option value="published">Published</option><option value="draft">Draft</option></select>
                  <select value={accessFilter} onChange={(event) => { setAccessFilter(event.target.value as any); setCurrentPage(1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"><option value="all">All Access Types</option><option value="free">Free</option><option value="premium">Premium</option></select>
                  <select value={testSort} onChange={(event) => { setTestSort(event.target.value as any); setCurrentPage(1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"><option value="newest">Newest First</option><option value="oldest">Oldest First</option><option value="updated">Recently Updated</option><option value="title_asc">Title A–Z</option><option value="title_desc">Title Z–A</option>{pageMode === 'recent' && <option value="reported">Reported Date</option>}</select>
                  {pageMode === 'recent' && <select value={countryFilter} onChange={(event) => { setCountryFilter(event.target.value); setCurrentPage(1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"><option value="all">All Countries</option>{reportedCountries.map((country) => <option key={country} value={country}>{country}</option>)}</select>}
                  {Boolean(testSearch || statusFilter !== 'all' || accessFilter !== 'all' || countryFilter !== 'all') && <button onClick={() => { setTestSearch(''); setStatusFilter('all'); setAccessFilter('all'); setCountryFilter('all'); setCurrentPage(1); }} className="px-2 text-xs font-extrabold text-[#1E3A6E]">Clear filters</button>}
                  <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"><option value={12}>12 per page</option><option value={24}>24 per page</option><option value={48}>48 per page</option></select>
                </div>
              </div>
            )}

        {/* Tests List */}
        {isLibraryLanding ? null : loading ? (
          <div className="flex-1 flex justify-center items-center py-20">
            <div className="w-12 h-12 border-4 border-slate-100 border-t-[#1E3A6E] rounded-full animate-spin"></div>
          </div>
        ) : fetchError ? (
          <div className="bg-white border border-red-100 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center">
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-6">
              <X className="h-10 w-10 text-red-400" />
            </div>
            <h3 className="text-[20px] font-black text-[#05162E]">Could not load {pageMode === 'recent' ? 'recent questions' : pageMode === 'practice' ? 'practice tests' : 'mock tests'}</h3>
            <p className="text-red-500 mt-2 text-[14px] max-w-md">{fetchError}</p>
            <button
              onClick={fetchTests}
              className="mt-6 px-5 py-2.5 bg-[#1E3A6E] hover:bg-[#162d57] text-white text-[13px] font-bold rounded-xl transition-all shadow-sm"
            >
              Retry
            </button>
          </div>
        ) : filteredCategoryTests.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-2xl p-16 text-center shadow-sm flex flex-col items-center">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
              <BookOpen className="h-10 w-10 text-slate-300" />
            </div>
            <h3 className="text-[20px] font-black text-[#05162E]">{testSearch || statusFilter !== 'all' || accessFilter !== 'all' || countryFilter !== 'all' ? 'No matching tests found.' : `No ${pageMode === 'recent' ? 'recently asked' : pageMode === 'practice' ? 'practice' : 'mock'} tests in this category yet.`}</h3>
            <p className="text-slate-500 mt-2 text-[15px]">{testSearch || statusFilter !== 'all' || accessFilter !== 'all' || countryFilter !== 'all' ? 'Try changing your search or filters.' : 'Add your first test to get started.'}</p>
            <button
              onClick={() => { if (testSearch || statusFilter !== 'all' || accessFilter !== 'all' || countryFilter !== 'all') { setTestSearch(''); setStatusFilter('all'); setAccessFilter('all'); setCountryFilter('all'); } else if (activeRouteCategory === 'reading_all' || activeRouteCategory === 'all') { setChooserTemplate(''); setIsCategoryChooserOpen(true); } else openCreateModal(activeRouteCategory === 'mock' ? 'full_mock' : activeRouteCategory as SectionTemplate); }}
              className="mt-6 px-5 py-2.5 bg-[#1E3A6E] hover:bg-[#162d57] text-white text-[13px] font-bold rounded-xl transition-all shadow-sm"
            >
              {testSearch || statusFilter !== 'all' || accessFilter !== 'all' || countryFilter !== 'all' ? 'Clear Filters' : `Add ${pageMode === 'recent' ? 'Recent Question' : pageMode === 'practice' ? 'Practice Test' : 'Mock Test'}`}
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
            {paginatedTests.map((test) => (
              <div 
                key={test.id}
                className="bg-white border border-slate-100 hover:border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-6 relative overflow-hidden"
              >
                {/* Decorative Top Border based on publish status */}
                <div className={`absolute top-0 left-0 w-full h-1 ${test.is_published ? 'bg-emerald-500' : 'bg-slate-200'}`}></div>
                {pageMode === 'recent' && (() => { const cover = parseTestDescription(test.description).metadata.cover_image_url; return typeof cover === 'string' && cover ? <img src={cover} alt="" className="-mx-6 -mt-5 mb-1 aspect-[3.2/1] w-[calc(100%+3rem)] object-cover" loading="lazy" /> : null; })()}

                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-extrabold text-[16px] text-[#05162E] leading-snug">{test.title}</h3>
                      {(() => { const { text, metadata } = parseTestDescription(test.description); return <>{text && <p className="text-[13px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">{text}</p>}<p className="mt-2 text-xs font-bold text-[#1E3A6E]">{categoryLabelByKey[getTestCategory(test)] || 'Needs Classification'}</p>{pageMode === 'recent' && <p className="mt-2 text-xs font-semibold text-slate-500">{[metadata.reported_country || metadata.country, metadata.asked_date && new Date(metadata.asked_date).toLocaleDateString()].filter(Boolean).join(' · ')}{metadata.is_frequently_reported ? ' · Frequently reported' : ''}</p>}</>; })()}
                    </div>
                    
                    {test.is_demo ? (
                      <span className="shrink-0 px-2 py-0.5 bg-emerald-50 border border-emerald-100 text-emerald-600 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                        Free Demo
                      </span>
                    ) : (
                      <span className="shrink-0 px-2 py-0.5 bg-amber-50 border border-amber-100 text-amber-600 text-[10px] font-extrabold rounded-md uppercase tracking-wider">
                        Premium
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 mt-5 text-[12px] text-slate-500 font-medium">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-slate-400" /> {test.duration} Min
                    </span>
                    {(() => { const questionCount = (test.sections || []).reduce((count, section) => count + (section.question_count || 0), 0); return questionCount > 0 ? <span>{questionCount} Questions</span> : null; })()}
                    <span className="flex items-center gap-1.5">
                      {test.is_published ? (
                        <span className="text-emerald-600 font-bold flex items-center gap-1">
                          <Eye className="h-4 w-4" /> Published
                        </span>
                      ) : (
                        <span className="text-slate-400 font-bold flex items-center gap-1">
                          <EyeOff className="h-4 w-4" /> Draft
                        </span>
                      )}
                    </span>
                  </div>
                  {((test as any).updated_at || test.created_at) && <p className="mt-3 text-[11px] font-semibold text-slate-400">Updated {new Date((test as any).updated_at || test.created_at as string).toLocaleDateString()}</p>}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-5 mt-auto">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => togglePublish(test)}
                      className={`p-2 rounded-xl transition-all ${
                        test.is_published 
                          ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100'
                          : 'text-slate-400 bg-slate-50 hover:bg-slate-100 border border-slate-200'
                      }`}
                      title={test.is_published ? "Unpublish Test" : "Publish Test"}
                    >
                      {test.is_published ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
                    </button>
                    <button
                      onClick={() => openEditModal(test)}
                      className="p-2 text-slate-400 hover:text-[#1E3A6E] hover:bg-[#F8FAFC] border border-transparent hover:border-slate-200 rounded-xl transition-all"
                      title="Edit Settings"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDuplicate(test.id)}
                      className="p-2 text-slate-400 hover:text-[#1E3A6E] hover:bg-[#F8FAFC] border border-transparent hover:border-slate-200 rounded-xl transition-all"
                      title="Duplicate Test"
                    >
                      <Copy className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(test.id, test.title)}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 rounded-xl transition-all"
                      title="Delete Test"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>

                  <Link
                    to={`/admin/tests/${test.id}?from=${encodeURIComponent(location.pathname + location.search)}`}
                    className="px-4 py-2 bg-[#F8FAFC] hover:bg-slate-100 text-[#05162E] border border-slate-200 text-[12px] font-bold rounded-xl flex items-center gap-1.5 transition-all"
                  >
                    Manage Content <ChevronRight className="h-4 w-4 text-slate-400" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLibraryLanding && pageMode !== 'mock' && !loading && !fetchError && filteredCategoryTests.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-slate-500">Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredCategoryTests.length)} of {filteredCategoryTests.length} tests</p>
            <div className="flex items-center gap-2"><button disabled={safePage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-40">Previous</button><span className="px-2 text-sm font-bold text-slate-600">Page {safePage} of {totalPages}</span><button disabled={safePage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-40">Next</button></div>
          </div>
        )}

        {/* Create/Edit Modal */}
        <AnimatePresence>
          {isCategoryChooserOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#05162E]/55 p-4 backdrop-blur-sm">
              <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-wider text-[#F9544F]">{pageMode === 'recent' ? 'Recently Asked Questions' : 'Practice Tests'}</p><h2 className="mt-1 text-xl font-black text-[#05162E]">Choose a test category</h2><p className="mt-1 text-sm text-slate-500">Select the category first so the test is created with the right structure.</p></div><button onClick={() => setIsCategoryChooserOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Close category selection"><X className="h-5 w-5" /></button></div>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">{(pageMode === 'recent' ? PRACTICE_TEMPLATE_OPTIONS.filter((item) => item.key !== 'full_mock' && item.key !== 'reading') : PRACTICE_TEMPLATE_OPTIONS).map((item) => <button key={item.key} onClick={() => setChooserTemplate(item.key)} className={`rounded-xl border p-3 text-left text-sm font-bold transition ${chooserTemplate === item.key ? 'border-[#1E3A6E] bg-[#EFF4FB] text-[#1E3A6E]' : 'border-slate-200 text-slate-700 hover:border-slate-300'}`}>{item.title}</button>)}</div>
                <div className="mt-6 flex justify-end gap-2"><button onClick={() => setIsCategoryChooserOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={!chooserTemplate} onClick={() => openCreateModal(chooserTemplate as SectionTemplate)} className="rounded-xl bg-[#1E3A6E] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">Continue to Test Builder</button></div>
              </div>
            </div>
          )}
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#05162E]/60 p-3 backdrop-blur-sm sm:items-center sm:p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl sm:max-h-[calc(100vh-2rem)] sm:rounded-3xl"
              >
                <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-4 py-4 sm:px-7 sm:py-5">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#F9544F]">Test Builder</p>
                    <h3 className="text-[18px] font-black text-[#05162E] sm:text-[22px]">
                      {modalMode === 'create'
                        ? createContext === 'practice'
                          ? 'Create Practice Test'
                          : 'Create Mock Test'
                        : 'Edit Test'}
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="p-2 text-slate-400 hover:text-[#05162E] hover:bg-slate-200 rounded-full transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${modalMode === 'create' ? 'grid gap-0 lg:grid-cols-[0.95fr_1.05fr]' : ''}`}>
                  {modalMode === 'create' && (
                    <div className="border-b border-slate-100 bg-[#F8FAFC] p-4 sm:p-6 lg:border-b-0 lg:border-r lg:p-7">
                      <h4 className="text-[15px] font-black text-[#05162E]">
                        {createContext === 'practice' ? 'Choose practice module' : 'Mock exam structure'}
                      </h4>
                      <p className="text-[12px] font-semibold text-slate-500 mt-1">
                        {createContext === 'practice'
                          ? 'Practice tests are single module only.'
                          : 'Mock test includes the complete exam flow.'}
                      </p>
                      <div className="mt-5 grid gap-3">
                      {[
                        { key: 'full_mock' as SectionTemplate, title: 'Full Mock', note: 'Listening + Reading + Writing', icon: BookOpen, durationValue: 150 },
                        ...PRACTICE_TEMPLATE_OPTIONS,
                      ]
                        .filter(template => createContext === 'mock' ? template.key === 'full_mock' : template.key !== 'full_mock')
                        .map((template) => {
                        const Icon = template.icon;
                        const isSelected = sectionTemplate === template.key;

                        return (
                          <button
                            key={template.key}
                            type="button"
                            onClick={() => selectSectionTemplate(template.key, template.durationValue)}
                            className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all sm:gap-4 sm:p-4 ${
                              isSelected
                                ? 'border-[#1E3A6E] bg-[#EFF4FB] text-[#1E3A6E]'
                                : 'border-slate-200 bg-white text-slate-500 hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${isSelected ? 'bg-white text-[#1E3A6E]' : 'bg-slate-50 text-slate-500'}`}>
                              <Icon className="h-5 w-5" />
                            </span>
                            <span>
                              <span className="block text-[14px] font-black">{template.title}</span>
                              <span className="block text-[11px] font-bold mt-1">{template.note}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-4 p-4 sm:p-6 lg:p-7">
                  {modalMode === 'edit' && createContext === 'practice' && (
                    <div className="rounded-2xl border border-[#1E3A6E]/15 bg-[#F8FAFC] p-4">
                      <div className="mb-3">
                        <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider">Practice Destination</label>
                        <p className="mt-1 text-[12px] font-semibold text-slate-500">
                          Move this practice test to the correct student tab.
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {getEditablePracticeTemplates().map((template) => {
                          const Icon = template.icon;
                          const isSelected = sectionTemplate === template.key;

                          return (
                            <button
                              key={template.key}
                              type="button"
                              onClick={() => selectSectionTemplate(template.key, template.durationValue)}
                              className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                                isSelected
                                  ? 'border-[#1E3A6E] bg-white text-[#1E3A6E] shadow-sm'
                                  : 'border-slate-200 bg-white text-slate-500 hover:border-[#1E3A6E]/30 hover:bg-[#EFF4FB]'
                              }`}
                            >
                              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isSelected ? 'bg-[#EFF4FB] text-[#1E3A6E]' : 'bg-slate-50 text-slate-500'}`}>
                                <Icon className="h-5 w-5" />
                              </span>
                              <span>
                                <span className="block text-[13px] font-black">{template.title}</span>
                                <span className="mt-0.5 block text-[11px] font-bold">{template.note}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider">Test Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Cambridge IELTS 18 Academic Test 1"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-slate-200 focus:border-[#1E3A6E] focus:ring-4 focus:ring-[#1E3A6E]/10 rounded-xl text-[14px] text-[#05162E] placeholder-slate-400 outline-none transition-all"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider">Description</label>
                    <textarea
                      placeholder="Enter a brief summary or instruction list..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                      className="w-full px-4 py-3 bg-white border border-slate-200 focus:border-[#1E3A6E] focus:ring-4 focus:ring-[#1E3A6E]/10 rounded-xl text-[14px] text-[#05162E] placeholder-slate-400 outline-none transition-all resize-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider">Duration (Mins)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value))}
                        className="w-full px-4 py-3 bg-white border border-slate-200 focus:border-[#1E3A6E] focus:ring-4 focus:ring-[#1E3A6E]/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all"
                      />
                    </div>
                    
                    {(sectionTemplate === 'writing_task_1' || (modalMode === 'edit' && isWritingTask1Edit)) && (
                      <div className="flex flex-col gap-2">
                        <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-[#F9544F]">Chart Category</label>
                        <select
                          value={chartCategory}
                          onChange={(e) => setChartCategory(e.target.value)}
                          className="w-full px-4 py-3 bg-white border border-[#F9544F]/30 focus:border-[#F9544F] focus:ring-4 focus:ring-[#F9544F]/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all appearance-none cursor-pointer font-bold"
                        >
                          <option value="Line graph">Line graph</option>
                          <option value="Bar graph">Bar graph</option>
                          <option value="Table">Table</option>
                          <option value="Pie-chart">Pie-chart</option>
                          <option value="Diagram">Diagram</option>
                          <option value="Maps">Maps</option>
                          <option value="Mixed questions">Mixed questions</option>
                        </select>
                      </div>
                    )}

                    {(sectionTemplate === 'writing_task_2' || (modalMode === 'edit' && isWritingTask2Edit)) && (
                      <>
                        <div className="flex flex-col gap-2">
                          <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-[#3B82F6]">Essay Category</label>
                          <select
                            value={essayCategory}
                            onChange={(e) => setEssayCategory(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-[#3B82F6]/30 focus:border-[#3B82F6] focus:ring-4 focus:ring-[#3B82F6]/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all appearance-none cursor-pointer font-bold"
                          >
                            <option value="Opinion Essay">Opinion Essay</option>
                            <option value="Discussion Essay">Discussion Essay</option>
                            <option value="Opinion-Discussion Essay">Opinion-Discussion Essay</option>
                            <option value="Mixed Essay">Mixed Essay</option>
                          </select>
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-[#F59E0B]">Difficulty</label>
                          <select
                            value={difficulty}
                            onChange={(e) => setDifficulty(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-[#F59E0B]/30 focus:border-[#F59E0B] focus:ring-4 focus:ring-[#F59E0B]/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all appearance-none cursor-pointer font-bold"
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Legend">Legend</option>
                          </select>
                        </div>
                      </>
                    )}

                    {(createContext === 'practice' && sectionTemplate.startsWith('reading')) && (
                      <>
                        <div className="flex flex-col gap-2">
                          <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-purple-600">Cover Icon (Emoji or URL)</label>
                          <input
                            type="text"
                            placeholder="e.g. 🎨 or https://..."
                            value={coverImageUrl}
                            onChange={(e) => setCoverImageUrl(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-purple-200 focus:border-purple-600 focus:ring-4 focus:ring-purple-600/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all"
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-amber-500">Star Rating</label>
                          <select
                            value={starRating}
                            onChange={(e) => setStarRating(Number(e.target.value))}
                            className="w-full px-4 py-3 bg-white border border-amber-200 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all appearance-none cursor-pointer font-bold"
                          >
                            {[1, 2, 3, 4, 5].map(num => (
                              <option key={num} value={num}>{num} {num === 1 ? 'Star' : 'Stars'}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[12px] font-bold text-[#05162E] uppercase tracking-wider text-[#F59E0B]">Difficulty</label>
                          <select
                            value={difficulty}
                            onChange={(e) => setDifficulty(e.target.value)}
                            className="w-full px-4 py-3 bg-white border border-[#F59E0B]/30 focus:border-[#F59E0B] focus:ring-4 focus:ring-[#F59E0B]/10 rounded-xl text-[14px] text-[#05162E] outline-none transition-all appearance-none cursor-pointer font-bold"
                          >
                            <option value="Beginner">Beginner</option>
                            <option value="Standard">Standard</option>
                            <option value="Advanced">Advanced</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="grid gap-3 mt-1">
                    <label className="flex items-start gap-3 cursor-pointer group p-3 border border-slate-100 rounded-xl hover:bg-[#F8FAFC] transition-colors">
                      <div className="pt-0.5">
                        <input
                          type="checkbox"
                          checked={isDemo}
                          onChange={(e) => setIsDemo(e.target.checked)}
                          className="rounded text-[#1E3A6E] focus:ring-[#1E3A6E] bg-white border-slate-300 h-5 w-5"
                        />
                      </div>
                      <div>
                        <span className="text-[13px] font-extrabold text-[#05162E]">Mark as Free Demo</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Students can access without premium membership.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer group p-3 border border-slate-100 rounded-xl hover:bg-[#F8FAFC] transition-colors">
                      <div className="pt-0.5">
                        <input
                          type="checkbox"
                          checked={isPublished}
                          onChange={(e) => setIsPublished(e.target.checked)}
                          className="rounded text-[#1E3A6E] focus:ring-[#1E3A6E] bg-white border-slate-300 h-5 w-5"
                        />
                      </div>
                      <div>
                        <span className="text-[13px] font-extrabold text-[#05162E]">Publish Immediately</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Make this test visible as soon as it is saved.</p>
                      </div>
                    </label>

                    <div className="p-3 border border-slate-100 rounded-xl bg-[#F8FAFC]/60 space-y-3">
                      <label className="flex items-start gap-3 cursor-pointer group">
                        <div className="pt-0.5">
                          <input
                            type="checkbox"
                            checked={isRecentlyAsked}
                            disabled={pageMode === 'recent'}
                            onChange={(e) => setIsRecentlyAsked(e.target.checked)}
                            className="rounded text-[#EE6055] focus:ring-[#EE6055] bg-white border-slate-300 h-5 w-5"
                          />
                        </div>
                        <div>
                          <span className="text-[13px] font-extrabold text-[#05162E]">{pageMode === 'recent' ? 'Recently Asked library (selected)' : 'Mark as Recently Asked Exam Question'}</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">{pageMode === 'recent' ? 'This test will be saved in the Recently Asked Questions library.' : 'Adds this test to students’ Recently Asked Questions alongside its current practice category.'}</p>
                        </div>
                      </label>

                      {isRecentlyAsked && (
                        <div className="space-y-4 pl-8">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="block text-[11px] font-bold text-[#1E3A6E] uppercase tracking-wider">
                              Reported Exam Date
                              <input
                                type="date"
                                value={askedDate}
                                onChange={(e) => setAskedDate(e.target.value)}
                                required={isRecentlyAsked}
                                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-semibold normal-case tracking-normal text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                              />
                            </label>
                            <label className="block text-[11px] font-bold text-[#1E3A6E] uppercase tracking-wider">
                              Reported Country
                              <input
                                type="text"
                                value={reportedCountry}
                                onChange={(e) => setReportedCountry(e.target.value)}
                                placeholder="e.g. Nepal"
                                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-semibold normal-case tracking-normal text-[#05162E] placeholder:font-normal placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none"
                              />
                            </label>
                            {sectionTemplate.startsWith('reading') && <label className="block text-[11px] font-bold text-[#1E3A6E] uppercase tracking-wider">
                              Reading Passage
                              <select
                                value={reportedPassageNumber}
                                onChange={(e) => setReportedPassageNumber(e.target.value)}
                                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-semibold normal-case tracking-normal text-[#05162E] focus:border-[#1E3A6E] focus:outline-none"
                              >
                                <option value="">Auto-detect from test</option>
                                <option value="1">Passage 1</option>
                                <option value="2">Passage 2</option>
                                <option value="3">Passage 3</option>
                              </select>
                            </label>}
                            <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-[12px] font-bold text-[#05162E]">
                              <input type="checkbox" checked={isFrequentlyReported} onChange={(e) => setIsFrequentlyReported(e.target.checked)} className="h-4 w-4 rounded accent-[#EE8B18]" />
                              Frequently reported
                            </label>
                          </div>

                          {sectionTemplate.startsWith('reading') && <div className="rounded-xl border border-[#D4E2F2] bg-white p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A6E]">Passage Cover Image</p>
                                <p className="mt-0.5 text-[11px] text-slate-500">Choose an illustration from the Recently Asked Reading image folder.</p>
                              </div>
                              {recentCoverImageUrl && <button type="button" onClick={() => setRecentCoverImageUrl('')} className="text-[11px] font-bold text-rose-600 hover:underline">Remove cover</button>}
                            </div>
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-bold text-slate-600">{recentCoverImages.length} cover {recentCoverImages.length === 1 ? 'image' : 'images'} available</p>
                              <input
                                type="search"
                                value={coverSearch}
                                onChange={(event) => setCoverSearch(event.target.value)}
                                placeholder="Search cover images..."
                                aria-label="Search cover images"
                                className="min-h-9 w-full rounded-lg border border-slate-200 px-3 text-[12px] font-medium outline-none focus:border-[#1E3A6E] sm:w-64"
                              />
                            </div>
                            <div className="max-h-[300px] overflow-y-auto overscroll-contain pr-1">
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                              {filteredRecentCoverImages.map((cover) => (
                                <button
                                  key={cover.filename}
                                  type="button"
                                  onClick={() => setRecentCoverImageUrl(cover.url)}
                                  aria-pressed={recentCoverImageUrl === cover.url}
                                  className={`overflow-hidden rounded-lg border text-left transition-colors ${recentCoverImageUrl === cover.url ? 'border-[#1E3A6E] ring-2 ring-[#1E3A6E]/20' : 'border-slate-200 hover:border-slate-400'}`}
                                >
                                  <img src={cover.url} alt="" className="aspect-[3.2/1] w-full object-cover" loading="lazy" />
                                  <span className="block truncate px-2 py-1.5 text-[10px] font-bold text-slate-700" title={cover.filename}>{cover.label}</span>
                                </button>
                              ))}
                              </div>
                              {filteredRecentCoverImages.length === 0 && <p className="py-8 text-center text-xs font-medium text-slate-500">No cover images match that search.</p>}
                            </div>
                            {recentCoverImageUrl && <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                              <img src={recentCoverImageUrl} alt="Selected reading passage cover preview" className="aspect-[3.2/1] w-full object-cover" />
                            </div>}
                          </div>}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="sticky bottom-0 -mx-4 mt-2 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:flex-row sm:justify-end sm:px-6 lg:-mx-7 lg:px-7">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="min-h-12 rounded-xl bg-slate-100 px-5 py-3 text-[14px] font-bold text-slate-600 transition-all hover:bg-slate-200 sm:min-h-0"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-12 rounded-xl bg-[#F9544F] px-6 py-3 text-[14px] font-bold text-white shadow-sm transition-all hover:bg-[#e64944] disabled:opacity-50 sm:min-h-0"
                    >
                        {submitting ? 'Saving...' : createContext === 'practice' ? 'Save Practice Test' : 'Save Mock Test'}
                    </button>
                  </div>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}
