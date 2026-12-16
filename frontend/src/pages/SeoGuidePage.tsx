import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import PublicSubpageHeader from '../components/PublicSubpageHeader';
import PublicMobileBottomNav from '../components/PublicMobileBottomNav';
import JawaafLogo from '../components/JawaafLogo';
import { seoGuides } from '../data/seoGuides';
import { guideStudyNotes } from '../data/guideStudyNotes.js';

const studyNotesBySlug: Record<string, {
  title: string;
  intro: string;
  steps: string[];
  example: string;
  links: { href: string; label: string }[];
}> = guideStudyNotes;
import {
  ArrowRight,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  Sparkles,
} from 'lucide-react';

interface SeoGuidePageProps {
  slug: string;
}

export default function SeoGuidePage({ slug }: SeoGuidePageProps) {
  const guide = seoGuides[slug];
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (!guide) {
    return <Navigate to="/" replace />;
  }

  const studyNotes = studyNotesBySlug[slug];
  const canonicalUrl = `https://jawaafielts.com/${guide.slug}`;
  const otherGuides = Object.values(seoGuides).filter((g) => g.slug !== guide.slug);

  const schemaData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: guide.metaTitle,
        url: canonicalUrl,
        description: guide.metaDescription,
      },
      {
        '@type': 'EducationalOrganization',
        name: 'Jawaaf Consulting Academy Pvt. Ltd.',
        url: 'https://jawaafielts.com',
        telephone: '01-4547115',
        email: 'myjawaafofficial@gmail.com',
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
        mainEntity: guide.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.a,
          },
        })),
      },
    ],
  };

  return (
    <>
      <Helmet>
        <title>{guide.metaTitle}</title>
        <meta name="description" content={guide.metaDescription} />
        <meta name="keywords" content={guide.metaKeywords} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={guide.metaTitle} />
        <meta property="og:description" content={guide.metaDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content="https://jawaafielts.com/images/jawaaf-social.jpg" />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify(schemaData)}</script>
      </Helmet>

      <div className="min-h-screen bg-[#F4F7FB]" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
        {/* ── HERO CANVAS ── */}
        <section className="relative bg-gradient-to-br from-[#0B2558] via-[#133A7C] to-[#0A1E45] py-8 sm:py-12 md:py-16 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
          <div className="absolute -top-24 -right-24 w-[520px] h-[520px] sm:w-[320px] sm:h-[320px] md:w-[480px] md:h-[480px] rounded-full bg-sky-400/20 blur-[130px] pointer-events-none" />
          <div className="absolute top-1/4 -left-24 w-[460px] h-[460px] sm:w-[280px] sm:h-[280px] md:w-[440px] md:h-[440px] rounded-full bg-[#EE6055]/25 blur-[140px] pointer-events-none" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
            <PublicSubpageHeader />

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#163D78] via-[#1B4B91] to-[#103063] border border-white/20 p-6 sm:p-8 md:p-10 shadow-[0_25px_60px_-15px_rgba(5,20,50,0.5)]">
              <div className="relative z-10 max-w-4xl">
                <div className="flex items-center gap-3 mb-3.5">
                  <span className="h-[3px] w-9 rounded-full bg-[#EE6055] shrink-0" />
                  <span className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-[#FF9E96]">
                    {guide.eyebrow}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-black text-white leading-[1.18] tracking-tight">
                  {guide.h1Prefix}
                  <span className="text-[#FF8278]">{guide.h1Highlight}</span>
                  {guide.h1Suffix}
                </h1>

                <p className="mt-4 text-blue-50 text-sm sm:text-base md:text-lg leading-relaxed max-w-3xl">
                  {guide.intro}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/demo-exam"
                    className="inline-flex items-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] text-white font-extrabold px-6 py-3.5 rounded-xl transition-all shadow-xl shadow-[#EE6055]/40 text-xs sm:text-sm tracking-wide uppercase border border-white/20"
                  >
                    <Sparkles className="h-4 w-4" /> Start Free Demo Mock Test <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white font-semibold px-5 py-3.5 rounded-xl transition-all text-xs sm:text-sm backdrop-blur-md"
                  >
                    View Plans &amp; Fees
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── HIGHLIGHTS ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 md:py-16">
          <div className="text-center mb-12">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              KEY ADVANTAGES
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#05162E] leading-tight">
              {guide.whyHeading}
            </h2>
            <div className="mt-3.5 mx-auto flex items-center justify-center gap-1.5">
              <span className="h-1 w-12 rounded-full bg-[#1E3A6E]" />
              <span className="h-1 w-4 rounded-full bg-[#EE6055]" />
            </div>
            <p className="mt-4 text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">{guide.whySubheading}</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            {guide.highlights.map((item, idx) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-all"
              >
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#EE6055] mb-1">
                  0{idx + 1} • Feature
                </p>
                <h3 className="text-lg font-extrabold text-[#05162E] mb-2">{item.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── CHECKLIST ── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
          <div className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-10 shadow-sm grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="border-l-4 border-[#EE6055] pl-4 mb-5">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-[#EE6055] mb-1">
                  Jawaaf IELTS Lab
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#05162E]">{guide.checklistHeading}</h2>
              </div>
              <ul className="space-y-3">
                {guide.checklist.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 font-medium">
                    <CheckCircle className="h-5 w-5 text-[#1E3A6E] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-[#0B2558] to-[#1E3A6E] rounded-2xl p-6 sm:p-7 text-white space-y-4">
              <h3 className="text-xl font-extrabold">Need Guidance? Talk to Us</h3>
              <p className="text-blue-100 text-sm leading-relaxed">
                Visit Jawaaf Consulting Academy Pvt. Ltd. or call us for class schedules, online activation, or mock
                test guidance.
              </p>
              <div className="space-y-2 text-xs sm:text-sm text-blue-100">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#FF8E85]" /> New Plaza, Putalisadak, Kathmandu
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#FF8E85]" /> 01-4547115
                </p>
              </div>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 bg-[#EE6055] hover:bg-[#d94f46] text-white font-bold px-5 py-3 rounded-xl text-xs sm:text-sm transition-all"
              >
                Contact Our Team <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {studyNotes && (
          <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6" aria-labelledby="study-notes-title">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
              <h2 id="study-notes-title" className="text-2xl font-extrabold text-[#05162E] sm:text-3xl">{studyNotes.title}</h2>
              <p className="mt-4 leading-relaxed text-slate-700">{studyNotes.intro}</p>
              <ol className="mt-5 list-decimal space-y-3 pl-6 text-slate-700">
                {studyNotes.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <p className="mt-6 rounded-xl bg-slate-50 p-4 leading-relaxed text-slate-700">{studyNotes.example}</p>
              <nav aria-label="Related study resources" className="mt-5 flex flex-wrap gap-4">
                {studyNotes.links.map((link) => (
                  <Link key={link.href} to={link.href} className="font-semibold text-[#1E3A6E] underline underline-offset-4">{link.label}</Link>
                ))}
              </nav>
            </div>
          </section>
        )}

        {/* ── FAQ ── */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
          <div className="text-center mb-10">
            <p className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#EE6055] mb-2">
              FREQUENTLY ASKED QUESTIONS
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#05162E]">Common Questions</h2>
          </div>

          <div className="space-y-3">
            {guide.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className="font-bold text-[#05162E] text-sm sm:text-base">{faq.q}</span>
                    <span className="text-[#1E3A6E] shrink-0">
                      {isOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 border-t border-slate-100">
                      <p className="text-slate-600 text-sm leading-relaxed pt-3">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Internal SEO Cross-Links */}
          <div className="mt-12 pt-8 border-t border-slate-200">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-4">
              Explore More IELTS Resources in Nepal
            </p>
            <div className="grid sm:grid-cols-3 gap-4">
              {otherGuides.map((g) => (
                <Link
                  key={g.slug}
                  to={`/${g.slug}`}
                  className="bg-white border border-slate-200 hover:border-[#1E3A6E] rounded-2xl p-4 text-sm font-bold text-[#05162E] hover:text-[#1E3A6E] transition-all flex items-center justify-between gap-2"
                >
                  <span>
                    {g.h1Prefix}
                    {g.h1Highlight}
                    {g.h1Suffix}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#EE6055]" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer className="bg-[#05162E] py-10 text-slate-400 text-sm border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <JawaafLogo isWhite={true} className="h-9 w-auto" />
              <span className="text-xs text-slate-400">New Plaza, Putalisadak, Kathmandu • 01-4547115</span>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <Link to="/" className="hover:text-white">Home</Link>
              <Link to="/features" className="hover:text-white">Features</Link>
              <Link to="/pricing" className="hover:text-white">Pricing</Link>
              <Link to="/about-us" className="hover:text-white">About Us</Link>
              <Link to="/contact" className="hover:text-white">Contact</Link>
            </div>
          </div>
        </footer>
        <PublicMobileBottomNav />
      </div>
    </>
  );
}
