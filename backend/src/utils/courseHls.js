import { getSignedUrl } from '@aws-sdk/cloudfront-signer';

// Each version is a new private directory. Only allow explicitly migrated lessons.
export function hlsPackage(lessonId, env = process.env) {
  if (!env.COURSE_HLS_VERSIONS || !env.COURSE_CDN_PRIVATE_KEY || !env.COURSE_CDN_KEY_ID ||
      !/^https:\/\/[a-z0-9.-]+$/i.test(env.COURSE_CDN_ORIGIN || '') ||
      !/^[a-z0-9_-]+$/i.test(lessonId)) return null;
  try {
    const version = JSON.parse(env.COURSE_HLS_VERSIONS)[lessonId];
    if (typeof version !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(version)) return null;
    return {
      base: `${env.COURSE_CDN_ORIGIN}/courses/${lessonId}/${version}/`,
      keyPairId: env.COURSE_CDN_KEY_ID,
      privateKey: env.COURSE_CDN_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  } catch { return null; }
}

const playlist = /^(master|360|480|720)\.m3u8$/;
const segment = /^(360|480|720)-\d{6}\.ts$/;

// Only rewrite the simple VOD format emitted by scripts/encode-course.mjs.
// Each request comes back through the same entitlement and session checks.
export function protectedPlaylist(text, session) {
  if (!text.startsWith('#EXTM3U\n') || text.length > 2_000_000) throw Error('Invalid manifest');
  return text.split(/\r?\n/).map(line => {
    if (!line || (line.startsWith('#') && !/URI\s*=/i.test(line))) return line;
    if (!playlist.test(line) && !segment.test(line)) throw Error('Invalid HLS asset');
    return 'video?session=' + encodeURIComponent(session) + '&hls=' + line;
  }).join('\n');
}

export async function sendCourseHls(res, config, file, session, sign = getSignedUrl, load = fetch) {
  res.set('Cache-Control', 'private, no-store');
  res.set('Referrer-Policy', 'no-referrer');
  if (!config || typeof file !== 'string' || (!playlist.test(file) && !segment.test(file))) {
    return res.sendStatus(404);
  }
  try {
    const { base, keyPairId, privateKey } = config;
    const signed = sign({ url: base + file, keyPairId, privateKey,
      dateLessThan: new Date(Date.now() + 60000).toISOString() });
    if (segment.test(file)) return res.redirect(302, signed);
    const response = await load(signed, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return res.sendStatus(502);
    const body = protectedPlaylist(await response.text(), session);
    return res.type('application/vnd.apple.mpegurl').send(body);
  } catch {
    return res.sendStatus(502);
  }
}
