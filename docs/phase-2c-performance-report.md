# Phase 2C performance report

## A. Summary

The baseline showed PDF.js and broad manual vendor chunks in the static entry graph, a 1.7 MB Hooty PNG, missing assembly-layer requests, large public illustrations, and a render-blocking Google Fonts CSS import. Route-level lazy loading already existed. Removed the manual chunk grouping so the PDF renderer remains in the course route, generated public WebP variants, stopped requesting unavailable Hooty layers, moved the font stylesheet to early nonblocking discovery, and delayed the decorative hero video until after the poster can paint. The hero still autoplays muted and loops when appropriate, and pauses in hidden tabs. Examination audio, authorization, payments and private media delivery were untouched.

## B. Changed files

| File | Purpose |
|---|---|
| frontend/vite.config.js | Automatic chunk splitting and build-time Hooty layer availability |
| frontend/src/vite-env.d.ts | Type for build-time flag |
| frontend/src/components/hooty/HootyAssistant.tsx | Use optimized artwork and skip missing layers |
| frontend/src/components/hooty/HootyPanel.tsx | Reuse optimized artwork |
| frontend/src/components/homepage/CinematicHero.tsx | Schedule decorative playback and cache resize measurements |
| frontend/src/components/homepage/HomepageSections.tsx | Use WebP story artwork |
| frontend/src/components/homepage/experience/StudyPlanner.tsx, FinalConversion.tsx | Use smaller artwork |
| frontend/src/pages/AboutPage.tsx, ContactPage.tsx, FeaturesPage.jsx | Use optimized public mascot |
| frontend/src/pages/ComputerBasedMockPage.tsx | Use optimized final mascot |
| frontend/src/components/pricing/pricingFaqSection.css | Use smaller FAQ background |
| frontend/src/styles/index.css, frontend/index.html | Discover font stylesheet without CSS import chain |
| vercel.json | Immutable caching for generated hashed /assets/ only |
| frontend/scripts/optimize-public-images.mjs | Reproducible Chrome canvas conversion |
| frontend/scripts/performance-audit.mjs | Local CDP cold/warm measurement |
| frontend/public image WebP copies | Derived public artwork listed below |
| docs/performance/phase-2c-*.json, this report | Measurement records and findings |

## C. JavaScript

The baseline static entry dependency graph contained 1,460,409 uncompressed JS bytes. The updated entry graph contains 588,204 bytes, a reduction of 872,205 bytes (59.7%). These are file sizes, not network transfer. Including the route graph, homepage changed from 1,542,673 to 675,895 bytes, pricing from 1,516,541 to 649,976, and mock landing from 1,534,123 to 664,748. PDF.js was previously in the shared graph through a manually grouped chunk. Automatic splitting keeps it in CoursesPage. Existing dynamic route imports remain. No dependency was removed or added. The entry still includes auth and Hooty infrastructure.

## D. Public images

Originals remain available. Sizes below are actual file bytes. Conversion used quality 0.94, preserving transparency where present. Story images are capped at 1600 px, mascot variants at 640–900 px.

| Original | WebP | Original bytes | WebP bytes |
|---|---|---:|---:|
| images/mascot/hooty-chatbot.png | images/mascot/hooty-chatbot-640.webp | 1,799,603 | 94,288 |
| images/feedback/writing-feedback-overall-mascot-natural.png | images/feedback/writing-feedback-overall-mascot-900.webp | 1,643,201 | 117,774 |
| images/study_plan/hooty-04-ready.png | images/study_plan/hooty-04-ready-800.webp | 1,791,969 | 149,140 |
| image/pricing/faq-mountain-bg.png | image/pricing/faq-mountain-bg.webp | 873,089 | 30,770 |
| images/why-jawaaf/ielts-band-7.png | images/why-jawaaf/ielts-band-7.webp | 1,927,025 | 194,354 |
| images/why-jawaaf/ielts-computer-lab.png | images/why-jawaaf/ielts-computer-lab.webp | 2,217,079 | 202,738 |
| images/why-jawaaf/ielts-exam-interface.png | images/why-jawaaf/ielts-exam-interface.webp | 888,502 | 141,088 |
| images/why-jawaaf/ielts-expert-feedback.png | images/why-jawaaf/ielts-expert-feedback.webp | 1,974,271 | 216,674 |
| images/why-jawaaf/ielts-recorded-courses.png | images/why-jawaaf/ielts-recorded-courses.webp | 1,555,350 | 181,262 |
| images/why-jawaaf/jawaaf-free-trial.png | images/why-jawaaf/jawaaf-free-trial.webp | 2,404,423 | 298,344 |

## E. Video

The local hero MP4 is 3,777,963 bytes, 1280×720, 19.459 seconds, approximately 1.55 Mbps including container overhead. A temporary 960×540 AVFoundation conversion was 9.5 MB, so it was discarded. The original poster and video are retained. Public instructor videos remain interaction-driven with preload none; protected course playback and exam audio are unchanged. Public instructor playback can depend on the existing external provider. No private media was downloaded or migrated.

## F. Bandwidth and caching

Vercel serves HTML, JS, CSS, public images, local hero video and local fonts. External font services, Supabase and instructor video providers may serve their own traffic directly. Proxy/API traffic depends on deployment configuration. The new immutable header applies only to Vite-generated hashed assets under /assets/. HTML, unversioned images, API and private media are excluded. CDN hits can still incur provider transfer charges. No Vercel billing data was available.

The estimates below use the mean cold local transfer for homepage, pricing and mock landing, assuming an equal mix of visits and no additional interaction. They include only observable resource timing bytes. They exclude unobservable cross-origin bytes and unobserved streaming segments and are not invoices.

| Mode | Route | Cache | LCP ms before → after | FCP ms | CLS | JS bytes | CSS bytes | Image bytes | Total bytes | Requests | TBT diagnostic ms |
|---|---|---|---|---|---|---|---|---|---|---|---|
| mobile | / | cold | 5,088 → 3,612 | 2,224 → 1,464 | 0.005 → 0.005 | 468,593 → 211,872 | 65,953 → 61,778 | 153,639 → 373,224 | 773,263 → 732,022 | 34 → 38 | 53 → 48 |
| mobile | / | warm | 1,108 → 1,280 | 584 → 548 | 0 → 0.003 | 3,900 → 6,300 | 1,800 → 1,500 | 644,865 → 1,200 | 653,426 → 11,861 | 41 → 40 | 0 → 2 |
| mobile | /pricing | cold | 7,000 → 4,168 | 2,076 → 1,668 | 0.003 → 0.003 | 459,862 → 202,602 | 68,258 → 64,080 | 1,650,697 → 878,523 | 2,220,722 → 1,187,176 | 40 → 41 | 0 → 0 |
| mobile | /pricing | warm | 1,092 → 1,244 | 576 → 540 | 0 → 0 | 3,900 → 5,700 | 1,500 → 1,200 | 393,781 → 3,900 | 400,081 → 11,700 | 46 → 43 | 7 → 5 |
| mobile | /computer-based-ielts-mock-test | cold | 4,376 → 3,132 | 3,008 → 948 | 0.076 → 0.093 | 501,407 → 244,901 | 64,632 → 60,457 | 1,831,166 → 97,998 | 2,445,770 → 451,998 | 37 → 37 | 17 → 15 |
| mobile | /computer-based-ielts-mock-test | warm | 1,944 → 1,664 | 564 → 412 | 0.072 → 0.073 | 5,400 → 7,800 | 1,500 → 1,200 | 28,453 → 600 | 36,253 → 10,500 | 39 → 39 | 0 → 0 |
| mobile | /features | cold | 19,300 → 1,932 | 2,176 → 1,112 | 0.016 → 0.001 | 458,543 → 208,479 | 56,536 → 52,361 | 3,474,667 → 216,072 | 4,033,636 → 520,871 | 30 → 41 | 0 → 0 |
| mobile | /features | warm | 956 → 1,412 | 556 → 424 | 0 → 0 | 3,600 → 9,300 | 900 → 600 | 28,753 → 900 | 34,153 → 11,700 | 32 → 43 | 0 → 0 |
| mobile | /ielts-classes-in-kathmandu | cold | 4,144 → 2,776 | 1,928 → 876 | 0.022 → 0.022 | 472,788 → 215,054 | 56,536 → 52,361 | 31,263 → 97,998 | 598,427 → 403,320 | 29 → 28 | 0 → 0 |
| mobile | /ielts-classes-in-kathmandu | warm | 924 → 1,044 | 552 → 392 | 0 → 0 | 3,900 → 5,700 | 900 → 600 | 1,213,871 → 600 | 1,219,571 → 7,800 | 33 → 31 | 0 → 0 |
| mobile | /best-online-ielts-classes-nepal | cold | 4,168 → 2,796 | 1,916 → 864 | 0.071 → 0.072 | 472,788 → 215,054 | 56,536 → 52,361 | 31,221 → 97,998 | 598,327 → 403,264 | 29 → 28 | 0 → 0 |
| mobile | /best-online-ielts-classes-nepal | warm | 944 → 1,052 | 548 → 400 | 0 → 0 | 3,900 → 5,700 | 900 → 600 | 1,213,871 → 600 | 1,219,571 → 7,800 | 33 → 31 | 0 → 0 |
| mobile | /demo-exam | cold | 5,564 → 1,480 | 2,876 → 1,480 | 0 → 0 | 494,150 → 239,510 | 48,949 → 44,774 | 3,410 → 3,410 | 685,985 → 292,948 | 22 → 31 | 0 → 0 |
| mobile | /demo-exam | warm | 2,320 → 2,556 | 568 → 376 | 0 → 0 | 4,200 → 7,500 | 600 → 300 | 300 → 300 | 139,994 → 142,994 | 24 → 32 | 0 → 0 |
| desktop | / | cold | 1,408 → 1,600 | 492 → 640 | 0.001 → 0.001 | 468,593 → 211,872 | 65,953 → 61,778 | 4,959,848 → 514,612 | 5,579,472 → 873,410 | 39 → 39 | 0 → 48 |
| desktop | / | warm | 940 → 1,200 | 48 → 48 | 0.001 → 0.001 | 3,900 → 6,300 | 1,800 → 1,500 | 3,600 → 1,500 | 3,790,424 → 3,790,424 | 42 → 41 | 0 → 0 |
| desktop | /pricing | cold | 672 → 816 | 340 → 672 | 0.0 → 0 | 459,862 → 202,602 | 68,258 → 64,080 | 3,775,835 → 878,523 | 4,345,860 → 1,187,176 | 43 → 41 | 0 → 0 |
| desktop | /pricing | warm | 116 → 376 | 84 → 48 | 0 → 0.0 | 3,900 → 5,700 | 1,500 → 1,200 | 6,000 → 3,900 | 12,300 → 11,700 | 45 → 42 | 0 → 0 |
| desktop | /computer-based-ielts-mock-test | cold | 1,364 → 1,264 | 212 → 48 | 0.066 → 0.066 | 501,407 → 244,901 | 64,632 → 60,457 | 2,152,991 → 97,998 | 2,767,595 → 451,998 | 38 → 37 | 0 → 0 |
| desktop | /computer-based-ielts-mock-test | warm | 932 → 1,188 | 44 → 36 | 0.047 → 0.066 | 5,400 → 7,800 | 1,500 → 1,200 | 2,700 → 600 | 10,500 → 10,500 | 40 → 40 | 0 → 0 |

## G. Measurement method and limits

Local Vite production preview, Chrome headless, one cold and one warm navigation per route, 3.5 seconds after load. Mobile emulates 390×844, CPU 4× slowdown, 150 ms latency and 200,000 bytes/s download. Desktop 1440×900 has no throttling. Browser audits overlapped other local regression runs, so timings are noisy. The first baseline homepage was also sampled twice separately. The raw JSON includes largest assets, blocking resources, long-task time and per-type bytes. TransferSize can be zero for cross-origin resources without Timing-Allow-Origin, cache hits and in-progress video streams. Browser cache is distinct from CDN cache.

No Lighthouse installation or field telemetry was available. Scores, real-user INP, production CWV and billing remain unverified. TBT diagnostic is the sum of observed long-task time above 50 ms and is not INP. CLS here sums observed shifts over the measurement window.


Before mobile equal-mix cold transfer estimate 100 visits ≈ 0.18 GB, 1,000 visits ≈ 1.81 GB, 10,000 visits ≈ 18.13 GB.

After mobile equal-mix cold transfer estimate 100 visits ≈ 0.08 GB, 1,000 visits ≈ 0.79 GB, 10,000 visits ≈ 7.90 GB.

## H. Visual review

Original artwork and hero composition were retained. Generated WebP images were checked for dimensions and file sizes. Full screenshot comparison and physical iPhone/Android testing remain outstanding. Browser viewport emulation is not a physical-device test.

## I. Functional regression

| Check | Result |
|---|---|
| Production build, TypeScript, ESLint | Passed |
| Existing automated tests | Passed, 43 tests |
| SEO and social metadata validation | Passed, 27 public pages |
| Browser navigation and responsive checks | Passed, technical SEO and public linking |
| Authenticated student, teacher and admin sessions | Untested, no authorized accounts supplied |
| Physical device video and fullscreen | Untested |
| Real production playback and billing | Untested |

## J. Deployment impact

No new runtime dependencies. Chrome is required only to regenerate WebP assets with the provided script. The normal build remains Vite plus prerendering. Hash-only cache headers may be rolled back independently. Original images and video remain available. No production deployment or push was performed.

## K. Remaining recommendations

High priority — collect real-user CWV and Vercel transfer analytics after deployment. Verify external instructor video startup and mobile playback on physical devices. Medium priority — review global Tailwind CSS size and critical route-specific styles. Low priority — repeat controlled Lighthouse runs with stable network conditions and inspect visual comparisons.

## L. Diff review

No exam, authentication, payment or private media logic was changed for this phase. Existing unrelated working-tree modifications were preserved. Public asset originals remain intact. No new public caching applies to authenticated responses.
