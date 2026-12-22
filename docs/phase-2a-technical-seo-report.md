# Phase 2A technical SEO report

## Summary and root cause

The repository already generated route HTML for Home, Pricing, the mock landing and About. Features, Contact and the educational guides used a separately maintained fallback template. The source index also contained legacy homepage content and an outdated FAQ schema. The build now renders the actual public page components, using the same metadata and content as the browser. Private Vercel rewrites use an empty application shell.

A read-only production request on 22 December 2026 returned HTTP 200 for Pricing, the sitemap and robots.txt. Googlebot and a Mozilla user agent received byte-identical pricing HTML with the current title and H1. This does not establish what Google has indexed. The older indexed title is consistent with an older crawl; Search Console indexing history was not independently accessible. No user-agent-specific rendering was introduced.

## Rendering and routing

The explicit allowlist in `frontend/scripts/public-seo-routes.mjs` renders 27 public marketing pages at build time with Vite SSR and React. The generator extracts each page's own metadata and structured data and links its compiled CSS. The browser replaces the initial root with the existing React application. Managed initial head tags are removed before React takes ownership. No hydration is used.

The demo, login and register entry points have lightweight shells using their existing indexing policy. No exam state, student data or protected course material is rendered. Other application routes remain client-rendered behind existing access controls. Vercel retains its existing private route and API rewrites, with private rewrites now targeting the empty shell. Clean URLs remain enabled. Unknown paths retain the existing 404 handling.

## Before and after

Titles and descriptions below come from the baseline and final production build, not from Google's index. All rows have one canonical, one description and one H1 in the final initial HTML. Initial content is the actual public component after this change. The demo entry is deliberately excluded from the content matrix because it starts the examination application.

| URL | Previous title | Updated title | Updated meta description | Canonical | Previous initial content | Validation |
|---|---|---|---|---|---|---|
| / | IELTS Preparation in Nepal &#124; Online & Physical Classes – Jawaaf | IELTS Preparation in Nepal &#124; Online & Physical Classes – Jawaaf | Prepare for IELTS in Nepal with recorded courses, computer-based mock tests, personal feedback and physical classes in Putalisadak, Kathmandu. | https://jawaafielts.com/ | React component | Passed |
| /pricing | IELTS Course Fee in Nepal &#124; Online & Physical Classes – Jawaaf | IELTS Course Fee in Nepal &#124; Online & Physical Classes – Jawaaf | Compare IELTS course fees in Nepal. Study online for NPR 6,500 or join physical classes in Kathmandu for NPR 10,000 with 90 days of preparation. | https://jawaafielts.com/pricing | React component | Passed |
| /features | Features — Jawaaf IELTS Lab &#124; Online IELTS Prep in Nepal | IELTS Preparation Platform in Nepal &#124; Jawaaf IELTS Features | Explore Jawaaf IELTS Lab: computer-based IELTS mock tests, listening audio practice, academic reading, writing evaluation & recorded video classes. | https://jawaafielts.com/features | Fallback template | Passed |
| /computer-based-ielts-mock-test | Free Computer-Based IELTS Mock Test in Nepal &#124; Jawaaf IELTS | Free Computer-Based IELTS Mock Test in Nepal &#124; Jawaaf IELTS | Try the free computer-based IELTS demo at Jawaaf IELTS in Nepal. Explore exam-style practice, test tools and preparation options. | https://jawaafielts.com/computer-based-ielts-mock-test | React component | Passed |
| /about-us | About Us — Jawaaf IELTS Lab &#124; Jawaaf Consulting Academy Nepal | About Us — Jawaaf IELTS Lab &#124; Jawaaf Consulting Academy Nepal | Learn about Jawaaf IELTS Lab, its computer-based IELTS practice, Writing feedback options, free demo, and Jawaaf Consulting Academy in Putalisadak, Kathmandu. | https://jawaafielts.com/about-us | React component | Passed |
| /contact | Contact Jawaaf IELTS &#124; Putalisadak, Kathmandu (01-4547115) | Contact Jawaaf IELTS &#124; Putalisadak, Kathmandu (01-4547115) | Contact Jawaaf Consulting Academy at New Plaza, Putalisadak, Kathmandu. Call 01-4547115 or email myjawaafofficial@gmail.com for IELTS mock tests. | https://jawaafielts.com/contact | Fallback template | Passed |
| /ielts-classes-in-kathmandu | Best IELTS Classes in Kathmandu & Putalisadak &#124; Jawaaf IELTS | IELTS Classes in Kathmandu &#124; Fees & Free Trial – Jawaaf | Join IELTS classes in Putalisadak, Kathmandu for NPR 10,000 with computer lab access, unlimited mock tests, personal feedback and two free trial classes. | https://jawaafielts.com/ielts-classes-in-kathmandu | Fallback template | Passed |
| /best-online-ielts-classes-nepal | Best Online IELTS Classes in Nepal &#124; Jawaaf IELTS Lab | Best Online IELTS Classes in Nepal &#124; Jawaaf IELTS Lab | Study on Nepal’s best online IELTS classes platform. Access Band 8+ video classes, full CD-IELTS mock tests & expert writing evaluation from home. | https://jawaafielts.com/best-online-ielts-classes-nepal | Fallback template | Passed |
| /ielts-visa-preparation-nepal | IELTS Visa Preparation in Nepal (Australia & UK) &#124; Jawaaf IELTS | IELTS Visa Preparation in Nepal (Australia & UK) &#124; Jawaaf IELTS | Meet IELTS band score requirements for Australia & UK student visas, Canada and New Zealand with targeted IELTS coaching in Putalisadak, Kathmandu. | https://jawaafielts.com/ielts-visa-preparation-nepal | Fallback template | Passed |
| /ielts-recorded-video-courses | Best IELTS Recorded Video Courses in Nepal &#124; Jawaaf IELTS | Best IELTS Recorded Video Courses in Nepal &#124; Jawaaf IELTS | Watch Band 8+ IELTS recorded video courses in Nepal. Master Listening, Reading, Writing Task 1 & 2, and Speaking anytime on Jawaaf IELTS Lab. | https://jawaafielts.com/ielts-recorded-video-courses | Fallback template | Passed |
| /real-ielts-mock-exam-practice-platform | Real IELTS Mock Exam & Practice Platform Nepal &#124; Jawaaf IELTS | Real IELTS Mock Exam & Practice Platform Nepal &#124; Jawaaf IELTS | Take a real IELTS mock exam on Nepal’s best IELTS practice platform with timed sections, exam questions, instant band score & analytics. | https://jawaafielts.com/real-ielts-mock-exam-practice-platform | Fallback template | Passed |
| /ielts-practice-tests-and-questions | IELTS Practice Tests & Exam Questions Online &#124; Jawaaf IELTS | IELTS Practice Tests & Exam Questions Online &#124; Jawaaf IELTS | Practice IELTS reading & listening tests with answers, writing task 1 samples, task 2 topics & Band 7 essay evaluation online in Nepal. | https://jawaafielts.com/ielts-practice-tests-and-questions | Fallback template | Passed |
| /online-ielts-speaking-booking | Online IELTS Speaking Mock Test & Cue Cards &#124; Jawaaf IELTS | Online IELTS Speaking Mock Test & Cue Cards &#124; Jawaaf IELTS | Book 1-on-1 online IELTS speaking mock tests in Nepal. Practice real IELTS speaking test questions, cue cards & get expert IELTS speaking tips in Nepal. | https://jawaafielts.com/online-ielts-speaking-booking | Fallback template | Passed |
| /how-to-prepare-for-ielts-in-nepal | How to Prepare for IELTS in Nepal &#124; Fee, Dates & Band 7+ Guide | How to Prepare for IELTS in Nepal &#124; Fee, Dates & Band 7+ Guide | Complete guide to IELTS preparation in Nepal: IELTS exam fee, registration process, how to get Band 7+, and how to prepare for IELTS at home. | https://jawaafielts.com/how-to-prepare-for-ielts-in-nepal | Fallback template | Passed |
| /computer-based-ielts-vs-paper-based-ielts | Computer-Based IELTS vs Paper-Based IELTS Nepal &#124; Jawaaf IELTS | Computer-Based IELTS vs Paper-Based IELTS Nepal &#124; Jawaaf IELTS | Compare Computer-Based vs Paper-Based IELTS in Nepal: fast results, typing vs handwriting, headphones listening & free CD-IELTS mock tests. | https://jawaafielts.com/computer-based-ielts-vs-paper-based-ielts | Fallback template | Passed |
| /ielts-reading-practice-test | IELTS Reading Practice Test & Answers &#124; Reading Tips Nepal | IELTS Reading Practice Test & Answers &#124; Reading Tips Nepal | Practice IELTS reading mock tests online with answers and instant band scores. Master True/False/Not Given, Matching Headings & reading tips in Nepal. | https://jawaafielts.com/ielts-reading-practice-test | Fallback template | Passed |
| /ielts-listening-practice-test | IELTS Listening Practice Test With Audio & Answers &#124; Nepal | IELTS Listening Practice Test With Audio & Answers &#124; Nepal | Take IELTS listening practice tests and mock exams online with continuous audio & answers. Boost focus with IELTS listening tips on Jawaaf IELTS. | https://jawaafielts.com/ielts-listening-practice-test | Fallback template | Passed |
| /ielts-writing-practice-evaluation | IELTS Writing Practice, Samples & Essay Evaluation &#124; Nepal | IELTS Writing Practice, Samples & Essay Evaluation &#124; Nepal | Practice IELTS Writing Task 1 samples and Task 2 essay topics with expert IELTS essay evaluation and Band 7+ writing samples on Jawaaf IELTS in Nepal. | https://jawaafielts.com/ielts-writing-practice-evaluation | Fallback template | Passed |
| /ielts-speaking-practice-mock-test | IELTS Speaking Practice, Cue Cards & Mock Test &#124; Tips Nepal | IELTS Speaking Practice, Cue Cards & Mock Test &#124; Tips Nepal | Practice IELTS speaking online with real test questions, cue cards, 1-on-1 live speaking mock tests & expert speaking tips on Jawaaf IELTS Nepal. | https://jawaafielts.com/ielts-speaking-practice-mock-test | Fallback template | Passed |
| /recently-asked-ielts-exam-questions | Recently Asked IELTS Exam Questions in Nepal &#124; Jawaaf IELTS | Recently Asked IELTS Exam Questions in Nepal &#124; Jawaaf IELTS | Practice recently asked IELTS exam questions in Nepal for Reading, Listening, Writing Task 1 & 2, and Speaking cue cards on Jawaaf IELTS Lab. | https://jawaafielts.com/recently-asked-ielts-exam-questions | Fallback template | Passed |
| /unlimited-ielts-mock-test-and-practice | Unlimited IELTS Mock Test & Practice Tests Nepal &#124; Jawaaf | Unlimited IELTS Mock Test & Practice Tests Nepal &#124; Jawaaf | Access unlimited computer-based IELTS mock tests and unlimited practice tests with instant band scores & answers on Jawaaf IELTS Lab Nepal. | https://jawaafielts.com/unlimited-ielts-mock-test-and-practice | Fallback template | Passed |
| /individual-ielts-speaking-writing-feedback | Individual Feedback on IELTS Speaking & Writing &#124; Jawaaf | Individual Feedback on IELTS Speaking & Writing &#124; Jawaaf | Get individual feedback on IELTS Speaking and Writing in Nepal from certified instructors. Line-by-line essay review & 1-on-1 speaking feedback. | https://jawaafielts.com/individual-ielts-speaking-writing-feedback | Fallback template | Passed |
| /ielts-classes-in-putalisadak | Best IELTS Classes in Putalisadak Kathmandu &#124; Jawaaf IELTS | Best IELTS Classes in Putalisadak Kathmandu &#124; Jawaaf IELTS | Join top IELTS classes in Putalisadak, Kathmandu near New Plaza. Computer-based IELTS lab, recorded video classes & individual feedback. | https://jawaafielts.com/ielts-classes-in-putalisadak | Fallback template | Passed |
| /pre-ielts-basic-english-nepal | Pre-IELTS Basic English Course Nepal &#124; Start IELTS from Scratch | Pre-IELTS Basic English Course Nepal &#124; Start IELTS from Scratch | Learn basic English grammar, vocabulary, and speaking from scratch before IELTS preparation. Pre-IELTS foundation course in Nepal by Jawaaf IELTS Lab for Band 7+ aspirants. | https://jawaafielts.com/pre-ielts-basic-english-nepal | Fallback template | Passed |
| /ielts-band-7-plus-nepal | IELTS Band 7+ Preparation Nepal &#124; Target 7.5 Score | IELTS Band 7+ Preparation Nepal &#124; Target 7.5 Score | Achieve IELTS Band 7+ in Nepal with focused preparation, unlimited mock tests, one-to-one feedback, and Band 8+ video classes by Jawaaf IELTS Lab. | https://jawaafielts.com/ielts-band-7-plus-nepal | Fallback template | Passed |
| /ielts-latest-video-classes-nepal | Latest IELTS Video Classes Nepal &#124; Recorded Band 8+ Courses | Latest IELTS Video Classes Nepal &#124; Recorded Band 8+ Courses | Watch the latest IELTS recorded video classes in Nepal. Band 8+ strategy videos for Listening, Reading, Writing Task 1 & 2, and Speaking by Jawaaf IELTS Lab. | https://jawaafielts.com/ielts-latest-video-classes-nepal | Fallback template | Passed |
| /physical-online-ielts-classes-nepal | Physical & Online IELTS Classes Nepal &#124; Putalisadak Kathmandu | Physical & Online IELTS Classes Nepal &#124; Putalisadak Kathmandu | Join physical IELTS classes at Putalisadak, Kathmandu or study online 24/7. Hybrid IELTS preparation with computer-based mock tests, recorded videos, and one-to-one feedback. | https://jawaafielts.com/physical-online-ielts-classes-nepal | Fallback template | Passed |

## Sitemap and robots

The baseline build, live sitemap and final build each contain 28 unique URLs. No URLs were added or removed. The existing indexable /demo-exam entry is retained pending a future indexing strategy review. Login and register remain excluded. XML was parsed successfully; public page canonicals match their sitemap URLs. No lastmod is emitted because reliable per-page modification dates are unavailable.

Robots rules are unchanged. The live response matched the repository file exactly.

```text
User-agent: OAI-SearchBot
Allow: /
Disallow: /api/

User-agent: *
Allow: /
Disallow: /api/

Sitemap: https://jawaafielts.com/sitemap.xml
```

## Validation

| Test | Expected | Actual | Result |
|---|---|---|---|
| Production build | Build and generate static pages | 27 public pages, 28 sitemap URLs | Passed |
| TypeScript / ESLint | No errors or warnings | Both clean | Passed |
| SEO build checks | Titles, canonicals, H1, links, schemas, sitemap, private route configuration | All checks passed | Passed |
| Local frontend / backend tests | Existing tests pass | 27 / 27 and 16 / 16 | Passed |
| Local Chrome public route matrix | HTTP 200 and matching initial/rendered metadata | 27 raw routes; 13 priority routes rendered | Passed |
| Responsive matrix | No horizontal overflow at 320, 375, 390, 430, 768, 1280, 1440 px | No overflow on 13 priority routes | Passed |
| Navigation and browser history | Canonicals update on navigation and back/forward | Correct; no captured runtime or hydration errors | Passed |
| Pricing and public interactions | Plan controls, preview dialog, FAQ, mobile menu | Existing public browser regression passed | Passed |
| Anonymous demo | Direct CTA reaches exam instructions without login | Instructions displayed locally | Passed |
| Authenticated dashboards, private courses and real submissions | Preserve access and functionality | Route/rewrite checks passed; no authorized test accounts used | Browser untested |
| Production pricing, sitemap, robots | Public responses accessible | HTTP 200; pricing Googlebot and browser responses identical | Passed |
| Google indexing | Confirm in Search Console | No Search Console access | Untested |

Browser checks cover route rendering and responsive overflow. Full pixel-by-pixel comparison, long-running video playback, and every Ask Hooty collision state were not independently verified. Existing visual components and interaction logic were retained.

## Deployment impact

No new dependencies, environment variables, database changes or output directory changes. The existing build command remains `npm --prefix frontend run build`. Vite emits a build manifest for stylesheet lookup. Vercel serves clean public HTML files and rewrites private routes to the app shell. Test direct URLs and private deep links on a preview deployment before production.

A single baseline build took 2.77 seconds and the final build 2.95 seconds. HTML output grew from 648,294 to 1,526,196 bytes. JS/CSS output grew from 4,379,753 to 4,380,552 bytes. Total uncompressed dist size grew from 209,821,181 to 210,729,513 bytes. These are local measurements and may vary across builds.

## Files changed in this task

- `frontend/index.html` removes the legacy fallback body and stale FAQ schema.
- `frontend/vite.config.js` enables the build manifest and serves the generated sitemap in development.
- `frontend/scripts/public-seo-routes.mjs` defines the explicit public allowlist and sitemap generation.
- `frontend/scripts/prerender-seo.mjs` renders the actual public components and creates application shells.
- `frontend/scripts/verify-seo.mjs` validates generated output across the allowlist.
- `frontend/public/sitemap.xml` was removed as a stale duplicate of the generated sitemap.
- `frontend/src/pages/FeaturesPage.jsx`, `frontend/src/components/mockLanding/content.js`, `frontend/src/components/pricing/pricingData.js`, `frontend/src/data/seoGuidesData.js` update selected metadata.
- `frontend/src/data/appEntrySeo.js` and `frontend/src/components/AppEntryMetadata.tsx` share entry-point metadata between build and navigation.
- `frontend/src/app/App.tsx` mounts entry metadata; `frontend/src/main.tsx` releases initial head tags to React.
- `vercel.json` points private rewrites to the app shell and marks the shell noindex.
- `frontend/tests/browserTechnicalSeo.mjs` exercises the production preview route and viewport matrix.
- `docs/phase-2a-technical-seo-report.md` records these results.

Existing unrelated working-tree changes were preserved. Nothing was pushed or deployed.

## After deployment

Inspect these URLs in Google Search Console using the live test, check the selected canonical, and compare indexed and live HTML. Submit the existing sitemap if needed. No indexing requests or Search Console settings were changed.

- https://jawaafielts.com/
- https://jawaafielts.com/pricing
- https://jawaafielts.com/computer-based-ielts-mock-test
- https://jawaafielts.com/features
- https://jawaafielts.com/ielts-classes-in-kathmandu

## Remaining work

- Phase 2B — Review structured data accuracy, social previews and images.
- Phase 2C — Measure Core Web Vitals, video delivery and performance on real devices.
- Phase 3 — Review overlapping educational pages and the indexing policy for demo and account entry points before consolidating anything.
