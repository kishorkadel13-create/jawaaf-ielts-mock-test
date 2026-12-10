import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import JawaafLogo from '../components/JawaafLogo';
import PublicSubpageHeader from '../components/PublicSubpageHeader';
import PublicMobileBottomNav from '../components/PublicMobileBottomNav';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Globe,
  GraduationCap,
  Headphones,
  Laptop,
  MapPin,
  Mic2,
  Monitor,
  PenLine,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';

type PublicStudentResult = {
  id: string;
  public_name: string;
  exam_type: 'Academic' | 'General Training';
  test_date: string | null;
  overall_band: number;
  listening_band: number | null;
  reading_band: number | null;
  writing_band: number | null;
  speaking_band: number | null;
  student_quote: string | null;
  public_trf_image_url?: string | null;
};

const stats = [
  {
    value: '4 Skills',
    label: 'Listening, Reading, Writing & Speaking',
    icon: <Users className="h-5 w-5 text-sky-200" />,
    badgeBg: 'bg-sky-400/25 border-sky-300/30',
  },
  {
    value: 'Practice',
    label: 'Section-wise and full mock tests',
    icon: <BarChart3 className="h-5 w-5 text-[#FFB0A8]" />,
    badgeBg: 'bg-[#EE6055]/25 border-[#EE6055]/30',
  },
  {
    value: 'Feedback',
    label: 'Writing review options',
    icon: <Award className="h-5 w-5 text-emerald-200" />,
    badgeBg: 'bg-emerald-400/25 border-emerald-300/30',
  },
  {
    value: 'Free Demo',
    label: 'Try the platform before choosing a plan',
    icon: <Star className="h-5 w-5 text-amber-200 fill-amber-300" />,
    badgeBg: 'bg-amber-400/25 border-amber-300/30',
  },
];

const offerings = [
  {
    icon: <Monitor className="h-6 w-6 text-white" />,
    color: '#1E3A6E',
    badge: 'Core Simulator',
    title: 'Full-Length IELTS Mock Tests',
    desc: 'Practise with a computer-based mock test interface, split-screen passages, digital highlighting, auto-save, and timed Academic and General Training tests.',
    points: [
      'Timed computer-based practice',
      'Instant Listening & Reading band scoring',
      'Auto-save protection every 10 seconds',
    ],
  },
  {
    icon: <Headphones className="h-6 w-6 text-white" />,
    color: '#0B2558',
    badge: null,
    title: 'Listening Practice',
    desc: 'Train your focus with a continuous listening audio track and timed IELTS-style practice.',
    points: [
      'Continuous audio listening practice',
      'Full tests & section-wise listening drills',
      'Detailed answer review after submission',
    ],
  },
  {
    icon: <BookOpen className="h-6 w-6 text-white" />,
    color: '#1E3A6E',
    badge: null,
    title: 'Reading Practice',
    desc: 'Master True/False/Not Given, Matching Headings, Summary Completion, and MCQ with interactive split-screen passage tools.',
    points: [
      'On-screen text highlighting & notes',
      'Common IELTS reading question types',
      'Academic & General Training reading banks',
    ],
  },
  {
    icon: <PenLine className="h-6 w-6 text-white" />,
    color: '#EE6055',
    badge: 'Automated + Instructor',
    title: 'Writing Task 1 & 2 Feedback',
    desc: 'Practice with a shared 60-minute Task 1 & Task 2 timer, live word counter, and receive structured criterion-by-criterion evaluation.',
    points: [
      'Automated insights and instructor feedback options',
      'Band breakdown across all 4 IELTS criteria',
      'Line-by-line improvement suggestions',
    ],
  },
  {
    icon: <Mic2 className="h-6 w-6 text-white" />,
    color: '#0B2558',
    badge: '1-on-1 Live',
    title: 'Online Speaking Mock Tests',
    desc: 'Book scheduled 1-on-1 live speaking interviews with experienced instructors to sharpen fluency, lexical range, and exam-day confidence.',
    points: [
      'All 3 speaking parts covered live',
      'Scheduled instructor sessions',
      'Available online & at Putalisadak lab',
    ],
  },
  {
    icon: <Video className="h-6 w-6 text-white" />,
    color: '#1E3A6E',
    badge: 'Self-Paced',
    title: 'Recorded IELTS Video Courses',
    desc: 'Study IELTS lessons from Jawaaf Consulting Academy at your own pace, from desktop or mobile.',
    points: [
      'Structured modules for all 4 IELTS skills',
      'Step-by-step preparation lessons',
      '24/7 access across desktop and mobile',
    ],
  },
];

const whyChooseUs = [
  {
    icon: <Laptop className="h-6 w-6 text-[#EE6055]" />,
    title: 'Computer-Based Practice',
    desc: 'Practise reading, listening, and writing in a computer-based interface before your exam.',
  },
  {
    icon: <ShieldCheck className="h-6 w-6 text-sky-300" />,
    title: 'Instructor Support',
    desc: 'Learners can access instructor support for writing and speaking practice. Contact the academy to confirm what is included in each plan.',
  },
  {
    icon: <Zap className="h-6 w-6 text-amber-300" />,
    title: 'Practice and Feedback',
    desc: 'Use automated results for supported question types and instructor feedback options for writing and speaking.',
  },
  {
    icon: <Globe className="h-6 w-6 text-emerald-300" />,
    title: 'Online Access',
    desc: 'Online learners can access available practice tools and lessons from their own location.',
  },
  {
    icon: <BarChart3 className="h-6 w-6 text-[#FFB0A8]" />,
    title: 'Progress Tracking',
    desc: 'Review available practice results and use them to decide what to work on next.',
  },
  {
    icon: <GraduationCap className="h-6 w-6 text-indigo-300" />,
    title: 'Aligned With Study Abroad Goals',
    desc: 'IELTS preparation resources for learners planning further study or migration. Contact the academy for study-abroad counselling details.',
  },
];

export default function AboutPage() {
  const [studentResults, setStudentResults] = useState<PublicStudentResult[]>([]);
  const [activeResultIndex, setActiveResultIndex] = useState(0);

  useEffect(() => {
    api.get('/student-results')
      .then(({ data }) => setStudentResults(Array.isArray(data) ? data : []))
      .catch(() => setStudentResults([]));
  }, []);

  useEffect(() => {
    if (studentResults.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setActiveResultIndex((current) => (current + 1) % studentResults.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [studentResults.length]);

  const moveResult = (direction: number) => {
    setActiveResultIndex((current) => (current + direction + studentResults.length) % studentResults.length);
  };

  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: 'About Jawaaf IELTS Lab — Powered by Jawaaf Consulting Academy',
    url: 'https://jawaafielts.com/about-us',
    description:
      "Learn about Jawaaf IELTS Lab, Nepal's computer-based IELTS preparation platform powered by Jawaaf Consulting Academy in Putalisadak, Kathmandu.",
    mainEntity: {
      '@type': 'EducationalOrganization',
      name: 'Jawaaf Consulting Academy',
      url: 'https://jawaafielts.com',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Putalisadak, New Plaza',
        addressLocality: 'Kathmandu',
        addressRegion: 'Bagmati',
        addressCountry: 'NP',
      },
      telephone: '+977-1-4547115',
      sameAs: [
        'https://www.youtube.com/@JAWAAF',
        'https://www.facebook.com/myjawaaf',
        'https://www.tiktok.com/@jawaaf.edu',
      ],
    },
  };

  return (
    <>
      <Helmet>
        <title>About Us — Jawaaf IELTS Lab | Jawaaf Consulting Academy Nepal</title>
        <meta
          name="description"
          content="Learn about Jawaaf IELTS Lab, its computer-based IELTS practice, Writing feedback options, free demo, and Jawaaf Consulting Academy in Putalisadak, Kathmandu."
        />
        <meta
          name="keywords"
          content="About Jawaaf IELTS Lab, Jawaaf Consulting Academy Putalisadak, best IELTS institute in Kathmandu, online IELTS preparation Nepal, CD-IELTS mock test Nepal"
        />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://jawaafielts.com/about-us" />
        <meta property="og:title" content="About Us — Jawaaf IELTS Lab Nepal" />
        <meta
          property="og:description"
          content="Learn about Jawaaf IELTS Lab's practice platform, Writing feedback options, free demo, and Jawaaf Consulting Academy in Kathmandu, Nepal."
        />
        <meta property="og:url" content="https://jawaafielts.com/about-us" />
        <meta property="og:image" content="https://jawaafielts.com/images/cover.png" />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify(schemaData)}</script>
      </Helmet>

      <div className="min-h-screen bg-[#F4F7FB]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
        {/* ═══════════════════════════════════════════════════
            SECTION 1: HERO / INTRODUCTION + STATS + WHO WE ARE
        ═══════════════════════════════════════════════════ */}
        <section className="relative bg-gradient-to-br from-[#0B2558] via-[#133A7C] to-[#0A1E45] py-8 sm:py-12 md:py-16 overflow-hidden">
          {/* Subtle dot matrix grid overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

          {/* Luminous atmospheric glows */}
          <div className="absolute -top-24 -right-24 w-[550px] h-[550px] sm:w-[320px] sm:h-[320px] md:w-[500px] md:h-[500px] rounded-full bg-sky-400/20 blur-[130px] pointer-events-none" />
          <div className="absolute top-1/4 -left-24 w-[480px] h-[480px] sm:w-[280px] sm:h-[280px] md:w-[450px] md:h-[450px] rounded-full bg-[#EE6055]/25 blur-[140px] pointer-events-none" />
          <div className="absolute bottom-10 right-1/3 w-[450px] h-[350px] sm:w-[250px] sm:h-[200px] md:w-[400px] md:h-[300px] rounded-full bg-blue-300/15 blur-[110px] pointer-events-none" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
            {/* Top Navigation & Brand Header */}
            <PublicSubpageHeader />

            {/* ── CARD 1: HERO CONTAINER ── */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#163D78] via-[#1B4B91] to-[#103063] border border-white/20 p-6 sm:p-8 md:p-10 shadow-[0_25px_60px_-15px_rgba(5,20,50,0.5)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              <div className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full bg-sky-300/20 blur-3xl" />
              <div className="pointer-events-none absolute -left-16 -bottom-16 h-80 w-80 rounded-full bg-[#EE6055]/20 blur-3xl" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0A224D]/80 via-[#103063]/30 to-transparent z-0" />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                {/* Left Copy */}
                <div className="lg:col-span-7 xl:col-span-8 flex flex-col items-start text-left pb-2 sm:pb-4">
                  <div className="flex items-center gap-3 mb-3.5">
                    <span className="h-[3px] w-9 rounded-full bg-[#EE6055] shrink-0" />
                    <span className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-[#FF9E96]">
                      ABOUT JAWAAF IELTS LAB
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] font-black text-white leading-[1.18] tracking-tight drop-shadow-sm">
                    Empowering Nepali Students to{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF8278] via-[#FFA89F] to-[#FFE2DE]">
                      Conquer IELTS
                    </span>{' '}
                    With Real Exam Confidence
                  </h1>

                  <p className="mt-4 text-blue-50 text-sm sm:text-base md:text-lg leading-relaxed max-w-2xl font-normal drop-shadow-sm">
                    <strong className="text-white font-semibold underline decoration-white/30 underline-offset-2">
                      Jawaaf IELTS Lab
                    </strong>{' '}
                    is a computer-based IELTS learning platform by Jawaaf Consulting Academy, with mock tests,
                    recorded video lessons, and{' '}
                    <strong className="text-white font-semibold underline decoration-white/30 underline-offset-2">
                      available instructor feedback
                    </strong>{' '}
                    from Putalisadak, Kathmandu to every corner of the country. Join our <Link to="/physical-online-ielts-classes-nepal" className="text-[#FF8278] font-semibold underline underline-offset-2 hover:text-white">physical &amp; online classes</Link> or start with <Link to="/pre-ielts-basic-english-nepal" className="text-[#FF8278] font-semibold underline underline-offset-2 hover:text-white">basic English</Link>.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3.5">
                    <Link
                      to="/demo-exam"
                      className="inline-flex items-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] text-white font-extrabold px-6 py-3.5 rounded-xl transition-all shadow-xl shadow-[#EE6055]/40 hover:shadow-[#EE6055]/60 hover:scale-[1.02] active:scale-[0.98] text-xs sm:text-sm tracking-wide uppercase border border-white/20"
                    >
                      Try Free Demo Test <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/pricing"
                      className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold px-5 py-3.5 rounded-xl transition-all text-xs sm:text-sm backdrop-blur-md shadow-sm"
                    >
                      Explore Plans &amp; Packages
                    </Link>
                  </div>
                </div>

                {/* Right Content: Mascot Image */}
                <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center lg:items-end justify-end self-end lg:-mb-10 lg:-mr-6 xl:-mr-8">
                  <div className="relative flex flex-col items-center">
                    <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-52 h-52 rounded-full bg-gradient-to-b from-[#EE6055]/30 via-sky-300/25 to-transparent blur-3xl" />
                    <img
                      src="/images/feedback/writing-feedback-overall-mascot-natural.png"
                      alt="Jawaaf IELTS Lab Mascot"
                      className="relative z-10 w-56 h-auto sm:w-64 md:w-72 lg:w-80 xl:w-[340px] max-w-full object-contain select-none filter drop-shadow-[0_18px_30px_rgba(4,18,48,0.5)] hover:scale-[1.02] transition-transform duration-500"
                      decoding="async"
                    />
                    <div className="w-[88%] h-4 bg-[#051533]/80 blur-md rounded-full -mt-3 relative z-0 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* ── CARD 2: 4 STATS GLASS CARDS ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl bg-white/[0.12] hover:bg-white/[0.18] border border-white/20 p-4 sm:p-5 flex flex-col items-center sm:items-start text-center sm:text-left backdrop-blur-md transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 group"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`p-2 rounded-xl border ${s.badgeBg} shadow-sm group-hover:scale-110 transition-transform`}>
                      {s.icon}
                    </span>
                  </div>
                  <span className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-sm">
                    {s.value}
                  </span>
                  <span className="text-xs sm:text-sm text-blue-100 font-medium mt-0.5">{s.label}</span>
                </div>
              ))}
            </div>

            {/* ── CARD 3: WHO WE ARE (Clean White Card) ── */}
            <div
              id="who-we-are"
              className="mt-4 sm:mt-6 bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-[0_25px_60px_-15px_rgba(5,20,50,0.35)] border border-slate-100 text-[#05162E]"
            >
              <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6 sm:mb-8 pb-5 border-b border-slate-100">
                <div className="border-l-4 border-[#EE6055] pl-4">
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-[#EE6055] mb-1">
                    Who We Are
                  </p>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#05162E] tracking-tight">
                    Jawaaf IELTS Lab, <span className="text-[#1E3A6E]">Powered by Jawaaf Consulting Academy</span>
                  </h2>
                </div>
                <p className="text-slate-600 text-xs sm:text-sm max-w-xl leading-relaxed font-medium">
                  Jawaaf IELTS Lab was born inside the classrooms of{' '}
                  <strong className="text-[#1E3A6E]">Jawaaf Consulting Academy</strong> in Putalisadak, Kathmandu —
                  providing online IELTS practice and learning tools for students in Nepal and beyond.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                <div className="group rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/80 to-white p-5 sm:p-6 hover:border-[#1E3A6E]/40 hover:shadow-lg transition-all flex flex-col text-left">
                  <div className="w-11 h-11 rounded-xl bg-[#1E3A6E] text-white font-black text-sm flex items-center justify-center shadow-md mb-3.5 group-hover:scale-110 transition-transform">
                    01
                  </div>
                  <h3 className="font-extrabold text-[#05162E] text-base sm:text-lg mb-1.5">
                    Nepal-First IELTS Lab
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    Designed specifically around the challenges Nepali students face in CD-IELTS — from timing
                    pressure to Writing coherence and non-pausable Listening audio.
                  </p>
                </div>

                <div className="group rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/80 to-white p-5 sm:p-6 hover:border-[#0B2558]/40 hover:shadow-lg transition-all flex flex-col text-left">
                  <div className="w-11 h-11 rounded-xl bg-[#0B2558] text-white font-black text-sm flex items-center justify-center shadow-md mb-3.5 group-hover:scale-110 transition-transform">
                    02
                  </div>
                  <h3 className="font-extrabold text-[#05162E] text-base sm:text-lg mb-1.5">
                    Educator-Led Technology
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    Writing and speaking feedback options are available. Check the selected plan or contact the academy
                    to confirm whether instructor review is included.
                  </p>
                </div>

                <div className="group rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/80 to-white p-5 sm:p-6 hover:border-[#EE6055]/40 hover:shadow-lg transition-all flex flex-col text-left">
                  <div className="w-11 h-11 rounded-xl bg-[#EE6055] text-white font-black text-sm flex items-center justify-center shadow-md mb-3.5 group-hover:scale-110 transition-transform">
                    03
                  </div>
                  <h3 className="font-extrabold text-[#05162E] text-base sm:text-lg mb-1.5">
                    Hybrid Flexibility
                  </h3>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    Prepare 100% online from anywhere in the world or step into our physical silent computer labs and
                    speaking rooms at Putalisadak, Kathmandu.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 2: WHAT WE OFFER
        ═══════════════════════════════════════════════════ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20" aria-label="What We Offer">
          <div className="text-center mb-12">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              WHAT WE OFFER
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#05162E] leading-tight">
              IELTS Preparation <span className="text-[#1E3A6E]">Tools and Practice</span>
            </h2>
            <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
              <span className="h-1 w-12 rounded-full bg-[#1E3A6E]" />
              <span className="h-1 w-4 rounded-full bg-[#EE6055]" />
            </div>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto text-sm sm:text-base">
              Explore mock tests, section-wise practice, Writing feedback, Speaking sessions, and recorded lessons.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {offerings.map((item) => (
              <article
                key={item.title}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition-all overflow-hidden flex flex-col p-6"
              >
                <div className="flex items-start gap-4 mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow"
                    style={{ backgroundColor: item.color }}
                  >
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    {item.badge && (
                      <p className="text-[11px] sm:text-[12px] font-black uppercase tracking-[0.16em] text-[#EE6055]">
                        {item.badge}
                      </p>
                    )}
                    <h3 className="font-bold text-[#05162E] text-base leading-snug mt-0.5">{item.title}</h3>
                  </div>
                </div>

                <p className="text-slate-600 text-sm leading-relaxed mb-4">{item.desc}</p>

                <ul className="space-y-2 mt-auto pt-3 border-t border-slate-100">
                  {item.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 font-medium">
                      <CheckCircle className="h-4 w-4 text-[#1E3A6E] shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/features"
              className="inline-flex items-center gap-2 bg-[#1E3A6E] hover:bg-[#0B2558] text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md hover:shadow-lg text-xs sm:text-sm"
            >
              Explore Detailed Feature Breakdown <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 md:pb-20" aria-labelledby="writing-feedback-preview">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 md:p-10 shadow-sm">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <p className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-[#EE6055] mb-2">
                  SEE HOW WRITING FEEDBACK IS STRUCTURED
                </p>
                <h2 id="writing-feedback-preview" className="text-2xl sm:text-3xl font-extrabold text-[#05162E]">
                  Review the four IELTS Writing criteria
                </h2>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
                  This is a preview of the feedback categories, not a student&apos;s essay or score. A learner&apos;s
                  feedback and any band estimate belong to that learner and should only be shared publicly with their
                  permission.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/demo-exam" className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A6E] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B2558]">
                    Try the free demo <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/pricing" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-[#1E3A6E] hover:bg-slate-50">
                    View course fees
                  </Link>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Task Response / Achievement', 'How fully the response addresses the task.'],
                  ['Coherence and Cohesion', 'How ideas are organised and connected.'],
                  ['Lexical Resource', 'How vocabulary is used to express ideas.'],
                  ['Grammar Range and Accuracy', 'How sentence structures and grammar are used.'],
                ].map(([title, description]) => (
                  <div key={title} className="rounded-2xl border border-slate-200 bg-[#F4F7FB] p-4">
                    <h3 className="font-bold text-sm text-[#1E3A6E]">{title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 md:pb-20" aria-labelledby="student-results-heading">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2558] via-[#133A7C] to-[#0A1E45] p-6 text-white shadow-xl sm:p-8 md:p-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-[#FF9E96]">REAL STUDENT STORIES</p>
                <h2 id="student-results-heading" className="mt-2 text-2xl font-extrabold sm:text-3xl">Our IELTS heroes</h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">See a selection of our highest published scores. Each result is checked by our team and shared only with the student&apos;s permission.</p>
              </div>
              {studentResults.length > 1 && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => moveResult(-1)} aria-label="Previous student result" className="grid h-11 w-11 place-items-center rounded-full border border-white/30 bg-white/10 hover:bg-white/20"><ChevronLeft className="h-5 w-5" /></button>
                  <button type="button" onClick={() => moveResult(1)} aria-label="Next student result" className="grid h-11 w-11 place-items-center rounded-full border border-white/30 bg-white/10 hover:bg-white/20"><ChevronRight className="h-5 w-5" /></button>
                </div>
              )}
            </div>

            {studentResults.length > 0 ? (() => {
              const result = studentResults[activeResultIndex % studentResults.length];
              const moduleScores = [
                ['Listening', result.listening_band],
                ['Reading', result.reading_band],
                ['Writing', result.writing_band],
                ['Speaking', result.speaking_band],
              ];
              return (
                <article key={result.id} aria-live="polite" className="mt-6 grid gap-6 rounded-2xl border border-white/15 bg-white p-5 text-[#05162E] shadow-lg sm:p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase text-emerald-700">Score report checked</span>
                      <span className="rounded-full bg-[#EFF4FB] px-3 py-1 text-[11px] font-black text-[#1E3A6E]">IELTS {result.exam_type}</span>
                      {result.test_date && <span className="text-xs font-semibold text-slate-500">{new Date(`${result.test_date}T00:00:00`).toLocaleDateString()}</span>}
                    </div>
                    <h3 className="mt-4 text-xl font-black sm:text-2xl">{result.public_name}</h3>
                    {result.student_quote && <blockquote className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">“{result.student_quote}”</blockquote>}
                    <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {moduleScores.map(([label, score]) => <div key={String(label)} className="rounded-xl bg-[#F4F7FB] px-3 py-2"><dt className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-0.5 text-lg font-black text-[#1E3A6E]">{score ?? '—'}</dd></div>)}
                    </dl>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl bg-[#F4F7FB] px-5 py-4 md:min-w-44 md:flex-col md:gap-1 md:text-center">
                    <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">Overall band</p><p className="text-4xl font-black text-[#1E3A6E]">{result.overall_band.toFixed(1)}</p></div>
                    <p className="text-xs font-bold text-slate-500">Verified result</p>
                  </div>
                  {result.public_trf_image_url && (
                    <a href={result.public_trf_image_url} target="_blank" rel="noreferrer" className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-[#1E3A6E]/40 md:col-span-2" aria-label={`View redacted IELTS score report for ${result.public_name}`}>
                      <img src={result.public_trf_image_url} alt={`Redacted IELTS score report for ${result.public_name}`} loading="lazy" className="h-16 w-20 rounded-lg bg-slate-100 object-cover" />
                      <span><span className="block text-sm font-black text-[#1E3A6E]">View redacted score report</span><span className="mt-1 block text-xs font-medium text-slate-500">Private identifiers have been removed.</span></span>
                    </a>
                  )}
                </article>
              );
            })() : (
              <div className="mt-6 rounded-2xl border border-white/15 bg-white/10 p-6 text-sm font-semibold leading-relaxed text-blue-50">
                Student results will appear here after the score report is verified and the student has agreed to share it.
              </div>
            )}
            {studentResults.length > 1 && <p className="mt-3 text-right text-xs font-semibold text-blue-200">{activeResultIndex + 1} / {studentResults.length}</p>}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 3: MISSION & VISION (Recommended)
        ═══════════════════════════════════════════════════ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 md:pb-20" aria-label="Mission and Vision">
          <div className="text-center mb-10">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              PURPOSE &amp; DIRECTION
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#05162E] leading-tight">
              Our Mission <span className="text-[#1E3A6E]">&amp; Vision</span>
            </h2>
            <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
              <span className="h-1 w-12 rounded-full bg-[#1E3A6E]" />
              <span className="h-1 w-4 rounded-full bg-[#EE6055]" />
            </div>
            <p className="mt-3 text-slate-500 max-w-xl mx-auto text-sm sm:text-base">
              Guided by academic integrity, accessible technology, and measurable student outcomes.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Mission Card */}
            <div className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 p-7 sm:p-9 shadow-lg flex flex-col justify-between">
              <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#EE6055]/10 blur-2xl" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-[#EE6055] text-white flex items-center justify-center shadow-md shadow-[#EE6055]/25 mb-5">
                  <Target className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-black uppercase tracking-widest text-[#EE6055]">Our Mission</span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#05162E] mt-1 mb-3">
                  Make Real CD-IELTS Readiness Accessible to Every Nepali Student
                </h3>
                <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                  To eliminate exam-day uncertainty by giving every learner — regardless of location — affordable,
                  computer-based IELTS practice, progress information, and access to available instructor feedback.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap gap-2">
                {['Computer-Based Practice', 'Progress Review', 'Online Access'].map((tag) => (
                  <span
                    key={tag}
                    className="text-xs font-semibold text-[#1E3A6E] bg-[#EFF4FB] px-3 py-1 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Vision Card */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2558] via-[#133A7C] to-[#081A3D] border border-white/15 p-7 sm:p-9 shadow-xl text-white flex flex-col justify-between">
              <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-sky-400/20 blur-2xl" />
              <div className="relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 text-sky-200 flex items-center justify-center shadow-md mb-5">
                  <Eye className="h-6 w-6" />
                </div>
                <span className="text-[11px] font-black uppercase tracking-widest text-[#FFB0A8]">Our Vision</span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white mt-1 mb-3">
                  A Helpful Digital Hub for IELTS Preparation
                </h3>
                <p className="text-blue-100/90 text-sm sm:text-base leading-relaxed">
                  To make structured IELTS practice, learning resources, and academy support easier to access for
                  learners preparing for study, work, or migration.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap gap-2">
                {['Structured Practice', 'Online Learning', 'Student Support'].map((tag) => (
                  <span
                    key={tag}
                    className="text-xs font-semibold text-blue-100 bg-white/10 border border-white/15 px-3 py-1 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 4: WHY CHOOSE US (Dark Spotlight Band)
        ═══════════════════════════════════════════════════ */}
        <section
          className="bg-gradient-to-br from-[#05162E] to-[#1E3A6E] py-16 md:py-20 text-white"
          aria-label="Why Choose Jawaaf IELTS Lab"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#FF8E85] mb-2">
                WHY CHOOSE US
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white leading-tight">
                How Jawaaf IELTS Lab <span className="text-[#FF8278]">Supports IELTS Practice</span>
              </h2>
              <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
                <span className="h-1 w-12 rounded-full bg-[#EE6055]" />
                <span className="h-1 w-4 rounded-full bg-sky-300/70" />
              </div>
              <p className="mt-4 text-blue-200 max-w-2xl mx-auto text-sm sm:text-base">
                Explore the available practice tools, review options, and academy contact details before choosing a plan.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {whyChooseUs.map((item) => (
                <div
                  key={item.title}
                  className="bg-white/10 border border-white/15 rounded-2xl p-6 backdrop-blur-md hover:bg-white/[0.15] transition-all"
                >
                  <div className="h-12 w-12 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                    {item.icon}
                  </div>
                  <h3 className="font-bold text-white text-base mb-2">{item.title}</h3>
                  <p className="text-blue-100 text-xs sm:text-sm leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 5: POWERED BY JAWAAF CONSULTING ACADEMY
        ═══════════════════════════════════════════════════ */}
        <section
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20"
          aria-label="Powered by Jawaaf Consulting Academy"
        >
          <div className="relative rounded-[28px] sm:rounded-[36px] bg-white border border-slate-200/90 shadow-2xl p-7 sm:p-10 lg:p-12 xl:p-14 overflow-hidden">
            {/* Soft Ambient Sky Glow */}
            <div className="absolute top-0 right-0 w-[55%] h-56 bg-gradient-to-b from-sky-50/70 via-sky-50/20 to-transparent pointer-events-none z-0" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-end">
              {/* Left Column: Story & Academy Pillars (5 cols) */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                <div>
                  <div className="border-l-4 border-[#EE6055] pl-4 mb-4">
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE6055] mb-1">
                      Powered by Jawaaf Consulting Academy
                    </p>
                    <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-black text-[#05162E] tracking-tight leading-snug">
                      Based in <span className="text-[#1E3A6E]">Putalisadak</span>, Kathmandu
                    </h2>
                  </div>

                  <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed mb-5">
                    Jawaaf IELTS Lab is an online IELTS practice and learning platform by{' '}
                    <strong className="text-[#05162E]">Jawaaf Consulting Academy</strong>. Its Putalisadak center
                    offers IELTS preparation and study-abroad counseling.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { title: 'Putalisadak Hub', sub: 'New Plaza, Kathmandu', icon: <MapPin className="h-4 w-4 text-[#EE6055]" /> },
                      { title: 'IELTS Practice', sub: 'Online and in person', icon: <Monitor className="h-4 w-4 text-[#1E3A6E]" /> },
                      { title: 'Instructor Support', sub: 'Ask about available sessions', icon: <Users className="h-4 w-4 text-[#1E3A6E]" /> },
                      { title: 'Visa Counseling', sub: 'AU • CA • UK • NZ • US', icon: <Globe className="h-4 w-4 text-[#EE6055]" /> },
                    ].map((card) => (
                      <div
                        key={card.title}
                        className="p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 hover:border-[#1E3A6E]/40 transition-all"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          {card.icon}
                          <p className="font-extrabold text-xs sm:text-[13px] text-[#05162E] leading-snug">
                            {card.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">{card.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <span className="text-[#EE6055] font-semibold text-xs tracking-tighter">──→</span>
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <span className="font-black text-[#05162E]">Quality Course</span>
                    <span className="text-[#EE6055] font-black">•</span>
                    <span className="font-black text-[#05162E]">Quality Career</span>
                    <span className="text-[#EE6055] font-black">•</span>
                    <span className="font-black text-[#05162E]">Clear Course Information</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Unified Putalisadak Academy Card + Building Image (7 cols) */}
              <div className="lg:col-span-7 relative pt-16 sm:pt-20 md:pt-24">
                {/* Himalaya & Temples Backdrop */}
                <div className="absolute top-[-24px] right-1 w-full max-w-[800px] h-[155px] md:h-[200px] pointer-events-none select-none z-0 overflow-hidden flex justify-end items-end">
                  <div className="absolute inset-y-0 left-0 w-36 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none" />
                  <img
                    src="/images/payment%20modes/himal_temple_background.png"
                    alt="Nepal Himalaya and Pagoda Temples"
                    className="w-full h-full object-contain object-bottom-right opacity-95 [mask-image:linear-gradient(to_bottom,black_75%,transparent_100%)]"
                    loading="lazy"
                    decoding="async"
                  />
                </div>

                {/* Unified Dark Blue Card */}
                <div className="relative z-10 rounded-[28px] sm:rounded-[34px] bg-gradient-to-br from-[#0B2558] via-[#0E2E6B] to-[#051838] text-white shadow-2xl overflow-hidden min-h-[410px] sm:min-h-[440px] flex flex-col justify-between">
                  {/* Right Building Photo */}
                  <div className="sm:absolute sm:top-0 sm:right-0 sm:bottom-0 sm:w-[48%] lg:w-[50%] h-64 sm:h-full z-0 overflow-hidden">
                    <div className="hidden sm:block absolute inset-y-0 left-0 w-24 sm:w-28 bg-gradient-to-r from-[#0E2E6B] via-[#0E2E6B]/60 to-transparent z-10 pointer-events-none" />
                    <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B2558]/40 via-transparent to-transparent z-10 pointer-events-none" />
                    <img
                      src="/images/payment%20modes/jca.png"
                      alt="Jawaaf Consulting Academy Putalisadak Office Building"
                      className="w-full h-full object-cover object-[62%_center] hover:scale-105 transition-transform duration-700"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>

                  {/* Left Office Details */}
                  <div className="relative z-10 p-6 sm:p-7 lg:p-8 sm:w-[54%] lg:w-[52%] flex flex-col justify-between h-full space-y-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#EE6055] flex items-center justify-center flex-shrink-0 shadow-md">
                          <MapPin className="h-5 w-5 text-white" />
                        </div>
                        <h3 className="font-black text-lg sm:text-xl lg:text-2xl text-white tracking-tight leading-tight">
                          Jawaaf Consulting Academy, Putalisadak
                        </h3>
                      </div>

                      <div className="w-14 h-1 bg-[#EE6055] rounded-full mt-2 mb-3" />

                      <p className="text-xs sm:text-[13px] text-blue-100/90 leading-relaxed max-w-sm">
                        New Plaza, Putalisadak, Kathmandu, Nepal. Walk in for
                        counseling, lab practice, or demo guidance.
                      </p>

                      <div className="border-t border-white/15 my-3.5" />

                      <div className="space-y-3 text-xs sm:text-[13px]">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-blue-500/25 border border-blue-400/30 flex items-center justify-center text-sky-300 flex-shrink-0">
                            <Phone className="h-3.5 w-3.5" />
                          </div>
                          <span className="font-semibold text-white tracking-wide">
                            01-4547115
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-blue-500/25 border border-blue-400/30 flex items-center justify-center text-sky-300 flex-shrink-0">
                            <Clock className="h-3.5 w-3.5" />
                          </div>
                          <span className="font-medium text-blue-100">Sunday – Friday: 7:00 AM – 5:00 PM</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-blue-500/25 border border-blue-400/30 flex items-center justify-center text-sky-300 flex-shrink-0">
                            <Building2 className="h-3.5 w-3.5" />
                          </div>
                          <span className="font-medium text-blue-100">
                            Silent Computer Lab &amp; Physical Speaking Rooms
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Wave Ribbon */}
                  <div className="hidden sm:block absolute bottom-0 right-0 w-[85%] max-w-[500px] h-[72px] sm:h-[84px] pointer-events-none select-none z-20">
                    <svg viewBox="0 0 500 84" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                      <path
                        d="M 10 84 C 90 84, 140 55, 210 48 C 280 41, 380 44, 500 20 L 500 28 C 380 52, 280 49, 210 56 C 140 63, 90 84, 10 84 Z"
                        fill="#EE6055"
                      />
                      <path
                        d="M 50 84 C 130 84, 180 62, 230 55 C 300 48, 400 50, 500 26 L 500 84 L 50 84 Z"
                        fill="#0B2558"
                      />
                      <text
                        x="250"
                        y="60"
                        fill="#FFFFFF"
                        fontFamily="'Caveat', 'Dancing Script', 'Brush Script MT', cursive, sans-serif"
                        fontStyle="italic"
                        fontWeight="700"
                        fontSize="18"
                        letterSpacing="0.02em"
                      >
                        Quality course Quality Career
                      </text>
                      <path
                        d="M 250 68 Q 350 73, 450 60"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.85"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 6: CTA BANNER
        ═══════════════════════════════════════════════════ */}
        <section className="bg-gradient-to-r from-[#EE6055] via-[#f06e64] to-[#d94f46] py-14 md:py-16 text-white text-center">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-3">
              Ready to Begin Your IELTS Preparation?
            </h2>
            <p className="text-white/90 text-sm sm:text-base max-w-xl mx-auto mb-8 leading-relaxed">
              Experience a real computer-delivered IELTS mock test for free today — backed by Jawaaf Consulting
              Academy, Putalisadak, Kathmandu.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                to="/demo-exam"
                className="inline-flex items-center gap-2 bg-white text-[#EE6055] font-extrabold px-7 py-3.5 rounded-xl shadow-xl hover:bg-slate-50 transition-all text-sm uppercase tracking-wide hover:scale-[1.02] active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" /> Start Free Demo Mock Test
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-white/20 border border-white/30 text-white font-bold px-6 py-3.5 rounded-xl hover:bg-white/30 transition-all text-sm backdrop-blur-md"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 7: FOOTER
        ═══════════════════════════════════════════════════ */}
        <footer className="bg-[#05162E] py-12 text-slate-400 text-sm border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
              <div className="md:col-span-2 space-y-3">
                <JawaafLogo isWhite={true} className="h-10 w-auto" />
                <p className="text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed mt-2">
                  Jawaaf Consulting Academy offers IELTS preparation and study-abroad counseling from New Plaza,
                  Putalisadak, Kathmandu.
                </p>
                <p className="text-xs text-slate-400">New Plaza, Putalisadak, Kathmandu, Nepal | 01-4547115</p>
              </div>

              <div>
                <h5 className="font-extrabold text-white text-xs uppercase tracking-wider mb-3">Platform Links</h5>
                <ul className="space-y-2 text-xs sm:text-sm">
                  <li>
                    <Link to="/" className="hover:text-white transition-colors">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link to="/features" className="hover:text-white transition-colors">
                      Platform Features
                    </Link>
                  </li>
                  <li>
                    <Link to="/pricing" className="hover:text-white transition-colors">
                      Pricing &amp; Packages
                    </Link>
                  </li>
                  <li>
                    <Link to="/about-us" className="text-[#EE6055] font-bold">
                      About Us
                    </Link>
                  </li>
                  <li>
                    <Link to="/tests" className="hover:text-white transition-colors">
                      Mock Tests
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h5 className="font-extrabold text-white text-xs uppercase tracking-wider mb-3">Student Portal</h5>
                <ul className="space-y-2 text-xs sm:text-sm">
                  <li>
                    <Link to="/demo-exam" className="hover:text-white transition-colors">
                      Take Free Demo Mock
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-white transition-colors">
                      Create Free Account
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="hover:text-white transition-colors">
                      Student Login
                    </Link>
                  </li>
                  <li>
                    <a href="tel:014547115" className="hover:text-white transition-colors">
                      Call Support: 01-4547115
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
              <p>&copy; {new Date().getFullYear()} Jawaaf Consulting Academy. All rights reserved.</p>
              <div className="flex gap-4">
                <span>Kathmandu, Nepal</span>
                <span>•</span>
                <span>CD-IELTS Preparation</span>
              </div>
            </div>
          </div>
        </footer>
        <PublicMobileBottomNav />
      </div>
    </>
  );
}
