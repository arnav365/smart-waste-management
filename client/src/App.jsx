import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import ProtectedRoute from './components/common/ProtectedRoute';

// Layouts
import PublicLayout from './components/layout/PublicLayout';
import DashboardLayout from './components/layout/DashboardLayout';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import AboutPage from './pages/public/AboutPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResetPasswordPage from './pages/public/ResetPasswordPage';

// 8 Core SaaS Pages
import DashboardPage from './pages/DashboardPage';
import WasteReportingPage from './pages/WasteReportingPage';
import LiveMapPage from './pages/LiveMapPage';
import MyReportsPage from './pages/MyReportsPage';
import WorkerDashboard from './pages/worker/WorkerDashboard';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';

// Role Detail & Subpages
import ComplaintDetailPage from './pages/resident/ComplaintDetailPage';
import AssignedTasksPage from './pages/worker/AssignedTasksPage';
import TaskDetailPage from './pages/worker/TaskDetailPage';
import CollectionHistoryPage from './pages/worker/CollectionHistoryPage';
import ComplaintManagementPage from './pages/admin/ComplaintManagementPage';
import CollectionTeamPage from './pages/admin/CollectionTeamPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import NotificationsPage from './pages/NotificationsPage';

// System Pages
import StatusPage from './pages/StatusPage';
import NotFoundPage from './pages/system/NotFoundPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Portal Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/status" element={<StatusPage />} />
                <Route path="/404" element={<NotFoundPage />} />
              </Route>

              {/* Unified SaaS Dashboard Routes */}
              <Route element={<DashboardLayout />}>
                {/* Shared Authenticated Routes (Map, Profile, Notifications & Settings) */}
                <Route element={<ProtectedRoute allowedRoles={['resident', 'worker', 'admin']} />}>
                  <Route path="/map" element={<LiveMapPage />} />
                  <Route path="/live-map" element={<LiveMapPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile-settings" element={<ProfileSettingsPage />} />
                  <Route path="/profile" element={<ProfileSettingsPage />} />
                  <Route path="/settings" element={<ProfileSettingsPage />} />
                </Route>

              {/* Citizen Resident Portal (Strictly Resident Role Only) */}
              <Route element={<ProtectedRoute allowedRoles={['resident']} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/report" element={<WasteReportingPage />} />
                <Route path="/waste-reporting" element={<WasteReportingPage />} />
                <Route path="/reports" element={<MyReportsPage />} />
                <Route path="/my-reports" element={<MyReportsPage />} />
                <Route path="/reports/:id" element={<ComplaintDetailPage />} />

                {/* Resident Portal Subroutes */}
                <Route path="/resident" element={<DashboardPage />} />
                <Route path="/resident/report" element={<WasteReportingPage />} />
                <Route path="/resident/complaints" element={<MyReportsPage />} />
                <Route path="/resident/complaints/:id" element={<ComplaintDetailPage />} />
                <Route path="/resident/profile" element={<ProfileSettingsPage />} />
              </Route>

              {/* Collection Worker Protected Routes (Strictly Worker Role Only) */}
              <Route element={<ProtectedRoute allowedRoles={['worker']} />}>
                <Route path="/worker" element={<WorkerDashboard />} />
                <Route path="/worker-dashboard" element={<WorkerDashboard />} />
                <Route path="/worker/tasks" element={<AssignedTasksPage />} />
                <Route path="/worker/tasks/:id" element={<TaskDetailPage />} />
                <Route path="/worker/history" element={<CollectionHistoryPage />} />
              </Route>

              {/* Municipal Admin Protected Routes (Strictly Admin Role Only) */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/admin-dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/complaints" element={<ComplaintManagementPage />} />
                <Route path="/admin/teams" element={<CollectionTeamPage />} />
                <Route path="/admin/map" element={<LiveMapPage />} />
                <Route path="/admin/analytics" element={<AnalyticsPage />} />
                <Route path="/admin/settings" element={<ProfileSettingsPage />} />
              </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Routes>
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  </ToastProvider>
);
}
