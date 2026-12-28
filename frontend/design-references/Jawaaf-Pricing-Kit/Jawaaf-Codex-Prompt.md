# Implement the approved Jawaaf IELTS pricing design

Work in the actual Jawaaf IELTS repository. Implement the first three blocks on /pricing now. Complete the changes, render them, compare them visually, and test the interactions. Leave production deployment to the owner.

## Read the supplied artwork first

Locate Jawaaf-Pricing-Kit.zip in attachments or the workspace. If needed extract into a temporary directory. If already extracted, find the kit by its references folder. Open these three PNGs with your image viewer before writing CSS. They are authoritative in order, including which classroom appears where.

1. references/01-hero.png — approved dark hero, instructor in a camel coat, laptop, two passes.
2. references/02-online-pro.png — first block after the hero, light background, digital product preview.
3. references/03-premium.png — second block after the hero, navy background, full classroom, teacher in a black jacket helping the student in yellow.

Use these for visual comparison only. Do not ship reference screenshots, the prompt or the ZIP to the public site. Build semantic, responsive React components with real text and controls. No flattened screenshot backgrounds.

Look first in public/image/pricing/ or the project's equivalent image/pricing/ folder. Inspect actual images and existing asset imports regardless of filenames. The kit supplies these additional PNGs in assets/. Reuse equivalent files already present. Copy only missing production artwork into the existing pricing asset directory without overwriting unrelated originals. For a public directory, browser URLs start with /image/pricing/.

- hero-classroom.png — hero Premium default. Preserve the teacher and students above the laptop.
- premium-guidance.png — latest wide bench guidance scene for block 3. Preserve the teacher, pointing hand, paper and mustard hoodie. Use a focal crop around 65% horizontal. Use the supplied image without generating or stretching people.
- silver-membership.png and navy-membership.png — Himalayan textures only. Overlay live text, the real brand symbol, decorative separators, check and vertical barcode in CSS. Clip artwork to rounded corners.

Also locate the owner's existing home-study photo and transparent laptop frame in image/pricing/ or shared assets. They are not supplied in this kit. Likewise locate approved lab, speaking and writing media, the real logo, instructor avatar and published demo content. Do not use private student data or fabricate instructors, results or product claims. If media is missing, keep working. For a missing laptop frame build a proportional CSS bezel and base. For missing secondary photos use an appropriate existing public preview or relevant accessible detail panel. Report missing files and substitutions precisely. Do not use broken URLs.

## Design references and project boundaries

Read local project guidance, inspect git status, router, homepage, pricing, mobile nav, Ask Hooty, existing animation utilities, course data, enrolment actions and test commands. Preserve user edits. Check whether these design references are actually available locally and use their relevant guidance. If absent, consult public documentation where available and continue with the specifications below. Do not install external skills or copy third-party assets.

- https://github.com/emilkowalski/skills — interaction timing and motion polish.
- https://github.com/pbakaus/impeccable — spacing, hierarchy, responsive details and accessibility.
- https://github.com/leonxlnx/taste-skill — bespoke composition and visual restraint.
- https://xyloconveyancing.com.au/ — motion inspiration for subtle masked reveals and transitions.
- Existing Jawaaf homepage is authoritative for brand, fonts, logo, navbar, buttons and breakpoints. Supplied mockups govern composition and content.

Only replace the old pricing hero and corresponding Online Pro/Premium sales content. Preserve existing enrolment functionality, payment, auth, existing deep links and later sections. Keep any existing activation instructions below the new blocks. Avoid duplicate plan cards. Preserve any unique existing package details in accessible expandable content within these two sections. Do not build or redesign General IELTS, Commitment, fee guide, FAQ, footer or homepage in this phase. No database, billing, Supabase or global theme changes.

## Visual system

Use existing JCA Manrope, Segoe UI, sans-serif. Weight 800 headings, tracking around -0.045em, line-height 1.03–1.1. Weight 500 body, 600 nav, 800 CTA and uppercase labels. Small labels use 0.15em tracking with a short coral line. Navy #102446, deep #0B1D3A, coral #F16055, white #FFFFFF, pale #EDF3FC, light-section ink #10294F and muted #465B75. Use homepage spacing tokens. Check text contrast, including coral on white, and use the closest accessible coral variant when needed. Keep desktop gutters consistent and whitespace proportional. Match reference boundaries at their native aspect ratios. Scope all styles to pricing. Avoid extra ribbons, decorative blobs, neon, ratings and invented discounts.

## 01 — Hero

Reuse the actual homepage navbar once, with Pricing active, original logo, Log In and Sign Up, sticky/mobile behaviour intact. Desktop left copy roughly 45%, right visual 55% with the large curved left edge extending to the right viewport edge. Use generous but compact viewport-aware spacing. Do not crop content on short laptops.

Eyebrow: ACADEMIC & GENERAL TRAINING
Single H1: IELTS Course Fees in Nepal.
Desktop break after “Fees”. White text with the same tight Manrope treatment as home.
Coral supporting line: See what 90 days unlock.
Body: Study online from anywhere or join our instructors in Putalisadak, Kathmandu.

Side-by-side passes with about 1.84 aspect ratio, 12–16px gap, subtle shadow and 16–20px corners.
Silver: Online Pro / NPR 6,500 / 90 days • Online
Navy: Premium Mentorship / NPR 10,000 / 90 days • Online + In-person
Default to Premium with a coral check and fine bright outline. Selection changes only the preview, never enrolment. Use accessible pressed buttons. Selecting Online shows the home-study photo and “90-day online access”. Premium restores the camel-coat classroom image and “1-to-1 feedback” pill with instructor avatar. Position laptop slightly lower as shown to keep faces visible.

Below the passes place coral “Compare Plans →” linking to #online-pro at the start of the consecutive comparison sections, with sticky-header offset and a “See Premium” text link from the online section to #premium-mentorship. Preserve old comparison hash aliases if present. White play icon and “Try a Free Mock Test” must use the real demo route and eligibility flow.

Fit the product UI precisely inside the transparent screen, keeping the bezel fixed. Tabs beneath it: Recorded lessons / Mock tests / Writing feedback. Start on Mock tests with the existing Reading split view, highlighting, notes, timer display, radio questions, number navigation and local sample interactions. Reuse safe public demo components and approved sample data. No real attempt, submission, saved answer, private course access or running exam session. Recorded lessons loads a public demo only on user action, with no autoplay audio. Writing feedback shows plan-appropriate AI or instructor samples. Pause media on switching. Support keyboard and touch.

## 02 — Online Pro, first section after Hero

Match 02-online-pro.png. Pearl-white section, left 43% editorial copy and interactive rows, right 53% pale blue rounded display with a floating product window, small silver pass overlapping the lower right and accessible previous/next arrows. No duplicate laptop. Use four indicators for four items, with the actual selected index highlighted even if reference dots differ.

Eyebrow: INCLUDED IN BOTH PLANS
H2: What’s included in NPR 6,500?
Colour the price line coral.
Body: 90 days of online IELTS preparation for Academic and General Training.

Keep four labels and descriptions visible. Each button selects the matching preview.
1. Recorded lessons — Revisit all four skills at your own pace. Show the recorded course preview.
2. Unlimited practice tests — Focus on one skill or question type. Show the practice selector.
3. Unlimited mock tests — Practise with a timer, highlights and notes. Default active, pale coral fill, coral icon and vertical rule. Show the Reading exam preview.
4. AI writing feedback — Review your answers and track your progress. Show a safe writing report with performance insights.

Use thin dividers, simple outline icons and chevrons. Keep the preview and arrows in sync. Retain existing detailed Reading, Listening, Writing, Speaking, course, analytics and computer simulation information under relevant controls. Button “Get Online Pro →” with “NPR 6,500 / 90 days” must invoke the existing Online Pro enrolment flow.

## 03 — Premium Mentorship, second section after Hero

Match 03-premium.png. Deep navy background. Reverse the composition, with the latest rounded classroom image on the left, a subtle bottom gradient, location pin and “New Plaza, Putalisadak”. Small navy Himalayan pass slightly tilted at bottom right with readable NPR 10,000 and 90-day duration. Keep the teaching interaction unobstructed. Right column uses white and coral headings, coral outline icons, thin rules and white arrows.

Eyebrow: PREMIUM IELTS MENTORSHIP
H2: What does an extra NPR 3,500 unlock?
First line white, second line “NPR 3,500 unlock?” coral.
Body: Keep everything in Online Pro and join our physical IELTS classes in Kathmandu.

1. Physical IELTS classes — Ask questions as your instructor teaches. Default to premium-guidance.png.
2. Dedicated computer lab — Practise at your own workstation. Show the real lab.
3. One-to-one speaking — Get feedback in a face-to-face mock interview. Show approved speaking content.
4. Hand-checked writing — Review Task 1 and Task 2 with your instructor. Show approved anonymised corrections.

Feature buttons change the left visual and relevant details, keeping the pass stable. Preserve existing individual guidance and scheduled class information. CTA “Join Premium — NPR 10,000 →” with “90 days” alongside opens the actual Premium enrolment flow. NPR 3,500 is the price difference only. Never charge it or imply an existing student's upgrade entitlement. Source prices and duration from shared plan data. If production data conflicts with the mockups, preserve real prices, calculate the real difference, and report the mismatch. Do not invent session counts or change eligibility.

## Motion and responsive behaviour

Use existing motion utilities. Reveal text in short staggered groups with 8–16px movement. Keep initial text and main image immediately available. Crossfade visuals in 300–450ms. Use a 2–3 degree pass tilt only on fine pointers. At the boundary between 02 and 03, animate a decorative duplicate of the silver pass into the navy pass with a subtle flip and short colour transition if both anchors can be measured reliably. Never hide functional content, duplicate accessible text or trap scrolling. Use a simple crossfade on phones. Respect reduced motion. No automatic tab changes.

Mobile keeps both prices visible without horizontal scrolling. Stack passes when necessary. Show the heading before its controls, then keep each selected preview close to the controls and its CTA reachable. Allow natural text wrapping. Keep faces, paper and the price clear at 320px. Avoid sticky overlays, broken laptop alignment and Hooty collisions. Use keyboard focus styles, accessible names, appropriate aria state, meaningful image alternatives and 44px touch targets. Lazy-load below-fold images, reserve dimensions and avoid loading private videos or two full exam apps.

## SEO and verification

Keep /pricing, canonical and existing metadata system. Title “IELTS Course Fee in Nepal | Online & Physical Classes – Jawaaf”. Meta description “Compare 90-day IELTS courses in Nepal. Online Pro costs NPR 6,500. Premium includes classes in Putalisadak, Kathmandu, for NPR 10,000.” Keep one H1, two new H2s, selectable fee text, real links and visible useful descriptions. Verify initial HTML and rendered DOM separately. Report any rendering gap honestly.

Run existing checks, build and render locally. Capture all three blocks at 1440×900, 1366×768, 390×844 and 768×1024. Also check 320px and 1920px. Compare against the three reference images, fix mismatches and repeat. Exercise both passes, all three hero tabs, both four-item feature lists, indicator sync, CTA routing, keyboard, reduced motion, rapid switching and mobile overflow. Test enrolment only to safe preview or with mocks. Do not make real transactions. Check the rest of pricing and homepage for regressions. Deliver screenshots, changed paths, media mapping, checks run, remaining differences and any absent assets. No deployment.
