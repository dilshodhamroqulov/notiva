import React from 'react';
import { Check, Clock, Link2, Pencil, Plus } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { getScheduleItemsForDate } from '../lib/analytics';
import { useNotivaStore } from '../store/useNotivaStore';
import { ScheduleItem, TimeSlot } from '../types/notiva';
import { PixelCard } from './PixelCard';

interface ScheduleViewProps {
  onAddTask: () => void;
  onEditTask: (item: ScheduleItem) => void;
}

function periodOfTime(startTime: string): TimeSlot {
  const h = parseInt((startTime || '09:00').split(':')[0], 10);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({ onAddTask, onEditTask }) => {
  const {
    lang,
    scheduleItems,
    scheduleDone,
    dayNotes,
    selectedScheduleDate,
    scheduleFilter,
    setScheduleDate,
    setScheduleFilter,
    toggleScheduleItem,
    setDayNote,
  } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  const itemsForDay = getScheduleItemsForDate(scheduleItems, selectedScheduleDate);
  const filtered =
    scheduleFilter === 'all'
      ? itemsForDay
      : itemsForDay.filter((it) => periodOfTime(it.startTime) === scheduleFilter);

  const doneCount = itemsForDay.filter((it) => scheduleDone[selectedScheduleDate]?.[it.id]).length;
  const pct = itemsForDay.length > 0 ? Math.round((doneCount / itemsForDay.length) * 100) : 0;

  return (
    <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)' }}>
      <PixelCard>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="font-pixel" style={{ fontSize: 22 }}>{t.tabSchedule}</h2>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {doneCount}/{itemsForDay.length} ({pct}%)
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="date"
              className="input"
              style={{ width: 'auto', padding: '6px 10px' }}
              value={selectedScheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
            <button type="button" className="btn btn-sm btn-laym" onClick={onAddTask}>
              <Plus size={15} /> {t.addTask}
            </button>
          </div>
        </div>

        <div className="pill-tabs" style={{ marginBottom: 14 }}>
          {(
            [
              ['all', t.all],
              ['morning', t.morning],
              ['afternoon', t.afternoon],
              ['evening', t.evening],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`pill-tab ${scheduleFilter === key ? 'active' : ''}`}
              onClick={() => setScheduleFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 12px', color: 'var(--text-muted)' }}>
              {t.noSchedule}
            </div>
          ) : (
            filtered.map((item) => {
              const isDone = Boolean(scheduleDone[selectedScheduleDate]?.[item.id]);
              return (
                <div key={item.id} className={`schedule-row ${isDone ? 'is-done' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button
                      type="button"
                      className="matrix-cell"
                      onClick={() => toggleScheduleItem(item.id, selectedScheduleDate)}
                      style={
                        isDone
                          ? { backgroundColor: 'var(--laym)', color: '#102A43', borderColor: 'var(--laym)' }
                          : undefined
                      }
                      aria-label={`Toggle ${item.title}`}
                    >
                      {isDone && <Check size={14} strokeWidth={3} />}
                    </button>
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          textDecoration: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12,
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} /> {item.startTime}–{item.endTime}
                        </span>
                        {item.habitId && (
                          <span className="badge badge-osmon" style={{ padding: '1px 7px', fontSize: 10.5 }}>
                            <Link2 size={10} /> Synced
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className={`badge ${
                        item.priority === 'high'
                          ? 'badge-malina'
                          : item.priority === 'medium'
                            ? 'badge-shaftoli'
                            : ''
                      }`}
                    >
                      {item.priority}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onEditTask(item)}
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PixelCard>

      <PixelCard>
        <h3 className="font-pixel" style={{ fontSize: 19, marginBottom: 10 }}>{t.dayNoteTitle}</h3>
        <textarea
          className="input"
          rows={10}
          placeholder={t.dayNotePlaceholder}
          value={dayNotes[selectedScheduleDate] || ''}
          onChange={(e) => setDayNote(selectedScheduleDate, e.target.value)}
          style={{ resize: 'vertical', lineHeight: 1.6 }}
        />
      </PixelCard>
    </div>
  );
};
