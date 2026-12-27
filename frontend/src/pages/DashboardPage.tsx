import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { computeAnalytics } from '../lib/analytics';
import { useNotivaStore } from '../store/useNotivaStore';
import { Habit, ScheduleItem } from '../types/notiva';
import { AnalyticsView } from '../components/AnalyticsView';
import { HabitMatrix } from '../components/HabitMatrix';
import { HabitModal, ScheduleModal } from '../components/Modals';
import { NotivaCat } from '../components/NotivaCat';
import { PixelCard } from '../components/PixelCard';
import { ScheduleView } from '../components/ScheduleView';

interface DashboardPageProps {
  onOpenAuth: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onOpenAuth }) => {
  const {
    lang,
    user,
    activeTab,
    selectedYear,
    selectedMonth,
    habits,
    completions,
    catCelebrateNonce,
  } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleItem | null>(null);

  const analytics = useMemo(
    () => computeAnalytics(selectedYear, selectedMonth, habits, completions),
    [selectedYear, selectedMonth, habits, completions],
  );

  const todayPct = analytics.todayEntry?.pct ?? 0;

  return (
    <main className="container" style={{ paddingBottom: 64, display: 'flex', flexDirection: 'column', gap: 18 }}>
      {user?.provider === 'guest' && (
        <PixelCard style={{ borderColor: 'var(--osmon)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Sparkles size={18} color="var(--osmon)" />
              <span style={{ fontWeight: 600 }}>{t.demoBanner}</span>
            </div>
            <button type="button" className="btn btn-sm btn-malina" onClick={onOpenAuth}>
              {t.ctaGoogle}
            </button>
          </div>
        </PixelCard>
      )}

      {/* Mascot & Daily XP Strip */}
      <PixelCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <NotivaCat celebrateNonce={catCelebrateNonce} size={58} />
            <div>
              <div className="font-pixel" style={{ fontSize: 22 }}>
                {user?.name || t.guestLabel}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {t.todayXp}: <strong>{todayPct}%</strong> · {t.monthlyProgress}: <strong>{analytics.overallPct}%</strong>
              </div>
            </div>
          </div>
          <div style={{ minWidth: 220, flex: '0 1 320px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
              <span style={{ fontWeight: 700 }}>{t.todayXp}</span>
              <span style={{ fontWeight: 800, color: 'var(--laym)' }}>{todayPct} / 100 XP</span>
            </div>
            <div className="progress-track" style={{ height: 10 }}>
              <div className="progress-fill" style={{ width: `${todayPct}%` }} />
            </div>
          </div>
        </div>
      </PixelCard>

      {activeTab === 'overview' && (
        <>
          <AnalyticsView analytics={analytics} />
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

      {habitModalOpen && (
        <HabitModal editing={editingHabit} onClose={() => setHabitModalOpen(false)} />
      )}
      {scheduleModalOpen && (
        <ScheduleModal editing={editingSchedule} onClose={() => setScheduleModalOpen(false)} />
      )}
    </main>
  );
};
