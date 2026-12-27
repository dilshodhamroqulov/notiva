import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { useNotivaStore } from '../store/useNotivaStore';
import { Lang } from '../types/notiva';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, theme, user, setLang, toggleTheme } = useNotivaStore();
  const t = TRANSLATIONS[lang];
  const location = useLocation();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="top-nav">
        <div className="top-nav-inner">
          <Link to="/" className="brand-btn">
            <span className="brand-mark">N</span>
            <span className="brand-name">Notiva</span>
          </Link>

          <nav className="pill-tabs" aria-label="Public navigation">
            <Link to="/" className={`pill-tab ${location.pathname === '/' ? 'active' : ''}`}>
              Home
            </Link>
            <a href="/#features" className="pill-tab">
              {t.navFeatures}
            </a>
            <a href="/#how" className="pill-tab">
              {t.navHow}
            </a>
          </nav>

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
              <Link to="/app" className="btn btn-sm btn-laym">
                <span>Dashboard</span>
                <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-sm">
                  {t.navSignIn}
                </Link>
                <Link to="/signup" className="btn btn-sm btn-malina">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div style={{ flex: 1 }}>{children}</div>

      <footer className="public-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span className="brand-mark">N</span>
                <span className="brand-name">Notiva</span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 320 }}>
                {t.heroDesc}
              </p>
            </div>

            <div>
              <h4 className="footer-heading">Product</h4>
              <div className="footer-links">
                <a href="/#features">{t.navFeatures}</a>
                <a href="/#how">{t.navHow}</a>
                <Link to="/app">Dashboard (/app)</Link>
              </div>
            </div>

            <div>
              <h4 className="footer-heading">Account</h4>
              <div className="footer-links">
                <Link to="/login">Log in</Link>
                <Link to="/signup">Create account</Link>
              </div>
            </div>

            <div>
              <h4 className="footer-heading">Legal</h4>
              <div className="footer-links">
                <Link to="/privacy">Privacy Policy</Link>
                <Link to="/terms">Terms of Service</Link>
                <Link to="/cookies">Cookie & Security Policy</Link>
              </div>
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border-main)',
              paddingTop: 18,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              fontSize: 12.5,
              color: 'var(--text-dim)',
            }}
          >
            <span>© {new Date().getFullYear()} Notiva. All rights reserved.</span>
            <span>notiva.trqsh.uz · Built for speed & consistency</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
