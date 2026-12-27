import React from 'react';
import { ChevronLeft, ChevronRight, Flame, Pencil, Plus } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { ComputedAnalytics } from '../lib/analytics';
import { WEEK_COLORS } from '../lib/dateUtils';
import { useNotivaStore } from '../store/useNotivaStore';
import { Habit } from '../types/notiva';
import { PixelCard } from './PixelCard';

interface HabitMatrixProps {
  analytics: ComputedAnalytics;
  onAddHabit: () => void;
  onEditHabit: (h: Habit) => void;
}

export const HabitMatrix: React.FC<HabitMatrixProps> = ({
  analytics,
  onAddHabit,
  onEditHabit,
}) => {
  const {
    lang,
    selectedYear,
    selectedMonth,
    completions,
    setMonth,
    toggleHabitDay,
  } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  const shiftMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth + delta, 1);
    setMonth(d.getFullYear(), d.getMonth());
  };

  return (
    <PixelCard>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 className="font-pixel" style={{ fontSize: 22 }}>
            {t.months[selectedMonth]} {selectedYear}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {analytics.totalDone} / {analytics.totalGoal} ({analytics.overallPct}%)
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => shiftMonth(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="btn btn-sm" onClick={() => shiftMonth(1)}>
            <ChevronRight size={16} />
          </button>
          <button type="button" className="btn btn-sm btn-laym" onClick={onAddHabit}>
            <Plus size={15} /> {t.addHabit}
          </button>
        </div>
      </div>

      {analytics.habitStats.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-muted)' }}>
          {t.noHabits}
        </div>
      ) : (
        <div className="matrix-scroll">
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="matrix-habit-col">{t.tabHabits}</th>
                {analytics.daily.map((d) => (
                  <th
                    key={d.dateKey}
                    style={{
                      color: d.isToday ? 'var(--osmon)' : undefined,
                      borderBottom: `2px solid ${WEEK_COLORS[d.weekIndex].main}`,
                    }}
                  >
                    {d.day}
                  </th>
                ))}
                <th>%</th>
                <th>{t.streak}</th>
              </tr>
            </thead>
            <tbody>
              {analytics.habitStats.map((h) => (
                <tr key={h.id}>
                  <td className="matrix-habit-col">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{h.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                          {h.startTime ? `${h.startTime}–${h.endTime}` : h.timeSlot} · {h.done}/{h.goal}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => onEditHabit(h)}
                        aria-label={`Edit ${h.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </td>
                  {analytics.daily.map((d) => {
                    const checked = Boolean(completions[h.id]?.[d.dateKey]);
                    const wc = WEEK_COLORS[d.weekIndex];
                    return (
                      <td key={d.dateKey} style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`matrix-cell ${d.isToday ? 'today' : ''}`}
                          onClick={() => toggleHabitDay(h.id, d.dateKey)}
                          style={
                            checked
                              ? { backgroundColor: wc.main, color: wc.text, borderColor: wc.main }
                              : undefined
                          }
                          title={`${h.name} — ${d.dateKey}`}
                        >
                          {checked ? '✓' : ''}
                        </button>
                      </td>
                    );
                  })}
                  <td style={{ textAlign: 'center', fontWeight: 800, fontSize: 12 }}>{h.pct}%</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge" style={{ padding: '2px 7px' }}>
                      <Flame size={12} color="#F59E0B" />
                      {h.currentStreak}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PixelCard>
  );
};
