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

export const prefetchStudentRoutes = () => {
  loadDashboardPage();
  loadCoursesPage();
  loadMockTestsPage();
  loadHistoryPage();
  loadProfilePage();
  loadSettingsPage();
  loadTFNGMasteryPage();
};

export const prefetchAdminRoutes = () => {
  loadAdminDashboardPage();
  loadAdminTestsPage();
  loadAdminCoursesPage();
  loadAdminTodayGoalsPage();
  loadAdminVisaPromotionsPage();
  loadAdminStudentResultsPage();
  loadAdminSubmissionsPage();
  loadAdminStudentsPage();
  loadAdminRegisteredStudentsPage();
};
