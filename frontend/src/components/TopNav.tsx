import React from 'react';
import { LogOut, Moon, Settings, Sun } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { useNotivaStore } from '../store/useNotivaStore';
import { Lang } from '../types/notiva';

interface TopNavProps {
  onOpenAuth: () => void;
  onOpenSettings: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenAuth, onOpenSettings }) => {
  const {
    lang,
    theme,
    user,
    landingSection,
    activeTab,
    setLang,
    toggleTheme,
    setLandingSection,
    setActiveTab,
    logout,
  } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => (user ? setActiveTab('overview') : setLandingSection('home'))}
        >
          <span className="brand-mark">N</span>
          <span className="brand-name">Notiva</span>
        </button>

        {!user ? (
          <nav className="pill-tabs" aria-label="Landing navigation">
            <button
              type="button"
              className={`pill-tab ${landingSection === 'home' ? 'active' : ''}`}
              onClick={() => setLandingSection('home')}
            >
              Home
            </button>
            <button
              type="button"
              className={`pill-tab ${landingSection === 'features' ? 'active' : ''}`}
              onClick={() => setLandingSection('features')}
            >
              {t.navFeatures}
            </button>
            <button
              type="button"
              className={`pill-tab ${landingSection === 'how' ? 'active' : ''}`}
              onClick={() => setLandingSection('how')}
            >
              {t.navHow}
            </button>
          </nav>
        ) : (
          <nav className="pill-tabs" aria-label="Dashboard navigation">
            {(
              [
                ['overview', t.tabOverview],
                ['habits', t.tabHabits],
                ['schedule', t.tabSchedule],
                ['analytics', t.tabAnalytics],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`pill-tab ${activeTab === key ? 'active' : ''}`}
                onClick={() => setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        <div className="nav-actions">
          <div className="pill-tabs" aria-label="Language">
            {(['uz', 'ru', 'en'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                className={`pill-tab ${lang === code ? 'active' : ''}`}
                onClick={() => setLang(code)}
                style={{ padding: '5px 8px', textTransform: 'uppercase' }}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {user ? (
            <>
              <button type="button" className="btn btn-sm" onClick={onOpenSettings}>
                <Settings size={15} />
              </button>
              <button type="button" className="btn btn-sm btn-malina" onClick={() => void logout()}>
                <LogOut size={14} />
                <span>{user.provider === 'guest' ? t.navExitDemo : t.navLogout}</span>
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-sm btn-malina" onClick={onOpenAuth}>
              {t.navSignIn}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
