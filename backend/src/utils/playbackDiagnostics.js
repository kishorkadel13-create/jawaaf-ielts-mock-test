import { randomUUID } from 'node:crypto';

export const safeByteRange = value => typeof value === 'string' && /^bytes=(?:\d{1,15}-\d{0,15}|-\d{1,15})$/.test(value)
  ? value : value ? 'invalid' : null;
const safeContentRange = value => typeof value === 'string' && /^bytes (?:\d{1,15}-\d{1,15}|\*)\/\d{1,15}$/.test(value) ? value : null;
const safeType = value => {
  const type = String(value || '').split(';')[0].trim().toLowerCase();
  return /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(type) ? type : null;
};

export function createPlaybackDiagnostics(req, res, log = console.info) {
  const requestId = randomUUID();
  const started = Date.now();
  const details = { requestId, hasRange: Boolean(req.headers.range), range: safeByteRange(req.headers.range) };
  res.setHeader('X-Playback-Request-Id', requestId);
  const upstream = (response, stage) => {
    Object.assign(details, {
      stage, upstreamStatus: response.status,
      contentType: safeType(response.headers.get('content-type')),
      contentRange: safeContentRange(response.headers.get('content-range'))
    });
  };
  const failure = (stage, code, error) => {
    details.stage = stage;
    details.code = /^[A-Z0-9_]{1,64}$/.test(code || '') ? code : 'UNKNOWN';
    details.abort = error?.name === 'AbortError';
    details.timeout = error?.name === 'TimeoutError' || error?.cause?.code === 'UND_ERR_CONNECT_TIMEOUT';
  };
  let logged = false;
  const finish = aborted => {
    if (logged) return;
    logged = true;
    log(JSON.stringify({ event: 'protected_video_delivery', ...details, status: res.statusCode, aborted, elapsedMs: Date.now() - started }));
  };
  res.once('finish', () => finish(false));
  res.once('close', () => finish(!res.writableFinished));
  return { upstream, failure };
}
