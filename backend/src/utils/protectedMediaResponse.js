import { Readable, pipeline } from 'node:stream';

// Forward only media headers supplied by the provider. Never manufacture ranges.
export const sendProtectedMedia = (upstream, res, title, ranged = false) => {
  if (res.destroyed || res.writableEnded) {
    void upstream.body?.cancel().catch(() => undefined);
    return;
  }
  if (upstream.status === 416) {
    const range = upstream.headers.get('content-range');
    if (range) res.setHeader('Content-Range', range);
    void upstream.body?.cancel().catch(() => undefined);
    return res.status(416).end();
  }
  const type = upstream.headers.get('content-type') || '';
  const range = upstream.headers.get('content-range');
  if (![200, 206].includes(upstream.status) || !upstream.body || /text\/html/i.test(type)
    || (upstream.status === 206 && !range)) {
    void upstream.body?.cancel().catch(() => undefined);
    console.warn('[course-stream-upstream]', { status: upstream.status, ranged });
    return res.status(502).json({ error: 'VideoFetchError', message: 'Could not load this lesson video.' });
  }
  res.status(upstream.status);
  res.setHeader('Content-Type', type || 'video/mp4');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(title || 'lesson-video')}.mp4"`);
  res.setHeader('Cache-Control', 'private, no-store');
  for (const name of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const value = upstream.headers.get(name);
    if (value !== null) res.setHeader(name, value);
  }
  pipeline(Readable.fromWeb(upstream.body), res, error => {
    if (error && !['ERR_STREAM_PREMATURE_CLOSE', 'ECONNRESET'].includes(error.code)) {
      console.warn('[course-stream-interrupted]', { code: error.code || 'stream_error', ranged });
    }
  });
};
