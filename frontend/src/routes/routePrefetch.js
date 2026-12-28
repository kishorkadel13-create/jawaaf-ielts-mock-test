export const loadDashboardPage = () => import('../pages/DashboardPage');
export const loadMockTestsPage = () => import('../pages/MockTestsPage');
export const loadCoursesPage = () => import('../pages/CoursesPage');
export const loadHistoryPage = () => import('../pages/HistoryPage');
export const loadProfilePage = () => import('../pages/ProfilePage');
export const loadSettingsPage = () => import('../pages/SettingsPage');
export const loadTFNGMasteryPage = () => import('../pages/mastery/TFNGMasteryPage');
export const loadAdminDashboardPage = () => import('../pages/admin/AdminDashboardPage');
export const loadAdminTestsPage = () => import('../pages/admin/AdminTestsPage');
export const loadAdminCoursesPage = () => import('../pages/admin/AdminCoursesPage');
export const loadAdminTodayGoalsPage = () => import('../pages/admin/AdminTodayGoalsPage');
export const loadAdminVisaPromotionsPage = () => import('../pages/admin/AdminVisaPromotionsPage');
export const loadAdminStudentResultsPage = () => import('../pages/admin/AdminStudentResultsPage');
export const loadAdminSubmissionsPage = () => import('../pages/admin/AdminSubmissionsPage');
export const loadAdminStudentsPage = () => import('../pages/admin/AdminStudentsPage');
export const loadAdminRegisteredStudentsPage = () => import('../pages/admin/AdminRegisteredStudentsPage');

const studentRoutes = new Map([
  ['/dashboard', loadDashboardPage], ['/courses', loadCoursesPage], ['/tests', loadMockTestsPage],
  ['/history', loadHistoryPage], ['/profile', loadProfilePage], ['/settings', loadSettingsPage],
  ['/mastery/tfng', loadTFNGMasteryPage],
]);
const adminRoutes = new Map([
  ['/admin', loadAdminDashboardPage], ['/admin/tests', loadAdminTestsPage],
  ['/admin/courses', loadAdminCoursesPage], ['/admin/today-goals', loadAdminTodayGoalsPage],
  ['/admin/visa-promotions', loadAdminVisaPromotionsPage], ['/admin/student-results', loadAdminStudentResultsPage],
  ['/admin/submissions', loadAdminSubmissionsPage], ['/admin/students', loadAdminStudentsPage],
  ['/admin/registered-students', loadAdminRegisteredStudentsPage],
]);

// Warm a route only on sustained hover or keyboard focus. Navigation itself
// always works normally, including offline retries and data-saving devices.
export function installRoutePrefetch(role) {
  const routes = role === 'student' ? studentRoutes : adminRoutes;
  if (role !== 'student' && role !== 'admin' && role !== 'super_admin') return;
  let timer;
  const intent = event => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.origin !== location.origin || link.pathname === location.pathname) return;
    if (event.type === 'pointerover' && event.pointerType !== 'mouse') return;
    const load = routes.get(link.pathname);
    if (!load) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const connection = navigator.connection;
      if (document.hidden || !navigator.onLine || connection?.saveData ||
          ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)) return;
      if (link.isConnected && link.pathname !== location.pathname && link.matches(':hover, :focus-visible')) {
        load().catch(() => {});
      }
    }, 120);
  };
  document.addEventListener('pointerover', intent);
  document.addEventListener('focusin', intent);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('pointerover', intent);
    document.removeEventListener('focusin', intent);
  };
}
