import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  Check,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { computeAnalytics, getScheduleItemsForDate } from '../lib/analytics';
import { getTodayKey } from '../lib/dateUtils';
import { useNotivaStore } from '../store/useNotivaStore';
import { DashboardTab, Habit, Lang, ScheduleItem } from '../types/notiva';
import { AnalyticsView } from '../components/AnalyticsView';
import { HabitMatrix } from '../components/HabitMatrix';
import { HabitModal, ScheduleModal, SettingsModal } from '../components/Modals';
import { NotivaCat } from '../components/NotivaCat';
import { PixelCard } from '../components/PixelCard';
import { ScheduleView } from '../components/ScheduleView';

export const DashboardPage: React.FC = () => {
  const {
    lang,
    theme,
    user,
    activeTab,
    selectedYear,
    selectedMonth,
    habits,
    completions,
    scheduleItems,
    scheduleDone,
    catCelebrateNonce,
    setLang,
    toggleTheme,
    setActiveTab,
    toggleHabitDay,
    toggleScheduleItem,
    logout,
  } = useNotivaStore();
  const t = TRANSLATIONS[lang];
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const todayKey = getTodayKey();
  const analytics = useMemo(
    () => computeAnalytics(selectedYear, selectedMonth, habits, completions),
    [selectedYear, selectedMonth, habits, completions],
  );
  const todaySchedule = useMemo(
    () => getScheduleItemsForDate(scheduleItems, todayKey),
    [scheduleItems, todayKey],
  );
  const todayPct = analytics.todayEntry?.pct ?? 0;

  const navItems: Array<{ key: DashboardTab; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: t.tabOverview, icon: <LayoutDashboard size={17} /> },
    { key: 'habits', label: t.tabHabits, icon: <CheckSquare size={17} /> },
    { key: 'schedule', label: t.tabSchedule, icon: <CalendarClock size={17} /> },
    { key: 'analytics', label: t.tabAnalytics, icon: <BarChart3 size={17} /> },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const currentTabTitle = navItems.find((n) => n.key === activeTab)?.label || t.tabOverview;

  return (
    <div className="app-shell">
      {/* Mobile overlay */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Dedicated App Sidebar (NO landing navbar/footer!) */}
      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="brand-mark">N</span>
              <div>
                <div className="brand-name" style={{ lineHeight: 1.1 }}>Notiva</div>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', fontWeight: 700 }}>WORKSPACE</div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-ghost mobile-menu-btn"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 20 }}>
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`app-nav-item ${activeTab === item.key ? 'active' : ''}`}
                onClick={() => selectTab(item.key)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border-main)' }}>
            <button
              type="button"
              className="btn btn-sm btn-laym btn-full"
              onClick={() => {
                setEditingHabit(null);
                setHabitModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <Plus size={15} /> {t.addHabit}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-full"
              onClick={() => {
                setEditingSchedule(null);
                setScheduleModalOpen(true);
                setSidebarOpen(false);
              }}
            >
              <Plus size={15} /> {t.addTask}
            </button>
          </div>
        </div>

        {/* Bottom Workspace Profile & Mascot */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 16, borderTop: '1px solid var(--border-main)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, background: 'var(--bg-surface)' }}>
            <NotivaCat celebrateNonce={catCelebrateNonce} size={42} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                <span>{t.todayXp}</span>
                <span style={{ color: 'var(--laym)' }}>{todayPct}%</span>
              </div>
              <div className="progress-track" style={{ marginTop: 5, height: 6 }}>
                <div className="progress-fill" style={{ width: `${todayPct}%` }} />
              </div>
            </div>
          </div>

          <div style={{ padding: '0 6px' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name || 'Notiva User'}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.email}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <div className="pill-tabs" style={{ flex: 1, justifyContent: 'space-between' }}>
              {(['uz', 'ru', 'en'] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`pill-tab ${lang === code ? 'active' : ''}`}
                  onClick={() => setLang(code)}
                  style={{ flex: 1, padding: '4px 6px', textTransform: 'uppercase', fontSize: 11 }}
                >
                  {code}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-sm" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setSettingsOpen(true)} aria-label="Settings">
              <Settings size={14} />
            </button>
          </div>

          <button type="button" className="btn btn-sm btn-malina btn-full" onClick={() => void handleLogout()}>
            <LogOut size={14} /> {t.navLogout}
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="app-main">
        <header className="app-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <div>
              <h1 className="font-pixel" style={{ fontSize: 22, lineHeight: 1.15 }}>
                {currentTabTitle}
              </h1>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {todayKey} · {analytics.overallPct}% {t.monthlyProgress}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge-laym">{todayPct} XP</span>
            <button
              type="button"
              className="btn btn-sm btn-laym"
              onClick={() => {
                setEditingHabit(null);
                setHabitModalOpen(true);
              }}
            >
              <Plus size={14} /> {t.addHabit}
            </button>
          </div>
        </header>

        <main className="app-content">
          {activeTab === 'overview' && (
            <>
              {/* Today's Quick Focus Split */}
              <div className="grid-2">
                <PixelCard>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h2 className="font-pixel" style={{ fontSize: 19 }}>Today&apos;s Habits</h2>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setActiveTab('habits')}>
                      31-Day Matrix →
                    </button>
                  </div>
                  {habits.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--text-muted)' }}>
                      {t.noHabits}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {habits.slice(0, 6).map((h) => {
                        const checked = Boolean(completions[h.id]?.[todayKey]);
                        return (
                          <div key={h.id} className={`schedule-row ${checked ? 'is-done' : ''}`}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <button
                                type="button"
                                className="matrix-cell"
                                onClick={() => toggleHabitDay(h.id, todayKey)}
                                style={
                                  checked
                                    ? { backgroundColor: 'var(--laym)', color: '#102A43', borderColor: 'var(--laym)' }
                                    : undefined
                                }
                              >
                                {checked && <Check size={14} strokeWidth={3} />}
                              </button>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{h.name}</div>
                                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                                  {h.startTime ? `${h.startTime}–${h.endTime}` : h.timeSlot}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </PixelCard>

                <PixelCard>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h2 className="font-pixel" style={{ fontSize: 19 }}>Today&apos;s Schedule</h2>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setActiveTab('schedule')}>
                      Full Planner →
                    </button>
                  </div>
                  {todaySchedule.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--text-muted)' }}>
                      {t.noSchedule}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {todaySchedule.slice(0, 6).map((item) => {
                        const checked = Boolean(scheduleDone[todayKey]?.[item.id]);
                        return (
                          <div key={item.id} className={`schedule-row ${checked ? 'is-done' : ''}`}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <button
                                type="button"
                                className="matrix-cell"
                                onClick={() => toggleScheduleItem(item.id, todayKey)}
                                style={
                                  checked
                                    ? { backgroundColor: 'var(--osmon)', color: '#102A43', borderColor: 'var(--osmon)' }
                                    : undefined
                                }
                              >
                                {checked && <Check size={14} strokeWidth={3} />}
                              </button>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                                  {item.startTime}–{item.endTime}
                                </div>
                              </div>
                            </div>
                            <span className="badge">{item.priority}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </PixelCard>
              </div>

              <AnalyticsView analytics={analytics} />
            </>
          )}

          {activeTab === 'habits' && (
            <HabitMatrix
              analytics={analytics}
              onAddHabit={() => {
                setEditingHabit(null);
                setHabitModalOpen(true);
              }}
              onEditHabit={(h) => {
                setEditingHabit(h);
                setHabitModalOpen(true);
              }}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleView
              onAddTask={() => {
                setEditingSchedule(null);
                setScheduleModalOpen(true);
              }}
              onEditTask={(item) => {
                setEditingSchedule(item);
                setScheduleModalOpen(true);
              }}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView analytics={analytics} />}
        </main>
      </div>

      {habitModalOpen && (
        <HabitModal editing={editingHabit} onClose={() => setHabitModalOpen(false)} />
      )}
      {scheduleModalOpen && (
        <ScheduleModal editing={editingSchedule} onClose={() => setScheduleModalOpen(false)} />
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
};
