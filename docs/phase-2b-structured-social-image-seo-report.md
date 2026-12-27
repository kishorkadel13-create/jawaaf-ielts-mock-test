# Phase 2B — Structured data, social previews and image SEO

## A. Executive summary

The existing site had prerendered public routes, canonical URLs, FAQ and breadcrumb markup, and static social tags. Business identities were inconsistent and social tags often shared a generic image. Phase 2B centralizes the business identity, adds course offers and selected article markup, generates 11 JPEG previews, and emits route-specific social metadata in the prerendered HTML. Existing page layouts, links, authentication, exam and video behavior remain unchanged.

The same physical academy serves the Kathmandu and Putalisadak pages. No unverified hours, coordinates, ratings, credentials or dates were added. No VideoObject was emitted because public demonstration upload dates and durations were not verified. Article authors and publication dates remain unknown. Google rich-result eligibility is separate from Schema.org validity.

## B. Files modified

Paths below are relative to the repository. Existing unrelated working-tree changes were preserved.

| File | Purpose |
|---|---|
| frontend/index.html | Remove stale static social and organization markup |
| frontend/package.json | Social regeneration and verification commands |
| frontend/scripts/prerender-seo.mjs | Include shared organization graph in initial HTML |
| frontend/scripts/verify-seo.mjs | Check new homepage preview |
| frontend/scripts/generate-social-images.mjs | Generate branded JPEGs from public assets |
| frontend/scripts/social-image-manifest.json | Record generated price snapshot and dimensions |
| frontend/scripts/verify-social-seo.mjs | Check metadata, image dimensions and JSON-LD |
| frontend/src/data/businessSeo.js | Shared identity, breadcrumbs and article data |
| frontend/src/data/socialSeo.js | Route-specific social copy and image mapping |
| frontend/src/components/SiteStructuredData.tsx | Client-side shared graph |
| frontend/src/components/SocialMetadata.tsx | Shared Open Graph and Twitter tags |
| frontend/src/app/App.tsx | Mount shared structured data |
| frontend/src/components/pricing/pricingData.js | Course and Offer graph using approved prices |
| frontend/src/components/pricing/GeneralTrainingSection.tsx | Share approved General Training price |
| frontend/src/components/mockLanding/schema.js | Reuse breadcrumb and organization identity |
| frontend/src/pages/LandingPage.tsx, PricingPage.jsx, FeaturesPage.jsx, ComputerBasedMockPage.tsx, AboutPage.tsx, ContactPage.tsx, SeoGuidePage.tsx | Route metadata and schema integration |
| frontend/src/components/homepage/HomepageSections.tsx | Intrinsic image dimensions |
| frontend/src/components/pricing/IELTSExamFeeSection.tsx | Certificate and logo dimensions |
| frontend/tests/browserTechnicalSeo.mjs | Browser metadata and image response checks |
| docs/phase-2b-structured-social-image-seo-report.md | This report |
| frontend/public/images/social/*.jpg | Eleven generated previews |

## C. Structured data

All pages include EducationalOrganization and LocalBusiness under the single ID `https://jawaafielts.com/#organization`. Other IDs below use the page URL followed by the listed fragment. The homepage WebSite ID is `https://jawaafielts.com/#website`. FAQPage nodes are preserved where present. Validation below means local JSON parsing, identity, relationship and breadcrumb checks, plus review of relevant Schema.org definitions. External validators have not been run.

| Page | Types besides shared organization | IDs / corrections | Local result / missing information |
|---|---|---|---|
| `/` | WebSite | `/#website` | Passed. Website publisher linked to organization |
| `/pricing` | WebPage, BreadcrumbList, Course, Course, Course, FAQPage | `/pricing#page`, `/pricing#breadcrumb`, `/pricing#standard`, `/pricing#premium`, `/pricing#general-training` | Passed. Three courses, NPR offers and modes; physical location linked; General Training duration omitted |
| `/features` | BreadcrumbList | `/features#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/computer-based-ielts-mock-test` | WebPage, BreadcrumbList, FAQPage | `/computer-based-ielts-mock-test#page`, `/computer-based-ielts-mock-test#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/about-us` | AboutPage, BreadcrumbList | `/about-us#breadcrumb` | Passed. Same academy identity and location |
| `/contact` | ContactPage, BreadcrumbList, FAQPage | `/contact#breadcrumb` | Passed. Same academy identity and location |
| `/ielts-classes-in-kathmandu` | WebPage, BreadcrumbList, FAQPage | `/ielts-classes-in-kathmandu#page`, `/ielts-classes-in-kathmandu#breadcrumb` | Passed. Same academy identity and location |
| `/best-online-ielts-classes-nepal` | WebPage, BreadcrumbList, FAQPage | `/best-online-ielts-classes-nepal#page`, `/best-online-ielts-classes-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-visa-preparation-nepal` | WebPage, BreadcrumbList, FAQPage | `/ielts-visa-preparation-nepal#page`, `/ielts-visa-preparation-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-recorded-video-courses` | WebPage, BreadcrumbList, FAQPage | `/ielts-recorded-video-courses#page`, `/ielts-recorded-video-courses#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/real-ielts-mock-exam-practice-platform` | WebPage, BreadcrumbList, FAQPage | `/real-ielts-mock-exam-practice-platform#page`, `/real-ielts-mock-exam-practice-platform#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-practice-tests-and-questions` | WebPage, BreadcrumbList, FAQPage | `/ielts-practice-tests-and-questions#page`, `/ielts-practice-tests-and-questions#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/online-ielts-speaking-booking` | WebPage, BreadcrumbList, FAQPage | `/online-ielts-speaking-booking#page`, `/online-ielts-speaking-booking#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/how-to-prepare-for-ielts-in-nepal` | WebPage, BreadcrumbList, Article, FAQPage | `/how-to-prepare-for-ielts-in-nepal#page`, `/how-to-prepare-for-ielts-in-nepal#breadcrumb`, `/how-to-prepare-for-ielts-in-nepal#article` | Passed. Publisher and main page linked; author and dates unavailable |
| `/computer-based-ielts-vs-paper-based-ielts` | WebPage, BreadcrumbList, Article, FAQPage | `/computer-based-ielts-vs-paper-based-ielts#page`, `/computer-based-ielts-vs-paper-based-ielts#breadcrumb`, `/computer-based-ielts-vs-paper-based-ielts#article` | Passed. Publisher and main page linked; author and dates unavailable |
| `/ielts-reading-practice-test` | WebPage, BreadcrumbList, FAQPage | `/ielts-reading-practice-test#page`, `/ielts-reading-practice-test#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-listening-practice-test` | WebPage, BreadcrumbList, FAQPage | `/ielts-listening-practice-test#page`, `/ielts-listening-practice-test#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-writing-practice-evaluation` | WebPage, BreadcrumbList, FAQPage | `/ielts-writing-practice-evaluation#page`, `/ielts-writing-practice-evaluation#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-speaking-practice-mock-test` | WebPage, BreadcrumbList, FAQPage | `/ielts-speaking-practice-mock-test#page`, `/ielts-speaking-practice-mock-test#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/recently-asked-ielts-exam-questions` | WebPage, BreadcrumbList, FAQPage | `/recently-asked-ielts-exam-questions#page`, `/recently-asked-ielts-exam-questions#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/unlimited-ielts-mock-test-and-practice` | WebPage, BreadcrumbList, FAQPage | `/unlimited-ielts-mock-test-and-practice#page`, `/unlimited-ielts-mock-test-and-practice#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/individual-ielts-speaking-writing-feedback` | WebPage, BreadcrumbList, FAQPage | `/individual-ielts-speaking-writing-feedback#page`, `/individual-ielts-speaking-writing-feedback#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-classes-in-putalisadak` | WebPage, BreadcrumbList, FAQPage | `/ielts-classes-in-putalisadak#page`, `/ielts-classes-in-putalisadak#breadcrumb` | Passed. Same academy identity and location |
| `/pre-ielts-basic-english-nepal` | WebPage, BreadcrumbList, FAQPage | `/pre-ielts-basic-english-nepal#page`, `/pre-ielts-basic-english-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-band-7-plus-nepal` | WebPage, BreadcrumbList, FAQPage | `/ielts-band-7-plus-nepal#page`, `/ielts-band-7-plus-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/ielts-latest-video-classes-nepal` | WebPage, BreadcrumbList, FAQPage | `/ielts-latest-video-classes-nepal#page`, `/ielts-latest-video-classes-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |
| `/physical-online-ielts-classes-nepal` | WebPage, BreadcrumbList, FAQPage | `/physical-online-ielts-classes-nepal#page`, `/physical-online-ielts-classes-nepal#breadcrumb` | Passed. Breadcrumb positions and public URLs; existing FAQs retained where present |

## D. Social metadata

All 27 routes passed initial HTML checks. Twitter uses `summary_large_image` and the matching title, description, image and alt text. Image URLs are absolute HTTPS. Non-priority routes use the branded fallback.

| Page | Open Graph title | Open Graph description | Image | Twitter / initial HTML |
|---|---|---|---|---|
| `/` | Jawaaf IELTS &#124; Practice Like It’s The Real IELTS | Prepare for IELTS with computer-based mock tests, recorded courses, unlimited practice and personalised instructor feedback. Learn online or in Kathmandu. | `/images/social/jawaaf-ielts-home.jpg` | Passed / Passed |
| `/pricing` | IELTS Course Fees in Nepal &#124; Starting at NPR 6,500 | Compare Online Pro at NPR 6,500 and Premium Mentorship at NPR 10,000 with 90 days of preparation and unlimited mock tests. | `/images/social/ielts-course-fees.jpg` | Passed / Passed |
| `/features` | Discover the Jawaaf IELTS Learning Platform | Explore recorded lessons, computer-based IELTS practice, unlimited mock tests and personalised feedback in one learning platform. | `/images/social/ielts-platform-features.jpg` | Passed / Passed |
| `/computer-based-ielts-mock-test` | Free Computer-Based IELTS Mock Test in Nepal | Explore an exam-style IELTS interface with timed questions, highlighting and notes. Start your free demo without creating an account. | `/images/social/ielts-mock-test.jpg` | Passed / Passed |
| `/about-us` | About Us — Jawaaf IELTS Lab &#124; Jawaaf Consulting Academy Nepal | Learn about Jawaaf IELTS and Jawaaf Consulting Academy in Putalisadak, Kathmandu. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/contact` | Contact Jawaaf IELTS &#124; Putalisadak, Kathmandu (01-4547115) | Contact Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 or email myjawaafofficial@gmail.com. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-classes-in-kathmandu` | IELTS Classes in Kathmandu &#124; Two Free Trial Classes | Join Jawaaf in Putalisadak, Kathmandu for physical IELTS classes, dedicated computer lab practice and one-to-one instructor support. | `/images/social/ielts-classes-kathmandu.jpg` | Passed / Passed |
| `/best-online-ielts-classes-nepal` | Online IELTS Classes in Nepal &#124; Learn From Anywhere | Prepare at your own pace with recorded IELTS lessons, computer-based mock tests, practice materials and personalised feedback. | `/images/social/online-ielts-classes.jpg` | Passed / Passed |
| `/ielts-visa-preparation-nepal` | IELTS Visa Preparation in Nepal (Australia & UK) &#124; Jawaaf IELTS | Meet IELTS band score requirements for Australia & UK student visas, Canada and New Zealand with targeted IELTS coaching in Putalisadak, Kathmandu. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-recorded-video-courses` | Best IELTS Recorded Video Courses in Nepal &#124; Jawaaf IELTS | Watch Band 8+ IELTS recorded video courses in Nepal. Master Listening, Reading, Writing Task 1 & 2, and Speaking anytime on Jawaaf IELTS Lab. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/real-ielts-mock-exam-practice-platform` | Real IELTS Mock Exam & Practice Platform Nepal &#124; Jawaaf IELTS | Take a real IELTS mock exam on Nepal’s best IELTS practice platform with timed sections, exam questions, instant band score & analytics. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-practice-tests-and-questions` | IELTS Practice Tests & Exam Questions Online &#124; Jawaaf IELTS | Practice IELTS reading & listening tests with answers, writing task 1 samples, task 2 topics & Band 7 essay evaluation online in Nepal. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/online-ielts-speaking-booking` | Online IELTS Speaking Mock Test & Cue Cards &#124; Jawaaf IELTS | Book 1-on-1 online IELTS speaking mock tests in Nepal. Practice real IELTS speaking test questions, cue cards & get expert IELTS speaking tips in Nepal. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/how-to-prepare-for-ielts-in-nepal` | How to Prepare for IELTS in Nepal &#124; Fee, Dates & Band 7+ Guide | Complete guide to IELTS preparation in Nepal: IELTS exam fee, registration process, how to get Band 7+, and how to prepare for IELTS at home. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/computer-based-ielts-vs-paper-based-ielts` | Computer-Based IELTS vs Paper-Based IELTS Nepal &#124; Jawaaf IELTS | Compare Computer-Based vs Paper-Based IELTS in Nepal: fast results, typing vs handwriting, headphones listening & free CD-IELTS mock tests. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-reading-practice-test` | IELTS Reading Practice &#124; Jawaaf IELTS | Explore IELTS Reading practice and preparation resources at Jawaaf IELTS. | `/images/social/ielts-reading-practice.jpg` | Passed / Passed |
| `/ielts-listening-practice-test` | IELTS Listening Practice &#124; Jawaaf IELTS | Explore IELTS Listening practice and preparation resources at Jawaaf IELTS. | `/images/social/ielts-listening-practice.jpg` | Passed / Passed |
| `/ielts-writing-practice-evaluation` | IELTS Writing Practice &#124; Jawaaf IELTS | Explore IELTS Writing practice and preparation resources at Jawaaf IELTS. | `/images/social/ielts-writing-practice.jpg` | Passed / Passed |
| `/ielts-speaking-practice-mock-test` | IELTS Speaking Practice &#124; Jawaaf IELTS | Explore IELTS Speaking practice and preparation resources at Jawaaf IELTS. | `/images/social/ielts-speaking-practice.jpg` | Passed / Passed |
| `/recently-asked-ielts-exam-questions` | Recently Asked IELTS Exam Questions in Nepal &#124; Jawaaf IELTS | Practice recently asked IELTS exam questions in Nepal for Reading, Listening, Writing Task 1 & 2, and Speaking cue cards on Jawaaf IELTS Lab. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/unlimited-ielts-mock-test-and-practice` | Unlimited IELTS Mock Test & Practice Tests Nepal &#124; Jawaaf | Access unlimited computer-based IELTS mock tests and unlimited practice tests with instant band scores & answers on Jawaaf IELTS Lab Nepal. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/individual-ielts-speaking-writing-feedback` | Individual Feedback on IELTS Speaking & Writing &#124; Jawaaf | Get individual feedback on IELTS Speaking and Writing in Nepal from certified instructors. Line-by-line essay review & 1-on-1 speaking feedback. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-classes-in-putalisadak` | Best IELTS Classes in Putalisadak Kathmandu &#124; Jawaaf IELTS | Join top IELTS classes in Putalisadak, Kathmandu near New Plaza. Computer-based IELTS lab, recorded video classes & individual feedback. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/pre-ielts-basic-english-nepal` | Pre-IELTS Basic English Course Nepal &#124; Start IELTS from Scratch | Learn basic English grammar, vocabulary, and speaking from scratch before IELTS preparation. Pre-IELTS foundation course in Nepal by Jawaaf IELTS Lab for Band 7+ aspirants. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-band-7-plus-nepal` | IELTS Band 7+ Preparation Nepal &#124; Target 7.5 Score | Achieve IELTS Band 7+ in Nepal with focused preparation, unlimited mock tests, one-to-one feedback, and Band 8+ video classes by Jawaaf IELTS Lab. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/ielts-latest-video-classes-nepal` | Latest IELTS Video Classes Nepal &#124; Recorded Band 8+ Courses | Watch the latest IELTS recorded video classes in Nepal. Band 8+ strategy videos for Listening, Reading, Writing Task 1 & 2, and Speaking by Jawaaf IELTS Lab. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |
| `/physical-online-ielts-classes-nepal` | Physical & Online IELTS Classes Nepal &#124; Putalisadak Kathmandu | Join physical IELTS classes at Putalisadak, Kathmandu or study online 24/7. Hybrid IELTS preparation with computer-based mock tests, recorded videos, and one-to-one feedback. | `/images/social/jawaaf-ielts-brand.jpg` | Passed / Passed |

## E. Generated social previews

Each image is 1200 × 630 JPEG. All eleven were visually reviewed in a contact sheet for legibility, cropping and branding. Every composition uses `/images/home/jawaaf-logo-pdf.png` and canvas-drawn brand elements. Additional sources are listed below.

| Image | Dimensions | Bytes | Additional source | Landing page | Review |
|---|---|---:|---|---|---|
| [jawaaf-ielts-home.jpg](../frontend/public/images/social/jawaaf-ielts-home.jpg) | 1200 × 630 | 95,859 | `/image/pricing/hero-classroom.jpg` | `/` | Reviewed |
| [ielts-mock-test.jpg](../frontend/public/images/social/ielts-mock-test.jpg) | 1200 × 630 | 70,103 | `/images/why-jawaaf/ielts-exam-interface.png` | `/computer-based-ielts-mock-test` | Reviewed |
| [ielts-course-fees.jpg](../frontend/public/images/social/ielts-course-fees.jpg) | 1200 × 630 | 57,666 | `Canvas typography and graphics` | `/pricing` | Reviewed |
| [ielts-platform-features.jpg](../frontend/public/images/social/ielts-platform-features.jpg) | 1200 × 630 | 77,257 | `/images/why-jawaaf/ielts-recorded-courses.png` | `/features` | Reviewed |
| [ielts-classes-kathmandu.jpg](../frontend/public/images/social/ielts-classes-kathmandu.jpg) | 1200 × 630 | 94,229 | `/image/pricing/hero-classroom.jpg` | `/ielts-classes-in-kathmandu` | Reviewed |
| [online-ielts-classes.jpg](../frontend/public/images/social/online-ielts-classes.jpg) | 1200 × 630 | 73,583 | `/images/why-jawaaf/ielts-recorded-courses.png` | `/best-online-ielts-classes-nepal` | Reviewed |
| [ielts-reading-practice.jpg](../frontend/public/images/social/ielts-reading-practice.jpg) | 1200 × 630 | 61,354 | `Canvas typography and graphics` | `/ielts-reading-practice-test` | Reviewed |
| [ielts-listening-practice.jpg](../frontend/public/images/social/ielts-listening-practice.jpg) | 1200 × 630 | 61,594 | `Canvas typography and graphics` | `/ielts-listening-practice-test` | Reviewed |
| [ielts-writing-practice.jpg](../frontend/public/images/social/ielts-writing-practice.jpg) | 1200 × 630 | 60,644 | `Canvas typography and graphics` | `/ielts-writing-practice-evaluation` | Reviewed |
| [ielts-speaking-practice.jpg](../frontend/public/images/social/ielts-speaking-practice.jpg) | 1200 × 630 | 62,130 | `Canvas typography and graphics` | `/ielts-speaking-practice-mock-test` | Reviewed |
| [jawaaf-ielts-brand.jpg](../frontend/public/images/social/jawaaf-ielts-brand.jpg) | 1200 × 630 | 54,601 | `Canvas typography and graphics` | `Other public pages` | Reviewed |

## F. Image SEO

The 27 prerendered public pages contained 20 image elements and 15 distinct sources. All had alt attributes, including four decorative instances with empty alt. The audit also inspected interactive pricing preview sources and homepage story image definitions. Added intrinsic dimensions to six story variants, the certificate lightbox and IDP logo, and the mascot and office/temple images on public pages. Existing informative descriptions and decorative empty alt values were retained. No existing asset filenames changed. Runtime-only and externally supplied images may still need dimensions when their intrinsic sizes become available.

## G. Regression results

| Check | Result |
|---|---|
| Production build | Passed |
| TypeScript | Passed |
| ESLint | Passed |
| JSON-LD parsing and relationship checks | Passed |
| Initial HTML and social image dimensions | Passed |
| Browser navigation and social image HTTP MIME | Passed |
| Desktop and mobile viewport overflow checks | Passed |
| Free mock without login | Passed, reached listening instructions |
| Authenticated student session | Untested, no authenticated session supplied |
| External rich-result validators | Untested |

Browser checks ran against local production preview. Public route navigation and back/forward were exercised. Tests checked widths from 320 to 1440 px for technical SEO and up to 1920 px for public linking.

## H. Deployment impact

The 11 JPEGs add 769,020 bytes of static assets. No new dependencies or environment variables are required for normal builds. The existing build still runs Vite and prerendering. JPEGs are committed as static assets and are not loaded by normal page rendering. Regeneration requires local Chrome or Chromium, optionally set `CHROME_BIN`, and `npm --prefix frontend run assets:social`. Run `npm --prefix frontend run test:seo` after building. Regenerate previews when pricing changes and verify the manifest. Hosting must serve JPEGs publicly as image/jpeg and retain the existing prerender rewrites.

## I. Post-deployment validation

No production deployment or public validator submission was performed.

1. Open [Google Rich Results Test](https://search.google.com/test/rich-results), test the public homepage, pricing and mock landing URLs, and inspect detected eligible types.
2. Open [Schema.org Validator](https://validator.schema.org/), test pricing and an article URL, and check the shared organization and course references.
3. Use [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) on pricing and homepage, then select Scrape Again and inspect images.
4. Use [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) for each priority URL and check title, image and cache.
5. Paste the public URL into a WhatsApp chat draft and inspect the preview before sending.
6. In Google Search Console URL Inspection, inspect each priority URL, run Test Live URL, verify the rendered HTML and request indexing where appropriate.

## J. Final review

Removed stale static social tags and duplicate organization markup. Preserved existing FAQ content and canonical URLs. No private video URLs, student data, invented review ratings or publication dates were added. Existing unrelated working-tree changes remain untouched. No push or deployment was performed.

References [EducationalOrganization](https://schema.org/EducationalOrganization), [LocalBusiness](https://schema.org/LocalBusiness), [Course](https://schema.org/Course), [CourseInstance](https://schema.org/CourseInstance), [Google structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), [Google video guidance](https://developers.google.com/search/docs/appearance/structured-data/video).
