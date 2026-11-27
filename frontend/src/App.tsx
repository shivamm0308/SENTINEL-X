import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { GoogleCallbackPage } from './pages/GoogleCallbackPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OverviewPage } from './pages/OverviewPage';
import { ThreatDetectionPage } from './pages/ThreatDetectionPage';
import { EventExplorerPage } from './pages/EventExplorerPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { InvestigationWorkspacePage } from './pages/InvestigationWorkspacePage';
import { EvidenceVaultPage } from './pages/EvidenceVaultPage';
import { ExplainableAIPage } from './pages/ExplainableAIPage';
import { ResearchLabPage } from './pages/ResearchLabPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#070b14] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<GoogleCallbackPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="threat-detection" element={<ThreatDetectionPage />} />
            <Route path="events" element={<EventExplorerPage />} />
            <Route path="incidents" element={<IncidentsPage />} />
            <Route path="investigation" element={<InvestigationWorkspacePage />} />
            <Route path="evidence" element={<EvidenceVaultPage />} />
            <Route path="explainable-ai" element={<ExplainableAIPage />} />
            <Route path="research-lab" element={<ResearchLabPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
