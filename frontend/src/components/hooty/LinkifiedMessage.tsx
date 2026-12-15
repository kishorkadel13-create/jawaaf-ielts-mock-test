import type { ReactNode } from 'react';

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,!?;:]+$/;

/** Render pasted web URLs as safe links while keeping message text as plain text. */
export default function LinkifiedMessage({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  URL_PATTERN.lastIndex = 0;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    const raw = match[0];
    const href = raw.replace(TRAILING_PUNCTUATION, '');
    if (!href) continue;

    let safeUrl: URL;
    try {
      safeUrl = new URL(href);
    } catch {
      continue;
    }
    if (safeUrl.protocol !== 'http:' && safeUrl.protocol !== 'https:') continue;

    const start = match.index;
    const end = start + href.length;
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <a
        key={`${start}-${href}`}
        href={safeUrl.href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all underline underline-offset-2 decoration-current/50 hover:decoration-current"
      >
        {href}
      </a>
    );
    cursor = end;
  }

  if (cursor === 0) return <>{text}</>;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}
