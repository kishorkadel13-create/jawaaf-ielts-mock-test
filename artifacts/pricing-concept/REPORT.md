# Jawaaf IELTS pricing implementation

## Deliverables

- [Desktop three-section screenshot](pricing-three-sections-desktop.png)
- [Mobile three-section screenshot](pricing-three-sections-mobile.png)
- [Desktop walkthrough](walkthrough-1440.webm)
- [Mobile walkthrough](walkthrough-390.webm)
- [Full desktop view through the comparison](concept-desktop-full.png)
- [Browser measurements](browser-results.json)

The three-section screenshots show selected feature previews. The page starts with recorded lessons selected and the Premium writing row selected.

## Changed paths

- `frontend/src/pages/PricingPage.jsx`
- `frontend/src/components/pricing/PricingShowcase.tsx`
- `frontend/src/components/pricing/pricingShowcase.css`
- `frontend/src/components/pricing/PricingEnrol.tsx`
- `frontend/src/components/pricing/PricingLegacySections.jsx`
- `frontend/src/components/pricing/pricingData.js`
- `frontend/src/components/homepage/homepage.css` — shared navigation height variable
- `frontend/src/components/hooty/HootyAssistant.tsx` — Escape and focus restoration on pricing
- `frontend/scripts/prepare-pricing-images.mjs`
- `frontend/tests/browserPricing.mjs`
- `frontend/tests/recordPricingWalkthrough.mjs`
- Optimized images under `frontend/public/image/pricing/`
- QA captures and this report under `artifacts/pricing-concept/`

The existing comparison, simulator, payment, FAQ and footer layouts remain in the legacy sections. The shared mobile bottom navigation is placed at the footer on pricing to keep the homepage-positioned Hooty launcher clear of it. Billing, authentication and entitlement logic were left unchanged. Other pre-existing workspace changes were preserved.

## Media mapping

Paths below are relative to `frontend/public/image/pricing/`.

| Placement | Served media |
| --- | --- |
| Classroom hero | `previews/hero-classroom.webp` |
| Desk texture | `previews/desk-grain.webp` |
| Online and Premium passes | `previews/silver-membership.webp`, `previews/navy-membership.webp` |
| Hero and Online Pro lessons | `recorded-class-optimized.webp`, `recorded-class-optimized-800.webp` |
| Expanded course library | `recorded-courses-optimized.webp`, `recorded-courses-optimized-800.webp` |
| Practice | `unlimited-practice-tests-optimized.webp`, `unlimited-practice-tests-optimized-800.webp` |
| Reading mock | `reading-mock-test-optimized.webp`, `reading-mock-test-optimized-800.webp` |
| Sample writing review | `writing-feedback-optimized.webp`, `writing-feedback-optimized-800.webp` |
| Premium classes | `previews/premium-guidance.webp` |
| Premium computer lab | `previews/computer-lab.webp` |
| Premium speaking | `previews/speaking-feedback.webp` |
| Premium writing | `previews/writing-review.webp` |

## Differences and limitations

- The practice screenshot contained a personal greeting. Public optimized copies remove it and the account initial. The original PNGs are retained outside the public directory at `frontend/design-references/Jawaaf-Pricing-Kit/assets/unlimited-practice-tests.png` and `unlimited-practice-tests-source.png`.
- The approved home-study photo was unavailable. Selecting Online shows a neutral backdrop with the 90-day badge and keeps the laptop in place. Premium restores the supplied classroom photo.
- The requested `online-writing-feedback.png` and `online-writing-screen.png` were unavailable. The existing writing image shows an in-person review and is labeled as a Premium example. Online Pro copy describes AI feedback. Confirm the actual entitlement before publishing instructor-feedback claims.
- The computer-lab and speaking images use available public media. The lab image is illustrative and the speaking image is a crop of existing media.
- The supplied classroom photo is combined with a desk texture and the existing laptop preview. The hero photo and device are separate responsive layers. The wood texture is cropped from `frontend/design-references/Jawaaf-Pricing-Kit/assets/hero-classroom-desk-generated.jpg`. Only the wood texture from this generated image is used. The instructor and students come from the supplied classroom photo.
- The homepage uses JCA Manrope, which is retained for consistency. The requested reference names DM Sans.
- The connected design skills were not installed. Public guidance from the named repositories was consulted. The Xylo site could not be reached during verification.
- Registration links were checked without submitting a transaction. No deployment or push was performed.

## Checks

- Chrome checks at 1920, 1710, 1440, 1366, 768, 390, 360 and 320 CSS pixels.
- Direct navigation, refresh, home-to-pricing navigation, both passes, all preview tabs and feature rows, dialog dismissal and focus restoration, Hooty keyboard behavior, slow image loading, reduced motion and 200% reflow simulation.
- Fixed Hooty bounds recorded at 0%, 25%, 50%, 75% and 100% scroll. At 1440×900 the measured launcher was 132×146 CSS pixels, 94.39 px from the right and 28 px from the bottom.
- TypeScript, production build, SEO checks for 28 sitemap URLs, 24 unit tests and `git diff --check` passed.
- Repository-wide lint still reports 20 errors and one warning in unrelated existing files. The pricing changes produced no lint errors.

## Scroll profile

The same scripted scroll was traced on the homepage and pricing in Chrome. These are single local measurements and can vary between runs. They do not estimate frame rate.

| Route | Trace events | Layouts | Style recalculations | Script time | Task time |
| --- | ---: | ---: | ---: | ---: | ---: |
| / | 5453 | 33 | 163 | 53.1 ms | 402.4 ms |
| pricing | 3696 | 28 | 118 | 22.6 ms | 283.9 ms |
