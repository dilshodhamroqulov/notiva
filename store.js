// Reactive localStorage store with realistic initial demo data and full CRUD
(function () {
  const STORAGE_KEY = 'notiva_app_state_v1';
  const LEGACY_KEY = 'lifestats_web_tracker_v1';
  const ACCOUNTS_PREFIX = 'notiva_account_data_';

  const WEEK_COLORS = [
    { name: 'laym', main: '#D4FF3F', text: '#0A0A0A', soft: 'rgba(212, 255, 63, 0.22)', border: '#0A0A0A', glow: 'rgba(212, 255, 63, 0.35)' },
    { name: 'olive', main: '#A6D42B', text: '#0A0A0A', soft: 'rgba(166, 212, 43, 0.22)', border: '#0A0A0A', glow: 'rgba(166, 212, 43, 0.32)' },
    { name: 'white', main: '#F5F5F5', text: '#0A0A0A', soft: 'rgba(245, 245, 245, 0.18)', border: '#0A0A0A', glow: 'rgba(245, 245, 245, 0.28)' },
    { name: 'moss', main: '#769E1F', text: '#FFFFFF', soft: 'rgba(118, 158, 31, 0.22)', border: '#0A0A0A', glow: 'rgba(118, 158, 31, 0.32)' },
    { name: 'dengiz', main: '#26262B', text: '#D4FF3F', soft: 'rgba(38, 38, 43, 0.28)', border: '#D4FF3F', glow: 'rgba(212, 255, 63, 0.22)' }
  ];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getTodayKey() {
    const now = new Date();
    return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function getSystemTheme() {
    try {
      if (window.matchMedia) {
        if (window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
        if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      }
    } catch { }
    return 'dark';
  }

  function createEmptyWorkspace() {
    return {
      habits: [],
      completions: {},
      scheduleItems: [],
      scheduleDone: {},
      dayNotes: {},
      hasCreatedFirstItem: false
    };
  }

  const DEMO_TEXTS = {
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
        h9: '23:00 da uxlash'
      },
      schedule: {
        s1: 'Erta uyg‘onish va cho‘zilish',
        s2: 'Ertalabki yugurish (30 daq)',
        s3: 'Sovuq dush va nonushta',
        s4: 'Asosiy ish / Chuqur fokus bloki',
        s5: 'Tushlik va suv balansi (2L)',
        s6: 'Ingliz tili amaliyoti',
        s7: 'Kuch mashqlari / Sport zal',
        s8: 'Kitob o‘qish (15 sahifa)',
        s9: 'Kechki meditatsiya va tahlil',
        s10: 'Ekransiz rejim va uyqu'
      },
      note: 'Bugun asosiy fokus — ertalabki odatlarni to‘liq bajarish va ingliz tili mashg‘ulotini o‘tkazib yubormaslik.'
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
        h9: 'Сон в 23:00'
      },
      schedule: {
        s1: 'Ранний подъём и зарядка',
        s2: 'Утренняя пробежка (30 мин)',
        s3: 'Душ и завтрак',
        s4: 'Главная работа / Глубокий фокус',
        s5: 'Обед и водный баланс (2л)',
        s6: 'Практика английского',
        s7: 'Силовая тренировка / Зал',
        s8: 'Чтение книги (15 страниц)',
        s9: 'Вечерняя медитация и итоги',
        s10: 'Режим без экрана и сон'
      },
      note: 'Главный фокус на сегодня — выполнить утренние привычки и не пропустить английский.'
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
        h9: 'Sleep by 23:00'
      },
      schedule: {
        s1: 'Early wake-up & stretch',
        s2: 'Morning run (30 min)',
        s3: 'Cold shower & breakfast',
        s4: 'Deep work focus block',
        s5: 'Lunch & water balance (2L)',
        s6: 'English language practice',
        s7: 'Strength workout / Gym',
        s8: 'Evening reading (15 pages)',
        s9: 'Evening meditation & review',
        s10: 'Screen-free wind-down'
      },
      note: 'Main focus today — complete all morning habits and stay consistent with English practice.'
    }
  };

  function createDemoData(lang = 'uz') {
    const dt = DEMO_TEXTS[lang] || DEMO_TEXTS.uz;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDay = now.getDate();
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();

    const habits = [
      { id: 'h1', emoji: 'alarm', name: dt.habits.h1, goal: daysInCurrentMonth, timeSlot: 'morning', startTime: '06:00', endTime: '06:30', category: 'health' },
      { id: 'h2', emoji: 'run', name: dt.habits.h2, goal: 24, timeSlot: 'morning', startTime: '06:30', endTime: '07:05', category: 'sport' },
      { id: 'h3', emoji: 'shower', name: dt.habits.h3, goal: daysInCurrentMonth, timeSlot: 'morning', startTime: '07:10', endTime: '07:45', category: 'health' },
      { id: 'h4', emoji: 'book', name: dt.habits.h4, goal: daysInCurrentMonth, timeSlot: 'evening', startTime: '21:00', endTime: '21:30', category: 'study' },
      { id: 'h5', emoji: 'globe', name: dt.habits.h5, goal: 26, timeSlot: 'afternoon', startTime: '15:00', endTime: '15:30', category: 'study' },
      { id: 'h6', emoji: 'dumbbell', name: dt.habits.h6, goal: 20, timeSlot: 'afternoon', startTime: '17:30', endTime: '18:30', category: 'sport' },
      { id: 'h7', emoji: 'water', name: dt.habits.h7, goal: daysInCurrentMonth, timeSlot: 'afternoon', startTime: '12:30', endTime: '13:30', category: 'health' },
      { id: 'h8', emoji: 'meditate', name: dt.habits.h8, goal: 25, timeSlot: 'evening', startTime: '22:15', endTime: '22:30', category: 'mind' },
      { id: 'h9', emoji: 'moon', name: dt.habits.h9, goal: daysInCurrentMonth, timeSlot: 'evening', startTime: '23:00', endTime: '23:15', category: 'health' }
    ];

    const scheduleItems = [
      { id: 's1', emoji: 'alarm', title: dt.schedule.s1, startTime: '06:00', endTime: '06:30', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h1' },
      { id: 's2', emoji: 'run', title: dt.schedule.s2, startTime: '06:30', endTime: '07:05', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h2' },
      { id: 's3', emoji: 'shower', title: dt.schedule.s3, startTime: '07:10', endTime: '07:45', priority: 'medium', repeat: 'daily', dateKey: '', habitId: 'h3' },
      { id: 's4', emoji: 'laptop', title: dt.schedule.s4, startTime: '09:00', endTime: '12:00', priority: 'high', repeat: 'weekdays', dateKey: '', habitId: '' },
      { id: 's5', emoji: 'water', title: dt.schedule.s5, startTime: '12:30', endTime: '13:30', priority: 'medium', repeat: 'daily', dateKey: '', habitId: 'h7' },
      { id: 's6', emoji: 'globe', title: dt.schedule.s6, startTime: '15:00', endTime: '15:30', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h5' },
      { id: 's7', emoji: 'dumbbell', title: dt.schedule.s7, startTime: '17:30', endTime: '18:30', priority: 'medium', repeat: 'weekdays', dateKey: '', habitId: 'h6' },
      { id: 's8', emoji: 'book', title: dt.schedule.s8, startTime: '21:00', endTime: '21:30', priority: 'medium', repeat: 'daily', dateKey: '', habitId: 'h4' },
      { id: 's9', emoji: 'meditate', title: dt.schedule.s9, startTime: '22:15', endTime: '22:30', priority: 'low', repeat: 'daily', dateKey: '', habitId: 'h8' },
      { id: 's10', emoji: 'moon', title: dt.schedule.s10, startTime: '23:00', endTime: '23:15', priority: 'high', repeat: 'daily', dateKey: '', habitId: 'h9' }
    ];

    // Deterministic pseudo-random generator with realistic weekday effectiveness profile
    // Wed (3) & Tue (2) peak highest, Sun (0) & Sat (6) lower so effectiveness analytics is vivid
    const weekdayBias = {
      0: 0.46, // Sun
      1: 0.72, // Mon
      2: 0.84, // Tue
      3: 0.91, // Wed (Most effective!)
      4: 0.78, // Thu
      5: 0.68, // Fri
      6: 0.56  // Sat
    };

    const habitStrength = {
      h1: 0.08,
      h2: 0.04,
      h3: 0.06,
      h4: 0.12,
      h5: 0.05,
      h6: -0.06,
      h7: 0.14,
      h8: -0.08,
      h9: 0.02
    };

    const completions = {};
    const scheduleDone = {};
    const maxSeedDay = Math.min(todayDay, daysInCurrentMonth);

    for (let d = 1; d <= maxSeedDay; d++) {
      const dateObj = new Date(year, month, d);
      const wd = dateObj.getDay();
      const dateKey = toDateKey(year, month, d);
      // Slight upward momentum in weeks 2-3
      const weekBoost = d >= 8 && d <= 21 ? 0.08 : (d === maxSeedDay ? -0.15 : 0);

      habits.forEach((h, idx) => {
        const hash = Math.sin(d * 17.3 + (idx + 1) * 31.7 + month * 7.1) * 10000;
        const r = hash - Math.floor(hash); // 0..1
        const prob = Math.max(0.15, Math.min(0.97, weekdayBias[wd] + habitStrength[h.id] + weekBoost));
        if (r < prob) {
          if (!completions[h.id]) completions[h.id] = {};
          completions[h.id][dateKey] = true;
        }
      });

      // Sync linked schedule items for today & recent days
      if (d >= Math.max(1, maxSeedDay - 3)) {
        scheduleDone[dateKey] = {};
        scheduleItems.forEach((item, idx) => {
          if (item.habitId && completions[item.habitId] && completions[item.habitId][dateKey]) {
            scheduleDone[dateKey][item.id] = true;
          } else if (!item.habitId && (d < maxSeedDay || idx < 4)) {
            scheduleDone[dateKey][item.id] = true;
          }
        });
      }
    }

    const todayKey = getTodayKey();
    const dayNotes = {
      [todayKey]: dt.note
    };

    const configClientId = (window.NOTIVA_CONFIG && window.NOTIVA_CONFIG.googleClientId) || '';

    return {
      lang: 'uz',
      theme: getSystemTheme(),
      themeManual: false,
      notificationsEnabled: true,
      hasCreatedFirstItem: true,
      authToken: '',
      user: null,
      googleClientId: configClientId,
      recentGoogleAccounts: [],
      activeView: 'schedule',
      selectedYear: year,
      selectedMonth: month,
      selectedScheduleDate: todayKey,
      schedulePeriodFilter: 'all',
      habits,
      completions,
      scheduleItems,
      scheduleDone,
      dayNotes
    };
  }

  const LEGACY_TEST_EMAILS = new Set(['azizbek.dev@gmail.com', 'malika.notiva@gmail.com']);

  function createLocalOfflineUser() {
    return {
      name: 'Notiva',
      email: '',
      initials: 'NV',
      avatarBg: '#C8102E',
      picture: '',
      provider: 'local',
      verified: false
    };
  }

  function loadState() {
    const configClientId = (window.NOTIVA_CONFIG && window.NOTIVA_CONFIG.googleClientId) || '';
    const isOfflineApp = Boolean(window.NOTIVA_OFFLINE_APP);
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.habits)) {
          // Purge any legacy fake/test accounts from previous builds
          const cleanRecent = Array.isArray(parsed.recentGoogleAccounts)
            ? parsed.recentGoogleAccounts.filter((a) => a && a.email && !LEGACY_TEST_EMAILS.has(String(a.email).toLowerCase()) && a.verified === true)
            : [];
          const isGuestSaved = parsed.user && parsed.user.provider === 'guest';
          const isLegacyLocal = parsed.user && parsed.user.provider === 'local';
          const isLegacyFake = parsed.user && parsed.user.email && LEGACY_TEST_EMAILS.has(String(parsed.user.email).toLowerCase());
          const parsedUser = (!parsed.user || isGuestSaved || isLegacyLocal || isLegacyFake)
            ? null
            : parsed.user;
          const isManual = parsed.themeManual === true;
          const resolvedTheme = isManual
            ? (parsed.theme === 'light' ? 'light' : 'dark')
            : getSystemTheme();
          return {
            ...createDemoData(),
            ...parsed,
            theme: resolvedTheme,
            themeManual: isManual,
            notificationsEnabled: parsed.notificationsEnabled !== false,
            hasCreatedFirstItem: parsed.hasCreatedFirstItem === true || (parsed.habits && parsed.habits.length > 0) || (parsed.scheduleItems && parsed.scheduleItems.length > 0),
            googleClientId: String(parsed.googleClientId || configClientId || '').trim(),
            recentGoogleAccounts: cleanRecent,
            user: parsedUser
          };
        }
      }
    } catch (err) {
      console.warn('Failed to load state from localStorage:', err);
    }
    if (isOfflineApp) {
      const base = createDemoData();
      const empty = createEmptyWorkspace();
      const offlineState = {
        ...base,
        ...empty,
        theme: getSystemTheme(),
        themeManual: false,
        user: null
      };
      saveState(offlineState);
      return offlineState;
    }
    const demo = createDemoData();
    saveState(demo);
    return demo;
  }

  let serverSyncTimer = null;
  let suppressServerSync = false;

  function getCloudOrigin() {
    if (window.NOTIVA_OFFLINE_APP && window.NOTIVA_CONFIG && window.NOTIVA_CONFIG.publicOrigin) {
      return String(window.NOTIVA_CONFIG.publicOrigin).replace(/\/$/, '');
    }
    return '';
  }

  function scheduleServerSync(st) {
    if (suppressServerSync) return;
    const basePayload = {
      habits: st.habits,
      completions: st.completions,
      scheduleItems: st.scheduleItems,
      scheduleDone: st.scheduleDone,
      dayNotes: st.dayNotes,
      notificationsEnabled: st.notificationsEnabled !== false,
      hasCreatedFirstItem: Boolean(st.hasCreatedFirstItem),
      updatedAt: Date.now()
    };

    clearTimeout(serverSyncTimer);
    serverSyncTimer = setTimeout(() => {
      // 1. Windows desktop local disk persistence
      if (window.NOTIVA_LOCAL_SYNC_URL) {
        fetch(window.NOTIVA_LOCAL_SYNC_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...basePayload,
            theme: st.theme,
            lang: st.lang,
            authToken: st.authToken || '',
            user: st.user || null
          })
        }).catch(() => {});
      }

      // 2. Cloud Sync for authenticated users (Google or Email+Password)
      if (!st.user || (st.user.provider !== 'google' && st.user.provider !== 'password') || !st.user.verified) return;
      if (window.NOTIVA_OFFLINE_APP) {
        if (!st.authToken || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
        fetch(getCloudOrigin() + '/api/user/data', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + st.authToken
          },
          body: JSON.stringify(basePayload)
        }).catch(() => {});
      } else {
        fetch('/api/user/data', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'NotivaApp'
          },
          body: JSON.stringify(basePayload)
        }).catch(() => {});
      }
    }, 350);
  }

  function saveState(st) {
    try {
      const toPersist = (st.user && st.user.provider === 'guest')
        ? { ...st, user: null }
        : st;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
      if (st.user && st.user.email && st.user.provider !== 'guest') {
        localStorage.setItem(ACCOUNTS_PREFIX + st.user.email.toLowerCase(), JSON.stringify({
          habits: st.habits,
          completions: st.completions,
          scheduleItems: st.scheduleItems,
          scheduleDone: st.scheduleDone,
          dayNotes: st.dayNotes,
          hasCreatedFirstItem: Boolean(st.hasCreatedFirstItem)
        }));
      }
      scheduleServerSync(st);
    } catch (err) {
      console.warn('Failed to save state to localStorage:', err);
    }
  }

  let state = loadState();
  const listeners = new Set();

  function notify() {
    saveState(state);
    listeners.forEach((fn) => fn(state));
    if (typeof window.syncNotivaReminders === 'function') {
      try { window.syncNotivaReminders(state); } catch { }
    }
  }

  const Store = {
    WEEK_COLORS,
    pad2,
    toDateKey,
    parseDateKey,
    getTodayKey,

    getState() {
      return state;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    setLang(lang) {
      state.lang = lang;
      // Translate built-in demo labels cleanly when exploring Demo Mode
      if (state.user && state.user.provider === 'guest') {
        const dt = DEMO_TEXTS[lang] || DEMO_TEXTS.uz;
        state.habits.forEach((h) => {
          if (dt.habits[h.id]) h.name = dt.habits[h.id];
        });
        state.scheduleItems.forEach((s) => {
          if (dt.schedule[s.id]) s.title = dt.schedule[s.id];
        });
        const tk = getTodayKey();
        if (state.dayNotes[tk] && Object.values(DEMO_TEXTS).some((x) => x.note === state.dayNotes[tk])) {
          state.dayNotes[tk] = dt.note;
        }
      }
      notify();
    },

    setTheme(theme) {
      state.theme = theme === 'light' ? 'light' : 'dark';
      state.themeManual = true;
      notify();
    },

    syncSystemTheme() {
      if (state.themeManual) return;
      const sys = getSystemTheme();
      if (state.theme !== sys) {
        state.theme = sys;
        notify();
      }
    },

    setGoogleClientId(clientId) {
      state.googleClientId = String(clientId || '').trim();
      notify();
    },

    getGoogleClientId() {
      const fromConfig = (window.NOTIVA_CONFIG && window.NOTIVA_CONFIG.googleClientId) || '';
      return String(state.googleClientId || fromConfig || '').trim();
    },

    getCloudOrigin,

    setAuthToken(token) {
      state.authToken = String(token || '').trim();
      notify();
    },

    applyServerWorkspace(data) {
      if (!data || !Array.isArray(data.habits)) return;
      suppressServerSync = true;
      state.habits = data.habits;
      state.completions = data.completions || {};
      state.scheduleItems = Array.isArray(data.scheduleItems) ? data.scheduleItems : state.scheduleItems;
      state.scheduleDone = data.scheduleDone || {};
      state.dayNotes = data.dayNotes || {};
      if (typeof data.notificationsEnabled === 'boolean') {
        state.notificationsEnabled = data.notificationsEnabled;
      }
      state.hasCreatedFirstItem = data.hasCreatedFirstItem === true || state.habits.length > 0 || state.scheduleItems.length > 0;
      notify();
      suppressServerSync = false;
    },

    pushWorkspaceToServer() {
      scheduleServerSync(state);
    },

    loginWithGoogle(profile) {
      const email = String(profile.email || '').trim().toLowerCase();
      const name = String(profile.name || email.split('@')[0] || 'Notiva User').trim();
      const parts = name.split(/\s+/).filter(Boolean);
      const initials = parts.length >= 2
        ? (parts[0][0] + parts[1][0]).toUpperCase()
        : name.slice(0, 2).toUpperCase();

      const palette = ['#D4FF3F', '#A6D42B', '#769E1F', '#F5F5F5'];
      const avatarBg = profile.avatarBg || palette[email.length % palette.length];

      const userObj = {
        name,
        email,
        initials,
        avatarBg,
        picture: profile.picture || '',
        provider: profile.provider || 'google',
        verified: !!profile.verified
      };

      // Load saved workspace for this account email if it exists, otherwise start fresh workspace
      if (email && (userObj.provider === 'google' || userObj.provider === 'password')) {
        let loadedExisting = false;
        try {
          const savedRaw = localStorage.getItem(ACCOUNTS_PREFIX + email);
          if (savedRaw) {
            const savedAcc = JSON.parse(savedRaw);
            if (savedAcc && Array.isArray(savedAcc.habits)) {
              state.habits = savedAcc.habits;
              state.completions = savedAcc.completions || {};
              state.scheduleItems = savedAcc.scheduleItems || state.scheduleItems;
              state.scheduleDone = savedAcc.scheduleDone || {};
              state.dayNotes = savedAcc.dayNotes || {};
              state.hasCreatedFirstItem = savedAcc.hasCreatedFirstItem === true || state.habits.length > 0 || state.scheduleItems.length > 0;
              loadedExisting = true;
            }
          }
        } catch (e) {
          console.warn('Account load failed:', e);
        }

        if (!loadedExisting) {
          const empty = createEmptyWorkspace();
          state.habits = empty.habits;
          state.completions = empty.completions;
          state.scheduleItems = empty.scheduleItems;
          state.scheduleDone = empty.scheduleDone;
          state.dayNotes = empty.dayNotes;
          state.hasCreatedFirstItem = false;
        }

        // Remember verified Google accounts only
        if (userObj.verified) {
          const existing = (state.recentGoogleAccounts || []).filter((a) => a.email.toLowerCase() !== email);
          state.recentGoogleAccounts = [
            { name, email, avatarBg, initials, picture: userObj.picture, verified: true },
            ...existing
          ].slice(0, 4);
        }
      } else if (userObj.provider === 'guest') {
        const demo = createDemoData(state.lang || 'uz');
        state.habits = demo.habits;
        state.completions = demo.completions;
        state.scheduleItems = demo.scheduleItems;
        state.scheduleDone = demo.scheduleDone;
        state.dayNotes = demo.dayNotes;
      }

      state.user = userObj;
      state.activeView = 'schedule';
      notify();
    },

    setNotificationsEnabled(enabled) {
      state.notificationsEnabled = Boolean(enabled);
      notify();
    },

    toggleHabitNotify(habitId) {
      const h = state.habits.find((item) => item.id === habitId);
      if (!h) return null;
      const next = !(h.notify !== false);
      h.notify = next;
      state.scheduleItems.forEach((s) => {
        if (s.habitId === habitId) s.notify = next;
      });
      notify();
      return { habit: h, enabled: next };
    },

    toggleScheduleNotify(itemId) {
      const s = state.scheduleItems.find((item) => item.id === itemId);
      if (!s) return null;
      const next = !(s.notify !== false);
      s.notify = next;
      if (s.habitId) {
        const h = state.habits.find((item) => item.id === s.habitId);
        if (h) h.notify = next;
      }
      notify();
      return { item: s, enabled: next };
    },

    updateUserProfile(updates) {
      if (!state.user) return;
      if (updates.name !== undefined) {
        const cleanName = String(updates.name || '').trim().slice(0, 80);
        if (cleanName) {
          state.user.name = cleanName;
          const parts = cleanName.split(/\s+/).filter(Boolean);
          state.user.initials = parts.length >= 2
            ? (parts[0][0] + parts[1][0]).toUpperCase()
            : cleanName.slice(0, 2).toUpperCase();
        }
      }
      if (updates.picture !== undefined) {
        state.user.picture = String(updates.picture || '');
      }
      notify();
    },

    logout() {
      state.authToken = '';
      state.user = null;
      notify();
    },

    setView(view) {
      state.activeView = view;
      notify();
    },

    setMonth(year, month) {
      state.selectedYear = year;
      state.selectedMonth = month;
      notify();
    },

    setScheduleDate(dateKey) {
      state.selectedScheduleDate = dateKey;
      notify();
    },

    setSchedulePeriodFilter(period) {
      state.schedulePeriodFilter = period;
      notify();
    },

    toggleHabitDay(habitId, dateKey) {
      if (!state.completions[habitId]) state.completions[habitId] = {};
      const nextVal = !state.completions[habitId][dateKey];
      if (nextVal) {
        state.completions[habitId][dateKey] = true;
      } else {
        delete state.completions[habitId][dateKey];
      }

      // Sync any schedule items linked to this habit on that date
      state.scheduleItems.forEach((item) => {
        if (item.habitId === habitId) {
          if (!state.scheduleDone[dateKey]) state.scheduleDone[dateKey] = {};
          if (nextVal) {
            state.scheduleDone[dateKey][item.id] = true;
          } else {
            delete state.scheduleDone[dateKey][item.id];
          }
        }
      });

      notify();
      return nextVal;
    },

    isHabitDone(habitId, dateKey) {
      return Boolean(state.completions[habitId] && state.completions[habitId][dateKey]);
    },

    addHabit(habitData) {
      const id = 'h_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const startTime = String(habitData.startTime || '').trim();
      const endTime = String(habitData.endTime || '').trim();
      const emoji = habitData.emoji || 'star';
      const name = habitData.name.trim();
      const notifyOn = habitData.notify !== false;
      state.habits.push({
        id,
        emoji,
        name,
        goal: Math.max(1, Math.min(31, Number(habitData.goal) || 30)),
        timeSlot: habitData.timeSlot || 'morning',
        startTime,
        endTime,
        notify: notifyOn,
        category: habitData.category || 'other'
      });
      state.hasCreatedFirstItem = true;

      // Optionally mirror this habit onto Daily Schedule at its exact time
      if (habitData.syncToSchedule && startTime) {
        const sid = 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        state.scheduleItems.push({
          id: sid,
          emoji,
          title: name,
          startTime,
          endTime: endTime || startTime,
          priority: 'medium',
          repeat: 'daily',
          dateKey: '',
          notify: notifyOn,
          habitId: id
        });
      }
      notify();
    },

    updateHabit(id, updates) {
      const idx = state.habits.findIndex((h) => h.id === id);
      if (idx === -1) return;
      const prev = state.habits[idx];
      const nextStart = updates.startTime !== undefined ? String(updates.startTime || '').trim() : (prev.startTime || '');
      const nextEnd = updates.endTime !== undefined ? String(updates.endTime || '').trim() : (prev.endTime || '');
      const nextName = (updates.name || prev.name).trim();
      const nextEmoji = updates.emoji || prev.emoji;
      const nextNotify = updates.notify !== undefined ? Boolean(updates.notify) : (prev.notify !== false);

      state.habits[idx] = {
        ...prev,
        emoji: nextEmoji,
        name: nextName,
        goal: Math.max(1, Math.min(31, Number(updates.goal) || prev.goal)),
        timeSlot: updates.timeSlot || prev.timeSlot,
        startTime: nextStart,
        endTime: nextEnd,
        notify: nextNotify,
        category: updates.category || prev.category
      };

      const linkedItem = state.scheduleItems.find((s) => s.habitId === id);
      if (linkedItem && nextStart) {
        linkedItem.title = nextName;
        linkedItem.emoji = nextEmoji;
        linkedItem.startTime = nextStart;
        linkedItem.endTime = nextEnd || nextStart;
        linkedItem.notify = nextNotify;
      } else if (!linkedItem && updates.syncToSchedule && nextStart) {
        const sid = 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        state.scheduleItems.push({
          id: sid,
          emoji: nextEmoji,
          title: nextName,
          startTime: nextStart,
          endTime: nextEnd || nextStart,
          priority: 'medium',
          repeat: 'daily',
          dateKey: '',
          notify: nextNotify,
          habitId: id
        });
      }
      notify();
    },

    deleteHabit(id) {
      state.habits = state.habits.filter((h) => h.id !== id);
      delete state.completions[id];
      state.scheduleItems.forEach((item) => {
        if (item.habitId === id) item.habitId = '';
      });
      notify();
    },

    getScheduleItemsForDate(dateKey) {
      const dateObj = parseDateKey(dateKey);
      const wd = dateObj.getDay(); // 0=Sun..6=Sat
      return state.scheduleItems
        .filter((item) => {
          if (item.repeat === 'daily') return true;
          if (item.repeat === 'weekdays') return wd >= 1 && wd <= 5;
          if (item.repeat === 'weekends') return wd === 0 || wd === 6;
          if (item.repeat === 'once') return item.dateKey === dateKey;
          return true;
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
    },

    isScheduleDone(itemId, dateKey) {
      return Boolean(state.scheduleDone[dateKey] && state.scheduleDone[dateKey][itemId]);
    },

    toggleScheduleItem(itemId, dateKey) {
      if (!state.scheduleDone[dateKey]) state.scheduleDone[dateKey] = {};
      const nextVal = !state.scheduleDone[dateKey][itemId];
      if (nextVal) {
        state.scheduleDone[dateKey][itemId] = true;
      } else {
        delete state.scheduleDone[dateKey][itemId];
      }

      // Sync linked habit automatically!
      const item = state.scheduleItems.find((s) => s.id === itemId);
      let syncedHabit = false;
      if (item && item.habitId) {
        if (!state.completions[item.habitId]) state.completions[item.habitId] = {};
        if (nextVal) {
          state.completions[item.habitId][dateKey] = true;
          syncedHabit = true;
        } else {
          delete state.completions[item.habitId][dateKey];
        }
      }

      notify();
      return { done: nextVal, syncedHabit };
    },

    addScheduleItem(data) {
      const id = 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      state.scheduleItems.push({
        id,
        emoji: data.emoji || 'pin',
        title: data.title.trim(),
        startTime: data.startTime || '09:00',
        endTime: data.endTime || '10:00',
        priority: data.priority || 'medium',
        repeat: data.repeat || 'daily',
        dateKey: data.repeat === 'once' ? (data.dateKey || state.selectedScheduleDate) : '',
        notify: data.notify !== false,
        habitId: data.habitId || ''
      });
      state.hasCreatedFirstItem = true;
      notify();
    },

    updateScheduleItem(id, updates) {
      const idx = state.scheduleItems.findIndex((s) => s.id === id);
      if (idx === -1) return;
      const prev = state.scheduleItems[idx];
      const nextNotify = updates.notify !== undefined ? Boolean(updates.notify) : (prev.notify !== false);
      state.scheduleItems[idx] = {
        ...prev,
        emoji: updates.emoji || prev.emoji,
        title: (updates.title || prev.title).trim(),
        startTime: updates.startTime || prev.startTime,
        endTime: updates.endTime || prev.endTime,
        priority: updates.priority || prev.priority,
        repeat: updates.repeat || prev.repeat,
        dateKey: updates.repeat === 'once' ? (updates.dateKey || state.selectedScheduleDate) : '',
        notify: nextNotify,
        habitId: updates.habitId !== undefined ? updates.habitId : prev.habitId
      };
      if (state.scheduleItems[idx].habitId) {
        const h = state.habits.find((item) => item.id === state.scheduleItems[idx].habitId);
        if (h) h.notify = nextNotify;
      }
      notify();
    },

    deleteScheduleItem(id) {
      state.scheduleItems = state.scheduleItems.filter((s) => s.id !== id);
      Object.keys(state.scheduleDone).forEach((dk) => {
        delete state.scheduleDone[dk][id];
      });
      notify();
    },

    setDayNote(dateKey, text) {
      if (!text.trim()) {
        delete state.dayNotes[dateKey];
      } else {
        state.dayNotes[dateKey] = text;
      }
      saveState(state);
    },

    exportJSON() {
      return JSON.stringify(state, null, 2);
    },

    importJSON(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !Array.isArray(parsed.habits)) {
        throw new Error('Invalid backup structure');
      }
      const keepUser = state.user;
      const keepTheme = state.theme;
      const keepLang = state.lang;
      state = {
        ...createDemoData(),
        ...parsed,
        user: parsed.user || keepUser,
        theme: parsed.theme || keepTheme,
        lang: parsed.lang || keepLang
      };
      notify();
    },

    clearCheckmarks() {
      state.completions = {};
      state.scheduleDone = {};
      state.dayNotes = {};
      notify();
    },

    loadDemoData() {
      const keepLang = state.lang;
      const keepTheme = state.theme;
      const keepView = state.activeView;
      const keepUser = state.user;
      const keepClientId = state.googleClientId;
      const keepAccounts = state.recentGoogleAccounts;
      state = createDemoData(keepLang || 'uz');
      state.lang = keepLang;
      state.theme = keepTheme;
      state.activeView = keepView;
      state.user = keepUser;
      state.googleClientId = keepClientId;
      state.recentGoogleAccounts = keepAccounts;
      notify();
    }
  };

  window.Store = Store;
})();
