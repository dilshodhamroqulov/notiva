import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { CookiesPage, PrivacyPage, TermsPage } from './pages/LegalPages';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { useNotivaStore } from './store/useNotivaStore';

const ProtectedAppRoute: React.FC = () => {
  const { user, authChecked } = useNotivaStore();
  if (!authChecked) {
    return (
      <div className="auth-page">
        <div className="font-pixel" style={{ fontSize: 20, color: 'var(--text-muted)' }}>
          Loading Notiva...
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <DashboardPage />;
};

const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authChecked } = useNotivaStore();
  if (authChecked && user) return <Navigate to="/app" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  const { theme, toastMessage, initAuth } = useNotivaStore();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <GuestOnlyRoute>
              <SignupPage />
            </GuestOnlyRoute>
          }
        />
        <Route path="/app" element={<ProtectedAppRoute />} />
        <Route path="/app/*" element={<ProtectedAppRoute />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/cookies" element={<CookiesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {toastMessage && <div className="toast">{toastMessage}</div>}
    </BrowserRouter>
  );
};

export default App;
