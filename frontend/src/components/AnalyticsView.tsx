import React from 'react';
import { Award, Calendar, Flame, Sun } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { ComputedAnalytics } from '../lib/analytics';
import { useNotivaStore } from '../store/useNotivaStore';
import { PixelCard } from './PixelCard';

interface AnalyticsViewProps {
  analytics: ComputedAnalytics;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ analytics }) => {
  const { lang } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* KPI Tiles */}
      <div className="grid-4">
        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{t.monthlyProgress}</span>
            <Calendar size={16} color="var(--osmon)" />
          </div>
          <div className="font-pixel" style={{ fontSize: 30 }}>{analytics.overallPct}%</div>
          <div className="progress-track" style={{ marginTop: 8 }}>
            <div className="progress-fill" style={{ width: `${analytics.overallPct}%` }} />
          </div>
        </PixelCard>

        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{t.peakDay}</span>
            <Award size={16} color="var(--laym)" />
          </div>
          <div className="font-pixel" style={{ fontSize: 26 }}>
            {analytics.bestWeekday ? t.weekdayFull[analytics.bestWeekday.monIdx] : '—'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {analytics.bestWeekday ? `${analytics.bestWeekday.avgPct}% avg` : ''}
          </div>
        </PixelCard>

        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{t.bestStreak}</span>
            <Flame size={16} color="#F59E0B" />
          </div>
          <div className="font-pixel" style={{ fontSize: 30 }}>
            {analytics.topStreakHabit ? `${analytics.topStreakHabit.bestStreak}d` : '0d'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {analytics.topStreakHabit?.name || '—'}
          </div>
        </PixelCard>

        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>{t.bestTimeOfDay}</span>
            <Sun size={16} color="var(--shaftoli)" />
          </div>
          <div className="font-pixel" style={{ fontSize: 26 }}>
            {analytics.bestTimeOfDay ? t[analytics.bestTimeOfDay.period] : '—'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {analytics.bestTimeOfDay ? `${analytics.bestTimeOfDay.pct}%` : ''}
          </div>
        </PixelCard>
      </div>

      {/* Weekday Effectiveness Chart + Weekly Breakdown */}
      <div className="grid-2">
        <PixelCard>
          <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 14 }}>{t.peakDay} (Mon–Sun)</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {analytics.weekdayStats.map((wd) => {
              const isPeak = analytics.bestWeekday?.monIdx === wd.monIdx;
              return (
                <div key={wd.monIdx} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 34, fontWeight: 700, fontSize: 12.5 }}>
                    {t.weekdayShort[wd.monIdx]}
                  </span>
                  <div className="progress-track" style={{ height: 14 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${wd.avgPct}%`,
                        backgroundColor: isPeak ? 'var(--laym)' : 'var(--osmon)',
                      }}
                    />
                  </div>
                  <span style={{ width: 42, textAlign: 'right', fontWeight: 800, fontSize: 12.5 }}>
                    {wd.avgPct}%
                  </span>
                </div>
              );
            })}
          </div>
        </PixelCard>

        <PixelCard>
          <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 14 }}>
            {t.weekLabel} 1–5
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {analytics.weeks.map((w) => (
              <div key={w.index}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ fontWeight: 700 }}>
                    {t.weekLabel} {w.labelNum} ({w.startDay}–{w.endDay})
                  </span>
                  <span style={{ fontWeight: 800 }}>{w.activeAvgPct}%</span>
                </div>
                <div className="progress-track" style={{ height: 12 }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${w.activeAvgPct}%`, backgroundColor: w.color.main }}
                  />
                </div>
              </div>
            ))}
          </div>
        </PixelCard>
      </div>

      {/* 31-Day Activity Heatmap */}
      <PixelCard>
        <h3 className="font-pixel" style={{ fontSize: 20, marginBottom: 12 }}>
          {t.months[analytics.month]} Heatmap
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(46px, 1fr))', gap: 8 }}>
          {analytics.daily.map((d) => {
            const bg =
              d.pct >= 80
                ? 'var(--laym)'
                : d.pct >= 50
                  ? 'var(--osmon)'
                  : d.pct > 0
                    ? 'var(--shaftoli)'
                    : 'var(--bg-surface)';
            const fg = d.pct > 0 ? '#102A43' : 'var(--text-muted)';
            return (
              <div
                key={d.dateKey}
                style={{
                  borderRadius: 9,
                  padding: '8px 4px',
                  textAlign: 'center',
                  backgroundColor: bg,
                  color: fg,
                  border: d.isToday ? '2px solid var(--malina)' : '1px solid var(--border-main)',
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 13 }}>{d.day}</div>
                <div style={{ fontSize: 10.5, fontWeight: 700 }}>{d.pct}%</div>
              </div>
            );
          })}
        </div>
      </PixelCard>
    </div>
  );
};
