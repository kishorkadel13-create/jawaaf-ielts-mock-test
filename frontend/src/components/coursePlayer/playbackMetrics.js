// Opt in locally with localStorage.setItem('jawaaf:playback-diagnostics', '1').
// Reports contain elapsed times and counts only. Media URLs and IDs stay private.
export function createPlaybackMetrics(enabled, clock = () => performance.now()) {
  let marks = {};
  let counts = {};
  return {
    enabled,
    reset() { marks = {}; counts = {}; },
    mark(name, time = clock()) { if (enabled && marks[name] === undefined) marks[name] = time; },
    count(name) { if (enabled) counts[name] = (counts[name] || 0) + 1; },
    report() {
      if (!enabled) return null;
      const elapsed = (start, end) => marks[start] === undefined || marks[end] === undefined
        ? null : Math.round(marks[end] - marks[start]);
      return {
        authorizationMs: elapsed('authorizationStart', 'authorizationEnd'),
        authenticationMs: elapsed('authenticationStart', 'authenticationAvailable'),
        mediaResponseMs: elapsed('mediaRequest', 'mediaResponse'),
        initialDownloadMs: elapsed('mediaResponse', 'metadata'),
        selectionToMetadataMs: elapsed('selection', 'metadata'),
        playToFrameMs: elapsed('play', 'frame'),
        playToPlayingFallbackMs: elapsed('play', 'playingFallback'),
        selectionToPlayableMs: elapsed('selection', 'playable'),
        marks: { ...marks }, counts: { ...counts }
      };
    }
  };
}

let enabled = false;
try { enabled = typeof window !== 'undefined' && window.localStorage.getItem('jawaaf:playback-diagnostics') === '1'; }
catch { /* Storage may be disabled in private browsing. */ }
export const playbackMetrics = createPlaybackMetrics(enabled);
export function reportPlaybackMetrics() {
  const report = playbackMetrics.report();
  if (report) console.info('[course startup metrics]', report);
}

// Resource timing entries may appear only after a range request completes.
// Streaming and cross-origin responses can therefore leave these marks absent.
export function recordMediaTiming(source) {
  if (!enabled || !source) return;
  const entry = performance.getEntriesByName(source, 'resource').at(-1);
  if (!entry) return;
  playbackMetrics.mark('mediaRequest', entry.startTime);
  if (entry.responseStart > 0) playbackMetrics.mark('mediaResponse', entry.responseStart);
}
