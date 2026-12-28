# Course HLS rollout

The existing authenticated MP4 or Drive stream stays available. Enable HLS for one lesson first. A new playback session advertises HLS only when all four server settings exist and the lesson is in the version map.

## Prepare the package

Use a trusted local 16:9 source with FFmpeg and libx264. The output directory must be new. Set FFMPEG to an absolute executable path if needed.

```sh
node scripts/encode-course.mjs /path/to/lesson.mp4 /path/to/new-version
```

The encoder generates up to three renditions at 360p, 480p and 720p, skips heights above the source, and aligns four-second segment boundaries at 24 fps. It retains the first audio track as AAC when present. Verify the smallest slide text, speech, audio sync and end of the lesson before publishing. Keep the original for fallback.

## Private delivery

1. Use a private S3 origin accessible only through CloudFront origin access control. Require signed viewer URLs with a trusted key group on the entire course prefix. Verify that direct object requests and unsigned CDN requests fail.
2. Upload the package contents to `courses/<lesson-id>/<version>/`. Use a new version per encode. Serve .ts as video/mp2t and .m3u8 as application/vnd.apple.mpegurl. Permit cross-origin GET and HEAD from the site on the CDN. Allow Range requests and expose Content-Range, Content-Length and Accept-Ranges. Test actual browser redirects before enabling more lessons.
3. Set these variables in the backend environment only. Keep the signing key in the deployment secret store.

```text
COURSE_CDN_ORIGIN=https://media.example.com
COURSE_CDN_KEY_ID=<CloudFront public key ID>
COURSE_CDN_PRIVATE_KEY=<matching PEM private key>
COURSE_HLS_VERSIONS={"<lesson-id>":"v1"}
```

4. Redeploy the backend and start a fresh authorized session. Check for a master and variant playlist, followed by 302 responses to signed segment URLs. The app authenticates every request before redirecting. Each signed URL grants access to one segment for up to 60 seconds. Keep session responses and redirects out of shared caches. Check the latency and database load of those authorization requests at peak concurrency.
5. Test on a physical iPhone and Android phone over slow and fast networks. Measure first frame, buffering time and bytes for the same playback interval. Test revocation and expiry. Remove a lesson from the version map and redeploy to return new sessions to the original stream. Also do this before replacing its source.

## Reproduce the local tests

Set CHROME_BIN to a Chrome executable. Use the repository root and a new temporary directory.

```sh
node --test backend/tests/*.test.js frontend/tests/*.test.*
npm --prefix frontend run build
node frontend/tests/browserStartup.mjs
node frontend/tests/browserPerformance.mjs
export HLS_FIXTURE="$(mktemp -d)/course"
node scripts/encode-course.mjs frontend/public/images/home/Jawaaf-IELTS-Hero.mp4 "$HLS_FIXTURE"
node backend/tests/browserCourseFullscreen.mjs
HLS_FAIL=1 node backend/tests/browserCourseFullscreen.mjs
HLS_MSE=1 node backend/tests/browserCourseFullscreen.mjs
HLS_MSE=1 HLS_FAIL=1 node backend/tests/browserCourseFullscreen.mjs
```

The browser fixture uses local redirects. The backend tests exercise real URL signing with an ephemeral test key. Neither measures a live CDN.

## Local comparison against Phase 2

With 1,000 synthetic registered students at 1280 × 800, mounted rows dropped from 1,000 to 11 and document elements from 41,430 to 884. A single run from simulated API completion to detected table took 3,305 ms before and 3,328 ms after. The observed benefit is less DOM work, with no demonstrated initial latency improvement. The full student list is still fetched. Dashboard and course startup JS grew by 67 and 616 gzip bytes respectively in the mobile fixture.

The 19.46-second silent hero MP4 was 3,777,963 bytes. Segment totals at fixed 360p, 480p and 720p were 1,058,064, 1,716,064 and 3,432,128 bytes. These exclude headers, playlists, player JavaScript and repeated downloads. Auto mode may switch levels. Actual course savings depend on the source, audio and network.
