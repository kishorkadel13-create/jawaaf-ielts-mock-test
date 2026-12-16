import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import JawaafLogo from '../components/JawaafLogo';
import PublicSubpageHeader from '../components/PublicSubpageHeader';
import PublicMobileBottomNav from '../components/PublicMobileBottomNav';
import { api } from '../services/api';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  HelpCircle,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Monitor,
  Phone,
  Send,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

const supportCategories = [
  {
    icon: <Monitor className="h-6 w-6 text-white" />,
    color: '#1E3A6E',
    kicker: '01 • Mock Tests',
    title: 'IELTS Mock Test Enquiries',
    desc: 'Need information about our online IELTS mock tests? Contact us to learn more about available practice tests and platform features.',
  },
  {
    icon: <BookOpen className="h-6 w-6 text-white" />,
    color: '#0B2558',
    kicker: '02 • Preparation',
    title: 'IELTS Preparation Support',
    desc: 'Looking for effective IELTS preparation resources? Get in touch with our team for information about IELTS Listening, Reading, and Writing practice.',
  },
  {
    icon: <UserCheck className="h-6 w-6 text-white" />,
    color: '#EE6055',
    kicker: '03 • Account Access',
    title: 'Account and Login Assistance',
    desc: "Having trouble registering, logging in, or accessing your IELTS practice tests? We're here to help you resolve account-related issues.",
  },
  {
    icon: <Wrench className="h-6 w-6 text-white" />,
    color: '#1E3A6E',
    kicker: '04 • Tech Help',
    title: 'Technical Support',
    desc: 'Experiencing technical difficulties while using our online IELTS mock test platform? Contact our support team and let us know about the issue.',
  },
  {
    icon: <HelpCircle className="h-6 w-6 text-white" />,
    color: '#0B2558',
    kicker: '05 • General',
    title: 'General Enquiries',
    desc: 'For any other questions regarding Jawaaf IELTS, our platform, or academic services, feel free to reach out.',
  },
];

const faqs = [
  {
    q: 'How can I contact Jawaaf IELTS?',
    a: 'You can contact Jawaaf IELTS through our official phone number, email address, or the contact form available on this website.',
  },
  {
    q: 'Where is Jawaaf IELTS located?',
    a: 'Jawaaf IELTS is powered by Jawaaf Consulting Academy Pvt. Ltd., located at New Plaza, Putalisadak, Kathmandu, Nepal.',
  },
  {
    q: 'Can I contact you for IELTS mock test assistance?',
    a: 'Yes. You can contact our team for enquiries related to IELTS mock tests, practice modules, and platform access.',
  },
  {
    q: 'How can I report a technical issue?',
    a: 'You can submit your issue through our contact form or contact our team directly by phone or email.',
  },
  {
    q: 'Can I get information about IELTS Listening, Reading, and Writing practice?',
    a: 'Yes. Contact our team to learn more about the IELTS practice resources and features available on our platform.',
  },
];

function FAQItem({ q, a, index }: { q: string; a: string; index: number }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
      <button
        type="button"
        className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left bg-white hover:bg-slate-50 transition-colors"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="font-bold text-[#05162E] text-sm sm:text-base leading-snug">
          <span className="text-[#EE6055] mr-2 font-black">{index + 1}.</span>
          {q}
        </span>
        <span className="shrink-0 text-[#1E3A6E]">
          {open ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </span>
      </button>
      {open && (
        <div className="px-6 pb-5 bg-white border-t border-slate-100">
          <p className="text-slate-600 text-sm leading-relaxed pt-3">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const trialEnquiry = searchParams.get('enquiry') === 'trial-class';
  const [form, setForm] = useState<FormState>({
    fullName: '',
    email: '',
    phone: '',
    subject: trialEnquiry ? 'Two Free IELTS Trial Classes Enquiry' : '',
    message: trialEnquiry ? 'I would like to enquire about availability of two free IELTS trial classes at Putalisadak.' : '',
  });
  useEffect(() => {
    if (trialEnquiry) document.getElementById('contact-form')?.scrollIntoView({ block: 'start' });
  }, [trialEnquiry]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (submitted) setSubmitted(false);
    if (submitError) setSubmitError(null);
  };

  const handleSelectCategory = (title: string) => {
    setForm((prev) => ({ ...prev, subject: title }));
    setSubmitted(false);
    setSubmitError(null);
    const el = document.getElementById('contact-form');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      await api.post('/contact', form);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(
        err?.message ||
          'Unable to send right now. Please call 01-4547115 or use the Email button below.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const mailtoHref = `mailto:myjawaafofficial@gmail.com?subject=${encodeURIComponent(
    form.subject || 'Jawaaf IELTS Enquiry'
  )}&body=${encodeURIComponent(
    `Full Name: ${form.fullName}\nEmail: ${form.email}\nPhone: ${form.phone}\n\nMessage:\n${form.message}`
  )}`;

  const schemaData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        name: "Contact Jawaaf IELTS – We're Here to Help",
        url: 'https://jawaafielts.com/contact',
        description:
          'Get in touch with Jawaaf IELTS for IELTS mock tests, preparation support, account assistance, or technical support.',
      },
      {
        '@type': 'EducationalOrganization',
        name: 'Jawaaf Consulting Academy Pvt. Ltd.',
        url: 'https://jawaafielts.com',
        email: 'myjawaafofficial@gmail.com',
        telephone: '01-4547115',
        sameAs: [
          'https://www.youtube.com/@JAWAAF',
          'https://www.facebook.com/myjawaaf',
          'https://www.tiktok.com/@jawaaf.edu',
        ],
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'New Plaza, Putalisadak',
          addressLocality: 'Kathmandu',
          addressRegion: 'Bagmati',
          addressCountry: 'NP',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };

  return (
    <>
      <Helmet>
        <title>Contact Jawaaf IELTS | Putalisadak, Kathmandu (01-4547115)</title>
        <meta
          name="description"
          content="Contact Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 or email myjawaafofficial@gmail.com for IELTS mock tests."
        />
        <meta
          name="keywords"
          content="Contact Jawaaf IELTS, Jawaaf Consulting Academy Putalisadak, IELTS mock test support Nepal, 01-4547115, myjawaafofficial@gmail.com, Putalisadak Kathmandu IELTS"
        />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://jawaafielts.com/contact" />
        <meta property="og:title" content="Contact Jawaaf IELTS – We're Here to Help" />
        <meta
          property="og:description"
          content="Have questions about IELTS mock tests, online IELTS preparation, or accessing your practice tests? Reach out to Jawaaf IELTS in Putalisadak, Kathmandu."
        />
        <meta property="og:url" content="https://jawaafielts.com/contact" />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify(schemaData)}</script>
      </Helmet>

      <div className="min-h-screen bg-[#F4F7FB]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
        {/* ═══════════════════════════════════════════════════
            SECTION 1: CONTACT HERO + QUICK INFO + CONTACT INFO & FORM
        ═══════════════════════════════════════════════════ */}
        <section className="relative bg-gradient-to-br from-[#0B2558] via-[#133A7C] to-[#0A1E45] py-8 sm:py-12 md:py-16 overflow-hidden">
          {/* Subtle dot matrix grid overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

          {/* Luminous atmospheric glows */}
          <div className="absolute -top-24 -right-24 w-[550px] h-[550px] rounded-full bg-sky-400/20 blur-[130px] pointer-events-none" />
          <div className="absolute top-1/4 -left-24 w-[480px] h-[480px] rounded-full bg-[#EE6055]/25 blur-[140px] pointer-events-none" />
          <div className="absolute bottom-10 right-1/3 w-[450px] h-[350px] rounded-full bg-blue-300/15 blur-[110px] pointer-events-none" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
            {/* Top Navigation & Brand Header */}
            <PublicSubpageHeader />

            {/* ── CARD 1: CONTACT HERO ── */}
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
                      Get in Touch with Jawaaf IELTS
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] font-black text-white leading-[1.18] tracking-tight drop-shadow-sm">
                    Contact <span className="text-[#FF8278]">Jawaaf IELTS</span> –{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF9E96] via-[#FFC4BE] to-white">
                      We&apos;re Here to Help
                    </span>
                  </h1>

                  <div className="mt-4 space-y-3 text-blue-50 text-sm sm:text-[15px] leading-relaxed max-w-2xl font-normal drop-shadow-sm">
                    <p>
                      Have questions about IELTS mock tests, online IELTS preparation, or accessing your practice tests?
                      We&apos;re here to help!
                    </p>
                    <p>
                      At <strong className="text-white font-semibold">Jawaaf IELTS</strong>, we believe every student
                      deserves the right guidance and support throughout their IELTS preparation journey. Whether you
                      need assistance with IELTS Listening, Reading, Writing practice tests, account access, or
                      technical issues, our team is ready to assist you.
                    </p>
                    <p className="text-white font-semibold">
                      Reach out to us and let us help you take the next step towards achieving your IELTS goals.
                    </p>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-3.5">
                    <a
                      href="#contact-form"
                      className="inline-flex items-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] text-white font-extrabold px-6 py-3.5 rounded-xl transition-all shadow-xl shadow-[#EE6055]/40 hover:shadow-[#EE6055]/60 hover:scale-[1.02] active:scale-[0.98] text-xs sm:text-sm tracking-wide uppercase border border-white/20"
                    >
                      Send Us a Message <ArrowRight className="h-4 w-4" />
                    </a>
                    <a
                      href="tel:014547115"
                      className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold px-5 py-3.5 rounded-xl transition-all text-xs sm:text-sm backdrop-blur-md shadow-sm"
                    >
                      <Phone className="h-4 w-4 text-[#FF9E96]" /> Call 01-4547115
                    </a>
                  </div>
                </div>

                {/* Right Content: Mascot Image */}
                <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center lg:items-end justify-end self-end lg:-mb-10 lg:-mr-6 xl:-mr-8">
                  <div className="relative flex flex-col items-center">
                    <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-52 h-52 rounded-full bg-gradient-to-b from-[#EE6055]/30 via-sky-300/25 to-transparent blur-3xl" />
                    <img
                      src="/images/feedback/writing-feedback-overall-mascot-natural.png"
                      alt="Jawaaf IELTS Support Mascot"
                      className="relative z-10 w-56 h-auto sm:w-64 md:w-72 lg:w-80 xl:w-[340px] max-w-full object-contain select-none filter drop-shadow-[0_18px_30px_rgba(4,18,48,0.5)] hover:scale-[1.02] transition-transform duration-500"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="w-[88%] h-4 bg-[#051533]/80 blur-md rounded-full -mt-3 relative z-0 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* ── CARD 2: 4 QUICK CONTACT CARDS ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-6">
              {[
                {
                  label: 'Phone',
                  value: '01-4547115',
                  href: 'tel:014547115',
                  icon: <Phone className="h-5 w-5 text-sky-200" />,
                  badgeBg: 'bg-sky-400/25 border-sky-300/30',
                },
                {
                  label: 'Email',
                  value: 'myjawaafofficial@gmail.com',
                  href: 'mailto:myjawaafofficial@gmail.com',
                  icon: <Mail className="h-5 w-5 text-[#FFB0A8]" />,
                  badgeBg: 'bg-[#EE6055]/25 border-[#EE6055]/30',
                },
                {
                  label: 'Address',
                  value: 'New Plaza, Putalisadak',
                  href: '#visit-academy',
                  icon: <MapPin className="h-5 w-5 text-emerald-200" />,
                  badgeBg: 'bg-emerald-400/25 border-emerald-300/30',
                },
                {
                  label: 'Website',
                  value: 'jawaafielts.com',
                  href: 'https://jawaafielts.com',
                  external: true,
                  icon: <Globe className="h-5 w-5 text-amber-200" />,
                  badgeBg: 'bg-amber-400/25 border-amber-300/30',
                },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  className="rounded-2xl bg-white/[0.12] hover:bg-white/[0.18] border border-white/20 p-4 sm:p-5 flex items-center gap-3.5 backdrop-blur-md transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 group"
                >
                  <span
                    className={`p-2.5 rounded-xl border ${item.badgeBg} shadow-sm group-hover:scale-110 transition-transform shrink-0`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-blue-200 font-bold">{item.label}</p>
                    <p className="text-sm sm:text-[15px] font-extrabold text-white truncate">{item.value}</p>
                  </div>
                </a>
              ))}
            </div>

            {/* ── CARD 3: CONTACT INFORMATION & CONTACT FORM (Clean White Card) ── */}
            <div
              id="contact-form"
              className="mt-4 sm:mt-6 bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-[0_25px_60px_-15px_rgba(5,20,50,0.35)] border border-slate-100 text-[#05162E] scroll-mt-6"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                {/* Left Column: Contact Information (5 cols) */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                  <div>
                    <div className="border-l-4 border-[#EE6055] pl-4 mb-5">
                      <p className="text-xs font-black uppercase tracking-[0.2em] text-[#EE6055] mb-1">
                        Direct Details
                      </p>
                      <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#05162E] tracking-tight">
                        Contact <span className="text-[#1E3A6E]">Information</span>
                      </h2>
                    </div>

                    <div className="space-y-3.5">
                      <div className="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <div className="w-10 h-10 rounded-xl bg-[#1E3A6E] text-white flex items-center justify-center shrink-0">
                          <MapPin className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400">Address</p>
                          <p className="text-sm font-bold text-[#05162E]">
                            New Plaza, Putalisadak, Kathmandu, Nepal
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <div className="w-10 h-10 rounded-xl bg-[#EE6055] text-white flex items-center justify-center shrink-0">
                          <Phone className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400">Phone</p>
                          <a
                            href="tel:014547115"
                            className="text-sm font-bold text-[#05162E] hover:text-[#EE6055] transition-colors"
                          >
                            01-4547115
                          </a>
                        </div>
                      </div>

                      <div className="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <div className="w-10 h-10 rounded-xl bg-[#0B2558] text-white flex items-center justify-center shrink-0">
                          <Mail className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400">Email</p>
                          <a
                            href="mailto:myjawaafofficial@gmail.com"
                            className="text-sm font-bold text-[#1E3A6E] hover:text-[#EE6055] transition-colors break-all"
                          >
                            myjawaafofficial@gmail.com
                          </a>
                        </div>
                      </div>

                      <div className="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <div className="w-10 h-10 rounded-xl bg-[#1E3A6E] text-white flex items-center justify-center shrink-0">
                          <Globe className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400">Website</p>
                          <a
                            href="https://jawaafielts.com"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E3A6E] hover:text-[#EE6055] transition-colors"
                          >
                            https://jawaafielts.com <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>

                      <div className="flex items-start gap-3.5 p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <div className="w-10 h-10 rounded-xl bg-[#0B2558] text-white flex items-center justify-center shrink-0">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400">
                            Organization
                          </p>
                          <p className="text-sm font-bold text-[#05162E]">Jawaaf Consulting Academy Pvt. Ltd.</p>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70">
                        <p className="text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
                          Official Social Channels
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href="https://www.youtube.com/@JAWAAF"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm font-bold text-[#1E3A6E] hover:border-[#EE6055] hover:text-[#EE6055] transition-colors"
                          >
                            YouTube <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href="https://www.facebook.com/myjawaaf"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm font-bold text-[#1E3A6E] hover:border-[#EE6055] hover:text-[#EE6055] transition-colors"
                          >
                            Facebook <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href="https://www.tiktok.com/@jawaaf.edu"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm font-bold text-[#1E3A6E] hover:border-[#EE6055] hover:text-[#EE6055] transition-colors"
                          >
                            TikTok <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Send Us a Message Form (7 cols) */}
                <div className="lg:col-span-7 bg-[#F8FAFD] rounded-2xl border border-slate-200/90 p-6 sm:p-8">
                  <div className="border-l-4 border-[#1E3A6E] pl-4 mb-5">
                    <p className="text-xs font-black uppercase tracking-[0.2em] text-[#EE6055] mb-1">
                      Contact Form
                    </p>
                    <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#05162E] tracking-tight">
                      Send Us a <span className="text-[#1E3A6E]">Message</span>
                    </h2>
                  </div>

                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6">
                    Have a question or need assistance? Fill out our contact form with your details and message. Our
                    team will get in touch with you to provide the necessary information and support.
                  </p>

                  {submitted ? (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-left space-y-4">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <h3 className="font-extrabold text-emerald-950 text-base sm:text-lg">
                            Message Sent Successfully, {form.fullName}!
                          </h3>
                          <p className="text-emerald-800 text-xs sm:text-sm mt-1 leading-relaxed">
                            Your enquiry has been sent to our Jawaaf IELTS team (
                            <strong>myjawaafofficial@gmail.com</strong>) and our Admin Dashboard. A confirmation copy
                            has also been sent to <strong>{form.email}</strong>.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSubmitted(false);
                            setSubmitError(null);
                            setForm({ fullName: '', email: '', phone: '', subject: '', message: '' });
                          }}
                          className="inline-flex items-center gap-2 bg-[#1E3A6E] hover:bg-[#0B2558] text-white font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm transition-all shadow-sm"
                        >
                          Send Another Message
                        </button>
                        <a
                          href="tel:014547115"
                          className="inline-flex items-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all"
                        >
                          <Phone className="h-4 w-4 text-[#EE6055]" /> Call 01-4547115
                        </a>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      {submitError && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs sm:text-sm text-rose-800 flex flex-col gap-2">
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            <span className="font-semibold">{submitError}</span>
                          </div>
                          <div>
                            <a
                              href={mailtoHref}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A6E] underline hover:text-[#EE6055]"
                            >
                              <Mail className="h-3.5 w-3.5" /> Send via Email App instead
                            </a>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="fullName" className="block text-xs font-bold text-[#05162E] mb-1.5">
                            Full Name <span className="text-[#EE6055]">*</span>
                          </label>
                          <input
                            id="fullName"
                            name="fullName"
                            type="text"
                            required
                            value={form.fullName}
                            onChange={handleChange}
                            placeholder="Enter your full name"
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#05162E] placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none focus:ring-2 focus:ring-[#1E3A6E]/15 transition-all"
                          />
                        </div>
                        <div>
                          <label htmlFor="email" className="block text-xs font-bold text-[#05162E] mb-1.5">
                            Email Address <span className="text-[#EE6055]">*</span>
                          </label>
                          <input
                            id="email"
                            name="email"
                            type="email"
                            required
                            value={form.email}
                            onChange={handleChange}
                            placeholder="you@example.com"
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#05162E] placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none focus:ring-2 focus:ring-[#1E3A6E]/15 transition-all"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="phone" className="block text-xs font-bold text-[#05162E] mb-1.5">
                            Phone Number <span className="text-[#EE6055]">*</span>
                          </label>
                          <input
                            id="phone"
                            name="phone"
                            type="tel"
                            required
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="98XXXXXXXX / 01-XXXXXXX"
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#05162E] placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none focus:ring-2 focus:ring-[#1E3A6E]/15 transition-all"
                          />
                        </div>
                        <div>
                          <label htmlFor="subject" className="block text-xs font-bold text-[#05162E] mb-1.5">
                            Subject <span className="text-[#EE6055]">*</span>
                          </label>
                          <input
                            id="subject"
                            name="subject"
                            type="text"
                            required
                            value={form.subject}
                            onChange={handleChange}
                            placeholder="e.g. IELTS Mock Test Enquiries"
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#05162E] placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none focus:ring-2 focus:ring-[#1E3A6E]/15 transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="message" className="block text-xs font-bold text-[#05162E] mb-1.5">
                          Your Message <span className="text-[#EE6055]">*</span>
                        </label>
                        <textarea
                          id="message"
                          name="message"
                          rows={4}
                          required
                          value={form.message}
                          onChange={handleChange}
                          placeholder="Tell us how we can assist you with your IELTS preparation..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#05162E] placeholder:text-slate-400 focus:border-[#1E3A6E] focus:outline-none focus:ring-2 focus:ring-[#1E3A6E]/15 transition-all resize-y"
                        />
                      </div>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex items-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] disabled:opacity-70 disabled:cursor-not-allowed text-white font-extrabold px-7 py-3.5 rounded-xl transition-all shadow-lg shadow-[#EE6055]/30 hover:scale-[1.01] active:scale-[0.99] text-xs sm:text-sm uppercase tracking-wider"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" /> Sending...
                            </>
                          ) : (
                            <>
                              <Send className="h-4 w-4" /> Submit Message
                            </>
                          )}
                        </button>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5 text-[#1E3A6E]" />
                          Or email directly at{' '}
                          <a href="mailto:myjawaafofficial@gmail.com" className="font-bold text-[#1E3A6E] underline">
                            myjawaafofficial@gmail.com
                          </a>
                        </p>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 2: SUPPORT CATEGORIES (How Can We Help You?)
        ═══════════════════════════════════════════════════ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-20" aria-label="How Can We Help You">
          <div className="text-center mb-12">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              SUPPORT CATEGORIES
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#05162E] leading-tight">
              How Can <span className="text-[#1E3A6E]">We Help You?</span>
            </h2>
            <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
              <span className="h-1 w-12 rounded-full bg-[#1E3A6E]" />
              <span className="h-1 w-4 rounded-full bg-[#EE6055]" />
            </div>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto text-sm sm:text-base">
              Choose the category that matches your question to jump straight to our contact form.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
            {supportCategories.map((cat, idx) => (
              <article
                key={cat.title}
                className={`${
                  idx < 3 ? 'md:col-span-2' : 'md:col-span-3'
                } bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition-all p-6 flex flex-col justify-between group`}
              >
                <div>
                  <div className="flex items-start gap-4 mb-4">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow group-hover:scale-105 transition-transform"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#EE6055]">
                        {cat.kicker}
                      </p>
                      <h3 className="font-bold text-[#05162E] text-base leading-snug mt-0.5">{cat.title}</h3>
                    </div>
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed">{cat.desc}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.title)}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E3A6E] hover:text-[#EE6055] transition-colors uppercase tracking-wider"
                  >
                    Select Topic &amp; Message Us <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 3: VISIT JAWAAF CONSULTING ACADEMY & GOOGLE MAPS
        ═══════════════════════════════════════════════════ */}
        <section
          id="visit-academy"
          className="bg-gradient-to-br from-[#05162E] to-[#1E3A6E] py-16 md:py-20 text-white scroll-mt-6"
          aria-label="Visit Jawaaf Consulting Academy and Map"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#FF8E85] mb-2">
                LOCATION &amp; CAMPUS
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white leading-tight">
                Visit <span className="text-[#FF8278]">Jawaaf Consulting Academy</span>
              </h2>
              <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
                <span className="h-1 w-12 rounded-full bg-[#EE6055]" />
                <span className="h-1 w-4 rounded-full bg-sky-300/70" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Info Card */}
              <div className="lg:col-span-5 bg-white/10 border border-white/15 rounded-3xl p-7 sm:p-8 backdrop-blur-md flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#EE6055] flex items-center justify-center shrink-0 shadow-md">
                      <Building2 className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-widest text-[#FF9E96]">
                        Putalisadak, Kathmandu
                      </p>
                      <h3 className="font-extrabold text-white text-lg">Jawaaf Consulting Academy Pvt. Ltd.</h3>
                    </div>
                  </div>

                  <p className="text-blue-100 text-sm leading-relaxed">
                    Jawaaf IELTS is powered by <strong className="text-white">Jawaaf Consulting Academy Pvt. Ltd.</strong>,
                    located at New Plaza, Putalisadak, Kathmandu, Nepal.
                  </p>
                  <p className="text-blue-100 text-sm leading-relaxed">
                    We are committed to supporting students through quality education, accessible IELTS preparation
                    resources, and student-focused academic services.
                  </p>
                  <p className="text-white font-semibold text-sm leading-relaxed">
                    We welcome students to connect with us for further information and assistance.
                  </p>
                </div>

                <div className="pt-5 border-t border-white/15 space-y-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-3 text-blue-100">
                    <MapPin className="h-4 w-4 text-[#FF8E85] shrink-0" />
                    <span>New Plaza, Putalisadak, Kathmandu, Nepal</span>
                  </div>
                  <div className="flex items-center gap-3 text-blue-100">
                    <Phone className="h-4 w-4 text-[#FF8E85] shrink-0" />
                    <a href="tel:014547115" className="hover:text-white transition-colors font-semibold">
                      01-4547115
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-blue-100">
                    <Mail className="h-4 w-4 text-[#FF8E85] shrink-0" />
                    <a
                      href="mailto:myjawaafofficial@gmail.com"
                      className="hover:text-white transition-colors font-semibold break-all"
                    >
                      myjawaafofficial@gmail.com
                    </a>
                  </div>
                </div>

                <div>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Jawaaf+Consulting+Academy+New+Plaza+Putalisadak+Kathmandu+Nepal"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] text-white font-extrabold py-3 px-5 rounded-xl transition-all text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#EE6055]/30"
                  >
                    <MapPin className="h-4 w-4" /> Open Directions in Google Maps
                  </a>
                </div>
              </div>

              {/* Right Google Map Embed */}
              <div className="lg:col-span-7 rounded-3xl overflow-hidden border border-white/20 shadow-2xl min-h-[360px] sm:min-h-[420px] bg-[#0B2558]">
                <iframe
                  title="Jawaaf Consulting Academy Pvt. Ltd. Location Map - New Plaza, Putalisadak, Kathmandu"
                  src="https://www.google.com/maps?q=Jawaaf+Consulting+Academy+New+Plaza+Putalisadak+Kathmandu+Nepal&output=embed"
                  className="w-full h-full min-h-[360px] sm:min-h-[420px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 4: FREQUENTLY ASKED QUESTIONS (SEO + UX)
        ═══════════════════════════════════════════════════ */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16 md:py-20" aria-label="Frequently Asked Questions">
          <div className="text-center mb-10">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              QUICK ANSWERS
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#05162E] tracking-tight">
              Frequently Asked <span className="text-[#1E3A6E]">Questions</span>
            </h2>
            <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
              <span className="h-1 w-12 rounded-full bg-[#1E3A6E]" />
              <span className="h-1 w-4 rounded-full bg-[#EE6055]" />
            </div>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <FAQItem key={faq.q} q={faq.q} a={faq.a} index={idx} />
            ))}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 5: LET'S CONNECT! CTA BANNER
        ═══════════════════════════════════════════════════ */}
        <section className="bg-gradient-to-r from-[#EE6055] via-[#f06e64] to-[#d94f46] py-14 md:py-16 text-white text-center">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4">Let&apos;s Connect!</h2>
            <p className="text-white/95 text-sm sm:text-base max-w-2xl mx-auto mb-3 leading-relaxed">
              Your IELTS preparation journey matters to us. Whether you&apos;re just starting your preparation or
              looking to improve your performance, Jawaaf IELTS is here to support you.
            </p>
            <p className="text-white font-extrabold text-sm sm:text-base max-w-2xl mx-auto mb-8">
              Practice with confidence. Prepare with purpose. Achieve your goals with Jawaaf IELTS.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                to="/demo-exam"
                className="inline-flex items-center gap-2 bg-white text-[#EE6055] font-extrabold px-7 py-3.5 rounded-xl shadow-xl hover:bg-slate-50 transition-all text-sm uppercase tracking-wide hover:scale-[1.02] active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" /> Start Free Demo Mock Test
              </Link>
              <a
                href="tel:014547115"
                className="inline-flex items-center gap-2 bg-white/20 border border-white/30 text-white font-bold px-6 py-3.5 rounded-xl hover:bg-white/30 transition-all text-sm backdrop-blur-md"
              >
                <Phone className="h-4 w-4" /> Call 01-4547115
              </a>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            SECTION 6: FOOTER
        ═══════════════════════════════════════════════════ */}
        <footer className="bg-[#05162E] py-12 text-slate-400 text-sm border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
              <div className="md:col-span-2 space-y-3">
                <JawaafLogo isWhite={true} className="h-10 w-auto" />
                <p className="text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed mt-2">
                  Jawaaf IELTS is powered by Jawaaf Consulting Academy Pvt. Ltd., located at New Plaza, Putalisadak,
                  Kathmandu, Nepal.
                </p>
                <p className="text-xs text-slate-400">
                  New Plaza, Putalisadak, Kathmandu, Nepal | 01-4547115 | myjawaafofficial@gmail.com
                </p>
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
                    <Link to="/about-us" className="hover:text-white transition-colors">
                      About Us
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="text-[#EE6055] font-bold">
                      Contact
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
              <p>&copy; {new Date().getFullYear()} Jawaaf Consulting Academy Pvt. Ltd. All rights reserved.</p>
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
