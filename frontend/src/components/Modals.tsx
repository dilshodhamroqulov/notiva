import React, { useState } from 'react';
import { Download, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { useNotivaStore } from '../store/useNotivaStore';
import { Habit, HabitCategory, Priority, RepeatRule, ScheduleItem, TimeSlot } from '../types/notiva';
import { PixelCard } from './PixelCard';

export const AuthModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { lang, enterDemoMode } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 className="font-pixel" style={{ fontSize: 20 }}>{t.authModalTitle}</h3>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>{t.authModalSubtitle}</p>
          <a href="/api/auth/google" className="btn btn-malina btn-full" style={{ marginBottom: 14 }}>
            {t.ctaGoogle}
          </a>
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-dim)', marginBottom: 14 }}>
            {t.orTryDemo}
          </div>
          <button
            type="button"
            className="btn btn-laym btn-full"
            onClick={() => {
              enterDemoMode();
              onClose();
            }}
          >
            <Sparkles size={15} />
            {t.ctaDemo}
          </button>
        </PixelCard>
      </div>
    </div>
  );
};

export const HabitModal: React.FC<{
  editing?: Habit | null;
  onClose: () => void;
}> = ({ editing, onClose }) => {
  const { lang, addHabit, updateHabit, deleteHabit, showToast } = useNotivaStore();
  const t = TRANSLATIONS[lang];

  const [name, setName] = useState(editing?.name || '');
  const [goal, setGoal] = useState(editing?.goal || 30);
  const [timeSlot, setTimeSlot] = useState<TimeSlot>(editing?.timeSlot || 'morning');
  const [category, setCategory] = useState<HabitCategory>(editing?.category || 'health');
  const [startTime, setStartTime] = useState(editing?.startTime || '07:00');
  const [endTime, setEndTime] = useState(editing?.endTime || '07:30');
  const [syncToSchedule, setSyncToSchedule] = useState(!editing);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      updateHabit(editing.id, { name, goal, timeSlot, category, startTime, endTime });
    } else {
      addHabit({ name, emoji: 'star', goal, timeSlot, category, startTime, endTime, syncToSchedule });
    }
    showToast(t.save);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 className="font-pixel" style={{ fontSize: 20 }}>
              {editing ? t.editHabit : t.addHabit}
            </h3>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>{t.habitName}</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>{t.startTime}</label>
                <input className="input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div className="form-group">
                <label>{t.endTime}</label>
                <input className="input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
            </div>
            <div className="grid-3">
              <div className="form-group">
                <label>{t.monthlyGoal}</label>
                <input className="input" type="number" min={1} max={31} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
              </div>
              <div className="form-group">
                <label>{t.timeSlot}</label>
                <select className="input" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value as TimeSlot)}>
                  <option value="morning">{t.morning}</option>
                  <option value="afternoon">{t.afternoon}</option>
                  <option value="evening">{t.evening}</option>
                </select>
              </div>
              <div className="form-group">
                <label>{t.category}</label>
                <select className="input" value={category} onChange={(e) => setCategory(e.target.value as HabitCategory)}>
                  <option value="health">Health</option>
                  <option value="sport">Sport</option>
                  <option value="study">Study</option>
                  <option value="work">Work</option>
                  <option value="mind">Mind</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            {!editing && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13 }}>
                <input type="checkbox" checked={syncToSchedule} onChange={(e) => setSyncToSchedule(e.target.checked)} />
                <span>{t.syncSchedule}</span>
              </label>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              {editing ? (
                <button
                  type="button"
                  className="btn btn-malina"
                  onClick={() => {
                    deleteHabit(editing.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> {t.delete}
                </button>
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={onClose}>{t.cancel}</button>
                <button type="submit" className="btn btn-laym">{t.save}</button>
              </div>
            </div>
          </form>
        </PixelCard>
      </div>
    </div>
  );
};

export const ScheduleModal: React.FC<{
  editing?: ScheduleItem | null;
  onClose: () => void;
}> = ({ editing, onClose }) => {
  const { lang, habits, selectedScheduleDate, addScheduleItem, updateScheduleItem, deleteScheduleItem, showToast } =
    useNotivaStore();
  const t = TRANSLATIONS[lang];

  const [title, setTitle] = useState(editing?.title || '');
  const [startTime, setStartTime] = useState(editing?.startTime || '09:00');
  const [endTime, setEndTime] = useState(editing?.endTime || '10:00');
  const [priority, setPriority] = useState<Priority>(editing?.priority || 'medium');
  const [repeat, setRepeat] = useState<RepeatRule>(editing?.repeat || 'daily');
  const [habitId, setHabitId] = useState(editing?.habitId || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      updateScheduleItem(editing.id, { title, startTime, endTime, priority, repeat, habitId });
    } else {
      addScheduleItem({
        title,
        emoji: 'pin',
        startTime,
        endTime,
        priority,
        repeat,
        dateKey: repeat === 'once' ? selectedScheduleDate : '',
        habitId,
      });
    }
    showToast(t.save);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 className="font-pixel" style={{ fontSize: 20 }}>
              {editing ? t.editTask : t.addTask}
            </h3>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>{t.taskTitle}</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>{t.startTime}</label>
                <input className="input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>{t.endTime}</label>
                <input className="input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label>{t.priority}</label>
                <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                  <option value="high">{t.high}</option>
                  <option value="medium">{t.medium}</option>
                  <option value="low">{t.low}</option>
                </select>
              </div>
              <div className="form-group">
                <label>{t.repeat}</label>
                <select className="input" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatRule)}>
                  <option value="daily">{t.daily}</option>
                  <option value="weekdays">{t.weekdays}</option>
                  <option value="weekends">{t.weekends}</option>
                  <option value="once">{t.once}</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>{t.linkHabit}</label>
              <select className="input" value={habitId} onChange={(e) => setHabitId(e.target.value)}>
                <option value="">—</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              {editing ? (
                <button
                  type="button"
                  className="btn btn-malina"
                  onClick={() => {
                    deleteScheduleItem(editing.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> {t.delete}
                </button>
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={onClose}>{t.cancel}</button>
                <button type="submit" className="btn btn-laym">{t.save}</button>
              </div>
            </div>
          </form>
        </PixelCard>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const store = useNotivaStore();
  const t = TRANSLATIONS[store.lang];

  const handleExport = () => {
    const payload = JSON.stringify(
      {
        habits: store.habits,
        completions: store.completions,
        scheduleItems: store.scheduleItems,
        scheduleDone: store.scheduleDone,
        dayNotes: store.dayNotes,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notiva-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = store.importWorkspace(String(reader.result || ''));
      store.showToast(ok ? 'Backup restored!' : 'Invalid JSON file');
      if (ok) onClose();
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <PixelCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 className="font-pixel" style={{ fontSize: 20 }}>{t.settings}</h3>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button type="button" className="btn btn-osmon btn-full" onClick={handleExport}>
              <Download size={15} /> {t.exportJson}
            </button>
            <label className="btn btn-full">
              <Upload size={15} /> {t.importJson}
              <input type="file" accept=".json" hidden onChange={handleImport} />
            </label>
            <button
              type="button"
              className="btn btn-laym btn-full"
              onClick={() => {
                store.loadDemoData();
                onClose();
              }}
            >
              <Sparkles size={15} /> {t.loadDemo}
            </button>
            <button
              type="button"
              className="btn btn-malina btn-full"
              onClick={() => {
                store.clearCheckmarks();
                onClose();
              }}
            >
              <Trash2 size={15} /> {t.clearChecks}
            </button>
          </div>
        </PixelCard>
      </div>
    </div>
  );
};
