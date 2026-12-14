export const MAX_SUPPORT_ATTACHMENTS = 5;
export const MAX_SUPPORT_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4',
};

const MIME_ALIASES: Record<string, string[]> = {
  'application/pdf': ['application/x-pdf'], 'audio/wav': ['audio/x-wav', 'audio/wave'],
  'audio/mp4': ['audio/x-m4a'], 'audio/mpeg': ['audio/mp3'],
};

export function supportAttachmentMime(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXTENSION[extension] || file.type;
}

export function supportAttachmentError(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  const expected = MIME_BY_EXTENSION[extension];
  if (!expected) return `${file.name}: this file type is not supported.`;
  if (file.size < 1 || file.size > MAX_SUPPORT_ATTACHMENT_BYTES) return `${file.name}: files must be 10 MB or smaller.`;
  const actual = file.type.toLowerCase();
  if (actual && actual !== expected && !(MIME_ALIASES[expected] || []).includes(actual)) return `${file.name}: its file type does not match its extension.`;
  return null;
}

export function mergeSupportFiles(current: File[], incoming: FileList | File[]): { files: File[]; error: string } {
  const files = [...current];
  const errors: string[] = [];
  for (const file of Array.from(incoming)) {
    const error = supportAttachmentError(file);
    if (error) { errors.push(error); continue; }
    if (files.length >= MAX_SUPPORT_ATTACHMENTS) { errors.push(`A message can include up to ${MAX_SUPPORT_ATTACHMENTS} files.`); break; }
    files.push(file);
  }
  return { files, error: errors.join(' ') };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
