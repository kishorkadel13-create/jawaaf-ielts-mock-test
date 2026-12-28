import compression from 'compression';

// Only successful JSON lists. Leave authentication, media ranges, exams,
// downloads and any response already encoded by an upstream service alone.
export const compressLists = compression({
  threshold: 1024,
  level: 5,
  filter(req, res) {
    return req.method === 'GET' && res.statusCode === 200 && !req.headers.range &&
      !res.hasHeader('Content-Range') && !res.hasHeader('Content-Encoding') &&
      /^application\/json\b/i.test(String(res.getHeader('Content-Type'))) &&
      compression.filter(req, res);
  },
});
