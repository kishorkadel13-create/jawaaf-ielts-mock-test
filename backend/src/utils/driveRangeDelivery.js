import { Readable } from 'node:stream';

// The affected Drive file returned quota HTML for open-ended and 8 MiB
// requests. A bounded 4 MiB request played and sought successfully for the
// affected lesson. Drive may still enforce file quotas on other requests.
export const DRIVE_RANGE_BYTES = 4 * 1024 * 1024;

export function planDriveRange(range) {
  if (!range) return { range: `bytes=0-${DRIVE_RANGE_BYTES - 1}`, full: true, start: 0 };
  const suffix = /^bytes=-(\d{1,15})$/.exec(range);
  if (suffix) return { range: `bytes=-${Math.min(Number(suffix[1]), DRIVE_RANGE_BYTES)}`, full: false };
  const match = /^bytes=(\d{1,15})-(\d{0,15})$/.exec(range);
  if (!match) throw Object.assign(new Error('Invalid byte range'), { code: 'DRIVE_INVALID_RANGE' });
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start)
    throw Object.assign(new Error('Invalid byte range'), { code: 'DRIVE_INVALID_RANGE' });
  return { range: `bytes=${start}-${Math.min(end, start + DRIVE_RANGE_BYTES - 1)}`, full: false, start };
}

const parseContentRange = response => {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
  if (!match) return null;
  const [start, end, total] = match.slice(1).map(Number);
  return [start, end, total].every(Number.isSafeInteger) && start <= end && end < total
    ? { start, end, total } : null;
};

// For a request without Range, stream contiguous upstream ranges as a
// complete 200 response. Only one chunk is read at a time.
export async function deliverDriveRanges(requestedRange, fetchRange) {
  const plan = planDriveRange(requestedRange);
  const first = await fetchRange(plan.range);
  if (first.status !== 206) return first;
  const initial = parseContentRange(first);
  if (!initial || (plan.start !== undefined && initial.start !== plan.start)
    || initial.end - initial.start + 1 > DRIVE_RANGE_BYTES) {
    await first.body?.cancel();
    throw Object.assign(new Error('Invalid Drive range response'), { code: 'DRIVE_INVALID_RANGE' });
  }
  if (!plan.full || initial.end === initial.total - 1) {
    if (!plan.full) return first;
  }
  const headers = new Headers(first.headers);
  headers.delete('content-range');
  headers.set('content-length', String(initial.total));
  headers.set('accept-ranges', 'bytes');
  const chunks = async function* () {
    let response = first;
    let part = initial;
    try {
      while (true) {
        if (!response.body) throw new Error('Empty Drive range');
        let bytes = 0;
        for await (const chunk of Readable.fromWeb(response.body)) {
          bytes += chunk.length;
          if (bytes > part.end - part.start + 1) throw new Error('Invalid Drive range length');
          yield chunk;
        }
        if (bytes !== part.end - part.start + 1) throw new Error('Incomplete Drive range');
        if (part.end === initial.total - 1) break;
        const start = part.end + 1;
        response = await fetchRange(`bytes=${start}-${Math.min(initial.total - 1, start + DRIVE_RANGE_BYTES - 1)}`);
        part = parseContentRange(response);
        if (response.status !== 206 || !part || part.start !== start || part.total !== initial.total
          || part.end - part.start + 1 > DRIVE_RANGE_BYTES) {
          await response.body?.cancel();
          throw new Error('Inconsistent Drive range');
        }
      }
    } finally {
      if (response.body && !response.body.locked) await response.body.cancel().catch(() => undefined);
    }
  };
  return new Response(Readable.toWeb(Readable.from(chunks())), { status: 200, headers });
}
