import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { EcologicalDataProvider } from './context/EcologicalDataContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import RouteErrorBoundary from './components/ui/RouteErrorBoundary';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import { LoadingState } from './components/ui/StateBanner';

const ObservatoryPage = lazy(() => import('./pages/ObservatoryPage'));
const LiveMonitoringPage = lazy(() => import('./pages/LiveMonitoringPage'));
const MobileCameraPage = lazy(() => import('./pages/MobileCameraPage'));
const CommandCenterPage = lazy(() => import('./pages/CommandCenterPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const BiasEnginePage = lazy(() => import('./pages/BiasEnginePage'));
const PsiVsPPage = lazy(() => import('./pages/PsiVsPPage'));
const FieldAuditPage = lazy(() => import('./pages/FieldAuditPage'));
const ResearchPage = lazy(() => import('./pages/ResearchPage'));
const DataMethodologyPage = lazy(() => import('./pages/DataMethodologyPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));

function PageFallback() {
  return (
    <main className="gpi-page-container ui-interactive">
      <LoadingState message="Loading ecological intelligence view..." />
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <EcologicalDataProvider>
        <RouteErrorBoundary>
          <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/mobile-camera" element={<MobileCameraPage />} />
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/observatory"
                element={
                  <ProtectedRoute>
                    <ObservatoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/live-monitoring"
                element={
                  <ProtectedRoute>
                    <LiveMonitoringPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/command-center"
                element={
                  <ProtectedRoute>
                    <CommandCenterPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/bias-engine"
                element={
                  <ProtectedRoute>
                    <BiasEnginePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/psi-vs-p"
                element={
                  <ProtectedRoute>
                    <PsiVsPPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/field-audit"
                element={
                  <ProtectedRoute>
                    <FieldAuditPage />
                  </ProtectedRoute>
                }
              />
            <Route path="/research" element={<ResearchPage />} />
            <Route path="/data-methodology" element={<DataMethodologyPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </EcologicalDataProvider>
    </AuthProvider>
  );
}
