const modules = new Set(['writing', 'reading']);
export function validDraftMetadata(input, maxBytes) {
  const { module, filename, size, duration, width, height } = input || {};
  return modules.has(module) && typeof filename === 'string' && filename.toLowerCase().endsWith('.mp4') &&
    Number.isSafeInteger(size) && size > 0 && size <= maxBytes &&
    Number.isFinite(duration) && duration > 0 &&
    Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0;
}
export function isThumbnailPath(path, module, id) {
  if (typeof path !== 'string' || !modules.has(module)) return false;
  const prefix = module + '/' + id + '/thumbnail-';
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(path.slice(prefix.length));
}
