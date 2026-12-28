# Responsive layout audit at 14a7ae2

Local Chrome with sample accounts, mocked API responses and 22 lessons. The course test uses a local video and the long Writing Task 1 introduction title. Measurements use CSS pixels. This checks layout only. It does not test production playback, login, delivery or exam submission.

## Course lesson

| Viewport | Panel bottom | Long title tabs start | Short title tabs start | Long title controls end |
|---|---:|---:|---:|---:|
| 1280×800 | 784 | 850 | 749 | 797 |
| 1366×768 | 752 | 910 | 806 | 857 |
| 1440×900 | 884 | 923 | 818 | 870 |
| 1024×768 | 1163 | 911 | 851 | 874 |
| 390×844 | 1044 | 661 | 632 | 588 |

Tabs are 46px tall on desktop. At 1280×800 even the short title leaves only 35px for them. At 1024 and 390 the page can scroll. The 1280px breakpoint activates three columns and locks viewport height. The lesson title and action row wrap, pushing the tabs beyond the hidden boundary. Only tab contents have their own scrollbar.

In frontend/src/pages/CoursesPage.tsx line 1061, replacing `xl:overflow-hidden` on the central paper panel with `xl:overflow-y-auto` is the smallest candidate fix. A browser-only overflow override followed by scrollIntoView after the intro animation made the Notes button center hit-testable at all five sizes. This does not guarantee first-screen visibility. Compact the heading and progress header for short screens and test keyboard, wheel, touch and PDF scrolling. Check the floating chat overlap with resources shown in the supplied screenshot separately. Preserve video aspect ratio and fullscreen handling.

## Admin

At 1024×768 the Create Teacher form on /admin/access exceeded the viewport by 46px. In frontend/src/pages/admin/AdminAccessPage.tsx line 245, try `grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_220px_auto]` and `min-w-0 w-full` on the inputs. Retest with the sidebar open.

## Coverage

The list below tracks requested URLs. Redirects can repeat a layout. A width check only detects whole-document overflow. Internal clipping, overlays and populated tables require additional review. Homepage collapsed accordion links were excluded from clipping findings. Live exams, detailed results, real PDFs and physical phones remain unverified.

- `/courses?section=writing-task-1` — See lesson measurements
- `/courses?section=writing-task-1&lesson=2` — See lesson measurements
- `/tests?mode=practice` — No document width overflow detected
- `/tests?mode=recent` — No document width overflow detected
- `/` — No document width overflow detected
- `/features` — No document width overflow detected
- `/pricing` — No document width overflow detected
- `/about-us` — No document width overflow detected
- `/about` — No document width overflow detected
- `/contact` — No document width overflow detected
- `/contact-us` — No document width overflow detected
- `/computer-based-ielts-mock-test` — No document width overflow detected
- `/ielts-classes-in-kathmandu` — No document width overflow detected
- `/ielts-visa-preparation-nepal` — No document width overflow detected
- `/ielts-recorded-video-courses` — No document width overflow detected
- `/online-ielts-speaking-booking` — No document width overflow detected
- `/ielts-reading-practice-test` — No document width overflow detected
- `/ielts-listening-practice-test` — No document width overflow detected
- `/ielts-classes-in-putalisadak` — No document width overflow detected
- `/pre-ielts-basic-english-nepal` — No document width overflow detected
- `/ielts-band-7-plus-nepal` — No document width overflow detected
- `/demo-exam` — No rendered text, inconclusive
- `/demo-result` — No document width overflow detected
- `/login` — No document width overflow detected
- `/register` — No document width overflow detected
- `/verify-email` — No document width overflow detected
- `/forgot-password` — No document width overflow detected
- `/reset-password` — No document width overflow detected
- `/book-speaking` — No document width overflow detected
- `/dashboard` — No document width overflow detected
- `/courses` — No document width overflow detected
- `/tests` — No document width overflow detected
- `/history` — No document width overflow detected
- `/profile` — No document width overflow detected
- `/settings` — No document width overflow detected
- `/access-request` — No document width overflow detected
- `/mastery/tfng` — No document width overflow detected
- `/admin` — No document width overflow detected
- `/admin/good-answers-videos` — No rendered text, inconclusive
- `/admin/hooty` — No rendered text, inconclusive
- `/admin/courses` — No document width overflow detected
- `/admin/sessions` — No document width overflow detected
- `/admin/registration-analytics` — No rendered text, inconclusive
- `/admin/today-goals` — No document width overflow detected
- `/admin/visa-promotions` — No document width overflow detected
- `/admin/student-results` — No document width overflow detected
- `/admin/reading-mastery` — No document width overflow detected
- `/admin/tests` — No document width overflow detected
- `/admin/submissions` — No document width overflow detected
- `/admin/access` — 46px overflow at 1024
- `/admin/students` — No document width overflow detected
- `/admin/registered-students` — No document width overflow detected
- `/teacher/messages` — No document width overflow detected
- `/teacher` — No document width overflow detected
- `/teacher/reviews` — No document width overflow detected
- `/teacher/qa` — No document width overflow detected
- `/teacher/tfng-support` — No document width overflow detected
- `/teacher/courses` — No document width overflow detected
- `/teacher/students` — No document width overflow detected
