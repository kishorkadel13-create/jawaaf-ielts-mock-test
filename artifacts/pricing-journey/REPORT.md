# Jawaaf pricing refinement

## Implementation

- Reused the homepage navigation, Jawaaf logo, Manrope typography, brand tokens and `Reveal` motion component. The homepage remains unchanged by this work.
- Rebuilt the hero composition around a classroom scene, textured desk, aligned laptop, readable membership passes and interactive product tabs. The laptop stays in place while its contents change.
- Added a viewport-aware, one-cycle recorded-course preview, manual controls, a scroll-linked desktop transition and feature discovery with sticky previews. Motion respects reduced-motion settings and pauses when the page is hidden. CSS transitions, animation frames, intersection and resize observers handle the motion and sizing.
- Online Pro uses the course screens, the existing reading practice list and a local sample of the existing mock interface. Writing feedback uses the existing example text and report criteria. No sample starts an exam or submits answers.
- Premium Mentorship has four selectable gallery states, clear illustration captions, the NPR 39 daily equivalent and NPR 10,000 enrollment price.
- Added an expandable semantic plan comparison and preserved enrollment routes. Pricing metadata, canonical URL, schema and tracking remain in place.
- Pricing-only collision handling moves Ask Hooty when it overlaps interactive content. The shared widget retains its normal dimensions and behavior elsewhere.

## Design references

Inspected the existing homepage and motion utilities, plus the relevant public instructions from [Emil Kowalski’s skills](https://github.com/emilkowalski/skills), [Impeccable](https://github.com/pbakaus/impeccable) and [Taste Skill](https://github.com/leonxlnx/taste-skill). Applied their guidance on easing, hierarchy, accessibility, composition and restrained motion. These were inspected as references without installing them into the repository.

## Files

- `frontend/src/pages/PricingPage.jsx`
- `frontend/src/components/ReadingPracticeList.tsx` adds an opt-in read-only preview mode
- `frontend/src/components/pricing/PricingShowcase.tsx`
- `frontend/src/components/pricing/PricingProductDemo.tsx`
- `frontend/src/components/pricing/PricingComparison.tsx`
- `frontend/src/components/pricing/pricingShowcase.css`
- `frontend/src/components/pricing/usePricingHootyClearance.ts`
- `frontend/scripts/prepare-pricing-images.mjs`
- `frontend/tests/browserPricing.mjs` and `frontend/tests/recordPricingWalkthrough.mjs`
- Optimized WebP files under `frontend/public/image/pricing/`, with originals retained

Existing unrelated workspace changes were preserved.

## Assets and limitations

The gallery currently uses clearly labelled illustrations. Actual facility and individual writing photographs were unavailable. Preferred replacement paths are

- `/image/pricing/mentorship/classroom.webp`
- `/image/pricing/mentorship/computer-lab.webp`
- `/image/pricing/mentorship/speaking.webp`
- `/image/pricing/mentorship/writing.webp`

The practice library, mock and writing previews use existing components or local sample content. Their requested standalone image alternatives are `/image/pricing/previews/practice-test.webp`, `/image/pricing/previews/reading-mock.webp` and `/image/pricing/previews/writing-evaluation.webp`. Those files are optional with the current interactive implementation. Course screenshot counts and watermarks are covered in the presentation to avoid displaying misleading or personal information.

## Verification

- Chrome checked 1920×1080, 1536×864, 1440×900, 1366×768, 1280×800, 1024×768, 768×1024, 430×932, 390×844, 375×812 and 360×800.
- Checked feature selection, hero tabs, gallery, comparison, enrollment links, Hooty, reduced motion, image loading and horizontal overflow. Browser console reported no errors.
- Frontend build, TypeScript, SEO checks and 24 Node tests passed.
- Repository-wide frontend lint reports 20 errors and one warning in existing unrelated files. Pricing changes introduced no reported lint errors.
- Local browser testing uses sample data. Real authenticated production enrollment and playback were not exercised. No deployment or push was performed.

## Visual evidence

- [Before desktop](before/hero-1440.png) and [before mobile](before/hero-390.png)
- [After desktop](final/hero-viewport-1440.png) and [after mobile](final/hero-viewport-390.png)
- [Online Pro](final/online-feature-0-1440.png), [mentorship](final/premium-value-1440.png) and [comparison](final/comparison-1440.png)
- [Desktop walkthrough](final/walkthrough-1440.webm) and [mobile walkthrough](final/walkthrough-390.webm)
