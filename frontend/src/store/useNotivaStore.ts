import { create } from 'zustand';
import {
  DashboardTab,
  Habit,
  Lang,
  LandingSection,
  ScheduleItem,
  Theme,
  TimeSlot,
  UserProfile,
  WorkspaceData,
} from '../types/notiva';
import { api } from '../lib/api';
import { createEmptyWorkspace, getTodayKey } from '../lib/dateUtils';

const STORAGE_KEY = 'notiva_react_state_v2';

function getSystemTheme(): Theme {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

interface PersistedSlice {
  lang: Lang;
  theme: Theme;
  themeManual: boolean;
  habits: Habit[];
  completions: Record<string, Record<string, boolean>>;
  scheduleItems: ScheduleItem[];
  scheduleDone: Record<string, Record<string, boolean>>;
  dayNotes: Record<string, string>;
  hasCreatedFirstItem: boolean;
}

function loadPersisted(): PersistedSlice {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSlice>;
      if (Array.isArray(parsed.habits)) {
        const themeManual = parsed.themeManual === true;
        return {
          lang: parsed.lang || 'uz',
          theme: themeManual ? (parsed.theme === 'light' ? 'light' : 'dark') : getSystemTheme(),
          themeManual,
          habits: parsed.habits,
          completions: parsed.completions || {},
          scheduleItems: Array.isArray(parsed.scheduleItems) ? parsed.scheduleItems : [],
          scheduleDone: parsed.scheduleDone || {},
          dayNotes: parsed.dayNotes || {},
          hasCreatedFirstItem: Boolean(parsed.hasCreatedFirstItem),
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const empty = createEmptyWorkspace();
  return {
    lang: 'uz',
    theme: getSystemTheme(),
    themeManual: false,
    ...empty,
  };
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

function persistAndSync(state: NotivaStore) {
  const slice: PersistedSlice = {
    lang: state.lang,
    theme: state.theme,
    themeManual: state.themeManual,
    habits: state.habits,
    completions: state.completions,
    scheduleItems: state.scheduleItems,
    scheduleDone: state.scheduleDone,
    dayNotes: state.dayNotes,
    hasCreatedFirstItem: state.hasCreatedFirstItem,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slice));
  } catch {
    // ignore quota errors
  }

  if (state.user && state.user.verified) {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      api
        .saveUserWorkspace({
          habits: state.habits,
          completions: state.completions,
          scheduleItems: state.scheduleItems,
          scheduleDone: state.scheduleDone,
          dayNotes: state.dayNotes,
          hasCreatedFirstItem: state.hasCreatedFirstItem,
        })
        .catch(() => undefined);
    }, 350);
  }
}

export interface NotivaStore extends PersistedSlice {
  user: UserProfile | null;
  oauthConfigured: boolean;
  authChecked: boolean;
  landingSection: LandingSection;
  activeTab: DashboardTab;
  selectedYear: number;
  selectedMonth: number;
  selectedScheduleDate: string;
  scheduleFilter: 'all' | TimeSlot;
  catCelebrateNonce: number;
  toastMessage: string | null;

  initAuth: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  setLang: (lang: Lang) => void;
  toggleTheme: () => void;
  setLandingSection: (section: LandingSection) => void;
  setActiveTab: (tab: DashboardTab) => void;
  setMonth: (year: number, month: number) => void;
  setScheduleDate: (dateKey: string) => void;
  setScheduleFilter: (filter: 'all' | TimeSlot) => void;
  logout: () => Promise<void>;
  showToast: (msg: string) => void;

  toggleHabitDay: (habitId: string, dateKey: string) => void;
  addHabit: (data: Omit<Habit, 'id'> & { syncToSchedule?: boolean }) => void;
  updateHabit: (id: string, data: Partial<Habit> & { syncToSchedule?: boolean }) => void;
  deleteHabit: (id: string) => void;

  toggleScheduleItem: (itemId: string, dateKey: string) => void;
  addScheduleItem: (data: Omit<ScheduleItem, 'id'>) => void;
  updateScheduleItem: (id: string, data: Partial<ScheduleItem>) => void;
  deleteScheduleItem: (id: string) => void;
  setDayNote: (dateKey: string, text: string) => void;

  clearCheckmarks: () => void;
  importWorkspace: (rawJson: string) => boolean;
}

const initial = loadPersisted();
const now = new Date();

export const useNotivaStore = create<NotivaStore>((set, get) => ({
  ...initial,
  user: null,
  oauthConfigured: false,
  authChecked: false,
  landingSection: 'home',
  activeTab: 'overview',
  selectedYear: now.getFullYear(),
  selectedMonth: now.getMonth(),
  selectedScheduleDate: getTodayKey(),
  scheduleFilter: 'all',
  catCelebrateNonce: 0,
  toastMessage: null,

  initAuth: async () => {
    try {
      const me = await api.getAuthMe();
      set({
        oauthConfigured: me.configured,
        authChecked: true,
        user: me.authenticated && me.user ? me.user : get().user,
      });
      if (me.authenticated && me.user) {
        const remote = await api.getUserWorkspace().catch(() => null);
        if (remote?.hasData && remote.data) {
          set({
            habits: remote.data.habits || [],
            completions: remote.data.completions || {},
            scheduleItems: remote.data.scheduleItems || [],
            scheduleDone: remote.data.scheduleDone || {},
            dayNotes: remote.data.dayNotes || {},
            hasCreatedFirstItem: Boolean(remote.data.hasCreatedFirstItem),
          });
        }
      }
    } catch {
      set({ authChecked: true });
    }
  },

  setLang: (lang) => {
    set({ lang });
    persistAndSync(get());
  },

  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: next, themeManual: true });
    document.documentElement.dataset.theme = next;
    persistAndSync(get());
  },

  setLandingSection: (landingSection) => set({ landingSection }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setMonth: (selectedYear, selectedMonth) => set({ selectedYear, selectedMonth }),
  setScheduleDate: (selectedScheduleDate) => set({ selectedScheduleDate }),
  setScheduleFilter: (scheduleFilter) => set({ scheduleFilter }),

  loginWithEmail: async (email, password) => {
    const res = await api.loginWithEmail(email, password);
    set({ user: res.user, authChecked: true, activeTab: 'overview' });
    const remote = await api.getUserWorkspace().catch(() => null);
    if (remote?.hasData && remote.data) {
      set({
        habits: remote.data.habits || [],
        completions: remote.data.completions || {},
        scheduleItems: remote.data.scheduleItems || [],
        scheduleDone: remote.data.scheduleDone || {},
        dayNotes: remote.data.dayNotes || {},
        hasCreatedFirstItem: Boolean(remote.data.hasCreatedFirstItem),
      });
    } else {
      const empty = createEmptyWorkspace();
      set({ ...empty });
    }
  },

  registerWithEmail: async (name, email, password) => {
    const res = await api.registerWithEmail(name, email, password);
    const empty = createEmptyWorkspace();
    set({ ...empty, user: res.user, authChecked: true, activeTab: 'overview' });
  },

  logout: async () => {
    await api.logout().catch(() => undefined);
    set({ user: null, activeTab: 'overview' });
  },

  showToast: (toastMessage) => {
    set({ toastMessage });
    setTimeout(() => {
      if (get().toastMessage === toastMessage) set({ toastMessage: null });
    }, 2800);
  },

  toggleHabitDay: (habitId, dateKey) => {
    const state = get();
    const prevHabitMap = { ...(state.completions[habitId] || {}) };
    const nextVal = !prevHabitMap[dateKey];
    if (nextVal) prevHabitMap[dateKey] = true;
    else delete prevHabitMap[dateKey];

    const nextCompletions = { ...state.completions, [habitId]: prevHabitMap };
    const nextScheduleDone = { ...state.scheduleDone };
    for (const item of state.scheduleItems) {
      if (item.habitId === habitId) {
        const dayMap = { ...(nextScheduleDone[dateKey] || {}) };
        if (nextVal) dayMap[item.id] = true;
        else delete dayMap[item.id];
        nextScheduleDone[dateKey] = dayMap;
      }
    }

    set({
      completions: nextCompletions,
      scheduleDone: nextScheduleDone,
      catCelebrateNonce: nextVal ? state.catCelebrateNonce + 1 : state.catCelebrateNonce,
    });
    persistAndSync(get());
  },

  addHabit: (data) => {
    const id = `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newHabit: Habit = {
      id,
      name: data.name.trim(),
      emoji: data.emoji || 'star',
      goal: Math.max(1, Math.min(31, Number(data.goal) || 30)),
      timeSlot: data.timeSlot || 'morning',
      startTime: data.startTime || '',
      endTime: data.endTime || '',
      category: data.category || 'other',
    };

    const nextSchedule = [...get().scheduleItems];
    if (data.syncToSchedule && newHabit.startTime) {
      nextSchedule.push({
        id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        emoji: newHabit.emoji,
        title: newHabit.name,
        startTime: newHabit.startTime,
        endTime: newHabit.endTime || newHabit.startTime,
        priority: 'medium',
        repeat: 'daily',
        dateKey: '',
        habitId: id,
      });
    }

    set({
      habits: [...get().habits, newHabit],
      scheduleItems: nextSchedule,
      hasCreatedFirstItem: true,
    });
    persistAndSync(get());
  },

  updateHabit: (id, data) => {
    const habits = get().habits.map((h) =>
      h.id === id
        ? {
            ...h,
            ...data,
            name: (data.name ?? h.name).trim(),
            goal: Math.max(1, Math.min(31, Number(data.goal ?? h.goal) || 30)),
          }
        : h,
    );
    set({ habits });
    persistAndSync(get());
  },

  deleteHabit: (id) => {
    const nextCompletions = { ...get().completions };
    delete nextCompletions[id];
    set({
      habits: get().habits.filter((h) => h.id !== id),
      completions: nextCompletions,
      scheduleItems: get().scheduleItems.map((s) => (s.habitId === id ? { ...s, habitId: '' } : s)),
    });
    persistAndSync(get());
  },

  toggleScheduleItem: (itemId, dateKey) => {
    const state = get();
    const dayMap = { ...(state.scheduleDone[dateKey] || {}) };
    const nextVal = !dayMap[itemId];
    if (nextVal) dayMap[itemId] = true;
    else delete dayMap[itemId];

    const nextScheduleDone = { ...state.scheduleDone, [dateKey]: dayMap };
    const nextCompletions = { ...state.completions };
    const item = state.scheduleItems.find((s) => s.id === itemId);
    if (item?.habitId) {
      const hMap = { ...(nextCompletions[item.habitId] || {}) };
      if (nextVal) hMap[dateKey] = true;
      else delete hMap[dateKey];
      nextCompletions[item.habitId] = hMap;
    }

    set({
      scheduleDone: nextScheduleDone,
      completions: nextCompletions,
      catCelebrateNonce: nextVal ? state.catCelebrateNonce + 1 : state.catCelebrateNonce,
    });
    persistAndSync(get());
  },

  addScheduleItem: (data) => {
    const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const item: ScheduleItem = {
      id,
      emoji: data.emoji || 'pin',
      title: data.title.trim(),
      startTime: data.startTime || '09:00',
      endTime: data.endTime || '10:00',
      priority: data.priority || 'medium',
      repeat: data.repeat || 'daily',
      dateKey: data.repeat === 'once' ? data.dateKey || get().selectedScheduleDate : '',
      habitId: data.habitId || '',
    };
    set({
      scheduleItems: [...get().scheduleItems, item],
      hasCreatedFirstItem: true,
    });
    persistAndSync(get());
  },

  updateScheduleItem: (id, data) => {
    set({
      scheduleItems: get().scheduleItems.map((s) => (s.id === id ? { ...s, ...data } : s)),
    });
    persistAndSync(get());
  },

  deleteScheduleItem: (id) => {
    set({
      scheduleItems: get().scheduleItems.filter((s) => s.id !== id),
    });
    persistAndSync(get());
  },

  setDayNote: (dateKey, text) => {
    const next = { ...get().dayNotes };
    if (text.trim()) next[dateKey] = text;
    else delete next[dateKey];
    set({ dayNotes: next });
    persistAndSync(get());
  },

  clearCheckmarks: () => {
    set({ completions: {}, scheduleDone: {}, dayNotes: {} });
    persistAndSync(get());
  },

  importWorkspace: (rawJson) => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<WorkspaceData>;
      if (!parsed || !Array.isArray(parsed.habits)) return false;
      set({
        habits: parsed.habits,
        completions: parsed.completions || {},
        scheduleItems: Array.isArray(parsed.scheduleItems) ? parsed.scheduleItems : [],
        scheduleDone: parsed.scheduleDone || {},
        dayNotes: parsed.dayNotes || {},
        hasCreatedFirstItem: true,
      });
      persistAndSync(get());
      return true;
    } catch {
      return false;
    }
  },
}));
