# Video courses load investigation

## Local measurement

Existing production build in frontend/dist, local HTTP server, headless Chrome,
browser cache disabled, five fresh navigations. Timed dynamic import of the
CoursesPage chunk and its dependencies. This is module loading and evaluation,
not authenticated page rendering or video startup.

| Metric | Result |
| --- | --- |
| CoursesPage JS | 504,678 bytes |
| Gzip (offline compression) | 148,014 bytes |
| Brotli (offline compression) | 123,773 bytes |
| Cold imports | 53, 43, 45, 43, 61 ms |
| Median | 45 ms |
| Resource entries per run | 41–42 (includes page dependencies) |

The local server served uncompressed files. These timings exclude WAN latency,
Supabase authentication, course API responses and remote video delivery. The
existing dist build may differ from unbuilt working-tree changes.

## Code findings

- CoursesPage is already route-lazy. Its static imports include pdfjs-dist and
  CourseVideoPlayer, so those dependencies are loaded with the page.
- Student idle prefetch starts several route imports together, including courses.
  This can compete for bandwidth and CPU on slower devices.
- The page fetches courses and today-goals. Playback separately requests
  authorization before media can start. Drive-backed lessons can additionally
  request a playback source.
- The PDF worker is configured on a CDN. Opening a PDF may require a separate
  network request.

## Limits and next steps

No authenticated production session or real remote video was measured. The
local result cannot establish the cause of a multi-second production delay.
Enable localStorage key jawaaf:playback-diagnostics with value 1, reload, and
inspect [course startup metrics] in the console. Compare selectionToMetadataMs,
authorizationMs and selectionToPlayableMs across lessons. Use the Network
panel to measure /courses, playback authorization and media range responses.

Potential improvements after measurement are deferring PDF and player imports
until needed and limiting concurrent idle prefetch. No application code changed
as part of this investigation.
