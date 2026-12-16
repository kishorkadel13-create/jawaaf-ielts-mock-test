// Only these published, explicitly designated course demos may be opened by the homepage.
export const demoDestinations = {
  'reading-demo': { section: 'reading', lesson: 'e0681086-5ac7-4fc2-86fd-28e28d364147', label: 'Reading' },
  'writing-task-1-demo': { section: 'writing', lesson: 'f634b2e9-0dad-49fc-9f87-c97d1c3084c1', label: 'Writing Task 1' },
} as const;
export type DemoIntent = keyof typeof demoDestinations;
const key = 'jawaaf.pendingDemoIntent';
const lifetime = 24 * 60 * 60 * 1000;

export function parseDemoIntent(value: string | null | undefined): DemoIntent | null {
  return value && Object.prototype.hasOwnProperty.call(demoDestinations, value) ? value as DemoIntent : null;
}
export function rememberDemoIntent(intent: DemoIntent) {
  try { sessionStorage.setItem(key, JSON.stringify({ intent, expires: Date.now() + lifetime })); } catch { /* storage may be unavailable */ }
}
export function clearDemoIntent() {
  try { sessionStorage.removeItem(key); } catch { /* storage may be unavailable */ }
}
export function storedDemoIntent(): DemoIntent | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (typeof entry.expires !== 'number' || entry.expires <= Date.now()) { clearDemoIntent(); return null; }
    return parseDemoIntent(entry.intent);
  } catch { return null; }
}
export function authDemoPath(path: string, intent: DemoIntent | null) {
  if (!intent) return path;
  const [base, query = ''] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('intent', intent);
  return base + '?' + params.toString();
}
export function demoCinemaPath(intent: DemoIntent) {
  const destination = demoDestinations[intent];
  return '/courses?' + new URLSearchParams({ section: destination.section, lesson: destination.lesson, demo: intent }).toString();
}
export function matchesDemoLesson(intent: DemoIntent, section: string, lesson: { id: string; is_published?: boolean; is_demo?: boolean; is_locked?: boolean; has_video?: boolean } | undefined) {
  const destination = demoDestinations[intent];
  return section === destination.section && lesson?.id === destination.lesson &&
    lesson.is_published === true && lesson.is_demo === true && !lesson.is_locked && lesson.has_video !== false;
}
