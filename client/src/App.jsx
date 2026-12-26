import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AuthProvider from './auth/AuthProvider.jsx';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import Layout from './components/layout/Layout.jsx';
import SettingsLayout from './components/layout/SettingsLayout.jsx';
import SideShell from './components/layout/SideShell.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminQueuePage from './pages/AdminQueuePage.jsx';
import AdminUsersPage from './pages/AdminUsersPage.jsx';
import AdminVerificationPage from './pages/AdminVerificationPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import HomePage from './pages/HomePage.jsx';
import HostDashboardPage from './pages/HostDashboardPage.jsx';
import HostProfilePage from './pages/HostProfilePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import SecurityPage from './pages/SecurityPage.jsx';
import TravellerHomePage from './pages/TravellerHomePage.jsx';
import TwoStepPage from './pages/TwoStepPage.jsx';
import VerificationPage from './pages/VerificationPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Full-screen pages with their own header */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify" element={<TwoStepPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Public and traveller pages: white header and footer */}
          <Route element={<Layout />}>
            <Route path="/hosts/:id" element={<HostProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
            <Route element={<ProtectedRoute roles={['traveller']} />}>
              <Route path="/account" element={<TravellerHomePage />} />
              <Route element={<SettingsLayout />}>
                <Route path="/account/profile" element={<ProfilePage />} />
                <Route path="/account/security" element={<SecurityPage />} />
              </Route>
            </Route>
          </Route>

          {/* Host, guide and admin pages: dark side menu */}
          <Route element={<ProtectedRoute roles={['host', 'guide']} />}>
            <Route element={<SideShell area="host" />}>
              <Route path="/host" element={<HostDashboardPage />} />
              <Route path="/host/verification" element={<VerificationPage />} />
              <Route path="/host/profile" element={<ProfilePage inShell />} />
              <Route path="/host/security" element={<SecurityPage inShell />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route element={<SideShell area="admin" />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/verification" element={<AdminVerificationPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route
                path="/admin/listings"
                element={<AdminQueuePage key="listings" queue="pendingListings" />}
              />
              <Route
                path="/admin/disputes"
                element={<AdminQueuePage key="disputes" queue="openDisputes" />}
              />
              <Route
                path="/admin/reports"
                element={<AdminQueuePage key="reports" queue="openReports" />}
              />
              <Route path="/admin/security" element={<SecurityPage inShell />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
