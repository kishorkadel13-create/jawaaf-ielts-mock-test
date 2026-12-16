PROJECT: JAWAAF IELTS
TASK: WHY CHOOSE JAWAAF IELTS — CONTENT AND IMAGE UPDATE ONLY

Work directly inside the existing Jawaaf IELTS codebase.

The existing "Why Choose Jawaaf IELTS?" homepage section
has already been designed, implemented and approved.

This task is strictly limited to replacing its existing
content and associated visual assets.

DO NOT redesign this section.

DO NOT rebuild the component.

The current appearance, typography, layout, spacing,
animations and accordion functionality are approved.

Preserve them.

==================================================
1. STRICT IMPLEMENTATION BOUNDARY
==================================================

Modify ONLY the existing homepage section identified by:

"THE JAWAAF DIFFERENCE"

"Why Choose Jawaaf IELTS?"

Inspect the existing component, configuration data,
accordion implementation, image rendering logic and
animation infrastructure.

Prefer updating the existing data configuration rather
than rewriting presentation components.

DO NOT MODIFY:

- Navigation bar
- Hero section
- Hero video
- Practice by Skill section
- Study Planner
- Hooty animations
- Interactive Study Roadmap
- Instructor Lessons section
- Reading and Writing interactions
- Final CTA
- Footer
- Existing floating Ask Hooty chatbot
- Global typography
- Global CSS
- Global animation settings
- Authentication
- Backend
- Database
- Supabase configuration
- Existing examination interfaces

Do not modify unrelated functionality.

==================================================
2. PRESERVE THE EXISTING DESIGN
==================================================

The following existing visual properties must remain
unchanged:

- Deep navy background
- Two-column layout
- Existing horizontal container width
- Existing left and right alignment
- Existing section padding
- Existing heading position
- Existing heading typography
- Existing eyebrow styling
- Existing image container dimensions
- Existing image border radius
- Existing image border
- Existing accordion layout
- Existing numbering style
- Existing plus and minus icons
- Existing active coral indicator
- Existing divider lines
- Existing responsive breakpoints
- Existing mobile layout
- Existing section entrance animations
- Existing image switching animations
- Existing accordion transitions

Only make minimal local adjustments if required to
accommodate the longer supplied content.

Do not reduce text readability to force content into
a fixed height.

Do not truncate, shorten, rewrite or paraphrase any
approved content.

==================================================
3. REPLACE THE LEFT-SIDE INTRODUCTION
==================================================

EYEBROW:

THE JAWAAF DIFFERENCE

MAIN H2:

Why Choose Jawaaf IELTS?

DESCRIPTION:

Prepare for IELTS in Nepal with an exam-style computer
interface, complete recorded courses, personalised expert
feedback and hands-on computer lab training. Everything
you need to walk into your IELTS exam with confidence.

Preserve the existing left-side image placement.

Preserve the existing CTA below the image:

Explore Our IELTS Programme →

Keep its existing working destination and functionality.

==================================================
4. NEW IMAGE ASSETS
==================================================

Six new PNG banner images have been prepared.

Expected project folder:

public/images/why-jawaaf/

Image filenames:

01. ielts-exam-interface.png
02. ielts-computer-lab.png
03. ielts-recorded-courses.png
04. ielts-band-7.png
05. ielts-expert-feedback.png
06. jawaaf-free-trial.png

Expected public paths:

/images/why-jawaaf/ielts-exam-interface.png

/images/why-jawaaf/ielts-computer-lab.png

/images/why-jawaaf/ielts-recorded-courses.png

/images/why-jawaaf/ielts-band-7.png

/images/why-jawaaf/ielts-expert-feedback.png

/images/why-jawaaf/jawaaf-free-trial.png

Inspect the actual files before implementation.

Use these real assets instead of the existing illustrative
placeholder graphics.

Do not generate replacement illustrations.

Do not introduce stock images.

Do not modify or overwrite the supplied images.

Remove old placeholder-specific labels such as:

"Illustrative computer lab"
"Illustrative feedback interface"
"Illustrative dashboard"

Remove these labels only from this section when they
refer to the superseded placeholder assets.

Do not add unnecessary captions over the new banners.

==================================================
5. ACCORDION CONTENT STRUCTURE
==================================================

Each accordion item must support:

- Unique stable ID
- Display number
- Main title
- SEO-focused question
- Detailed answer
- Associated image
- Descriptive image alt text
- Optional CTA label
- Optional CTA destination

The collapsed accordion must show only the existing:

- Number
- Main title
- Plus icon

The expanded accordion must show:

1. Existing main title
2. SEO question
3. Detailed explanation
4. Optional CTA where specified

Use the exact approved content below.

Maintain the exact numbering and order.

==================================================
6. ACCORDION ITEM 01
==================================================

ID:

exam-interface

NUMBER:

01

TITLE:

Practise With a Real Exam-Style IELTS Interface

QUESTION:

Where can I take a free IELTS mock test that feels like
the real exam?

ANSWER:

Jawaaf IELTS offers free computer-based IELTS mock tests
with an interface closely modelled on the real IELTS exam.
Experience timed sections, text highlighting, digital
notes, drag-and-drop questions and exam-style navigation,
so you can focus on your answers instead of figuring out
the software on exam day.

IMAGE:

/images/why-jawaaf/ielts-exam-interface.png

SUGGESTED ALT TEXT:

Jawaaf IELTS computer-based mock test interface with
exam-style navigation and interactive questions

CTA:

Take My Free Mock Test →

CTA DESTINATION:

Reuse the existing working free mock test route used
by the homepage hero CTA.

Inspect the existing implementation.

The expected route may be:

/demo-exam

Verify before using it.

Preserve existing access and authentication behaviour.

This must be the default expanded accordion item when
the section initially loads.

The corresponding exam interface image must appear
by default.

==================================================
7. ACCORDION ITEM 02
==================================================

ID:

dedicated-computer

NUMBER:

02

TITLE:

A Dedicated Computer From Day One

QUESTION:

Where can I practise computer-based IELTS in Kathmandu?

ANSWER:

At Jawaaf Consulting Academy in Putalisadak, Kathmandu,
every student attending our Premium lab sessions gets
a dedicated computer from day one. Practise directly
on your own workstation, develop your typing skills
and become familiar with the computer-based IELTS
environment before your actual exam.

IMAGE:

/images/why-jawaaf/ielts-computer-lab.png

SUGGESTED ALT TEXT:

Dedicated IELTS computer lab at Jawaaf Consulting
Academy in Putalisadak, Kathmandu

CTA:

None.

Do not add an additional CTA to this accordion item.

==================================================
8. ACCORDION ITEM 03
==================================================

ID:

recorded-courses

NUMBER:

03

TITLE:

Complete IELTS Preparation From Home

QUESTION:

How can I prepare for IELTS at home in Nepal?

ANSWER:

Jawaaf IELTS provides complete, updated recorded video
courses covering Listening, Reading, Writing and Speaking.
Learn at your own pace, revisit difficult lessons, take
weekly practice tests and access computer-based mock
exams from anywhere in Nepal.

IMAGE:

/images/why-jawaaf/ielts-recorded-courses.png

SUGGESTED ALT TEXT:

Online IELTS recorded courses covering Listening,
Reading, Writing and Speaking at Jawaaf IELTS

CTA:

Explore Recorded Courses →

CTA DESTINATION:

Inspect the existing repository and identify the
appropriate working Recorded Courses landing page
or course discovery route.

Reuse the existing navigation and authentication flow.

Do not invent a new route.

Do not provide unrestricted access to premium recorded
lessons.

Do not modify any existing recorded course security.

==================================================
9. ACCORDION ITEM 04
==================================================

ID:

band-seven

NUMBER:

04

TITLE:

A Personalised Path to Band 7 and Beyond

QUESTION:

How can I get Band 7 or higher in IELTS?

ANSWER:

Jawaaf IELTS combines structured learning, AI-powered
performance analysis, regular mock tests and personalised
instructor guidance to help you work towards your target
band score. Identify your weaknesses, monitor your
progress and understand exactly what to practise next.

IMAGE:

/images/why-jawaaf/ielts-band-7.png

SUGGESTED ALT TEXT:

Personalised IELTS preparation and performance tracking
for students working towards Band 7 and beyond

CTA:

None.

Do not introduce guaranteed band score claims.

==================================================
10. ACCORDION ITEM 05
==================================================

ID:

expert-feedback

NUMBER:

05

TITLE:

One-to-One Expert Feedback

QUESTION:

How can I improve my IELTS Writing and Speaking scores?

ANSWER:

Receive personalised Speaking evaluations from
experienced IELTS instructors at Jawaaf. Premium
students also receive detailed Writing evaluations,
helping them improve grammar, vocabulary, pronunciation,
fluency and answer structure through targeted feedback.

IMAGE:

/images/why-jawaaf/ielts-expert-feedback.png

SUGGESTED ALT TEXT:

One-to-one IELTS Writing feedback and Speaking
evaluation with Jawaaf IELTS instructors

CTA:

None.

Preserve the distinction between Speaking evaluations
and Premium Writing evaluation services.

==================================================
11. ACCORDION ITEM 06
==================================================

ID:

free-trial

NUMBER:

06

TITLE:

Two Free Trial Classes Before You Enrol

QUESTION:

How much do IELTS preparation classes cost in Nepal?

ANSWER:

Jawaaf IELTS offers 90-day preparation packages starting
from NPR 6,500, with flexible online and physical learning
options. Attend two free trial classes, experience our
teaching methodology and explore our computer-based
learning environment before making your decision.

IMAGE:

/images/why-jawaaf/jawaaf-free-trial.png

SUGGESTED ALT TEXT:

Jawaaf IELTS free trial classes and preparation packages
in Kathmandu, Nepal

CTA:

View Pricing & Packages →

CTA DESTINATION:

Reuse the existing Pricing page route.

Expected route:

/pricing

Verify the actual route before implementation.

==================================================
12. SEO QUESTION VISUAL PRESENTATION
==================================================

The existing accordion currently supports a title and
description.

Add support for the new question text within the
expanded content area.

Do not change the collapsed accordion design.

QUESTION STYLE:

- Existing homepage font family
- White or existing high-contrast light text
- Font weight approximately 600
- Slightly stronger than the answer text
- Smaller than the main accordion title
- Natural line wrapping
- Approximately 8px to 12px space below

ANSWER STYLE:

- Preserve the existing description typography
- Preserve the existing muted light-blue colour
- Preserve comfortable line height
- Maintain existing visual hierarchy

CTA STYLE:

- Existing Jawaaf coral accent colour
- Consistent with Explore Our IELTS Programme
- Existing professional arrow-right SVG icon
- Font weight approximately 600 or 700
- Approximately 12px to 16px spacing above
- Existing subtle arrow hover animation

Add the optional CTA only to items:

01 — Take My Free Mock Test
03 — Explore Recorded Courses
06 — View Pricing & Packages

Items 02, 04 and 05 must not contain additional CTAs.

Do not add empty CTA placeholders or reserved spacing
when an item has no CTA.

Ensure CTA links are outside the accordion trigger
button.

Clicking a CTA must navigate correctly without
accidentally toggling the accordion.

==================================================
13. IMAGE DISPLAY AND SWITCHING
==================================================

Preserve the existing image-switching functionality.

When an accordion is selected, display the corresponding
new banner.

Required mapping:

01 → ielts-exam-interface.png

02 → ielts-computer-lab.png

03 → ielts-recorded-courses.png

04 → ielts-band-7.png

05 → ielts-expert-feedback.png

06 → jawaaf-free-trial.png

Keep the current image container dimensions and
responsive ratio wherever possible.

The target image aspect ratio is approximately 2.18:1.

The prepared banner dimensions are intended to be
1800 x 825 pixels.

Inspect their actual dimensions.

Ensure:

- No image distortion
- No unnecessary cropping
- No stretched photographs
- No unwanted sidebars
- No artificial white background
- No repeated decorative overlays
- No clipped logos or meaningful text
- No broken images
- No image layout shifts

Use object-fit: cover where the proportions match.

If a supplied image includes important edge content,
adjust its individual object-position or fitting
strategy appropriately.

Preserve existing rounded corners and border styling.

Maintain the existing smooth image crossfade when
changing accordion items.

Preload or decode relevant images when the section
approaches the viewport to reduce flickering.

Avoid competing with the initial homepage hero video
for loading resources.

Do not unnecessarily download all images during the
initial page load.

==================================================
14. PRESERVE EXISTING ANIMATIONS
==================================================

CRITICAL REQUIREMENT:

All existing animations are approved.

Do not remove, rewrite or replace the current animation
system.

Preserve:

- Existing scroll-triggered section entrance
- Existing heading animations
- Existing image transition animation
- Existing accordion expand/collapse animation
- Existing plus/minus animation
- Existing coral active indicator
- Existing hover interactions
- Existing mobile interactions

The new question, explanation and optional CTA must
participate naturally in the current accordion
expand/collapse transition.

The longer content must not be clipped.

Inspect whether the existing accordion uses a fixed
max-height or hardcoded content height.

If necessary, update only the local accordion height
calculation to support dynamic content.

Avoid abrupt height jumps.

Only one accordion should remain expanded at a time,
consistent with the approved implementation.

Do not modify global animation settings.

Do not reinitialise Lenis.

Do not modify global GSAP defaults.

Do not remove unrelated ScrollTriggers.

==================================================
15. SEO AND ACCESSIBILITY
==================================================

This content is intentionally written to answer common
IELTS preparation questions in Nepal.

Preserve the supplied wording and natural keyword usage.

Ensure:

- The main section heading remains a semantic H2.
- Accordion titles use an appropriate semantic hierarchy.
- Questions and answers are rendered as actual HTML text.
- All six answers exist in the initial rendered HTML
  or DOM, including collapsed answers.
- Content remains compatible with the existing SEO
  prerendering or rendering architecture.
- Answers are not fetched only after a user click.
- Important content is not embedded exclusively in images.
- CTA links use meaningful anchor text and actual routes.
- Accordion buttons maintain aria-expanded.
- Accordion buttons maintain aria-controls.
- Keyboard navigation continues to function.
- Collapsed panels do not expose hidden controls to
  keyboard navigation.

Use descriptive image alt text that accurately reflects
each supplied image.

Adjust the suggested alt text if the actual image
depicts something different.

Avoid keyword stuffing.

Do not introduce fabricated ratings, testimonials,
guarantees or structured data.

Do not modify unrelated homepage metadata or existing
SEO infrastructure.

==================================================
16. RESPONSIVE LAYOUT VALIDATION
==================================================

The new descriptions are longer than the previous
descriptions.

Ensure the existing design remains balanced after
the content replacement.

Test at:

- 375px
- 390px
- 430px
- 768px
- 1024px
- 1280px
- 1440px
- 1470px
- 1920px

Verify:

- No clipped accordion descriptions
- No overlapping titles
- No overlapping plus/minus icons
- No broken image proportions
- No horizontal overflow
- No excessive empty space
- No collapsed CTA links remaining focusable
- No interference with the floating Hooty chatbot
- Existing mobile accordion behaviour remains intact

Do not introduce fixed-height scrollable answer boxes.

Allow expanded content to occupy its natural height.

==================================================
17. FINAL VERIFICATION
==================================================

After implementation, verify each accordion manually
where browser testing is available.

Accordion 01:

- Correct title
- Correct SEO question
- Correct explanation
- Exam interface banner
- Working free mock test CTA

Accordion 02:

- Dedicated computer lab content
- Correct computer lab banner
- No extra CTA

Accordion 03:

- Recorded courses content
- Correct recorded courses banner
- Working recorded courses CTA

Accordion 04:

- Band 7 preparation content
- Correct Band 7 banner
- No extra CTA

Accordion 05:

- Expert feedback content
- Correct instructor feedback banner
- No extra CTA

Accordion 06:

- Pricing and free trial content
- Correct free trial banner
- Working Pricing CTA

Additionally verify:

- All six image files exist.
- Image paths resolve correctly.
- Existing animations remain functional.
- Existing section design remains visually consistent.
- No unrelated files are modified unnecessarily.
- No new console errors occur.
- Existing homepage functionality remains intact.

Run applicable build, lint and regression checks.

Provide a concise completion report containing:

1. Files modified.
2. Content configuration location.
3. Six image paths successfully connected.
4. Three CTA destinations.
5. Animation verification.
6. Responsive verification.
7. Any remaining issues.

Do not claim unperformed tests passed.

Do not commit, push or deploy to production.

This is a content and image replacement task only.

Do not redesign any existing approved component.