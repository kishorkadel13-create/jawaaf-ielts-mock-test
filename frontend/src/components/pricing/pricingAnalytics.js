// Use the existing data layer when configured. Never include student or payment details.
export function track(event, data = {}) {
  if (typeof window !== 'undefined' && Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event, page_path: '/pricing', ...data });
  }
}
