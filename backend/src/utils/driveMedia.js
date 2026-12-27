import { classifyDriveHtml, getDriveConfirmationUrl, readDriveHtml } from './driveConfirmation.js';

export const getDriveFileId = (value) => {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com' || url.port || url.username || url.password) return '';
    const id = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] || url.searchParams.get('id') || '';
    return /^[A-Za-z0-9_-]+$/.test(id) ? id : '';
  } catch { return ''; }
};

const getDriveDownloadUrl = (value) => {
  const raw = String(value || '').trim();
  const driveFileId = getDriveFileId(raw);
  if (driveFileId) {
    const url = new URL('https://drive.google.com/uc');
    url.searchParams.set('export', 'download');
    url.searchParams.set('id', driveFileId);
    const resourceKey = new URL(raw).searchParams.get('resourcekey');
    if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
    return url.href;
  }
  return raw;
};

const getGoogleCookieHeader = (headers) => {
  const cookies = typeof headers.getSetCookie === 'function'
    ? headers.getSetCookie()
    : String(headers.get('set-cookie') || '').split(/,(?=\s*[^;,]+=)/);

  return cookies
    .map(cookie => cookie.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
};

export const resolveGoogleDriveResponse = async (value, rangeHeader, fetchMedia = fetch, observe = () => {}) => {
  const sourceUrl = getDriveDownloadUrl(value);
  const headers = {
    'User-Agent': 'JawaafIELTSLab/1.0',
    ...(rangeHeader ? { Range: rangeHeader } : {})
  };
  const firstResponse = await fetchMedia(sourceUrl, { headers, redirect: 'follow' });
  observe(firstResponse, 'drive_initial_response');
  const firstContentType = firstResponse.headers.get('content-type') || '';

  if (!/text\/html/i.test(firstContentType)) {
    return firstResponse;
  }

  const confirmationHtml = await readDriveHtml(firstResponse);
  const formUrl = getDriveConfirmationUrl(confirmationHtml, getDriveFileId(value));
  const cookieHeader = getGoogleCookieHeader(firstResponse.headers);
  const hrefMatch = confirmationHtml.match(/href="([^"]*(?:confirm=|download_warning)[^"]*)"/i);
  const confirmMatch = confirmationHtml.match(/[?&]confirm=([0-9A-Za-z_-]+)/i);
  const driveFileId = getDriveFileId(value);
  let confirmedUrl = formUrl;

  if (!confirmedUrl && hrefMatch?.[1]) {
    const decodedHref = hrefMatch[1].replace(/&amp;/g, '&');
    confirmedUrl = decodedHref.startsWith('http')
      ? decodedHref
      : `https://drive.google.com${decodedHref.startsWith('/') ? '' : '/'}${decodedHref}`;
  } else if (!confirmedUrl && confirmMatch?.[1] && driveFileId) {
    confirmedUrl = `https://drive.google.com/uc?export=download&confirm=${confirmMatch[1]}&id=${driveFileId}`;
  }

  if (!confirmedUrl) {
    throw Object.assign(new Error('Drive returned HTML'), { code: classifyDriveHtml(confirmationHtml) });
  }

  const destination = new URL(confirmedUrl);
  if (destination.protocol !== 'https:' || !['drive.google.com', 'drive.usercontent.google.com'].includes(destination.hostname)
    || destination.port || destination.username || destination.password) {
    throw Object.assign(new Error('Invalid Drive confirmation destination'), { code: 'DRIVE_INVALID_DESTINATION' });
  }
  const sameHost = firstResponse.url && new URL(firstResponse.url).origin === destination.origin;
  const response = await fetchMedia(destination.href, {
    headers: {
      ...headers,
      ...(sameHost && cookieHeader ? { Cookie: cookieHeader } : {})
    },
    redirect: 'follow'
  });
  observe(response, 'drive_confirmation_response');
  if (/text\/html/i.test(response.headers.get('content-type') || '')) {
    throw Object.assign(new Error('Drive returned HTML'), { code: classifyDriveHtml(await readDriveHtml(response)) });
  }
  return response;
};
