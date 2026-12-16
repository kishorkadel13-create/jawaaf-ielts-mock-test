// Use the existing data layer when present. No answers or personal data are sent.
export function track(event: string, details: Record<string, string> = {}) {
  if (typeof window === 'undefined') return;
  const layer = (window as Window & { dataLayer?: unknown[] }).dataLayer;
  if (Array.isArray(layer)) layer.push({ event, page_path: '/computer-based-ielts-mock-test', ...details });
}
