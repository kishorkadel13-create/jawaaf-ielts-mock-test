# Homepage instructor lessons

Edit `frontend/src/data/instructorLessons.ts`. Add an entry with a unique ID,
display order, module, title, before and after answers, and the exact phrases
to underline or highlight. The correction settings control the delay before
marking and revealing the answer in milliseconds.

Place the original portrait video and optional WebP thumbnail in
`frontend/public/videos/instructor/lesson-XX/` and use their public paths in
the entry. Optional English WebVTT captions can live alongside them. Set
`thumbnailSrc` and `captionsSrc` to null when unavailable. Set
`durationSeconds` only after checking the source duration.

Set the CTA label and a valid application route in `ctaHref`. Lower order
numbers appear first. Set `published` to true when the content and media are
ready, or false to hide it. Rebuild normally. The existing first lesson
reuses the original video in the instructor folder.

Only published lessons appear. Navigation appears when at least two are
published. A missing video shows a coming-soon message while the comparison
remains usable.
