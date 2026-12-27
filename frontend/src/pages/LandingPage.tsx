import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarCheck, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { useNotivaStore } from '../store/useNotivaStore';
import { NotivaCat } from '../components/NotivaCat';
import { PixelCard } from '../components/PixelCard';
import { PublicLayout } from '../components/PublicLayout';

export const LandingPage: React.FC = () => {
  const { lang, user } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  const previewBars = [
    { label: t.weekdayShort[0], pct: 72 },
    { label: t.weekdayShort[1], pct: 84 },
    { label: t.weekdayShort[2], pct: 94, peak: true },
    { label: t.weekdayShort[3], pct: 78 },
    { label: t.weekdayShort[4], pct: 68 },
    { label: t.weekdayShort[5], pct: 56 },
    { label: t.weekdayShort[6], pct: 48 },
  ];

  return (
    <PublicLayout>
      <main className="container" style={{ paddingBottom: 24 }}>
        <section className="grid-2" style={{ alignItems: 'center', gap: 28, marginBottom: 48, paddingTop: 12 }}>
          <div>
            <span className="badge badge-laym" style={{ marginBottom: 14 }}>
              <Zap size={13} /> {t.tagline}
            </span>
            <h1
              className="font-pixel"
              style={{ fontSize: 'clamp(34px, 5vw, 54px)', lineHeight: 1.08, marginBottom: 16 }}
            >
              {t.heroTitle}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 15.5, marginBottom: 24, maxWidth: 540 }}>
              {t.heroDesc}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {user ? (
                <Link to="/app" className="btn btn-laym">
                  <span>Open Dashboard</span>
                  <ArrowRight size={15} />
                </Link>
              ) : (
                <>
                  <Link to="/signup" className="btn btn-malina">
                    <span>Get Started Free</span>
                    <ArrowRight size={15} />
                  </Link>
                  <Link to="/login" className="btn">
                    {t.navSignIn}
                  </Link>
                </>
              )}
            </div>
          </div>

          <PixelCard>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <span className="badge badge-osmon" style={{ marginBottom: 6 }}>{t.peakDay}</span>
                <div className="font-pixel" style={{ fontSize: 24 }}>{t.weekdayFull[2]} · 94%</div>
              </div>
              <NotivaCat celebrateNonce={1} size={68} />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 150, gap: 10 }}>
              {previewBars.map((b) => (
                <div
                  key={b.label}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${b.pct}%`,
                      borderRadius: 8,
                      background: b.peak ? 'var(--laym)' : 'var(--bg-surface)',
                      border: `1.5px solid ${b.peak ? 'var(--laym)' : 'var(--border-main)'}`,
                    }}
                  />
                  <span style={{ fontSize: 12, fontWeight: 700, color: b.peak ? 'var(--laym)' : 'var(--text-muted)' }}>
                    {b.label}
                  </span>
                </div>
              ))}
            </div>
          </PixelCard>
        </section>

        <div className="checker-bar" style={{ marginBottom: 48 }} />

        <section id="features" style={{ marginBottom: 48 }}>
          <h2 className="font-pixel" style={{ fontSize: 30, marginBottom: 18 }}>{t.featuresTitle}</h2>
          <div className="grid-3">
            <PixelCard>
              <CheckCircle2 size={24} color="var(--laym)" style={{ marginBottom: 10 }} />
              <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 6 }}>31-Day Habit Matrix</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                5 color-coded weekly blocks, streaks, monthly goals, and instant one-click check-ins.
              </p>
            </PixelCard>
            <PixelCard>
              <CalendarCheck size={24} color="var(--osmon)" style={{ marginBottom: 10 }} />
              <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 6 }}>Time-Blocked Schedule</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Morning, afternoon, and evening blocks with automatic two-way sync to your habits.
              </p>
            </PixelCard>
            <PixelCard>
              <BarChart3 size={24} color="var(--malina)" style={{ marginBottom: 10 }} />
              <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 6 }}>Peak-Day Analytics</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Discover your strongest weekday, time-of-day peak, and monthly activity heatmap.
              </p>
            </PixelCard>
          </div>
        </section>

        <section id="how">
          <h2 className="font-pixel" style={{ fontSize: 30, marginBottom: 18 }}>{t.howTitle}</h2>
          <div className="grid-3">
            <PixelCard>
              <span className="badge badge-malina" style={{ marginBottom: 10 }}>01</span>
              <h3 className="font-pixel" style={{ fontSize: 19, marginBottom: 6 }}>Create Your Account</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Sign up with email & password or continue with Google OAuth 2.0 in seconds.
              </p>
            </PixelCard>
            <PixelCard>
              <span className="badge badge-osmon" style={{ marginBottom: 10 }}>02</span>
              <h3 className="font-pixel" style={{ fontSize: 19, marginBottom: 6 }}>Track & Time-Block</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Check off habits on the 31-day matrix and mirror them directly into your daily schedule.
              </p>
            </PixelCard>
            <PixelCard>
              <span className="badge badge-laym" style={{ marginBottom: 10 }}>03</span>
              <h3 className="font-pixel" style={{ fontSize: 19, marginBottom: 6 }}>Optimize Peak Days</h3>
              <p style={{ color: 'var(--text-muted)' }}>
                Use weekday performance rankings and streaks to keep momentum high every week.
              </p>
            </PixelCard>
          </div>
          <div style={{ marginTop: 28, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-dim)', fontSize: 12.5 }}>
            <ShieldCheck size={16} /> End-to-end encrypted sessions with PostgreSQL & Redis cloud sync.
          </div>
        </section>
      </main>
    </PublicLayout>
  );
};
