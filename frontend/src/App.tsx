import React, { useEffect, useState } from 'react';
import { AuthModal, SettingsModal } from './components/Modals';
import { TopNav } from './components/TopNav';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { useNotivaStore } from './store/useNotivaStore';

export const App: React.FC = () => {
  const { theme, user, toastMessage, initAuth } = useNotivaStore();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  return (
    <>
      <TopNav
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
      />

      {user ? (
        <DashboardPage onOpenAuth={() => setAuthModalOpen(true)} />
      ) : (
        <LandingPage onOpenAuth={() => setAuthModalOpen(true)} />
      )}

      {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} />}
      {settingsModalOpen && <SettingsModal onClose={() => setSettingsModalOpen(false)} />}

      {toastMessage && <div className="toast">{toastMessage}</div>}
    </>
  );
};

export default App;
