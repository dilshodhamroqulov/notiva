import { Habit, Lang, ScheduleItem, WeekColor, WorkspaceData } from '../types/notiva';

export const WEEK_COLORS: WeekColor[] = [
  { name: 'malina', main: '#C81E5B', text: '#FFFFFF', soft: 'rgba(200, 30, 91, 0.16)' },
  { name: 'osmon', main: '#56CCF2', text: '#102A43', soft: 'rgba(86, 204, 242, 0.2)' },
  { name: 'laym', main: '#B8EF43', text: '#102A43', soft: 'rgba(184, 239, 67, 0.22)' },
  { name: 'shaftoli', main: '#FFB088', text: '#102A43', soft: 'rgba(255, 176, 136, 0.22)' },
  { name: 'dengiz', main: '#2B4C7E', text: '#FFFFFF', soft: 'rgba(43, 76, 126, 0.22)' },
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

const DEMO_LABELS: Record<
  Lang,
  { habits: Record<string, string>; schedule: Record<string, string>; note: string }
> = {
  uz: {
    habits: {
      h1: '06:00 da uyg‘onish',
      h2: '30 daqiqa yugurish',
      h3: 'Sovuq dush',
      h4: '15 bet kitob o‘qish',
      h5: 'Ingliz tili (30 daq)',
      h6: 'Mashg‘ulot / Sport',
      h7: '2 litr suv ichish',
      h8: '10 daqiqa meditatsiya',
    },
    schedule: {
      s1: 'Erta uyg‘onish va cho‘zilish',
      s2: 'Ertalabki yugurish (30 daq)',
      s3: 'Asosiy ish / Chuqur fokus bloki',
      s4: 'Tushlik va suv balansi (2L)',
      s5: 'Ingliz tili amaliyoti',
      s6: 'Kuch mashqlari / Sport zal',
      s7: 'Kitob o‘qish (15 sahifa)',
      s8: 'Kechki meditatsiya va tahlil',
    },
    note: 'Bugungi asosiy fokus — ertalabki odatlarni to‘liq bajarish va ingliz tili mashg‘ulotini o‘tkazib yubormaslik.',
  },
  ru: {
    habits: {
      h1: 'Подъём в 06:00',
      h2: 'Пробежка 30 минут',
      h3: 'Контрастный душ',
      h4: 'Читать 15 страниц',
      h5: 'Английский (30 мин)',
      h6: 'Тренировка / Спорт',
      h7: 'Выпить 2л воды',
      h8: 'Медитация 10 минут',
    },
    schedule: {
      s1: 'Ранний подъём и зарядка',
      s2: 'Утренняя пробежка (30 мин)',
      s3: 'Главная работа / Глубокий фокус',
      s4: 'Обед и водный баланс (2л)',
      s5: 'Практика английского',
      s6: 'Силовая тренировка / Зал',
      s7: 'Чтение книги (15 страниц)',
      s8: 'Вечерняя медитация и итоги',
    },
    note: 'Главный фокус на сегодня — выполнить утренние привычки и не пропустить английский.',
  },
  en: {
    habits: {
      h1: 'Wake up at 06:00',
      h2: '30 min morning run',
      h3: 'Cold shower',
      h4: 'Read 15 pages',
      h5: 'English practice (30m)',
      h6: 'Workout / Gym',
      h7: 'Drink 2L water',
      h8: '10 min meditation',
    },
    schedule: {
      s1: 'Early wake-up & stretch',
      s2: 'Morning run (30 min)',
      s3: 'Deep work focus block',
      s4: 'Lunch & water balance (2L)',
      s5: 'English language practice',
      s6: 'Strength workout / Gym',
      s7: 'Evening reading (15 pages)',
      s8: 'Evening meditation & review',
    },
    note: 'Main focus today — complete all morning habits and stay consistent with deep work.',
  },
};

export function createDemoWorkspace(lang: Lang = 'uz'): WorkspaceData {
  const dt = DEMO_LABELS[lang] || DEMO_LABELS.uz;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const habits: Habit[] = [
    { id: 'h1', emoji: 'alarm', name: dt.habits.h1, goal: daysInMonth, timeSlot: 'morning', startTime: '06:00', endTime: '06:30', category: 'health' },
    { id: 'h2', emoji: 'run', name: dt.habits.h2, goal: 24, timeSlot: 'morning', startTime: '06:30', endTime: '07:05', category: 'sport' },
    { id: 'h3', emoji: 'shower', name: dt.habits.h3, goal: daysInMonth, timeSlot: 'morning', startTime: '07:10', endTime: '07:35', category: 'health' },
    { id: 'h4', emoji: 'book', name: dt.habits.h4, goal: daysInMonth, timeSlot: 'evening', startTime: '21:00', endTime: '21:30', category: 'study' },
    { id: 'h5', emoji: 'globe', name: dt.habits.h5, goal: 26, timeSlot: 'afternoon', startTime: '15:00', endTime: '15:30', category: 'study' },
    { id: 'h6', emoji: 'dumbbell', name: dt.habits.h6, goal: 20, timeSlot: 'afternoon', startTime: '17:30', endTime: '18:30', category: 'sport' },
    { id: 'h7', emoji: 'water', name: dt.habits.h7, goal: daysInMonth, timeSlot: 'afternoon', startTime: '12:30', endTime: '13:30', category: 'health' },
    { id: 'h8', emoji: 'meditate', name: dt.habits.h8, goal: 25, timeSlot: 'evening', startTime: '22:15', endTime: '22:30', category: 'mind' },
  ];

  const scheduleItems: ScheduleItem[] = [
    { id: 's1', emoji: 'alarm', title: dt.schedule.s1, startTime: '06:00', endTime: '06:30', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h1' },
    { id: 's2', emoji: 'run', title: dt.schedule.s2, startTime: '06:30', endTime: '07:05', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h2' },
    { id: 's3', emoji: 'laptop', title: dt.schedule.s3, startTime: '09:00', endTime: '12:00', priority: 'high', repeat: 'weekdays', dateKey: '', habitId: '' },
    { id: 's4', emoji: 'water', title: dt.schedule.s4, startTime: '12:30', endTime: '13:30', priority: 'medium', repeat: 'daily', dateKey: '', habitId: 'h7' },
    { id: 's5', emoji: 'globe', title: dt.schedule.s5, startTime: '15:00', endTime: '15:30', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h5' },
    { id: 's6', emoji: 'dumbbell', title: dt.schedule.s6, startTime: '17:30', endTime: '18:30', priority: 'medium', repeat: 'weekdays', dateKey: '', habitId: 'h6' },
    { id: 's7', emoji: 'book', title: dt.schedule.s7, startTime: '21:00', endTime: '21:30', priority: 'medium', repeat: 'daily', dateKey: '', habitId: 'h4' },
    { id: 's8', emoji: 'meditate', title: dt.schedule.s8, startTime: '22:15', endTime: '22:30', priority: 'low', repeat: 'daily', dateKey: '', habitId: 'h8' },
  ];

  const weekdayBias: Record<number, number> = {
    0: 0.46,
    1: 0.72,
    2: 0.84,
    3: 0.92,
    4: 0.78,
    5: 0.68,
    6: 0.56,
  };

  const completions: Record<string, Record<string, boolean>> = {};
  const scheduleDone: Record<string, Record<string, boolean>> = {};
  const maxDay = Math.min(todayDay, daysInMonth);

  for (let d = 1; d <= maxDay; d++) {
    const wd = new Date(year, month, d).getDay();
    const dateKey = toDateKey(year, month, d);
    habits.forEach((h, idx) => {
      const hash = Math.sin(d * 17.3 + (idx + 1) * 31.7 + month * 7.1) * 10000;
      const r = hash - Math.floor(hash);
      if (r < weekdayBias[wd]) {
        if (!completions[h.id]) completions[h.id] = {};
        completions[h.id][dateKey] = true;
      }
    });
    if (d >= Math.max(1, maxDay - 2)) {
      scheduleDone[dateKey] = {};
      scheduleItems.forEach((item, idx) => {
        if (item.habitId && completions[item.habitId]?.[dateKey]) {
          scheduleDone[dateKey][item.id] = true;
        } else if (!item.habitId && idx < 3) {
          scheduleDone[dateKey][item.id] = true;
        }
      });
    }
  }

  return {
    habits,
    completions,
    scheduleItems,
    scheduleDone,
    dayNotes: { [getTodayKey()]: dt.note },
    hasCreatedFirstItem: true,
  };
}
