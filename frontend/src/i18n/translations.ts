import { Lang } from '../types/notiva';

export interface Translations {
  tagline: string;
  heroTitle: string;
  heroDesc: string;
  ctaGoogle: string;
  navFeatures: string;
  navHow: string;
  navSignIn: string;
  navLogout: string;
  tabOverview: string;
  tabHabits: string;
  tabSchedule: string;
  tabAnalytics: string;
  addHabit: string;
  addTask: string;
  editHabit: string;
  editTask: string;
  save: string;
  cancel: string;
  delete: string;
  settings: string;
  exportJson: string;
  importJson: string;
  clearChecks: string;
  habitName: string;
  taskTitle: string;
  startTime: string;
  endTime: string;
  monthlyGoal: string;
  timeSlot: string;
  category: string;
  priority: string;
  repeat: string;
  linkHabit: string;
  syncSchedule: string;
  morning: string;
  afternoon: string;
  evening: string;
  all: string;
  high: string;
  medium: string;
  low: string;
  daily: string;
  weekdays: string;
  weekends: string;
  once: string;
  todayXp: string;
  monthlyProgress: string;
  peakDay: string;
  bestStreak: string;
  bestTimeOfDay: string;
  dayNoteTitle: string;
  dayNotePlaceholder: string;
  noHabits: string;
  noSchedule: string;
  weekdayShort: string[];
  weekdayFull: string[];
  months: string[];
  weekLabel: string;
  done: string;
  goal: string;
  streak: string;
  featuresTitle: string;
  howTitle: string;
  authModalTitle: string;
  authModalSubtitle: string;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  uz: {
    tagline: 'Kuningizni o‘yindek rejalang',
    heroTitle: 'Odatlar, kunlik jadval va eng effektiv kunlar tahlili',
    heroDesc:
      'Notiva — 31 kunlik odatlar matritsasi, vaqtga bo‘lingan kunlik jadval va haftaning eng samarali kunini aniqlovchi tezkor platforma.',
    ctaGoogle: 'Google bilan kirish',
    navFeatures: 'Imkoniyatlar',
    navHow: 'Qanday ishlaydi',
    navSignIn: 'Kirish',
    navLogout: 'Chiqish',
    tabOverview: 'Umumiy',
    tabHabits: 'Odatlar (31 kun)',
    tabSchedule: 'Kunlik jadval',
    tabAnalytics: 'Tahlil',
    addHabit: 'Yangi odat',
    addTask: 'Yangi reja',
    editHabit: 'Odatni tahrirlash',
    editTask: 'Rejani tahrirlash',
    save: 'Saqlash',
    cancel: 'Bekor qilish',
    delete: 'O‘chirish',
    settings: 'Sozlamalar',
    exportJson: 'JSON yuklab olish (Backup)',
    importJson: 'JSON dan tiklash',
    clearChecks: 'Barcha belgilarni tozalash',
    habitName: 'Odat nomi',
    taskTitle: 'Vazifa nomi',
    startTime: 'Boshlanish',
    endTime: 'Tugash',
    monthlyGoal: 'Oylik maqsad (kun)',
    timeSlot: 'Kun vaqti',
    category: 'Kategoriya',
    priority: 'Muhimlik',
    repeat: 'Takrorlanish',
    linkHabit: 'Odatga bog‘lash',
    syncSchedule: 'Kunlik jadvalga ham shu vaqtda qo‘shish',
    morning: 'Ertalab',
    afternoon: 'Kunduzi',
    evening: 'Kechqurun',
    all: 'Barchasi',
    high: 'Yuqori',
    medium: 'O‘rta',
    low: 'Past',
    daily: 'Har kuni',
    weekdays: 'Ish kunlari (Du-Ju)',
    weekends: 'Dam olish (Sh-Ya)',
    once: 'Faqat shu sana',
    todayXp: 'Bugungi XP',
    monthlyProgress: 'Oylik natija',
    peakDay: 'Eng effektiv kun',
    bestStreak: 'Eng uzun seriya',
    bestTimeOfDay: 'Eng faol vaqt',
    dayNoteTitle: 'Kunlik eslatma va xulosa',
    dayNotePlaceholder: 'Bugungi asosiy fokus yoki xulosangizni yozing...',
    noHabits: 'Hali odatlar yo‘q. Birinchi odatingizni qo‘shing!',
    noSchedule: 'Bu kun uchun rejalar yo‘q.',
    weekdayShort: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
    weekdayFull: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
    months: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
    weekLabel: 'Hafta',
    done: 'Bajarildi',
    goal: 'Maqsad',
    streak: 'Seriya',
    featuresTitle: 'Barcha imkoniyatlar bir joyda',
    howTitle: '3 oddiy qadamda boshlang',
    authModalTitle: 'Google bilan Notiva’ga kirish',
    authModalSubtitle: 'Shaxsiy odatlaringiz, jadvalingiz va statistikangiz barcha qurilmalarda sinxronlanadi.',
  },
  ru: {
    tagline: 'Планируйте день как игру',
    heroTitle: 'Трекер привычек, расписание дня и аналитика пиковых дней',
    heroDesc:
      'Notiva — 31-дневная матрица привычек, тайм-блокинг дня и аналитика самого продуктивного дня недели.',
    ctaGoogle: 'Войти через Google',
    navFeatures: 'Возможности',
    navHow: 'Как работает',
    navSignIn: 'Войти',
    navLogout: 'Выйти',
    tabOverview: 'Обзор',
    tabHabits: 'Привычки (31 д)',
    tabSchedule: 'Расписание',
    tabAnalytics: 'Аналитика',
    addHabit: 'Новая привычка',
    addTask: 'Новая задача',
    editHabit: 'Редактировать привычку',
    editTask: 'Редактировать задачу',
    save: 'Сохранить',
    cancel: 'Отмена',
    delete: 'Удалить',
    settings: 'Настройки',
    exportJson: 'Скачать JSON (Backup)',
    importJson: 'Восстановить из JSON',
    clearChecks: 'Очистить все отметки',
    habitName: 'Название привычки',
    taskTitle: 'Название задачи',
    startTime: 'Начало',
    endTime: 'Конец',
    monthlyGoal: 'Цель на месяц (дней)',
    timeSlot: 'Время дня',
    category: 'Категория',
    priority: 'Приоритет',
    repeat: 'Повторение',
    linkHabit: 'Связать с привычкой',
    syncSchedule: 'Добавить в расписание на это же время',
    morning: 'Утро',
    afternoon: 'День',
    evening: 'Вечер',
    all: 'Все',
    high: 'Высокий',
    medium: 'Средний',
    low: 'Низкий',
    daily: 'Каждый день',
    weekdays: 'Будни (Пн-Пт)',
    weekends: 'Выходные (Сб-Вс)',
    once: 'Только эта дата',
    todayXp: 'XP за сегодня',
    monthlyProgress: 'Итог месяца',
    peakDay: 'Лучший день',
    bestStreak: 'Лучшая серия',
    bestTimeOfDay: 'Пик активности',
    dayNoteTitle: 'Заметка и итог дня',
    dayNotePlaceholder: 'Запишите главный фокус или заметку дня...',
    noHabits: 'Привычек пока нет. Добавьте первую!',
    noSchedule: 'На этот день задач нет.',
    weekdayShort: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    weekdayFull: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    weekLabel: 'Неделя',
    done: 'Выполнено',
    goal: 'Цель',
    streak: 'Серия',
    featuresTitle: 'Все инструменты в одном месте',
    howTitle: 'Начните за 3 шага',
    authModalTitle: 'Вход в Notiva через Google',
    authModalSubtitle: 'Ваши привычки, расписание и статистика синхронизируются на всех устройствах.',
  },
  en: {
    tagline: 'Plan your day like a game',
    heroTitle: 'Habit tracker, daily schedule & peak-day analytics',
    heroDesc:
      'Notiva combines a 31-day color-coded habit matrix, time-blocked daily planner, and weekday effectiveness analytics built for speed.',
    ctaGoogle: 'Continue with Google',
    navFeatures: 'Features',
    navHow: 'How it works',
    navSignIn: 'Sign in',
    navLogout: 'Sign out',
    tabOverview: 'Overview',
    tabHabits: 'Habits (31d)',
    tabSchedule: 'Schedule',
    tabAnalytics: 'Analytics',
    addHabit: 'New habit',
    addTask: 'New block',
    editHabit: 'Edit habit',
    editTask: 'Edit block',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    settings: 'Settings',
    exportJson: 'Download JSON Backup',
    importJson: 'Restore from JSON',
    clearChecks: 'Clear all checkmarks',
    habitName: 'Habit name',
    taskTitle: 'Task title',
    startTime: 'Start',
    endTime: 'End',
    monthlyGoal: 'Monthly goal (days)',
    timeSlot: 'Time of day',
    category: 'Category',
    priority: 'Priority',
    repeat: 'Repeat',
    linkHabit: 'Link to habit',
    syncSchedule: 'Also add to Daily Schedule at this time',
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    all: 'All',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
    daily: 'Every day',
    weekdays: 'Weekdays (Mon-Fri)',
    weekends: 'Weekends (Sat-Sun)',
    once: 'This date only',
    todayXp: "Today's XP",
    monthlyProgress: 'Monthly progress',
    peakDay: 'Most effective day',
    bestStreak: 'Longest streak',
    bestTimeOfDay: 'Peak time of day',
    dayNoteTitle: 'Daily reflection note',
    dayNotePlaceholder: 'Write your main focus or reflection for today...',
    noHabits: 'No habits yet. Create your first habit to get started!',
    noSchedule: 'No schedule blocks for this date.',
    weekdayShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    weekdayFull: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekLabel: 'Week',
    done: 'Done',
    goal: 'Goal',
    streak: 'Streak',
    featuresTitle: 'Everything you need to stay consistent',
    howTitle: 'Get started in 3 simple steps',
    authModalTitle: 'Sign in to Notiva with Google',
    authModalSubtitle: 'Sync your habits, daily schedule, and analytics securely across all devices.',
  },
};
