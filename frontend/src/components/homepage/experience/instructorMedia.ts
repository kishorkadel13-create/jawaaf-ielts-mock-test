// Static hosts may return the SPA shell with status 200 for missing files.
export async function hasMedia(url: string, signal: AbortSignal): Promise<boolean> {
  const response = await fetch(url, { method: 'HEAD', signal });
  if (!response.ok) return false;
  const type = (response.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
  if (type.startsWith('video/')) return true;
  if (type !== 'application/octet-stream' && type !== '') return false;
  const partial = await fetch(url, { headers: { Range: 'bytes=0-15' }, signal });
  if (!partial.ok || !partial.body) return false;
  const reader = partial.body.getReader();
  try {
    const { value } = await reader.read();
    return !!value && value.length >= 8 && String.fromCharCode(...value.slice(4, 8)) === 'ftyp';
  } finally { await reader.cancel(); }
}
