import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { EcologicalDataProvider } from './context/EcologicalDataContext';
import MainLayout from './components/layout/MainLayout';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import { LoadingState } from './components/ui/StateBanner';

const ObservatoryPage = lazy(() => import('./pages/ObservatoryPage'));
const CommandCenterPage = lazy(() => import('./pages/CommandCenterPage'));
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
    <EcologicalDataProvider>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/observatory" element={<ObservatoryPage />} />
            <Route path="/command-center" element={<CommandCenterPage />} />
            <Route path="/bias-engine" element={<BiasEnginePage />} />
            <Route path="/psi-vs-p" element={<PsiVsPPage />} />
            <Route path="/field-audit" element={<FieldAuditPage />} />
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
    </EcologicalDataProvider>
  );
}
