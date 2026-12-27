const decodeAttribute = (value) => value
  .replace(/&amp;/gi, '&')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&#x27;/gi, "'");

const attribute = (tag, name) => {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return match ? decodeAttribute(match[1] ?? match[2]) : '';
};

// Drive may return a GET form for large files instead of a media response.
export const getDriveConfirmationUrl = (html, fileId) => {
  for (const match of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)) {
    const form = match[0];
    const opening = form.slice(0, form.indexOf('>') + 1);
    if (attribute(opening, 'method').toLowerCase() !== 'get') continue;
    let url;
    try { url = new URL(attribute(opening, 'action'), 'https://drive.google.com'); }
    catch { continue; }
    if (url.protocol !== 'https:' || !['drive.google.com', 'drive.usercontent.google.com'].includes(url.hostname)
      || url.port || url.username || url.password) continue;
    const fields = new URLSearchParams();
    for (const input of form.matchAll(/<input\b[^>]*>/gi)) {
      const name = attribute(input[0], 'name');
      if (['id', 'export', 'confirm', 'uuid'].includes(name)) fields.set(name, attribute(input[0], 'value'));
    }
    if (fields.get('id') !== fileId || !fields.get('confirm')) continue;
    url.search = fields.toString();
    return url.href;
  }
  return '';
};

// Drive can return HTTP 200 with an HTML error page instead of media.
export const classifyDriveHtml = (html) => {
  if (/download quota (?:has been )?exceeded|quota exceeded|too many users have (?:viewed|accessed)|too many requests/i.test(html)) return 'DRIVE_QUOTA_EXCEEDED';
  if (/access denied|request access|you need access|sign in to (?:continue|your account)/i.test(html)) return 'DRIVE_ACCESS_DENIED';
  return 'DRIVE_NON_MEDIA_RESPONSE';
};

// Bound HTML inspection so an unexpected response cannot buffer a whole file.
export const readDriveHtml = async (response, limit = 65536) => {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let remaining = limit;
  let html = '';
  try {
    while (remaining > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, remaining);
      html += decoder.decode(chunk, { stream: true });
      remaining -= chunk.byteLength;
    }
    return html + decoder.decode();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
};
