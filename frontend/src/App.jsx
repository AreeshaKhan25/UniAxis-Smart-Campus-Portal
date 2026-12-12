import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import RequireAuth from './components/RequireAuth';
import PortalLayout from './components/PortalLayout';
import PortalChatWidget from './components/PortalChatWidget';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';

import AnimatedIntro from './pages/AnimatedIntro';
import Login from './pages/Login';
import VerifyChallan from './pages/VerifyChallan';

import StudentDashboard from './pages/student/StudentDashboard';
import StudentFees from './pages/student/StudentFees';
import CourseRegistration from './pages/student/CourseRegistration';
import MyCourses from './pages/student/MyCourses';
import MyDateSheet from './pages/student/MyDateSheet';
import StudentExams from './pages/student/StudentExams';
import TakeExam from './pages/student/TakeExam';
import MyResults from './pages/student/MyResults';

import AdminDashboard from './pages/admin/AdminDashboard';
import ManageUsers from './pages/admin/ManageUsers';
import ManageCourses from './pages/admin/ManageCourses';
import ChallanManagement from './pages/admin/ChallanManagement';
import RegistrationControl from './pages/admin/RegistrationControl';
import ManageExams from './pages/admin/ManageExams';
import PublishResults from './pages/admin/PublishResults';
import TeacherAttendance from './pages/teacher/TeacherAttendance';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<AnimatedIntro />} />
                <Route path="/login" element={<Login defaultMode="student" />} />
                <Route path="/admin-login" element={<Login defaultMode="staff" />} />
                <Route path="/verify-challan" element={<VerifyChallan />} />

                {/* Student Protected Routes */}
                <Route
                  path="/student"
                  element={
                    <RequireAuth roles={['student']}>
                      <PortalLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<StudentDashboard />} />
                  <Route path="fees" element={<StudentFees />} />
                  <Route path="register" element={<CourseRegistration />} />
                  <Route path="courses" element={<MyCourses />} />
                  <Route path="datesheet" element={<MyDateSheet />} />
                  <Route path="exams" element={<StudentExams />} />
                  <Route path="exams/:id" element={<TakeExam />} />
                  <Route path="results" element={<MyResults />} />
                </Route>

                {/* Admin Protected Routes */}
                <Route
                  path="/admin"
                  element={
                    <RequireAuth roles={['admin']}>
                      <PortalLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<AdminDashboard />} />
                  <Route path="users" element={<ManageUsers />} />
                  <Route path="courses" element={<ManageCourses />} />
                  <Route path="challans" element={<ChallanManagement />} />
                  <Route path="registration" element={<RegistrationControl />} />
                  <Route path="exams" element={<ManageExams />} />
                  <Route path="results" element={<PublishResults />} />
                </Route>

                {/* Teacher Routes */}
                <Route
                  path="/teacher"
                  element={
                    <RequireAuth roles={['teacher', 'admin']}>
                      <PortalLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<TeacherAttendance />} />
                  <Route path="exams" element={<ManageExams />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>

              {/* Floating Bilingual Helpdesk Assistant (English + Roman Urdu) */}
              <PortalChatWidget />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
