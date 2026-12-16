import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';

const loadComputerBasedMockPage = () => import('../pages/ComputerBasedMockPage');
const ComputerBasedMockPage = lazy(loadComputerBasedMockPage);
const loadLandingPage = () => import('../pages/LandingPage');
const loadFeaturesPage = () => import('../pages/FeaturesPage');
const loadPricingPage = () => import('../pages/PricingPage');
const loadAboutPage = () => import('../pages/AboutPage');
const loadContactPage = () => import('../pages/ContactPage');
const loadSeoGuidePage = () => import('../pages/SeoGuidePage');
const loadLoginPage = () => import('../pages/LoginPage');
const loadRegisterPage = () => import('../pages/RegisterPage');
const loadVerifyEmailPage = () => import('../pages/VerifyEmailPage');
const loadForgotPasswordPage = () => import('../pages/ForgotPasswordPage');
const loadResetPasswordPage = () => import('../pages/ResetPasswordPage');

const loadDashboardPage = () => import('../pages/DashboardPage');
const loadMockTestsPage = () => import('../pages/MockTestsPage');
const loadBookSpeakingPage = () => import('../pages/BookSpeakingPage');
const loadCoursesPage = () => import('../pages/CoursesPage');
const loadHistoryPage = () => import('../pages/HistoryPage');
const loadProfilePage = () => import('../pages/ProfilePage');
const loadSettingsPage = () => import('../pages/SettingsPage');
const loadAccessRequestPage = () => import('../pages/AccessRequestPage');
const loadExamInterface = () => import('../pages/ExamInterface');
const loadResultPage = () => import('../pages/ResultPage');
const loadDemoResultPage = () => import('../pages/DemoResultPage');
const loadWritingTask1FeedbackPage = () => import('../pages/feedback/writing-task-1');
const loadWritingTask2FeedbackPage = () => import('../pages/feedback/writing-task-2');
const loadTFNGMasteryPage = () => import('../pages/mastery/TFNGMasteryPage');
import RecordedCoursesTransition from '../components/RecordedCoursesTransition';

const loadAdminDashboardPage = () => import('../pages/admin/AdminDashboardPage');
const loadAdminTestsPage = () => import('../pages/admin/AdminTestsPage');
const loadAdminCoursesPage = () => import('../pages/admin/AdminCoursesPage');
const loadAdminSessionMonitorPage = () => import('../pages/admin/AdminSessionMonitorPage');
const loadAdminRegistrationAnalyticsPage = () => import('../pages/admin/AdminRegistrationAnalyticsPage');
const loadAdminTodayGoalsPage = () => import('../pages/admin/AdminTodayGoalsPage');
const loadAdminVisaPromotionsPage = () => import('../pages/admin/AdminVisaPromotionsPage');
const loadAdminStudentResultsPage = () => import('../pages/admin/AdminStudentResultsPage');
const loadAdminReadingMasteryPage = () => import('../pages/admin/AdminReadingMasteryPage');
const loadAdminTestDetailsPage = () => import('../pages/admin/AdminTestDetailsPage');
const loadAdminAccessPage = () => import('../pages/admin/AdminAccessPage');
const loadAdminSubmissionsPage = () => import('../pages/admin/AdminSubmissionsPage');
const loadAdminStudentsPage = () => import('../pages/admin/AdminStudentsPage');
const loadAdminRegisteredStudentsPage = () => import('../pages/admin/AdminRegisteredStudentsPage');
const loadTeacherDashboardPage = () => import('../pages/admin/TeacherDashboardPage');
const loadTeacherMessagesPage = () => import('../pages/admin/TeacherMessagesPage');
const loadAdminGoodAnswersVideosPage = () => import('../pages/admin/AdminGoodAnswersVideosPage');
const loadAdminHootyPage = () => import('../pages/admin/AdminHootyPage');

const LandingPage = lazy(loadLandingPage);
const FeaturesPage = lazy(loadFeaturesPage);
const PricingPage = lazy(loadPricingPage);
const AboutPage = lazy(loadAboutPage);
const ContactPage = lazy(loadContactPage);
const SeoGuidePage = lazy(loadSeoGuidePage);
const LoginPage = lazy(loadLoginPage);
const RegisterPage = lazy(loadRegisterPage);
const VerifyEmailPage = lazy(loadVerifyEmailPage);
const ForgotPasswordPage = lazy(loadForgotPasswordPage);
const ResetPasswordPage = lazy(loadResetPasswordPage);
const DashboardPage = lazy(loadDashboardPage);
const MockTestsPage = lazy(loadMockTestsPage);
const BookSpeakingPage = lazy(loadBookSpeakingPage);
const CoursesPage = lazy(loadCoursesPage);
const HistoryPage = lazy(loadHistoryPage);
const ProfilePage = lazy(loadProfilePage);
const SettingsPage = lazy(loadSettingsPage);
const AccessRequestPage = lazy(loadAccessRequestPage);
const ExamInterface = lazy(loadExamInterface);
const ResultPage = lazy(loadResultPage);
const DemoResultPage = lazy(loadDemoResultPage);
const WritingTask1FeedbackPage = lazy(loadWritingTask1FeedbackPage);
const WritingTask2FeedbackPage = lazy(loadWritingTask2FeedbackPage);
const TFNGMasteryPage = lazy(loadTFNGMasteryPage);
const AdminDashboardPage = lazy(loadAdminDashboardPage);
const AdminTestsPage = lazy(loadAdminTestsPage);
const AdminCoursesPage = lazy(loadAdminCoursesPage);
const AdminSessionMonitorPage = lazy(loadAdminSessionMonitorPage);
const AdminRegistrationAnalyticsPage = lazy(loadAdminRegistrationAnalyticsPage);
const AdminTodayGoalsPage = lazy(loadAdminTodayGoalsPage);
const AdminVisaPromotionsPage = lazy(loadAdminVisaPromotionsPage);
const AdminStudentResultsPage = lazy(loadAdminStudentResultsPage);
const AdminReadingMasteryPage = lazy(loadAdminReadingMasteryPage);
const AdminTestDetailsPage = lazy(loadAdminTestDetailsPage);
const AdminAccessPage = lazy(loadAdminAccessPage);
const AdminSubmissionsPage = lazy(loadAdminSubmissionsPage);
const AdminStudentsPage = lazy(loadAdminStudentsPage);
const AdminRegisteredStudentsPage = lazy(loadAdminRegisteredStudentsPage);
const TeacherDashboardPage = lazy(loadTeacherDashboardPage);
const TeacherMessagesPage = lazy(loadTeacherMessagesPage);
const AdminGoodAnswersVideosPage = lazy(loadAdminGoodAnswersVideosPage);
const AdminHootyPage = lazy(loadAdminHootyPage);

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

export default function AppRoutes() {
  return (
    <Suspense fallback={(
      <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white text-slate-600">
        <span className="h-9 w-9 animate-spin rounded-full border-4 border-[#1E3A6E]/15 border-t-[#1E3A6E]" />
        <span className="text-sm font-semibold">Loading Jawaaf IELTS Lab…</span>
      </div>
    )}>
      <Routes>
      {/* Public Guest Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/about-us" element={<AboutPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/contact-us" element={<ContactPage />} />
      <Route path="/computer-based-ielts-mock-test" element={<ComputerBasedMockPage />} />
      <Route path="/ielts-classes-in-kathmandu" element={<SeoGuidePage slug="ielts-classes-in-kathmandu" />} />
      <Route path="/best-online-ielts-classes-nepal" element={<SeoGuidePage slug="best-online-ielts-classes-nepal" />} />
      <Route path="/ielts-visa-preparation-nepal" element={<SeoGuidePage slug="ielts-visa-preparation-nepal" />} />
      <Route path="/ielts-recorded-video-courses" element={<SeoGuidePage slug="ielts-recorded-video-courses" />} />
      <Route path="/real-ielts-mock-exam-practice-platform" element={<SeoGuidePage slug="real-ielts-mock-exam-practice-platform" />} />
      <Route path="/ielts-practice-tests-and-questions" element={<SeoGuidePage slug="ielts-practice-tests-and-questions" />} />
      <Route path="/online-ielts-speaking-booking" element={<SeoGuidePage slug="online-ielts-speaking-booking" />} />
      <Route path="/how-to-prepare-for-ielts-in-nepal" element={<SeoGuidePage slug="how-to-prepare-for-ielts-in-nepal" />} />
      <Route path="/computer-based-ielts-vs-paper-based-ielts" element={<SeoGuidePage slug="computer-based-ielts-vs-paper-based-ielts" />} />
      <Route path="/ielts-reading-practice-test" element={<SeoGuidePage slug="ielts-reading-practice-test" />} />
      <Route path="/ielts-listening-practice-test" element={<SeoGuidePage slug="ielts-listening-practice-test" />} />
      <Route path="/ielts-writing-practice-evaluation" element={<SeoGuidePage slug="ielts-writing-practice-evaluation" />} />
      <Route path="/ielts-speaking-practice-mock-test" element={<SeoGuidePage slug="ielts-speaking-practice-mock-test" />} />
      <Route path="/recently-asked-ielts-exam-questions" element={<SeoGuidePage slug="recently-asked-ielts-exam-questions" />} />
      <Route path="/unlimited-ielts-mock-test-and-practice" element={<SeoGuidePage slug="unlimited-ielts-mock-test-and-practice" />} />
      <Route path="/individual-ielts-speaking-writing-feedback" element={<SeoGuidePage slug="individual-ielts-speaking-writing-feedback" />} />
      <Route path="/ielts-classes-in-putalisadak" element={<SeoGuidePage slug="ielts-classes-in-putalisadak" />} />
      <Route path="/pre-ielts-basic-english-nepal" element={<SeoGuidePage slug="pre-ielts-basic-english-nepal" />} />
      <Route path="/ielts-band-7-plus-nepal" element={<SeoGuidePage slug="ielts-band-7-plus-nepal" />} />
      <Route path="/ielts-latest-video-classes-nepal" element={<SeoGuidePage slug="ielts-latest-video-classes-nepal" />} />
      <Route path="/physical-online-ielts-classes-nepal" element={<SeoGuidePage slug="physical-online-ielts-classes-nepal" />} />
      <Route path="/demo-exam" element={<ExamInterface />} />
      <Route path="/demo-result" element={<DemoResultPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Protected Student Portal Routes */}
      <Route 
        path="/book-speaking" 
        element={
          <ProtectedRoute roles={['student']}>
            <BookSpeakingPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute roles={['student']}>
            <DashboardPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/courses" 
        element={
          <ProtectedRoute roles={['student']}>
            <RecordedCoursesTransition>
              <CoursesPage />
            </RecordedCoursesTransition>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/tests" 
        element={
          <ProtectedRoute roles={['student']}>
            <MockTestsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/history" 
        element={
          <ProtectedRoute roles={['student']}>
            <HistoryPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute roles={['student']}>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute roles={['student']}>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route 
        path="/access-request" 
        element={
          <ProtectedRoute roles={['student']}>
            <AccessRequestPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/attempts/:id/exam" 
        element={
          <ProtectedRoute roles={['student']}>
            <ExamInterface />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/attempts/:id/result" 
        element={
          <ProtectedRoute roles={['student', 'admin', 'teacher']}>
            <ResultPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/attempts/:id/writing-task-1-feedback"
        element={
          <ProtectedRoute roles={['student', 'admin', 'teacher']}>
            <WritingTask1FeedbackPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/attempts/:id/writing-task-2-feedback"
        element={
          <ProtectedRoute roles={['student', 'admin', 'teacher']}>
            <WritingTask2FeedbackPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mastery/tfng"
        element={
          <ProtectedRoute roles={['student']}>
            <TFNGMasteryPage mode="entry" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mastery/tfng/design/:attemptId"
        element={
          <ProtectedRoute roles={['student']}>
            <TFNGMasteryPage mode="design" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mastery/tfng/practice/:attemptId"
        element={
          <ProtectedRoute roles={['student']}>
            <TFNGMasteryPage mode="practice" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mastery/tfng/feedback/:passageAttemptId"
        element={
          <ProtectedRoute roles={['student']}>
            <TFNGMasteryPage mode="feedback" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/mastery/tfng/performance/:attemptId"
        element={
          <ProtectedRoute roles={['student']}>
            <TFNGMasteryPage mode="performance" />
          </ProtectedRoute>
        }
      />

      {/* Protected Admin CMS Routes */}
      <Route 
        path="/admin" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminDashboardPage />
          </ProtectedRoute>
        } 
      />
      <Route path="/admin/good-answers-videos" element={<ProtectedRoute adminOnly={true}><AdminGoodAnswersVideosPage /></ProtectedRoute>} />
      <Route path="/admin/hooty" element={<ProtectedRoute adminOnly={true}><AdminHootyPage /></ProtectedRoute>} />
      <Route 
        path="/admin/courses" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminCoursesPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/admin/sessions"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminSessionMonitorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/registration-analytics"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminRegistrationAnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route 
        path="/admin/today-goals" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminTodayGoalsPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/admin/visa-promotions"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminVisaPromotionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/student-results"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminStudentResultsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reading-mastery"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminReadingMasteryPage />
          </ProtectedRoute>
        }
      />
      <Route 
        path="/admin/tests" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminTestsPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/admin/practice-tests/*"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminTestsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/recently-asked-questions/*"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminTestsPage />
          </ProtectedRoute>
        }
      />
      <Route 
        path="/admin/tests/:id" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminTestDetailsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/submissions" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminSubmissionsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/access" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminAccessPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/students" 
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminStudentsPage />
          </ProtectedRoute>
        } 
      />
      <Route
        path="/admin/registered-students"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminRegisteredStudentsPage />
          </ProtectedRoute>
        }
      />

      {/* Protected Teacher Portal Routes */}
      <Route
        path="/teacher/messages"
        element={<ProtectedRoute roles={['teacher','admin','super_admin']}><TeacherMessagesPage /></ProtectedRoute>}
      />
      <Route
        path="/teacher"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/reviews"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/qa"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/tfng-support"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/courses"
        element={
          <ProtectedRoute roles={['teacher']}>
            <Navigate to="/teacher" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/students"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teacher/students/:studentId"
        element={
          <ProtectedRoute roles={['teacher']}>
            <TeacherDashboardPage />
          </ProtectedRoute>
        }
      />

      {/* Fallback route */}
      <Route path="*" element={
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white p-6 text-center text-[#294b77]">
          <h1 className="text-3xl font-bold">Page not found</h1>
          <p>The page you requested could not be found.</p>
          <Link to="/" className="rounded-full bg-[#294b77] px-6 py-3 font-semibold text-white">Back to homepage</Link>
        </main>
      } />
      </Routes>
    </Suspense>
  );
}
