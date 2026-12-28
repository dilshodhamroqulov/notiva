// Notiva — Complete Landing Website + Google Sign-In + Pixel Habit & Schedule Dashboard
(function () {
  let deferredPwaPrompt = null;
  let hoveredLineDay = null;
  let catCelebrateUntil = 0;
  let landingPage = 'home'; // 'home' | 'features' | 'how' | 'login' | 'signup' | 'set-password'
  let landingPreviewDay = 2; // 0..6 (Wed=2 peak day default)
  let openFaqIdx = 0;
  let mobileMenuOpen = false;
  let showFullMatrix = false;
  let profileNotice = { type: '', message: '' };
  let profilePwNotice = { type: '', message: '' };
  let profileDraftPhoto = null;
  let profileBusy = false;
  const THREE_DOTS_SVG = '<svg width="18" height="18" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="2" width="4" height="4" fill="currentColor"/><rect x="7" y="7" width="4" height="4" fill="currentColor"/><rect x="7" y="12" width="4" height="4" fill="currentColor"/></svg>';
  const webFiredReminders = new Set();

  function getSlotFallbackTime(slot) {
    if (slot === 'afternoon') return '14:00';
    if (slot === 'evening') return '20:00';
    return '07:00';
  }

  function buildReminderItems(st) {
    const items = [];
    const seenHabitKey = new Set();
    const habits = Array.isArray(st.habits) ? st.habits : [];
    const scheds = Array.isArray(st.scheduleItems) ? st.scheduleItems : [];

    habits.forEach((h) => {
      if (h.notify === false) return;
      const tStr = String(h.startTime || getSlotFallbackTime(h.timeSlot)).trim();
      if (!/^\d{2}:\d{2}$/.test(tStr)) return;
      items.push({
        id: 'h_' + h.id,
        title: String(h.name || 'Notiva').slice(0, 80),
        time: tStr,
        repeat: 'daily',
        dateKey: '',
        kind: 'habit'
      });
      seenHabitKey.add(`${h.id}@${tStr}`);
    });

    scheds.forEach((s) => {
      if (s.notify === false) return;
      const tStr = String(s.startTime || '').trim();
      if (!/^\d{2}:\d{2}$/.test(tStr)) return;
      if (s.habitId && seenHabitKey.has(`${s.habitId}@${tStr}`)) return;
      items.push({
        id: 's_' + s.id,
        title: String(s.title || 'Notiva').slice(0, 80),
        time: tStr,
        repeat: s.repeat || 'daily',
        dateKey: s.dateKey || '',
        kind: 'schedule'
      });
    });

    return items;
  }

  function syncNotivaReminders(st) {
    const cur = st || window.Store.getState();
    const enabled = Boolean(cur && cur.user && cur.user.provider !== 'guest' && cur.notificationsEnabled !== false);
    const payload = {
      enabled,
      lang: (cur && cur.lang) || 'uz',
      items: enabled ? buildReminderItems(cur) : []
    };
    if (window.NotivaAndroid && typeof window.NotivaAndroid.syncReminders === 'function') {
      try {
        window.NotivaAndroid.syncReminders(JSON.stringify(payload));
      } catch { }
    }
  }
  window.syncNotivaReminders = syncNotivaReminders;

  function hasOsNotifPermission() {
    if (window.NotivaAndroid && typeof window.NotivaAndroid.hasNotificationPermission === 'function') {
      try { return Boolean(window.NotivaAndroid.hasNotificationPermission()); } catch { return true; }
    }
    if (typeof Notification !== 'undefined') {
      return Notification.permission === 'granted';
    }
    return true;
  }

  window.onNotivaPermissionUpdated = function () {
    syncNotivaReminders(window.Store.getState());
    render();
  };

  function startWebReminderTicker() {
    setInterval(() => {
      const st = window.Store.getState();
      if (!st || !st.user || st.user.provider === 'guest' || st.notificationsEnabled === false) return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = window.Store.getTodayKey();
      const wd = now.getDay();
      const items = buildReminderItems(st);
      items.forEach((it) => {
        if (it.time !== hhmm) return;
        if (it.repeat === 'weekdays' && (wd === 0 || wd === 6)) return;
        if (it.repeat === 'weekends' && wd >= 1 && wd <= 5) return;
        if (it.repeat === 'once' && it.dateKey !== todayKey) return;
        const fireKey = `${todayKey}|${it.id}|${hhmm}`;
        if (webFiredReminders.has(fireKey)) return;
        webFiredReminders.add(fireKey);
        if (window.NotivaAndroid && typeof window.NotivaAndroid.fireReminderNow === 'function') {
          try {
            window.NotivaAndroid.fireReminderNow(it.id, it.title, hhmm, st.lang || 'uz');
          } catch { }
          showToast(`${hhmm} — ${it.title}`, 'bell');
          return;
        }
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(`Notiva • ${hhmm}`, {
              body: it.title,
              icon: './icon.svg?v=45'
            });
          } catch { }
        }
        showToast(`${hhmm} — ${it.title}`, 'bell');
      });
    }, 5000);
  }

  function apiBaseUrl() {
    return window.NOTIVA_OFFLINE_APP ? window.Store.getCloudOrigin() : '';
  }

  function apiFetch(path, options = {}) {
    const isNative = Boolean(window.NOTIVA_OFFLINE_APP);
    const headers = Object.assign({ 'X-Requested-With': 'NotivaApp' }, options.headers || {});
    if (isNative) {
      headers['X-Notiva-Client'] = 'mobile-app';
      const tok = window.Store.getState().authToken;
      if (tok && !headers['Authorization']) headers['Authorization'] = 'Bearer ' + tok;
    }
    return fetch(apiBaseUrl() + path, Object.assign({
      credentials: isNative ? 'omit' : 'same-origin'
    }, options, { headers }));
  }

  function renderPasswordField(id, label, placeholder, autocomplete) {
    return `
      <div class="form-group">
        <label for="${id}">${escapeHtml(label)}</label>
        <div class="pw-input-wrap">
          <input type="password" id="${id}" autocomplete="${autocomplete}" placeholder="${escapeHtml(placeholder)}" required />
          <button type="button" class="pw-eye-btn" data-toggle-pw="${id}" aria-label="Show password">${ic('eye', 17)}</button>
        </div>
      </div>
    `;
  }
  let lastTypedHeroKey = '';
  let heroTypeTimer = null;
  let revealObserver = null;
  const revealedKeys = new Set();
  let authNotice = { type: '', message: '' };
  let authPrefillEmail = '';
  let pendingPasswordSetupUser = null;
  let authBusy = false;
  let serverAuthState = {
    checked: false,
    configured: false,
    authenticated: false,
    needsPasswordSetup: false,
    publicOrigin: 'https://notiva.noty.uz',
    callbackUrl: 'https://notiva.noty.uz/api/auth/google/callback',
    user: null
  };

  function parseLandingHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
    if (['features', 'how', 'login', 'signup', 'set-password'].includes(raw)) return raw;
    return 'home';
  }

  function navigateLandingPage(page, keepNotice = false) {
    const valid = ['home', 'features', 'how', 'login', 'signup', 'set-password'].includes(page) ? page : 'home';
    if (!keepNotice) authNotice = { type: '', message: '' };
    if (landingPage !== valid) {
      revealedKeys.clear();
      lastTypedHeroKey = '';
    }
    landingPage = valid;
    const nextHash = valid === 'home' ? '#/' : `#/${valid}`;
    if (window.location.hash !== nextHash) {
      history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    render();
  }

  function enterDemoMode() {
    const t = getT();
    window.Store.loginWithGoogle({ name: t.guestLabel, email: '', provider: 'guest', avatarBg: '#56CCF2' });
    if (window.location.hash !== '#/demo') {
      history.pushState({ demo: true }, '', '#/demo');
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    showToast(t.welcomeBackToast(t.guestLabel), 'sparkle');
  }

  function exitDemoMode() {
    const targetHash = landingPage === 'home' ? '#/' : `#/${landingPage}`;
    if (window.location.hash === '#/demo') {
      history.replaceState(null, '', targetHash);
    }
    window.Store.logout();
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function formatHeroTypedHtml(sliceText, includeCursor = true) {
    const cursorHtml = includeCursor ? '<span class="type-cursor" aria-hidden="true"></span>' : '';
    if (!sliceText) return cursorHtml;

    const wrapTail = (str) => {
      const chs = Array.from(str);
      if (!chs.length) return cursorHtml;
      const last = chs[chs.length - 1];
      const head = escapeHtml(chs.slice(0, -1).join(''));
      if (includeCursor && last !== ' ') {
        return `${head}<span class="type-tail">${escapeHtml(last)}${cursorHtml}</span>`;
      }
      return `${head}${escapeHtml(last)}${cursorHtml}`;
    };

    const targets = ['o‘yindek', 'как игру', 'like a game'];
    for (let k = 0; k < targets.length; k++) {
      const word = targets[k];
      const idx = sliceText.indexOf(word);
      if (idx !== -1) {
        const before = escapeHtml(sliceText.slice(0, idx));
        const wordEnd = idx + word.length;
        if (wordEnd === sliceText.length) {
          return `${before}<span class="hero-accent-word">${wrapTail(word)}</span>`;
        }
        const after = sliceText.slice(wordEnd);
        return `${before}<span class="hero-accent-word">${escapeHtml(word)}</span>${wrapTail(after)}`;
      }
    }
    return wrapTail(sliceText);
  }

  function startHeroTypewriter(lang) {
    clearTimeout(heroTypeTimer);
    const liveEl = document.getElementById('heroTypedText');
    const wrapEl = liveEl ? liveEl.closest('[data-type-text]') : null;
    if (!liveEl || !wrapEl) return;

    const fullText = wrapEl.getAttribute('data-type-text') || '';
    const chars = Array.from(fullText);
    const typeKey = `${lang}:${landingPage}`;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || lastTypedHeroKey === typeKey) {
      liveEl.innerHTML = formatHeroTypedHtml(fullText, true);
      return;
    }

    lastTypedHeroKey = typeKey;
    let i = 0;
    liveEl.innerHTML = '<span class="type-cursor" aria-hidden="true"></span>';

    const step = () => {
      const target = document.getElementById('heroTypedText');
      if (!target) return;
      i++;
      const slice = chars.slice(0, i).join('');
      target.innerHTML = formatHeroTypedHtml(slice, true);
      if (i < chars.length) {
        const ch = chars[i - 1];
        const pause = ch === ' ' ? 28 : 46;
        heroTypeTimer = setTimeout(step, pause);
      }
    };
    heroTypeTimer = setTimeout(step, 140);
  }

  function initScrollReveal() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }

    const shell = document.querySelector('#appRoot .landing-shell');
    if (!shell) return;

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const selector = [
      '.hero-desc',
      '.hero-ctas .btn',
      '.hero-right',
      '.mascot-strip',
      '.subpage-header',
      '.landing-section .section-header',
      '.landing-section .section-header-row',
      '.landing-section .px-frame',
      '.deep-features-grid .px-frame',
      '.how-steps-grid .px-frame',
      '.pricing-grid-3 .px-frame',
      '.landing-section .btn',
      '.pricing-grid-3 .btn',
      '.mega-footer-top',
      '.mega-wordmark'
    ].join(', ');

    const nodes = Array.from(shell.querySelectorAll(selector));
    const uniqueNodes = Array.from(new Set(nodes));
    const toObserve = [];

    uniqueNodes.forEach((el, idx) => {
      const key = `${landingPage}:rv:${idx}`;
      el.dataset.revealKey = key;
      const isBtn = el.classList.contains('btn');

      if (reduced || revealedKeys.has(key)) {
        el.classList.remove('scroll-reveal', 'scroll-reveal-btn');
        el.classList.add('is-revealed');
        return;
      }

      el.classList.add('scroll-reveal');
      if (isBtn) el.classList.add('scroll-reveal-btn');

      // Calculate natural stagger delay among sibling items
      let delayMs = 0;
      if (el.matches('.hero-desc')) delayMs = 120;
      else if (el.matches('.hero-ctas .btn')) delayMs = 220 + (Array.from(el.parentNode.children).indexOf(el) * 110);
      else if (el.matches('.hero-right')) delayMs = 180;
      else if (el.matches('.mascot-strip')) delayMs = 320;
      else if (isBtn) delayMs = 140;
      else {
        const parent = el.parentElement;
        const sibIdx = parent ? Array.from(parent.children).indexOf(el) : 0;
        delayMs = Math.max(0, (sibIdx % 4) * 85);
      }
      el.style.setProperty('--reveal-delay', `${delayMs}ms`);

      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0) {
        revealedKeys.add(key);
        el.classList.add('is-revealed');
      } else {
        toObserve.push(el);
      }
    });

    if (!toObserve.length) return;

    if (!('IntersectionObserver' in window)) {
      toObserve.forEach((el) => {
        revealedKeys.add(el.dataset.revealKey);
        el.classList.add('is-revealed');
      });
      return;
    }

    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          revealedKeys.add(el.dataset.revealKey);
          el.classList.add('is-revealed');
          revealObserver.unobserve(el);
          setTimeout(() => {
            el.classList.remove('scroll-reveal', 'scroll-reveal-btn');
            el.style.removeProperty('--reveal-delay');
          }, 950);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -32px 0px' });

    requestAnimationFrame(() => {
      toObserve.forEach((el) => revealObserver && revealObserver.observe(el));
    });
  }

  function triggerCatHappy(el) {
    const svgs = el ? [el] : Array.from(document.querySelectorAll('.notiva-cat-svg'));
    svgs.forEach((svg) => {
      svg.classList.remove('is-happy');
      svg.getBoundingClientRect();
      svg.classList.add('is-happy');
      clearTimeout(svg._happyTimeout);
      svg._happyTimeout = setTimeout(() => svg.classList.remove('is-happy'), 1200);
    });
  }

  function scheduleCatCelebrate() {
    catCelebrateUntil = Date.now() + 1200;
  }

  // Interactive hero schedule state on the landing page
  const landingDoneBlocks = new Set();
  let landingLastBlockId = null;

  const PIXEL_TICK_SVG = '<svg width="11" height="11" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="6" width="2" height="2" fill="currentColor"/><rect x="3" y="8" width="2" height="2" fill="currentColor"/><rect x="5" y="6" width="2" height="2" fill="currentColor"/><rect x="7" y="4" width="2" height="2" fill="currentColor"/><rect x="9" y="2" width="2" height="2" fill="currentColor"/></svg>';

  const LANDING_BLOCKS = [
    { id: 'b1', col: 2, row: '2/span 2', bg: '#D4FF3F', fg: '#0A0A0A', titles: { uz: 'Dizayn', ru: 'Дизайн', en: 'Design' }, time: '09:00' },
    { id: 'b2', col: 3, row: '3/span 1', bg: '#F5F5F5', fg: '#0A0A0A', titles: { uz: 'Ingliz tili', ru: 'Английский', en: 'English' }, time: '10:00' },
    { id: 'b3', col: 4, row: '2/span 1', bg: '#262F16', fg: '#D4FF3F', titles: { uz: 'Sport', ru: 'Спорт', en: 'Sport' }, time: '09:00' },
    { id: 'b4', col: 5, row: '4/span 2', bg: '#A6D42B', fg: '#0A0A0A', titles: { uz: 'Jamoa', ru: 'Команда', en: 'Team' }, time: '11:00' },
    { id: 'b5', col: 6, row: '3/span 2', bg: '#D4FF3F', fg: '#0A0A0A', titles: { uz: 'Loyiha', ru: 'Проект', en: 'Project' }, time: '10:00' },
    { id: 'b6', col: 2, row: '6/span 2', bg: '#262F16', fg: '#D4FF3F', titles: { uz: 'O‘qish', ru: 'Чтение', en: 'Reading' }, time: '13:00' },
    { id: 'b7', col: 4, row: '5/span 2', bg: '#F5F5F5', fg: '#0A0A0A', titles: { uz: 'Kod', ru: 'Код', en: 'Code' }, time: '12:00' }
  ];

  function getLandingBlockTitle(block, lang) {
    if (!block) return '';
    return (block.titles && (block.titles[lang] || block.titles.uz)) || '';
  }

  function ic(key, size = 18, cls = '') {
    return window.PixelIcons.render(key, size, cls);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getT() {
    const lang = window.Store.getState().lang || 'uz';
    return window.I18N[lang] || window.I18N.uz;
  }

  function showToast(msg, iconKey = 'check') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${ic(iconKey, 16)}<span>${escapeHtml(msg)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = '0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function hydrateStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((slot) => {
      slot.innerHTML = ic(slot.getAttribute('data-icon'), 18);
    });
    const bellSlot = document.getElementById('authBellSlot');
    if (bellSlot) bellSlot.innerHTML = window.PixelIcons.renderBellLogo(28);
    const gSlot = document.getElementById('authGoogleIconSlot');
    if (gSlot) gSlot.innerHTML = window.PixelIcons.renderGoogleIcon(18);
  }

  function applyStaticTranslations() {
    const lang = window.Store.getState().lang || 'uz';
    document.documentElement.lang = lang;
    const t = getT();
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (t[key] && typeof t[key] === 'string') el.textContent = t[key];
    });
    const habitInp = document.getElementById('habitNameInput');
    if (habitInp && t.placeholderHabitName) habitInp.placeholder = t.placeholderHabitName;
    const schedInp = document.getElementById('scheduleTitleInput');
    if (schedInp && t.placeholderTaskTitle) schedInp.placeholder = t.placeholderTaskTitle;
  }

  function applyTheme(theme) {
    const activeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = activeTheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', activeTheme === 'dark' ? '#09090C' : '#F1F9F8');
  }

  function renderIconPicker(containerId, hiddenInputId, selectedKey) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const resolved = window.PixelIcons.resolveKey(selectedKey);
    document.getElementById(hiddenInputId).value = resolved;
    el.innerHTML = window.PixelIcons.PICKER_ICONS.map((key) => `
      <button type="button" class="icon-pick-btn ${key === resolved ? 'selected' : ''}" data-pick-icon="${key}" title="${key}">
        ${ic(key, 20)}
      </button>
    `).join('');
  }

  function renderXpBlocks(filledCount) {
    let html = '<div class="xp-blocks-row">';
    for (let i = 0; i < 10; i++) {
      html += `<span class="xp-block ${i < filledCount ? 'filled' : ''}"></span>`;
    }
    html += '</div>';
    return html;
  }

  function renderThemeToggleButton(state, t) {
    const isDark = state.theme === 'dark';
    const label = isDark ? t.themeToggleLight : t.themeToggleDark;
    return `
      <button type="button" class="icon-sq-btn theme-toggle-btn" data-toggle-theme title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">
        ${ic(isDark ? 'sun' : 'moon', 17)}
      </button>
    `;
  }

  function renderLandingCtaBanner(t) {
    return `
      <section class="landing-section">
        <div class="px-frame">
          <div class="px-frame-in bg-osmon">
            <div class="cta-banner-inner">
              <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">
                <button type="button" class="cat-btn-wrap" data-pet-cat title="Miyov!">
                  ${window.PixelIcons.renderCatMascot(82)}
                </button>
                <div>
                  <h2 style="font-size:30px;font-weight:700;color:#0A0A0A">${escapeHtml(t.ctaBannerTitle)}</h2>
                  <p style="font-size:16px;color:#3A3F45;margin-top:4px">${escapeHtml(t.ctaBannerDesc)}</p>
                </div>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap">
                <button class="btn btn-malina" data-open-auth><span>${escapeHtml(t.navStart)}</span></button>
                <button class="btn btn-white" data-enter-demo>${escapeHtml(t.heroCtaSecondary)}</button>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderLandingHomeContent(state, t) {
    const lang = state.lang || 'uz';
    const filledLevel = Math.min(10, 7 + landingDoneBlocks.size);
    const lastBlock = landingLastBlockId ? LANDING_BLOCKS.find((x) => x.id === landingLastBlockId) : null;
    const catBubbleText = lastBlock ? t.catClickedMsg(getLandingBlockTitle(lastBlock, lang)) : t.catDefaultMsg;

    const weekBlocksHtml = LANDING_BLOCKS.map((b) => {
      const done = landingDoneBlocks.has(b.id);
      const bTitle = getLandingBlockTitle(b, lang);
      return `
        <div class="px-block ws-block ${done ? 'is-done' : ''}"
             data-landing-block="${b.id}"
             style="grid-column:${b.col};grid-row:${b.row};background:${b.bg};color:${b.fg}">
          ${done ? '<span class="ws-block-done-tag">OK</span>' : ''}
          <div class="ws-block-title">${escapeHtml(bTitle)}</div>
          <div>${b.time}</div>
        </div>
      `;
    }).join('');

    return `
      <!-- Hero Section -->
      <section class="hero-grid">
        <div class="hero-left">
          <h1 class="hero-title hero-type-wrap" data-type-text="${escapeHtml(t.heroTitle)}">
            <span class="hero-title-ghost" aria-hidden="true">${formatHeroTypedHtml(t.heroTitle, true)}</span>
            <span class="hero-title-live" id="heroTypedText"></span>
          </h1>
          <p class="hero-desc">${escapeHtml(t.heroDesc)}</p>
          <div class="hero-ctas">
            <button class="btn btn-malina" data-open-auth>
              <span>${escapeHtml(t.heroCtaPrimary)}</span>
            </button>
            <button class="btn btn-white" data-enter-demo>
              ${escapeHtml(t.heroCtaSecondary)}
            </button>
          </div>
        </div>

        <!-- Interactive "Shu hafta" Stepped Schedule Window -->
        <div class="hero-right">
          <div class="px-frame">
            <div class="px-frame-in">
              <div class="window-bar">
                <span>${escapeHtml(t.thisWeekTitle)}</span>
                <div class="window-dots">
                  <span class="w-dot" style="background:#D4FF3F"></span>
                  <span class="w-dot" style="background:#8A8A8A"></span>
                  <span class="w-dot" style="background:#38383D"></span>
                </div>
              </div>
              <div class="week-schedule-scroll">
                <div class="week-schedule-grid">
                  <div class="ws-day" style="grid-column:2;grid-row:1">${t.weekdaysMonFirstShort[0]}</div>
                  <div class="ws-day" style="grid-column:3;grid-row:1">${t.weekdaysMonFirstShort[1]}</div>
                  <div class="ws-day" style="grid-column:4;grid-row:1">${t.weekdaysMonFirstShort[2]}</div>
                  <div class="ws-day" style="grid-column:5;grid-row:1">${t.weekdaysMonFirstShort[3]}</div>
                  <div class="ws-day" style="grid-column:6;grid-row:1">${t.weekdaysMonFirstShort[4]}</div>

                  <div class="ws-hour" style="grid-column:1;grid-row:2">09:00</div>
                  <div class="ws-hour" style="grid-column:1;grid-row:3">10:00</div>
                  <div class="ws-hour" style="grid-column:1;grid-row:4">11:00</div>
                  <div class="ws-hour" style="grid-column:1;grid-row:5">12:00</div>
                  <div class="ws-hour" style="grid-column:1;grid-row:6">13:00</div>
                  <div class="ws-hour" style="grid-column:1;grid-row:7">14:00</div>

                  ${weekBlocksHtml}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Cat Mascot + Speech Bubble + Osmon Level Card -->
      <section class="mascot-strip">
        <button type="button" class="cat-btn-wrap" data-pet-cat title="Miyov!">
          ${window.PixelIcons.renderCatMascot(108)}
        </button>

        <div class="px-frame">
          <div class="px-frame-in">
            <div class="speech-bubble-inner">${escapeHtml(catBubbleText)}</div>
          </div>
        </div>

        <div class="level-card-wrap">
          <div class="px-frame">
            <div class="px-frame-in bg-osmon">
              <div class="level-card-inner">
                <div class="level-title">${escapeHtml(t.todayLevel)}: ${filledLevel}/10</div>
                ${renderXpBlocks(filledLevel)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section 2 (Home-Only): Interactive Live Analytics & Energy Showcase -->
      <section class="landing-section">
        <div class="section-header-row">
          <div>
            <h2 class="section-heading">${escapeHtml(t.homeExtra.previewHeading)}</h2>
            <p class="section-sub">${escapeHtml(t.homeExtra.previewSub)}</p>
          </div>
          <button type="button" class="btn btn-white btn-sm" data-enter-demo>${escapeHtml(t.heroCtaSecondary)} →</button>
        </div>

        ${(() => {
          const demoPcts = [74, 84, 91, 79, 68, 58, 49];
          const activePct = demoPcts[landingPreviewDay] || 91;
          const activeDayName = t.weekdaysMonFirstFull[landingPreviewDay] || t.weekdaysMonFirstFull[2];
          return `
            <div class="home-bento-2">
              <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
                <div class="card-header">
                  <span class="card-title">${ic('crown', 18)}<span>${escapeHtml(t.homeExtra.peakTitle)}</span></span>
                  <span class="delta-badge badge-laym">${escapeHtml(activeDayName)} · ${activePct}%</span>
                </div>
                <div class="live-wd-bars">
                  ${demoPcts.map((pct, i) => `
                    <button type="button" class="live-wd-btn ${i === landingPreviewDay ? 'is-selected' : ''} ${pct >= 90 ? 'is-peak' : ''}" data-preview-wd="${i}">
                      <span class="live-wd-pct">${pct}%</span>
                      <span class="live-wd-track"><span class="live-wd-fill" style="height:${pct}%"></span></span>
                      <span class="live-wd-day">${escapeHtml(t.weekdaysMonFirstShort[i])}</span>
                    </button>
                  `).join('')}
                </div>
                <div class="live-insight-pill">
                  ${ic('sparkle', 16)}
                  <span>${escapeHtml(t.homeExtra.peakHint(activeDayName, activePct))}</span>
                </div>
              </div></div></div>

              <div class="px-frame"><div class="px-frame-in"><div class="card-pad" style="display:flex;flex-direction:column;justify-content:space-between;gap:18px;height:100%">
                <div>
                  <div class="card-header">
                    <span class="card-title">${ic('clock', 18)}<span>${escapeHtml(t.homeExtra.energyTitle)}</span></span>
                  </div>
                  <div class="energy-stack">
                    ${t.homeExtra.energySlots.map((slot) => `
                      <div class="period-bar-row">
                        <div class="period-bar-head">
                          <span>${escapeHtml(slot.label)}</span>
                          <span style="font-family:var(--font-mono);font-size:14px;font-weight:700">${slot.pct}%</span>
                        </div>
                        <div class="period-bar-track">
                          <div class="period-bar-fill" style="width:${slot.pct}%;background:${slot.color}"></div>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div class="mini-stat-row">
                  ${t.homeExtra.metrics.map((m) => `
                    <div class="mini-stat-tile">
                      <div class="mini-stat-num">${escapeHtml(m.num)}</div>
                      <div class="mini-stat-lbl">${escapeHtml(m.label)}</div>
                    </div>
                  `).join('')}
                </div>
              </div></div></div>
            </div>
          `;
        })()}
      </section>

      <!-- Section 3 (Home-Only): Who is Notiva For? (4 Personas) -->
      <section class="landing-section">
        <div class="section-header">
          <h2 class="section-heading">${escapeHtml(t.homeExtra.audienceHeading)}</h2>
          <p class="section-sub">${escapeHtml(t.homeExtra.audienceSub)}</p>
        </div>
        <div class="persona-grid-4">
          ${t.homeExtra.personas.map((per) => `
            <div class="px-frame"><div class="px-frame-in"><div class="persona-card">
              <span class="feature-badge" style="background:${per.bg}">${ic(per.icon, 22)}</span>
              <div class="feature-title">${escapeHtml(per.title)}</div>
              <p class="feature-desc">${escapeHtml(per.desc)}</p>
            </div></div></div>
          `).join('')}
        </div>
      </section>

      <!-- Section 4 (Home-Only): Offline Native App Downloads (Android, Windows, macOS) -->
      <section class="landing-section" id="downloads">
        <div class="section-header">
          <span class="subpage-badge" style="background:#D4FF3F;color:#0A0A0A;margin-bottom:10px">${escapeHtml(t.homeExtra.downloadsBadge)}</span>
          <h2 class="section-heading">${escapeHtml(t.homeExtra.downloadsHeading)}</h2>
          <p class="section-sub">${escapeHtml(t.homeExtra.downloadsSub)}</p>
        </div>

        <div class="downloads-grid-3">
          ${t.homeExtra.downloadCards.map((dl) => `
            <div class="px-frame">
              <div class="px-frame-in">
                <div class="download-card">
                  <div class="download-card-top">
                    <span class="feature-badge" style="background:${dl.bg}">${ic(dl.icon, 24)}</span>
                    <span class="download-meta-pill">${escapeHtml(dl.meta)}</span>
                  </div>
                  <div class="download-title">${escapeHtml(dl.title)}</div>
                  <p class="download-sub">${escapeHtml(dl.sub)}</p>
                  <a href="${dl.href}" download="${dl.file}" class="btn ${dl.btnCls} btn-full" style="margin-top:auto">
                    ${ic('download', 17)}
                    <span>${escapeHtml(dl.cta)}</span>
                  </a>
                </div>
              </div>
            </div>
          `).join('')}
        </div>

        <p class="downloads-footnote">${escapeHtml(t.homeExtra.downloadsNote)}</p>
      </section>

      ${renderLandingCtaBanner(t)}
    `;
  }

  function renderFeaturesPage(t) {
    const p = t.pages;
    return `
      <section class="subpage-header">
        <button type="button" class="breadcrumb-btn" data-landing-page="home">← ${escapeHtml(t.backToHome)}</button>
        <span class="subpage-badge" style="background:#D4FF3F;color:#0A0A0A">${escapeHtml(p.featuresBadge)}</span>
        <h1 class="subpage-title">${escapeHtml(p.featuresTitle)}</h1>
        <p class="subpage-lead">${escapeHtml(p.featuresLead)}</p>
        <div class="stat-chips-row">
          ${p.statChips.map((chip) => `<span class="stat-chip">${ic('sparkle', 14)}<span>${escapeHtml(chip)}</span></span>`).join('')}
        </div>
      </section>

      <section class="deep-features-grid">
        ${p.deepFeatures.map((feat) => `
          <div class="px-frame">
            <div class="px-frame-in">
              <div class="deep-feature-card">
                <span class="feature-badge" style="background:${feat.bg}">${ic(feat.icon, 24)}</span>
                <h2 class="feature-title" style="font-size:21px">${escapeHtml(feat.title)}</h2>
                <p class="feature-desc">${escapeHtml(feat.desc)}</p>
                <ul class="feature-check-list">
                  ${feat.points.map((pt) => `<li>${ic('check', 15)}<span>${escapeHtml(pt)}</span></li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        `).join('')}
      </section>

      <section class="landing-section">
        <div class="section-header">
          <h2 class="section-heading">${escapeHtml(p.compareTitle)}</h2>
          <p class="section-sub">${escapeHtml(p.compareSub)}</p>
        </div>
        <div class="px-frame">
          <div class="px-frame-in">
            <div class="compare-table-wrap">
              <table class="compare-table">
                <thead>
                  <tr>
                    <th>${escapeHtml(p.compareCols[0])}</th>
                    <th class="col-highlight">${escapeHtml(p.compareCols[1])}</th>
                    <th>${escapeHtml(p.compareCols[2])}</th>
                  </tr>
                </thead>
                <tbody>
                  ${p.compareRows.map((row) => `
                    <tr>
                      <td><strong>${escapeHtml(row[0])}</strong></td>
                      <td class="col-highlight">${ic('check', 15)}<span>${escapeHtml(row[1])}</span></td>
                      <td style="color:var(--text-muted)">${escapeHtml(row[2])}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      ${renderLandingCtaBanner(t)}
    `;
  }

  function renderHowPage(t) {
    const p = t.pages;
    return `
      <section class="subpage-header">
        <button type="button" class="breadcrumb-btn" data-landing-page="home">← ${escapeHtml(t.backToHome)}</button>
        <span class="subpage-badge" style="background:#D4FF3F;color:#0A0A0A">${escapeHtml(p.howBadge)}</span>
        <h1 class="subpage-title">${escapeHtml(p.howTitle)}</h1>
        <p class="subpage-lead">${escapeHtml(p.howLead)}</p>
      </section>

      <section class="how-steps-grid">
        ${p.howSteps.map((step) => `
          <div class="px-frame">
            <div class="px-frame-in">
              <div class="how-step-card">
                <div class="how-step-top">
                  <span class="step-num-tag" style="background:${step.bg};color:var(--text-main);font-size:15px;padding:5px 12px">${step.num}</span>
                  <span class="how-time-pill">${ic('clock', 14)}<span>${escapeHtml(step.time)}</span></span>
                </div>
                <h2 class="feature-title" style="font-size:22px">${escapeHtml(step.title)}</h2>
                <p class="feature-desc">${escapeHtml(step.desc)}</p>
                <ul class="feature-check-list">
                  ${step.checks.map((c) => `<li>${ic('check', 15)}<span>${escapeHtml(c)}</span></li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        `).join('')}
      </section>

      <section class="landing-section">
        <div class="section-header">
          <h2 class="section-heading">${escapeHtml(p.tipsTitle)}</h2>
        </div>
        <div class="tips-grid-4">
          ${p.tips.map((tip) => `
            <div class="px-frame">
              <div class="px-frame-in">
                <div class="tip-card">
                  <span class="tip-icon-pill">${ic(tip.icon, 20)}</span>
                  <div class="feature-title" style="font-size:17px">${escapeHtml(tip.title)}</div>
                  <p class="feature-desc">${escapeHtml(tip.desc)}</p>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="landing-section">
        <div class="section-header">
          <h2 class="section-heading">${escapeHtml(p.faqTitle)}</h2>
        </div>
        <div class="faq-list">
          ${p.faqs.map((item, idx) => `
            <div class="px-frame">
              <div class="px-frame-in">
                <div class="faq-item ${openFaqIdx === idx ? 'open' : ''}">
                  <button type="button" class="faq-trigger" data-toggle-faq="${idx}">
                    <span>${escapeHtml(item.q)}</span>
                    <span class="faq-plus">${openFaqIdx === idx ? '−' : '+'}</span>
                  </button>
                  ${openFaqIdx === idx ? `<div class="faq-answer">${escapeHtml(item.a)}</div>` : ''}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      ${renderLandingCtaBanner(t)}
    `;
  }

  // ==========================================
  // LANDING WEBSITE SHELL (Home + Dedicated Subpages)
  // ==========================================
  function renderLandingPage(state, t) {
    let pageContentHtml = '';
    if (landingPage === 'features') {
      pageContentHtml = renderFeaturesPage(t);
    } else if (landingPage === 'how') {
      pageContentHtml = renderHowPage(t);
    } else {
      pageContentHtml = renderLandingHomeContent(state, t);
    }

    return `
      <div class="landing-shell">
        <div class="landing-container">
          <!-- Top Navigation -->
          <div class="landing-nav-wrap">
            <nav class="landing-nav">
              <div class="brand-lockup" data-landing-page="home">
                ${window.PixelIcons.renderBellLogo(38)}
                <span class="brand-wordmark">Notiva</span>
              </div>

              <div class="landing-nav-pages" role="navigation" aria-label="Site sections">
                <button type="button" class="nav-page-link nav-dl-link" data-go-downloads>${ic('download', 14)}<span>${escapeHtml(t.navDownloads)}</span></button>
                <button type="button" class="nav-page-link ${landingPage === 'features' ? 'active' : ''}" data-landing-page="features">${escapeHtml(t.navFeatures)}</button>
                <button type="button" class="nav-page-link ${landingPage === 'how' ? 'active' : ''}" data-landing-page="how">${escapeHtml(t.howHeading)}</button>
              </div>

              <div class="landing-nav-actions">
                ${renderThemeToggleButton(state, t)}

                <div class="pill-switch" role="group" aria-label="Language">
                  <button class="pill-switch-btn ${state.lang === 'uz' ? 'active' : ''}" data-lang="uz">UZ</button>
                  <button class="pill-switch-btn ${state.lang === 'ru' ? 'active' : ''}" data-lang="ru">RU</button>
                  <button class="pill-switch-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
                </div>

                <button type="button" class="nav-login-link" data-open-auth="login">${escapeHtml(t.navLogin)}</button>
                <button class="btn btn-laym btn-sm" data-open-auth="signup">${escapeHtml(t.navStart)}</button>
              </div>

              <div class="mobile-nav-right">
                <button class="btn btn-laym btn-sm mobile-cta-sm" data-open-auth="signup">${escapeHtml(t.navStart)}</button>
                <button type="button" class="icon-sq-btn mobile-dots-btn ${mobileMenuOpen ? 'is-open' : ''}" data-toggle-mobile-menu aria-label="Menu" aria-expanded="${mobileMenuOpen}">
                  ${THREE_DOTS_SVG}
                </button>
              </div>
            </nav>

            ${mobileMenuOpen ? `
              <div class="mobile-menu-drawer">
                <div class="mobile-menu-links">
                  <button type="button" class="mobile-menu-item" data-go-downloads>${ic('download', 16)}<span>${escapeHtml(t.navDownloads)}</span></button>
                  <button type="button" class="mobile-menu-item ${landingPage === 'features' ? 'active' : ''}" data-landing-page="features">${ic('sparkle', 16)}<span>${escapeHtml(t.navFeatures)}</span></button>
                  <button type="button" class="mobile-menu-item ${landingPage === 'how' ? 'active' : ''}" data-landing-page="how">${ic('rocket', 16)}<span>${escapeHtml(t.howHeading)}</span></button>
                </div>
                <div class="mobile-menu-controls">
                  ${renderThemeToggleButton(state, t)}
                  <div class="pill-switch" role="group" aria-label="Language">
                    <button class="pill-switch-btn ${state.lang === 'uz' ? 'active' : ''}" data-lang="uz">UZ</button>
                    <button class="pill-switch-btn ${state.lang === 'ru' ? 'active' : ''}" data-lang="ru">RU</button>
                    <button class="pill-switch-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
                  </div>
                </div>
                <div class="mobile-menu-auth">
                  <button type="button" class="btn btn-white btn-sm" data-open-auth="login">${escapeHtml(t.navLogin)}</button>
                  <button type="button" class="btn btn-laym btn-sm" data-open-auth="signup">${escapeHtml(t.navStart)}</button>
                </div>
              </div>
            ` : ''}
          </div>

          ${pageContentHtml}
        </div>

        <footer class="mega-footer">
          <div class="mega-footer-inner">
            <div class="mega-footer-top">
              <div class="mega-footer-brand">
                <div class="brand-lockup" data-landing-page="home" style="margin-bottom:20px">
                  ${window.PixelIcons.renderBellLogo(44)}
                  <span class="brand-wordmark" style="font-size:28px">Notiva</span>
                </div>
                <div class="mf-eyebrow">${escapeHtml(t.footerContactLabel)}</div>
                <a href="mailto:hello@notiva.uz" class="mf-big-contact">hello@notiva.uz</a>
                <div class="mf-sub-contact">@notiva_app</div>
                <div class="mf-location">${escapeHtml(t.footerLocation)}</div>
              </div>

              <div class="mega-footer-cols">
                <div class="mf-col">
                  <div class="mf-col-title">${escapeHtml(t.footerCol1)}</div>
                  <a href="#downloads" data-go-downloads>${escapeHtml(t.navDownloads)}</a>
                  <a href="#/features" data-landing-page="features">${escapeHtml(t.navFeatures)}</a>
                  <a href="#/how" data-landing-page="how">${escapeHtml(t.howHeading)}</a>
                </div>

                <div class="mf-col">
                  <div class="mf-col-title">${escapeHtml(t.footerCol2)}</div>
                  <a href="#login" data-open-auth>${escapeHtml(t.navLogin)}</a>
                  <a href="#demo" data-enter-demo>${escapeHtml(t.heroCtaSecondary)}</a>
                  <a href="#demo" data-enter-demo>${escapeHtml(t.footerWebApp)}</a>
                  <a href="#demo" data-enter-demo>${escapeHtml(t.footerAnalytics)}</a>
                </div>

                <div class="mf-col">
                  <div class="mf-col-title">${escapeHtml(t.footerCol3)}</div>
                  <span class="mf-info">${escapeHtml(t.footerHabitTracker)}</span>
                  <span class="mf-info">${escapeHtml(t.footerDailySchedule)}</span>
                  <span class="mf-info">${escapeHtml(t.footerSince)}</span>
                </div>
              </div>
            </div>

            <div class="mega-footer-divider"></div>

            <div class="mega-footer-meta">
              <span>${escapeHtml(t.footerRights)}</span>
              <span>${escapeHtml(t.footerMotto)}</span>
            </div>

            <div class="mega-wordmark" aria-hidden="true">
              <span class="mw-letter mw-part-1">N</span><span class="mw-letter mw-part-1">O</span><span class="mw-letter mw-part-1">T</span><span class="mw-letter mw-part-2">I</span><span class="mw-letter mw-part-2">V</span><span class="mw-letter mw-part-2">A</span>
            </div>
          </div>
        </footer>
      </div>
    `;
  }

  // ==========================================
  // AUTHENTICATED DASHBOARD VIEWS
  // ==========================================
  function renderAppShell(state, analytics, t) {
    const u = state.user;
    const isGuest = u && u.provider === 'guest';

    const avatarHtml = u.picture
      ? `<img src="${escapeHtml(u.picture)}" alt="${escapeHtml(u.name)}" />`
      : escapeHtml(u.initials || 'N');

    let innerViewHtml = '';
    if (state.activeView === 'dashboard') {
      innerViewHtml = renderDashboardView(state, analytics, t);
    } else if (state.activeView === 'schedule') {
      innerViewHtml = renderScheduleView(state, analytics, t);
    } else if (state.activeView === 'profile') {
      innerViewHtml = renderProfileView(state, t);
    } else {
      innerViewHtml = renderAnalyticsView(state, analytics, t);
    }

    const monthTabsHtml = t.monthsShort.map((mName, idx) => `
      <button class="month-tab ${idx === state.selectedMonth ? 'active' : ''}" data-month="${idx}">
        ${mName}
      </button>
    `).join('');

    const showMonthBar = state.activeView === 'analytics' || (state.activeView === 'dashboard' && showFullMatrix);

    return `
      <div class="app-shell">
        <header class="app-topbar">
          <div class="app-topbar-wrap">
            <div class="px-frame">
              <div class="px-frame-in">
                <div class="app-topbar-inner">
                  <div class="brand-lockup" data-go-view="schedule">
                    ${window.PixelIcons.renderBellLogo(34)}
                    <span class="brand-wordmark" style="font-size:26px">Notiva</span>
                  </div>

                  <nav class="app-nav" aria-label="Dashboard navigation">
                    <button class="app-nav-btn ${state.activeView === 'schedule' ? 'active' : ''}" data-go-view="schedule">
                      ${ic('calendar', 17)}<span>${t.navSchedule}</span>
                    </button>
                    <button class="app-nav-btn ${state.activeView === 'dashboard' ? 'active' : ''}" data-go-view="dashboard">
                      ${ic('grid', 17)}<span>${t.navDashboard}</span>
                    </button>
                    <button class="app-nav-btn ${state.activeView === 'analytics' ? 'active' : ''}" data-go-view="analytics">
                      ${ic('chart', 17)}<span>${t.navAnalytics}</span>
                    </button>
                    <button class="app-nav-btn ${state.activeView === 'profile' ? 'active' : ''}" data-go-view="profile">
                      ${ic('user', 17)}<span>${t.navProfile}</span>
                    </button>
                  </nav>

                  <div class="topbar-right">
                    ${renderThemeToggleButton(state, t)}

                    <div class="pill-switch">
                      <button class="pill-switch-btn ${state.lang === 'uz' ? 'active' : ''}" data-lang="uz">UZ</button>
                      <button class="pill-switch-btn ${state.lang === 'ru' ? 'active' : ''}" data-lang="ru">RU</button>
                      <button class="pill-switch-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
                    </div>

                    ${isGuest
                      ? `<button class="btn btn-white btn-sm demo-exit-btn" data-exit-demo title="${escapeHtml(t.exitDemoBtn)}">${escapeHtml(t.exitDemoBtn)}</button>
                         <button class="btn btn-malina btn-sm" data-open-auth="login"><span>${escapeHtml(t.saveWithGoogle)}</span></button>`
                      : `<button type="button" class="user-chip ${state.activeView === 'profile' ? 'is-active' : ''}" data-go-view="profile" title="${escapeHtml(u.email || 'Notiva')}">
                           <span class="user-avatar" style="background:${u.avatarBg || '#D4FF3F'};color:#0A0A0A">${avatarHtml}</span>
                           <span>${escapeHtml(u.name.split(' ')[0])}</span>
                         </button>
                         <button class="icon-sq-btn" id="btnLogout" title="${t.signOut}">${ic('logout', 17)}</button>`
                    }
                  </div>

                  <div class="mobile-dash-right">
                    ${state.activeView === 'schedule'
                      ? `<button type="button" class="icon-sq-btn mobile-add-btn" id="btnAddScheduleDash" aria-label="${escapeHtml(t.addSchedule)}">${ic('plus', 17)}</button>`
                      : `<button type="button" class="icon-sq-btn mobile-add-btn" id="btnAddHabitTop" aria-label="${escapeHtml(t.addHabit)}">${ic('plus', 17)}</button>`
                    }
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main class="main-content" id="mainContent">
          ${isGuest ? `
            <div class="demo-banner">
              <div class="demo-banner-left">
                <span class="demo-banner-pill">${escapeHtml(t.guestLabel)}</span>
                <span class="demo-banner-text">${escapeHtml(t.demoBannerText)}</span>
              </div>
              <div class="demo-banner-actions">
                <button class="btn btn-white btn-sm" data-exit-demo>${escapeHtml(t.exitDemoBtn)}</button>
                <button class="btn btn-malina btn-sm" data-open-auth="login">${escapeHtml(t.saveWithGoogle)}</button>
              </div>
            </div>
          ` : ''}
          ${innerViewHtml}
        </main>

        ${showMonthBar ? `
        <footer class="bottom-bar desktop-month-bar">
          <div class="bottom-bar-inner">
            <div class="year-control">
              <button class="year-btn" id="btnPrevYear">&lt;</button>
              <span class="year-display">${state.selectedYear}</span>
              <button class="year-btn" id="btnNextYear">&gt;</button>
            </div>
            <div class="month-tabs" id="monthTabs">${monthTabsHtml}</div>
          </div>
        </footer>
        ` : ''}

        <!-- Mobile & Native App Icon-Only Bottom Navigation Bar (4 tabs: Schedule, Dashboard, Analytics, Profile!) -->
        <nav class="mobile-bottom-nav" aria-label="Bottom navigation">
          <button type="button" class="mbn-btn ${state.activeView === 'schedule' ? 'active' : ''}" data-go-view="schedule" aria-label="${escapeHtml(t.navSchedule)}">
            ${ic('calendar', 22)}
          </button>
          <button type="button" class="mbn-btn ${state.activeView === 'dashboard' ? 'active' : ''}" data-go-view="dashboard" aria-label="${escapeHtml(t.navDashboard)}">
            ${ic('grid', 22)}
          </button>
          <button type="button" class="mbn-btn ${state.activeView === 'analytics' ? 'active' : ''}" data-go-view="analytics" aria-label="${escapeHtml(t.navAnalytics)}">
            ${ic('chart', 22)}
          </button>
          <button type="button" class="mbn-btn mbn-profile-btn ${state.activeView === 'profile' ? 'active' : ''}" data-go-view="profile" aria-label="${escapeHtml(t.navProfile)}">
            ${u.picture
              ? `<span class="mbn-avatar"><img src="${escapeHtml(u.picture)}" alt="${escapeHtml(u.name)}" /></span>`
              : ic('user', 22)}
          </button>
        </nav>
      </div>
    `;
  }

  function renderProfileView(state, t) {
    const u = state.user;
    const isGuest = u && u.provider === 'guest';
    const pr = t.profile;
    const currentPic = profileDraftPhoto !== null ? profileDraftPhoto : (u.picture || '');
    const avatarHtml = currentPic
      ? `<img src="${escapeHtml(currentPic)}" alt="${escapeHtml(u.name)}" />`
      : `<span>${escapeHtml(u.initials || 'NV')}</span>`;

    const profAlert = profileNotice.message
      ? `<div class="auth-page-alert ${profileNotice.type === 'ok' ? 'is-ok' : 'is-error'}" role="alert">${escapeHtml(profileNotice.message)}</div>`
      : '';
    const pwAlert = profilePwNotice.message
      ? `<div class="auth-page-alert ${profilePwNotice.type === 'ok' ? 'is-ok' : 'is-error'}" role="alert">${escapeHtml(profilePwNotice.message)}</div>`
      : '';

    return `
      <div class="profile-page-wrap">
        <div class="dash-subheader">
          <div>
            <h1 class="dash-title">${escapeHtml(pr.title)}</h1>
            <p class="section-sub" style="margin:4px 0 0;text-align:left">${escapeHtml(pr.subtitle)}</p>
          </div>
        </div>

        ${isGuest ? `
          <section class="px-frame">
            <div class="px-frame-in">
              <div class="card-pad profile-guest-box">
                <p>${escapeHtml(pr.guestNotice)}</p>
                <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
                  <button type="button" class="btn btn-malina btn-sm" data-open-auth="login">${escapeHtml(pr.guestLoginCta)}</button>
                  <button type="button" class="btn btn-white btn-sm" data-exit-demo>${escapeHtml(t.exitDemoBtn)}</button>
                </div>
              </div>
            </div>
          </section>
        ` : `
          <div class="profile-grid-2">
            <!-- Card 1: Photo + Display Name -->
            <section class="px-frame">
              <div class="px-frame-in">
                <div class="card-pad">
                  <div class="card-header" style="margin-bottom:14px">
                    <span class="card-title">${ic('user', 18)}<span>${escapeHtml(pr.photoLabel)}</span></span>
                  </div>
                  ${profAlert}
                  <form id="profileInfoForm" class="auth-page-form" novalidate>
                    <div class="profile-avatar-row">
                      <div class="profile-avatar-lg" style="background:${u.avatarBg || '#D4FF3F'};color:#0A0A0A">
                        ${avatarHtml}
                      </div>
                      <div class="profile-avatar-actions">
                        <label class="btn btn-white btn-sm file-btn">
                          ${ic('camera', 15)}
                          <span>${escapeHtml(pr.uploadPhoto)}</span>
                          <input type="file" id="profilePhotoInput" accept="image/*" hidden />
                        </label>
                        ${currentPic ? `<button type="button" class="btn btn-white btn-sm" id="btnRemoveProfilePhoto">${escapeHtml(pr.removePhoto)}</button>` : ''}
                      </div>
                    </div>

                    <div class="form-group">
                      <label for="profileNameInput">${escapeHtml(pr.nameLabel)}</label>
                      <input type="text" id="profileNameInput" value="${escapeHtml(u.name || '')}" maxlength="80" required />
                    </div>

                    <div class="form-group">
                      <label>${escapeHtml(pr.emailLabel)}</label>
                      <input type="email" value="${escapeHtml(u.email || '')}" disabled class="input-readonly" />
                    </div>

                    <button type="submit" class="btn btn-malina btn-full" ${profileBusy ? 'disabled' : ''}>
                      <span>${escapeHtml(pr.saveProfileBtn)}</span>
                    </button>
                  </form>
                </div>
              </div>
            </section>

            <!-- Card 2: Change Password -->
            <section class="px-frame">
              <div class="px-frame-in">
                <div class="card-pad">
                  <div class="card-header" style="margin-bottom:14px">
                    <span class="card-title">${ic('lock', 18)}<span>${escapeHtml(pr.changePwTitle)}</span></span>
                  </div>
                  ${pwAlert}
                  <form id="profilePasswordForm" class="auth-page-form" novalidate>
                    ${renderPasswordField('profileCurPw', pr.curPwLabel, pr.curPwPlaceholder, 'current-password')}
                    ${renderPasswordField('profileNewPw', pr.newPwLabel, pr.newPwPlaceholder, 'new-password')}
                    ${renderPasswordField('profileConfirmPw', pr.confirmPwLabel, pr.confirmPwPlaceholder, 'new-password')}
                    <div class="auth-pw-hint">${escapeHtml(t.authPages.passwordHint)}</div>
                    <button type="submit" class="btn btn-laym btn-full" ${profileBusy ? 'disabled' : ''}>
                      <span>${escapeHtml(pr.changePwBtn)}</span>
                    </button>
                  </form>
                </div>
              </div>
            </section>
          </div>
        `}

        <!-- Card 3: Theme, Language, Backup & Sign Out -->
        <section class="px-frame">
          <div class="px-frame-in">
            <div class="card-pad">
              <div class="card-header" style="margin-bottom:14px">
                <span class="card-title">${ic('settings', 18)}<span>${escapeHtml(pr.prefsTitle)}</span></span>
              </div>
              <div class="profile-prefs-list">
                ${(() => {
                  const notifOn = state.notificationsEnabled !== false;
                  const permOk = hasOsNotifPermission();
                  const activeCount = notifOn ? buildReminderItems(state).length : 0;
                  const subText = !notifOn
                    ? pr.notifDesc
                    : (!permOk ? pr.notifPermMissing : pr.notifActiveCount(activeCount));
                  return `
                    <div class="profile-pref-row">
                      <div class="profile-pref-col">
                        <span style="display:inline-flex;align-items:center;gap:7px">${ic(notifOn ? 'bell' : 'bellOff', 16)}<span>${escapeHtml(pr.notifTitle)}</span></span>
                        <span class="profile-pref-sub">${escapeHtml(subText)}</span>
                      </div>
                      <div class="profile-notif-controls">
                        ${notifOn && !permOk ? `<button type="button" class="btn btn-laym btn-sm" id="btnRequestNotifPerm">${escapeHtml(pr.notifAllowBtn)}</button>` : ''}
                        ${notifOn && permOk ? `<button type="button" class="btn btn-white btn-sm" id="btnTestNotification">${escapeHtml(pr.notifTestBtn)}</button>` : ''}
                        <button type="button" class="px-toggle-switch ${notifOn ? 'is-on' : ''}" id="btnToggleMasterNotif" role="switch" aria-checked="${notifOn}" aria-label="${escapeHtml(pr.notifTitle)}"></button>
                      </div>
                    </div>
                  `;
                })()}
                <div class="profile-pref-row">
                  <span>${escapeHtml(pr.themeLabel)}</span>
                  ${renderThemeToggleButton(state, t)}
                </div>
                <div class="profile-pref-row">
                  <span>${escapeHtml(pr.langLabel)}</span>
                  <div class="pill-switch">
                    <button class="pill-switch-btn ${state.lang === 'uz' ? 'active' : ''}" data-lang="uz">UZ</button>
                    <button class="pill-switch-btn ${state.lang === 'ru' ? 'active' : ''}" data-lang="ru">RU</button>
                    <button class="pill-switch-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
                  </div>
                </div>
                <div class="profile-pref-actions">
                  <button type="button" class="btn btn-white btn-sm" id="btnOpenSettings">${ic('download', 15)}<span>${escapeHtml(pr.backupBtn)}</span></button>
                  ${isGuest
                    ? `<button type="button" class="btn btn-white btn-sm" data-exit-demo>${escapeHtml(t.exitDemoBtn)}</button>`
                    : `<button type="button" class="btn btn-white btn-sm profile-logout-btn" id="btnLogout">${ic('logout', 15)}<span>${escapeHtml(t.signOut)}</span></button>`
                  }
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  function renderDashboardView(state, analytics, t) {
    const bestWdName = analytics.bestWeekday
      ? t.weekdaysMonFirstFull[analytics.bestWeekday.monIdx]
      : t.noDataYet;
    const bestWdPct = analytics.bestWeekday ? analytics.bestWeekday.avgPct : 0;

    const weakWdName = analytics.weakestWeekday
      ? t.weekdaysMonFirstFull[analytics.weakestWeekday.monIdx]
      : t.noDataYet;
    const weakWdPct = analytics.weakestWeekday ? analytics.weakestWeekday.avgPct : 0;

    const todayDone = analytics.todayEntry ? analytics.todayEntry.done : 0;
    const todayTotal = analytics.todayEntry ? analytics.todayEntry.total : analytics.habitCount;
    const todayText = `${todayDone}/${todayTotal}`;
    const todayPct = analytics.todayEntry ? analytics.todayEntry.pct : Math.round(analytics.overallPct);
    const todayLevel = Math.round((todayPct / 100) * 10);

    const momentumBadge = analytics.momentumDiff !== null
      ? (analytics.momentumDiff >= 0
          ? `<span class="delta-badge badge-laym">+${analytics.momentumDiff}%</span>`
          : `<span class="delta-badge badge-malina">${analytics.momentumDiff}%</span>`)
      : `<span class="delta-badge badge-osmon">${analytics.overallPct}%</span>`;

    const insightBlocksFilled = Math.max(1, Math.min(10, Math.round(bestWdPct / 10)));
    let blocksHtml = '';
    for (let i = 0; i < 10; i++) {
      blocksHtml += `<span class="p-block ${i < insightBlocksFilled ? 'filled' : ''}"></span>`;
    }

    const malinaHeadline = analytics.bestWeekday
      ? (state.lang === 'ru'
          ? `Лучший день — ${escapeHtml(bestWdName)} с результатом <span class="inline-white-pill">${bestWdPct}%</span> по всем привычкам!`
          : state.lang === 'en'
            ? `Your #1 effective day is ${escapeHtml(bestWdName)} at <span class="inline-white-pill">${bestWdPct}%</span> completion!`
            : `${escapeHtml(bestWdName)} kunlari <span class="inline-white-pill">${bestWdPct}%</span> natija bilan eng effektiv kuningiz!`)
      : escapeHtml(t.insightNeedMoreData);

    const isDarkTheme = state.theme === 'dark';
    const donutPalette = ['#D4FF3F', '#F5F5F5', '#A6D42B', '#769E1F', isDarkTheme ? '#3F4A24' : '#0A0A0A'];
    const topFive = analytics.topHabits.slice(0, 5);
    const audienceListHtml = topFive.length
      ? topFive.map((h, idx) => `
          <div class="audience-item">
            <div class="audience-item-left">
              <span class="audience-dot" style="background:${donutPalette[idx % donutPalette.length]}"></span>
              <span class="audience-name" title="${escapeHtml(h.name)}">${ic(h.emoji, 16)}<span>${escapeHtml(h.name)}</span></span>
            </div>
            <span class="audience-pct">${h.pct}%</span>
          </div>
        `).join('')
      : `<div class="chart-empty">${t.noDataYet}</div>`;

    const ledNote = analytics.bestWeekday && analytics.weakestWeekday
      ? `<b>${escapeHtml(bestWdName)}</b> (${bestWdPct}%) vs <b>${escapeHtml(weakWdName)}</b> (${weakWdPct}%).`
      : t.insightNeedMoreData;

    // Matrix Headers & Rows using exact Notiva 5-color Week System
    const weekHeadersHtml = analytics.weeks.map((w) => {
      const col = window.Store.WEEK_COLORS[w.index % window.Store.WEEK_COLORS.length];
      const hdrColor = col.name === 'laym' ? (isDarkTheme ? '#B8EF43' : '#5C8F00')
        : (col.name === 'dengiz' && isDarkTheme ? '#E4E4EC' : col.main);
      return `
        <th colspan="${w.days.length}" class="week-group-th" style="color:${hdrColor}; border-bottom-color:${hdrColor}">
          ${t.weekLabel(w.labelNum)}
        </th>
      `;
    }).join('');

    const dayHeadersHtml = analytics.daily.map((d) => `
      <th class="day-header-th ${d.isToday ? 'is-today' : ''}">
        <span class="day-wd">${t.weekdaysShort[d.weekday]}</span>
        <span class="day-num">${d.day}</span>
      </th>
    `).join('');

    const habitRowsHtml = analytics.habitStats.map((h) => {
      const cells = analytics.daily.map((d) => {
        const col = window.Store.WEEK_COLORS[d.weekIndex % window.Store.WEEK_COLORS.length];
        const cellMain = col.name === 'dengiz' && isDarkTheme ? '#E4E4EC' : col.main;
        const cellText = col.name === 'dengiz' && isDarkTheme ? '#09090C' : col.text;
        const checked = window.Store.isHabitDone(h.id, d.dateKey);
        const weekSep = (d.day % 7 === 0 && d.day !== analytics.daysCount) ? 'week-sep' : '';
        return `
          <td class="check-td ${weekSep} ${d.isToday ? 'is-today' : ''}">
            <button
              class="habit-checkbox ${checked ? 'checked' : ''}"
              data-toggle-habit="${h.id}"
              data-date="${d.dateKey}"
              style="--wk-main:${cellMain}; --wk-text:${cellText}"
              aria-label="${escapeHtml(h.name)} - ${d.dateKey}"
              title="${escapeHtml(h.name)} • ${d.day}-${t.months[analytics.month]}"
            >${checked ? PIXEL_TICK_SVG : ''}</button>
          </td>
        `;
      }).join('');

      return `
        <tr>
          <td class="sticky-col">
            <div class="habit-row-cell">
              <div class="habit-label-wrap">
                ${ic(h.emoji, 18)}
                <div class="habit-label-meta">
                  <span class="habit-name-text" title="${escapeHtml(h.name)}">${escapeHtml(h.name)}</span>
                  ${h.startTime ? `<span class="habit-time-chip">${escapeHtml(h.startTime)}${h.endTime && h.endTime !== h.startTime ? '–' + escapeHtml(h.endTime) : ''}</span>` : ''}
                </div>
              </div>
              <div class="habit-row-actions">
                ${(() => {
                  const masterOn = state.notificationsEnabled !== false;
                  const hNotifOn = h.notify !== false;
                  const bellCls = !masterOn ? 'is-muted' : (hNotifOn ? 'is-on' : 'is-off');
                  const bellTip = !masterOn ? t.profile.notifMasterOffHint : (hNotifOn ? t.profile.notifBellOnTip : t.profile.notifBellOffTip);
                  return `<button type="button" class="mini-icon-btn notif-bell-btn ${bellCls}" data-toggle-habit-notify="${h.id}" title="${escapeHtml(bellTip)}">${ic(hNotifOn && masterOn ? 'bell' : 'bellOff', 15)}</button>`;
                })()}
                <button class="mini-icon-btn" data-edit-habit="${h.id}" title="${t.editTooltip}">${ic('edit', 15)}</button>
                <button class="mini-icon-btn" data-delete-habit="${h.id}" title="${t.deleteTooltip}">${ic('trash', 15)}</button>
              </div>
            </div>
          </td>
          <td class="goal-col">${h.goal}</td>
          ${cells}
          <td class="stat-col stat-col-done">${h.done}</td>
          <td class="stat-col">${h.left}</td>
          <td class="stat-col stat-col-prog">
            <div class="stat-prog-inner">
              <span class="stat-prog-pct">${h.pct}%</span>
              ${window.Charts.renderSegmentedBar(h.pct)}
            </div>
          </td>
          <td class="stat-col">
            <span class="streak-cell-inner">${h.currentStreak > 0 ? ic('flame', 15) : ''}${h.currentStreak}</span>
          </td>
          <td class="stat-col">
            <span class="streak-cell-inner">${h.bestStreak > 0 ? ic('trophy', 15) : ''}${h.bestStreak}</span>
          </td>
        </tr>
      `;
    }).join('');

    let miniLevelBars = '<span class="level-inline-bars">';
    for (let i = 0; i < 10; i++) {
      miniLevelBars += `<span class="level-mini-seg ${i < todayLevel ? 'filled' : ''}"></span>`;
    }
    miniLevelBars += '</span>';

    const firstName = state.user.name.split(' ')[0];
    const isFirstTimeOnboarding = !state.hasCreatedFirstItem && analytics.habitCount === 0 && (state.scheduleItems || []).length === 0;
    const isEmptyHabits = analytics.habitCount === 0;
    const catDashTip = isFirstTimeOnboarding
      ? t.onboarding.catWelcome(firstName)
      : isEmptyHabits
        ? t.onboarding.emptyListHint
        : (state.lang === 'ru'
          ? `Мяу, ${firstName}! Сегодня ${todayText} (${todayPct}%). Самый эффективный день — ${bestWdName} (${bestWdPct}%).`
          : state.lang === 'en'
            ? `Meow, ${firstName}! Today ${todayText} (${todayPct}%). Your most effective day is ${bestWdName} (${bestWdPct}%).`
            : `Miyov, ${firstName}! Bugun ${todayText} (${todayPct}%) bajarildi. Eng effektiv kuningiz — ${bestWdName} (${bestWdPct}%).`);

    const onboardingWelcomeHtml = isFirstTimeOnboarding ? `
      <section class="px-frame" id="habitMatrixSection">
        <div class="px-frame-in">
          <div class="onboarding-card">
            <div class="onboarding-hero">
              <button type="button" class="cat-btn-wrap" data-pet-cat title="Miyov!">
                ${window.PixelIcons.renderCatMascot(92)}
              </button>
              <div class="onboarding-copy">
                <h2 class="onboarding-title">${escapeHtml(t.onboarding.title(firstName))}</h2>
                <p class="onboarding-desc">${escapeHtml(t.onboarding.desc)}</p>
                <div class="onboarding-ctas">
                  <button type="button" class="btn btn-malina" id="btnAddHabitInline">${ic('plus', 16)}<span>${escapeHtml(t.onboarding.addFirstHabit)}</span></button>
                  <button type="button" class="btn btn-osmon" data-open-schedule-add>${ic('calendar', 16)}<span>${escapeHtml(t.onboarding.addFirstTask)}</span></button>
                </div>
              </div>
            </div>

            <div class="starter-chips-wrap">
              <div class="starter-chips-label">${escapeHtml(t.onboarding.quickLabel)}</div>
              <div class="starter-chips-row">
                ${t.onboarding.starters.map((st, idx) => `
                  <button type="button" class="starter-chip-btn" data-quick-starter="${idx}">
                    ${ic(st.emoji, 16)}
                    <span>${escapeHtml(st.name)}</span>
                    <span class="starter-plus">+</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>
    ` : `
      <!-- INTERACTIVE MONTHLY HABIT MATRIX (Front & Center in Upper-Middle!) -->
      <section class="px-frame" id="habitMatrixSection">
        <div class="px-frame-in">
          <div class="window-bar">
            <span>${t.gridSectionTitle || t.gridHabitName} — ${t.months[analytics.month]} ${analytics.year}</span>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              ${analytics.todayEntry && !isEmptyHabits ? `<button class="btn btn-white btn-sm" id="btnJumpTodayCol">${t.jumpTodayBtn || t.today}</button>` : ''}
              <button class="btn btn-laym btn-sm" id="btnAddHabitInline">${ic('plus', 14)}<span>${t.addHabit.replace(/^\+\s*/, '')}</span></button>
            </div>
          </div>
          <div class="card-pad matrix-card-pad">
            ${isEmptyHabits ? `
              <div class="schedule-empty-box">
                <p>${escapeHtml(t.onboarding.emptyListHint)}</p>
                <button type="button" class="btn btn-malina btn-sm" data-open-habit-add>${ic('plus', 15)}<span>${escapeHtml(t.addHabit.replace(/^\+\s*/, ''))}</span></button>
              </div>
            ` : `
            <div class="grid-scroll-wrap" id="habitGridScroll">
              <table class="habit-matrix">
                <thead>
                  <tr>
                    <th rowspan="2" class="sticky-col">${t.gridHabitName}</th>
                    <th rowspan="2" class="goal-col">${t.gridGoal}</th>
                    ${weekHeadersHtml}
                    <th rowspan="2" class="stat-col">${t.gridDone}</th>
                    <th rowspan="2" class="stat-col">${t.gridLeft}</th>
                    <th rowspan="2" class="stat-col">${t.gridProgress}</th>
                    <th rowspan="2" class="stat-col">${t.gridCurrentStreak}</th>
                    <th rowspan="2" class="stat-col">${t.gridBestStreak}</th>
                  </tr>
                  <tr>${dayHeadersHtml}</tr>
                </thead>
                <tbody>
                  ${habitRowsHtml}
                </tbody>
              </table>
            </div>
            `}
          </div>
        </div>
      </section>
    `;

    const todayKey = window.Store.getTodayKey();
    const sd = t.simpleDash;

    // Build simple 7-day current week strip (Mon..Sun)
    const todayDateObj = window.Store.parseDateKey(todayKey);
    const wdSun0 = todayDateObj.getDay();
    const diffMon = wdSun0 === 0 ? -6 : 1 - wdSun0;
    const monDate = new Date(todayDateObj);
    monDate.setDate(todayDateObj.getDate() + diffMon);

    const weekStripHtml = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monDate);
      d.setDate(monDate.getDate() + i);
      const dk = window.Store.toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const isTod = dk === todayKey;
      const tot = state.habits.length;
      const dn = tot ? state.habits.filter((h) => window.Store.isHabitDone(h.id, dk)).length : 0;
      const pct = tot ? Math.round((dn / tot) * 100) : 0;
      return `
        <div class="simple-wk-col ${isTod ? 'is-today' : ''} ${pct === 100 && tot > 0 ? 'is-full' : ''}">
          <span class="simple-wk-pct">${pct}%</span>
          <span class="simple-wk-track"><span class="simple-wk-fill" style="height:${Math.max(pct, tot ? 6 : 0)}%"></span></span>
          <span class="simple-wk-day">${escapeHtml(t.weekdaysMonFirstShort[i])}</span>
        </div>
      `;
    }).join('');

    const simpleChecklistHtml = analytics.habitStats.map((h) => {
      const doneToday = window.Store.isHabitDone(h.id, todayKey);
      const masterOn = state.notificationsEnabled !== false;
      const hNotifOn = h.notify !== false;
      const bellCls = !masterOn ? 'is-muted' : (hNotifOn ? 'is-on' : 'is-off');
      const bellTip = !masterOn ? t.profile.notifMasterOffHint : (hNotifOn ? t.profile.notifBellOnTip : t.profile.notifBellOffTip);
      return `
        <div class="simple-habit-row ${doneToday ? 'is-done' : ''}">
          <button type="button" class="simple-habit-check ${doneToday ? 'checked' : ''}" data-toggle-habit="${h.id}" data-date="${todayKey}" aria-label="${escapeHtml(h.name)}">
            ${doneToday ? PIXEL_TICK_SVG : ''}
          </button>
          <div class="simple-habit-info" data-toggle-habit="${h.id}" data-date="${todayKey}">
            <div class="simple-habit-title">
              ${ic(h.emoji, 18)}
              <span>${escapeHtml(h.name)}</span>
            </div>
            <div class="simple-habit-meta">
              ${h.startTime ? `<span class="habit-time-chip">${escapeHtml(h.startTime)}${h.endTime && h.endTime !== h.startTime ? '–' + escapeHtml(h.endTime) : ''}</span>` : ''}
              ${h.currentStreak > 0 ? `<span class="simple-streak-chip">${ic('flame', 13)}<span>${h.currentStreak}</span></span>` : ''}
              <span class="simple-pct-chip">${h.pct}%</span>
            </div>
          </div>
          <div class="simple-row-actions">
            <button type="button" class="mini-icon-btn notif-bell-btn ${bellCls}" data-toggle-habit-notify="${h.id}" title="${escapeHtml(bellTip)}" aria-label="${escapeHtml(bellTip)}">${ic(hNotifOn && masterOn ? 'bell' : 'bellOff', 16)}</button>
            <button type="button" class="mini-icon-btn" data-edit-habit="${h.id}" title="${t.editTooltip}">${ic('edit', 16)}</button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <!-- Simple Mobile-First Header -->
      <div class="dash-subheader simple-dash-head">
        <div>
          <h1 class="dash-title">${escapeHtml(sd.todayTitle)}</h1>
          <div class="simple-date-sub">${todayDateObj.getDate()} ${escapeHtml(t.months[todayDateObj.getMonth()])} · ${escapeHtml(t.weekdaysFull[todayDateObj.getDay()])}</div>
        </div>
        <button class="btn btn-malina btn-sm desktop-only-btn" id="btnAddHabitTop">${ic('plus', 15)}<span>${t.addHabit.replace(/^\+\s*/, '')}</span></button>
      </div>

      ${isFirstTimeOnboarding ? onboardingWelcomeHtml : `
        <!-- Simple Today Progress Card (Cat moved to Daily Schedule!) -->
        <section class="px-frame">
          <div class="px-frame-in">
            <div class="simple-hero-card">
              <div class="simple-hero-top">
                <div class="simple-hero-copy">
                  <div class="simple-hero-stat">
                    <span class="simple-big-pct">${todayPct}%</span>
                    <span class="delta-badge badge-laym">${escapeHtml(sd.todayProgress(todayDone, todayTotal))}</span>
                  </div>
                  <div class="simple-hero-note">${escapeHtml(todayPct === 100 && todayTotal > 0 ? sd.allDoneCheer : (analytics.bestWeekday ? `${bestWdName} (${bestWdPct}%)` : sd.weekTitle))}</div>
                </div>
              </div>
              <div class="simple-progress-track">
                <div class="simple-progress-fill" style="width:${todayPct}%"></div>
              </div>
            </div>
          </div>
        </section>

        <!-- Clean Today Checklist (1-tap friendly!) -->
        <section class="px-frame">
          <div class="px-frame-in">
            <div class="card-pad simple-list-pad">
              <div class="card-header" style="margin-bottom:10px">
                <span class="card-title">${ic('check', 18)}<span>${escapeHtml(sd.todayTitle)}</span></span>
                <button type="button" class="btn btn-laym btn-sm" id="btnAddHabitInline">${ic('plus', 14)}<span>${t.addHabit.replace(/^\+\s*/, '')}</span></button>
              </div>
              ${isEmptyHabits ? `
                <div class="schedule-empty-box">
                  <p>${escapeHtml(t.onboarding.emptyListHint)}</p>
                  <button type="button" class="btn btn-malina btn-sm" data-open-habit-add>${ic('plus', 15)}<span>${escapeHtml(t.addHabit.replace(/^\+\s*/, ''))}</span></button>
                </div>
              ` : `
                <div class="simple-checklist">${simpleChecklistHtml}</div>
              `}
            </div>
          </div>
        </section>

        <!-- Simple 7-Day This Week Summary -->
        <section class="px-frame">
          <div class="px-frame-in">
            <div class="card-pad">
              <div class="card-header" style="margin-bottom:10px">
                <span class="card-title">${ic('chart', 17)}<span>${escapeHtml(sd.weekTitle)}</span></span>
                ${analytics.bestWeekday ? `<span class="delta-badge badge-laym">${escapeHtml(bestWdName)} · ${bestWdPct}%</span>` : ''}
              </div>
              <div class="simple-week-strip">${weekStripHtml}</div>
            </div>
          </div>
        </section>

        <!-- Optional Expandable 31-Day Full Matrix -->
        <div class="simple-matrix-toggle-wrap">
          <button type="button" class="btn btn-white btn-full" data-toggle-full-matrix>
            <span>${escapeHtml(showFullMatrix ? sd.hideFullMatrix : sd.showFullMatrix)}</span>
          </button>
        </div>

        ${showFullMatrix ? onboardingWelcomeHtml : ''}
      `}
    `;
  }

  function renderScheduleView(state, analytics, t) {
    const selectedDateKey = state.selectedScheduleDate || window.Store.getTodayKey();
    const selectedDateObj = window.Store.parseDateKey(selectedDateKey);
    const todayKey = window.Store.getTodayKey();

    const dayOfWeek = selectedDateObj.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const mondayObj = new Date(selectedDateObj);
    mondayObj.setDate(selectedDateObj.getDate() + diffToMon);

    const dateStripHtml = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mondayObj);
      d.setDate(mondayObj.getDate() + i);
      const dk = window.Store.toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const items = window.Store.getScheduleItemsForDate(dk);
      const doneCnt = items.filter((it) => window.Store.isScheduleDone(it.id, dk)).length;
      const pct = items.length ? Math.round((doneCnt / items.length) * 100) : 0;

      return `
        <button class="date-chip ${dk === selectedDateKey ? 'active' : ''} ${dk === todayKey ? 'is-today' : ''}" data-select-date="${dk}">
          <div class="date-chip-wd">${t.weekdaysMonFirstShort[i]}</div>
          <div class="date-chip-num">${d.getDate()}</div>
          <div class="date-chip-dots">${items.length ? `${doneCnt}/${items.length} · ${pct}%` : '-'}</div>
        </button>
      `;
    }).join('');

    const allItems = window.Store.getScheduleItemsForDate(selectedDateKey);
    const periodFilter = state.schedulePeriodFilter || 'all';
    const filteredItems = allItems.filter((item) => {
      if (periodFilter === 'all') return true;
      return window.Analytics.getPeriodFromTime(item.startTime) === periodFilter;
    });

    const totalTasks = allItems.length;
    const doneTasks = allItems.filter((it) => window.Store.isScheduleDone(it.id, selectedDateKey)).length;
    const schedPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const prioColors = { high: '#D4FF3F', medium: '#A6D42B', low: '#6E8C22' };
    const repeatLabels = { daily: t.repeatDaily, weekdays: t.repeatWeekdays, weekends: t.repeatWeekends, once: t.repeatOnce };

    const timelineHtml = filteredItems.length
      ? filteredItems.map((item) => {
          const isDone = window.Store.isScheduleDone(item.id, selectedDateKey);
          const linkedHabit = item.habitId ? state.habits.find((h) => h.id === item.habitId) : null;
          const prioLabel = item.priority === 'high' ? t.priorityHigh : (item.priority === 'low' ? t.priorityLow : t.priorityMedium);
          return `
            <div class="timeline-item ${isDone ? 'done' : ''}" style="--prio-color:${prioColors[item.priority] || '#56CCF2'}">
              <div class="timeline-time">
                ${escapeHtml(item.startTime)}
                <span class="timeline-time-end">${escapeHtml(item.endTime)}</span>
              </div>
              <button class="schedule-check-btn ${isDone ? 'checked' : ''}" data-toggle-schedule="${item.id}" data-date="${selectedDateKey}">
                ${isDone ? PIXEL_TICK_SVG : ''}
              </button>
              <div class="timeline-main">
                <div class="timeline-title">${ic(item.emoji, 18)}<span>${escapeHtml(item.title)}</span></div>
                <div class="timeline-meta">
                  <span class="meta-badge prio-${item.priority}">${prioLabel}</span>
                  <span class="meta-badge">${ic('repeat', 12)}<span>${repeatLabels[item.repeat] || t.repeatDaily}</span></span>
                  ${linkedHabit ? `<span class="meta-badge habit-link">${ic('link', 12)}<span>${escapeHtml(linkedHabit.name)}</span></span>` : ''}
                </div>
              </div>
              <div class="timeline-actions">
                ${(() => {
                  const masterOn = state.notificationsEnabled !== false;
                  const sNotifOn = item.notify !== false;
                  const bellCls = !masterOn ? 'is-muted' : (sNotifOn ? 'is-on' : 'is-off');
                  const bellTip = !masterOn ? t.profile.notifMasterOffHint : (sNotifOn ? t.profile.notifBellOnTip : t.profile.notifBellOffTip);
                  return `<button type="button" class="mini-icon-btn notif-bell-btn ${bellCls}" data-toggle-schedule-notify="${item.id}" title="${escapeHtml(bellTip)}">${ic(sNotifOn && masterOn ? 'bell' : 'bellOff', 15)}</button>`;
                })()}
                <button class="mini-icon-btn" data-edit-schedule="${item.id}">${ic('edit', 15)}</button>
                <button class="mini-icon-btn" data-delete-schedule="${item.id}">${ic('trash', 15)}</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="schedule-empty-box">
          <p>${escapeHtml(t.scheduleEmpty)}</p>
          <button type="button" class="btn btn-malina btn-sm" data-open-schedule-add>${ic('plus', 15)}<span>${escapeHtml(state.hasCreatedFirstItem ? t.addSchedule.replace(/^\+\s*/, '') : t.onboarding.addFirstTask)}</span></button>
        </div>`;

    const formattedSelectedDate = `${selectedDateObj.getDate()}-${t.months[selectedDateObj.getMonth()]} ${selectedDateObj.getFullYear()} • ${t.weekdaysFull[selectedDateObj.getDay()]}`;
    const dayNote = state.dayNotes[selectedDateKey] || '';

    const quickHabitsHtml = state.habits.map((h) => {
      const done = window.Store.isHabitDone(h.id, selectedDateKey);
      return `
        <div class="quick-habit-row" data-toggle-habit="${h.id}" data-date="${selectedDateKey}">
          <span class="schedule-check-btn ${done ? 'checked' : ''}" style="width:20px;height:20px;flex-shrink:0">${done ? PIXEL_TICK_SVG : ''}</span>
          ${ic(h.emoji, 16)}
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${done ? 'text-decoration:line-through;opacity:0.6' : ''}">${escapeHtml(h.name)}</span>
        </div>
      `;
    }).join('');

    const schedCatMsg = totalTasks === 0
      ? t.profile.schedCatEmpty
      : (schedPct === 100 ? t.profile.schedCatAllDone : t.profile.schedCatProgress(doneTasks, totalTasks, schedPct));

    return `
      <div class="dash-subheader">
        <div>
          <h1 class="dash-title">${t.scheduleTitle}</h1>
          <p class="card-sub">${t.scheduleSubtitle}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button class="btn btn-white btn-sm" id="btnPrevWeekSched">&lt;</button>
          <button class="btn btn-osmon btn-sm" id="btnTodaySched">${t.today}</button>
          <input type="date" id="scheduleDatePicker" value="${selectedDateKey}" style="padding:7px 11px;border:1.5px solid var(--border-main);border-radius:9px;background:var(--bg-card);color:var(--text-main);font-family:var(--font-sans);font-size:13px;font-weight:600" />
          <button class="btn btn-white btn-sm" id="btnNextWeekSched">&gt;</button>
          <button class="btn btn-malina btn-sm" id="btnAddScheduleInline">${ic('plus', 15)}<span>${t.addSchedule.replace(/^\+\s*/, '')}</span></button>
        </div>
      </div>

      <!-- Animated Orange Cat Companion in Daily Schedule -->
      <section class="px-frame">
        <div class="px-frame-in">
          <div class="sched-cat-card">
            <div class="simple-hero-top">
              <button type="button" class="cat-btn-wrap" data-pet-cat title="Miyov!">
                ${window.PixelIcons.renderCatMascot(60)}
              </button>
              <div class="simple-hero-copy">
                <div class="simple-hero-stat">
                  <span class="simple-big-pct">${schedPct}%</span>
                  <span class="delta-badge badge-laym">${doneTasks} / ${totalTasks}</span>
                </div>
                <div class="simple-hero-note">${escapeHtml(schedCatMsg)}</div>
              </div>
            </div>
            <div class="simple-progress-track">
              <div class="simple-progress-fill" style="width:${schedPct}%"></div>
            </div>
          </div>
        </div>
      </section>

      <section class="px-frame"><div class="px-frame-in"><div class="card-pad">
        <div class="schedule-date-strip">${dateStripHtml}</div>
      </div></div></section>

      <section class="schedule-layout">
        <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
          <div class="schedule-toolbar">
            <div>
              <div class="card-title">${ic('pin', 18)}<span>${formattedSelectedDate}</span></div>
              <div class="card-sub">${t.tasksCompletedOf(doneTasks, totalTasks)} (${schedPct}%)</div>
            </div>
            <div class="period-pills">
              <button class="period-pill ${periodFilter === 'all' ? 'active' : ''}" data-period="all">${t.allDayPeriods}</button>
              <button class="period-pill ${periodFilter === 'morning' ? 'active' : ''}" data-period="morning">${ic('sunrise', 14)}<span>${t.morning}</span></button>
              <button class="period-pill ${periodFilter === 'afternoon' ? 'active' : ''}" data-period="afternoon">${ic('sun', 14)}<span>${t.afternoon}</span></button>
              <button class="period-pill ${periodFilter === 'evening' ? 'active' : ''}" data-period="evening">${ic('moon', 14)}<span>${t.evening}</span></button>
            </div>
          </div>
          <div class="timeline-list">${timelineHtml}</div>
        </div></div></div>

        <div class="schedule-side-col">
          <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
            <div class="card-header">
              <span class="card-title">${ic('target', 17)}<span>${t.kpiTodayProgress}</span></span>
              <span class="delta-badge ${schedPct >= 60 ? 'badge-laym' : 'badge-osmon'}">${schedPct}%</span>
            </div>
            <div id="scheduleGaugeContainer"></div>
          </div></div></div>

          <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
            <div class="card-header"><span class="card-title">${ic('check', 17)}<span>${t.kpiTotalHabits}</span></span></div>
            <div style="display:flex;flex-direction:column;gap:6px">${quickHabitsHtml}</div>
          </div></div></div>

          <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
            <div class="card-header"><span class="card-title">${ic('note', 17)}<span>${t.dayNoteTitle}</span></span></div>
            <textarea id="dayNoteTextarea" class="day-note-box" placeholder="${escapeHtml(t.dayNotePlaceholder)}">${escapeHtml(dayNote)}</textarea>
          </div></div></div>
        </div>
      </section>
    `;
  }

  function renderAnalyticsView(state, analytics, t) {
    const bestWdName = analytics.bestWeekday ? t.weekdaysMonFirstFull[analytics.bestWeekday.monIdx] : t.noDataYet;
    const bestWdPct = analytics.bestWeekday ? analytics.bestWeekday.avgPct : 0;
    const bestDateVal = analytics.bestSingleDay ? `${analytics.bestSingleDay.day}-${t.monthsShort[analytics.month]}` : t.noDataYet;
    const bestDatePct = analytics.bestSingleDay ? analytics.bestSingleDay.pct : 0;
    const bestWeekVal = analytics.bestWeek ? t.weekLabel(analytics.bestWeek.labelNum) : t.noDataYet;
    const bestWeekPct = analytics.bestWeek ? analytics.bestWeek.activeAvgPct : 0;

    const periodIcons = { morning: 'sunrise', afternoon: 'sun', evening: 'moon' };
    const periodNames = { morning: t.morning, afternoon: t.afternoon, evening: t.evening };
    const bestPeriodKey = analytics.bestTimeOfDay ? analytics.bestTimeOfDay.period : null;
    const bestPeriodPct = analytics.bestTimeOfDay ? analytics.bestTimeOfDay.pct : 0;

    const periodColors = { morning: '#D4FF3F', afternoon: '#A6D42B', evening: '#6E8C22' };
    const periodBarsHtml = analytics.timeOfDayStats.map((p) => `
      <div class="period-bar-row">
        <div class="period-bar-head">
          <span style="display:inline-flex;align-items:center;gap:6px">${ic(periodIcons[p.period], 16)}<span>${periodNames[p.period]} (${p.habitCount})</span></span>
          <span>${p.pct}%</span>
        </div>
        <div class="period-bar-track"><div class="period-bar-fill" style="width:${p.pct}%;background:${periodColors[p.period]}"></div></div>
      </div>
    `).join('');

    const weeklyCompareHtml = analytics.weeks.map((w) => {
      const col = window.Store.WEEK_COLORS[w.index % window.Store.WEEK_COLORS.length].main;
      return `
        <div class="period-bar-row">
          <div class="period-bar-head">
            <span>${t.weekLabel(w.labelNum)} (${w.startDay}-${w.endDay})</span>
            <span>${w.activeAvgPct}% (${w.done}/${w.possible})</span>
          </div>
          <div class="period-bar-track"><div class="period-bar-fill" style="width:${w.activeAvgPct}%;background:${col}"></div></div>
        </div>
      `;
    }).join('');

    const insights = [];
    if (analytics.bestWeekday) insights.push({ icon: 'crown', text: t.insightBestWeekday(t.weekdaysMonFirstFull[analytics.bestWeekday.monIdx], analytics.bestWeekday.avgPct) });
    if (analytics.weakestWeekday && analytics.bestWeekday && analytics.weakestWeekday.jsDay !== analytics.bestWeekday.jsDay) {
      insights.push({ icon: 'target', text: t.insightWeakestWeekday(t.weekdaysMonFirstFull[analytics.weakestWeekday.monIdx], analytics.weakestWeekday.avgPct) });
    }
    if (analytics.bestSingleDay) {
      const ds = `${analytics.bestSingleDay.day}-${t.months[analytics.month]} (${t.weekdaysFull[analytics.bestSingleDay.weekday]})`;
      insights.push({ icon: 'trophy', text: t.insightBestDate(ds, analytics.bestSingleDay.pct, analytics.bestSingleDay.done, analytics.bestSingleDay.total) });
    }
    if (analytics.topStreakHabit) insights.push({ icon: 'flame', text: t.insightTopStreak(analytics.topStreakHabit.name, analytics.topStreakHabit.bestStreak) });
    if (analytics.momentumDiff !== null && analytics.momentumDiff !== 0) {
      insights.push({ icon: analytics.momentumDiff > 0 ? 'rocket' : 'bolt', text: analytics.momentumDiff > 0 ? t.insightMomentumUp(analytics.momentumDiff) : t.insightMomentumDown(Math.abs(analytics.momentumDiff)) });
    }
    if (!insights.length) insights.push({ icon: 'bulb', text: t.insightNeedMoreData });

    const insightsHtml = insights.map((ins) => `<div class="insight-item">${ic(ins.icon, 20)}<span>${escapeHtml(ins.text)}</span></div>`).join('');

    return `
      <div class="dash-subheader">
        <div>
          <h1 class="dash-title">${t.analyticsTitle} — ${t.months[analytics.month]}</h1>
          <p class="card-sub">${t.analyticsSubtitle}</p>
        </div>
        <button class="btn btn-osmon btn-sm" data-go-view="schedule">${ic('calendar', 15)}<span>${t.navSchedule}</span></button>
      </div>

      <section class="analytics-hero-grid">
        <div class="px-frame"><div class="px-frame-in"><div class="kpi-inner kpi-accent-laym">
          <span class="kpi-label">${ic('crown', 17)}<span>${t.bestWeekdayCard}</span></span>
          <div class="kpi-bottom"><span class="kpi-word">${escapeHtml(bestWdName)}</span><span class="delta-badge badge-laym">${bestWdPct}%</span></div>
        </div></div></div>

        <div class="px-frame"><div class="px-frame-in"><div class="kpi-inner kpi-accent-osmon">
          <span class="kpi-label">${ic('trophy', 17)}<span>${t.bestSingleDayCard}</span></span>
          <div class="kpi-bottom"><span class="kpi-word">${escapeHtml(bestDateVal)}</span><span class="delta-badge badge-osmon">${bestDatePct}%</span></div>
        </div></div></div>

        <div class="px-frame"><div class="px-frame-in"><div class="kpi-inner kpi-accent-shaftoli">
          <span class="kpi-label">${ic('calendar', 17)}<span>${t.bestWeekCard}</span></span>
          <div class="kpi-bottom"><span class="kpi-word">${escapeHtml(bestWeekVal)}</span><span class="delta-badge badge-laym">${bestWeekPct}%</span></div>
        </div></div></div>

        <div class="px-frame"><div class="px-frame-in"><div class="kpi-inner kpi-accent-malina">
          <span class="kpi-label">${ic('clock', 17)}<span>${t.bestTimeOfDayCard}</span></span>
          <div class="kpi-bottom">
            <span class="kpi-word" style="font-size:21px;display:inline-flex;align-items:center;gap:6px">${bestPeriodKey ? ic(periodIcons[bestPeriodKey], 18) : ''}<span>${bestPeriodKey ? escapeHtml(periodNames[bestPeriodKey]) : escapeHtml(t.noDataYet)}</span></span>
            <span class="delta-badge badge-osmon">${bestPeriodPct}%</span>
          </div>
        </div></div></div>
      </section>

      <section class="analytics-main-grid">
        <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
          <div class="card-header"><span class="card-title">${ic('chart', 18)}<span>${t.weekdayChartTitle}</span></span></div>
          <div id="weekdayChartContainer"></div>
        </div></div></div>

        <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
          <div class="card-header"><span class="card-title">${ic('grid', 17)}<span>${t.heatmapTitle}</span></span></div>
          ${window.Charts.renderHatchedHeatmap(analytics, t)}
        </div></div></div>
      </section>

      <section class="analytics-main-grid">
        <div class="px-frame"><div class="px-frame-in"><div class="card-pad" style="display:flex;flex-direction:column;gap:20px">
          <div>
            <div class="card-header"><span class="card-title">${ic('clock', 17)}<span>${t.timeOfDayTitle}</span></span></div>
            <div class="period-bars-list">${periodBarsHtml}</div>
          </div>
          <div>
            <div class="card-header"><span class="card-title">${ic('calendar', 17)}<span>${t.weeklyCompareTitle}</span></span></div>
            <div class="period-bars-list">${weeklyCompareHtml}</div>
          </div>
        </div></div></div>

        <div class="px-frame"><div class="px-frame-in"><div class="card-pad">
          <div class="card-header"><span class="card-title">${ic('sparkle', 17)}<span>${t.smartInsightsTitle}</span></span></div>
          <div class="insights-list">${insightsHtml}</div>
        </div></div></div>
      </section>
    `;
  }

  // ==========================================
  // REAL SERVER-SIDE GOOGLE OAUTH 2.0 SESSION
  // ==========================================
  function showAuthError(msg) {
    const box = document.getElementById('authErrorBox');
    if (!box) return;
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
    } else {
      box.textContent = msg;
      box.classList.remove('hidden');
    }
  }

  let appAuthPollTimer = null;

  function stopAppAuthPoll() {
    if (appAuthPollTimer) {
      clearInterval(appAuthPollTimer);
      appAuthPollTimer = null;
    }
  }

  function randomHex32() {
    const arr = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function openExternalBrowser(url) {
    if (window.NotivaAndroid && typeof window.NotivaAndroid.openExternal === 'function') {
      window.NotivaAndroid.openExternal(url);
      return;
    }
    if (window.NOTIVA_LOCAL_OPEN_URL) {
      fetch(window.NOTIVA_LOCAL_OPEN_URL + '?url=' + encodeURIComponent(url)).catch(() => {
        window.open(url, '_blank');
      });
      return;
    }
    window.open(url, '_blank');
  }

  async function finalizeNativeAppGoogleLogin(token, userObj) {
    stopAppAuthPoll();
    const origin = window.Store.getCloudOrigin();
    let profile = userObj;
    if (!profile) {
      try {
        const meRes = await fetch(origin + '/api/auth/me', {
          headers: { 'Authorization': 'Bearer ' + token },
          cache: 'no-store'
        });
        if (meRes.ok) {
          const info = await meRes.json();
          if (info && info.authenticated && info.user) profile = info.user;
        }
      } catch { }
    }
    if (!profile || !profile.email) return;

    const prevLocalHabits = window.Store.getState().habits || [];
    const prevLocalSched = window.Store.getState().scheduleItems || [];
    const wasLocalOnly = window.Store.getState().user && window.Store.getState().user.provider === 'local';

    window.Store.setAuthToken(token);
    window.Store.loginWithGoogle({
      sub: profile.sub,
      name: profile.name,
      email: profile.email,
      picture: profile.picture || '',
      provider: 'google',
      verified: true
    });
    closeModal('authModal');
    showToast(getT().welcomeBackToast(profile.name || profile.email), 'sparkle');

    // Pull synced cloud data; if cloud is brand new and user had offline items, keep & upload them!
    try {
      const dataRes = await fetch(origin + '/api/user/data', {
        headers: { 'Authorization': 'Bearer ' + token },
        cache: 'no-store'
      });
      if (dataRes.ok) {
        const payload = await dataRes.json();
        if (payload && payload.hasData && payload.data && ((payload.data.habits && payload.data.habits.length) || (payload.data.scheduleItems && payload.data.scheduleItems.length))) {
          window.Store.applyServerWorkspace(payload.data);
        } else if (wasLocalOnly && (prevLocalHabits.length > 0 || prevLocalSched.length > 0)) {
          window.Store.applyServerWorkspace({
            habits: prevLocalHabits,
            completions: window.Store.getState().completions,
            scheduleItems: prevLocalSched,
            scheduleDone: window.Store.getState().scheduleDone,
            dayNotes: window.Store.getState().dayNotes,
            hasCreatedFirstItem: true
          });
          window.Store.pushWorkspaceToServer();
        }
      }
    } catch { }
  }

  window.onNotivaAppToken = function (token) {
    if (token) finalizeNativeAppGoogleLogin(token, null);
  };

  function startNativeAppGoogleOAuth() {
    const t = getT();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      authNotice = { type: 'error', message: t.authOfflineNeedNet };
      showAuthError(t.authOfflineNeedNet);
      render();
      return;
    }
    stopAppAuthPoll();
    const origin = window.Store.getCloudOrigin();
    const appCode = randomHex32();
    const authUrl = `${origin}/api/auth/google?app_code=${encodeURIComponent(appCode)}`;

    authNotice = { type: 'warn', message: t.authWaitingBrowser };
    showAuthError(t.authWaitingBrowser);
    render();
    openExternalBrowser(authUrl);

    let attempts = 0;
    appAuthPollTimer = setInterval(async () => {
      attempts++;
      if (attempts > 120) {
        stopAppAuthPoll();
        return;
      }
      try {
        const r = await fetch(`${origin}/api/app/auth/poll?code=${encodeURIComponent(appCode)}`, { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        if (d && d.ready && d.token && d.user) {
          finalizeNativeAppGoogleLogin(d.token, d.user);
        }
      } catch { }
    }, 1500);
  }

  async function bootstrapServerAuth() {
    if (window.NOTIVA_OFFLINE_APP) {
      if (window.NOTIVA_LOCAL_SYNC_URL) {
        try {
          const r = await fetch(window.NOTIVA_LOCAL_SYNC_URL, { cache: 'no-store' });
          if (r.ok) {
            const p = await r.json();
            if (p && p.hasData && p.data) {
              if (p.data.authToken && !window.Store.getState().authToken) {
                window.Store.setAuthToken(p.data.authToken);
              }
              if (p.data.user && p.data.user.provider === 'google' && (!window.Store.getState().user || window.Store.getState().user.provider === 'local')) {
                window.Store.loginWithGoogle(p.data.user);
              }
              window.Store.applyServerWorkspace(p.data);
            }
          }
        } catch { }
      }
      // If signed into Google in the native app & currently online, sync silently in background
      const tok = window.Store.getState().authToken;
      if (tok && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        const origin = window.Store.getCloudOrigin();
        try {
          const meRes = await fetch(origin + '/api/auth/me', {
            headers: { 'Authorization': 'Bearer ' + tok },
            cache: 'no-store'
          });
          if (meRes.ok) {
            const info = await meRes.json();
            if (info && info.authenticated && info.user) {
              window.Store.updateUserProfile({ name: info.user.name, picture: info.user.picture || '' });
              const dataRes = await fetch(origin + '/api/user/data', {
                headers: { 'Authorization': 'Bearer ' + tok },
                cache: 'no-store'
              });
              if (dataRes.ok) {
                const payload = await dataRes.json();
                if (payload && payload.hasData && payload.data) {
                  window.Store.applyServerWorkspace(payload.data);
                }
              }
            }
          }
        } catch { }
      }
      return;
    }
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) return;
      const info = await res.json();
      serverAuthState = {
        checked: true,
        configured: !!info.configured,
        authenticated: !!info.authenticated,
        needsPasswordSetup: !!info.needsPasswordSetup,
        publicOrigin: info.publicOrigin || 'https://notiva.noty.uz',
        callbackUrl: info.callbackUrl || 'https://notiva.noty.uz/api/auth/google/callback',
        user: info.user || null
      };

      const curUser = window.Store.getState().user;
      if (info.needsPasswordSetup && info.user) {
        pendingPasswordSetupUser = info.user;
        if (curUser && curUser.provider !== 'guest') {
          window.Store.logout();
        }
        landingPage = 'set-password';
        if (window.location.hash !== '#/set-password') {
          history.replaceState(null, '', '#/set-password');
        }
        render();
        return;
      }

      pendingPasswordSetupUser = null;
      if (info.authenticated && info.user && info.user.email) {
        const provider = info.user.provider || 'password';
        const needsLogin = !curUser || curUser.email !== info.user.email || curUser.provider !== provider || !curUser.verified || curUser.name !== info.user.name || (curUser.picture || '') !== (info.user.picture || '');
        if (needsLogin) {
          window.Store.loginWithGoogle({
            sub: info.user.sub,
            name: info.user.name,
            email: info.user.email,
            picture: info.user.picture || '',
            provider,
            verified: true
          });
        }
        if (['#/login', '#/signup', '#/set-password'].includes(window.location.hash)) {
          history.replaceState(null, '', '#/');
        }
        // Pull synced cloud workspace from SQLite server
        try {
          const dataRes = await fetch('/api/user/data', { credentials: 'same-origin', cache: 'no-store' });
          if (dataRes.ok) {
            const payload = await dataRes.json();
            if (payload && payload.hasData && payload.data) {
              window.Store.applyServerWorkspace(payload.data);
            }
          }
        } catch { }
      } else if (curUser && (curUser.provider === 'google' || curUser.provider === 'password')) {
        // Server session no longer valid -> cleanly log out stale client state
        window.Store.logout();
      }
    } catch { }
  }

  function openAuthModal(mode = 'login') {
    stopAppAuthPoll();
    showAuthError('');
    const curUser = window.Store.getState().user;
    if (curUser && curUser.provider === 'guest') {
      window.Store.logout();
    }
    if (window.NOTIVA_OFFLINE_APP) {
      landingPage = mode === 'signup' ? 'signup' : 'login';
      authNotice = { type: '', message: '' };
      render();
      window.scrollTo(0, 0);
      return;
    }
    navigateLandingPage(mode === 'signup' ? 'signup' : 'login');
  }

  function renderAuthPage(state, t, mode) {
    const ap = t.authPages;
    const isNative = Boolean(window.NOTIVA_OFFLINE_APP);
    const isSignup = mode === 'signup';
    const isSetPw = mode === 'set-password';
    const noticeHtml = authNotice.message
      ? `<div class="auth-page-alert ${authNotice.type === 'warn' ? 'is-warn' : 'is-error'}" role="alert">${escapeHtml(authNotice.message)}</div>`
      : '';
    const googleHref = isNative ? '#' : '/api/auth/google';
    const googleAttr = isNative ? 'data-native-google-auth' : '';

    let cardBodyHtml = '';
    if (isSetPw) {
      const pu = pendingPasswordSetupUser || serverAuthState.user;
      const initials = pu && pu.name ? pu.name.slice(0, 2).toUpperCase() : 'NV';
      const avatarHtml = pu && pu.picture
        ? `<img src="${escapeHtml(pu.picture)}" alt="${escapeHtml(pu.name || '')}" />`
        : escapeHtml(initials);
      cardBodyHtml = `
        <div class="auth-verified-pill">${ic('check', 14)}<span>${escapeHtml(ap.setPwBadge)}</span></div>
        <h1 class="auth-page-title">${escapeHtml(ap.setPwTitle)}</h1>
        <p class="auth-page-sub">${escapeHtml(ap.setPwSub)}</p>
        ${pu ? `
          <div class="auth-google-profile-chip">
            <span class="user-avatar" style="background:#D4FF3F;color:#0A0A0A">${avatarHtml}</span>
            <div class="auth-profile-meta">
              <div class="auth-profile-name">${escapeHtml(pu.name || '')}</div>
              <div class="auth-profile-email">${escapeHtml(pu.email || '')}</div>
            </div>
          </div>
        ` : ''}
        ${noticeHtml}
        <form id="authSetPasswordForm" class="auth-page-form" novalidate>
          ${renderPasswordField('authSetPwInput', ap.passwordLabel, ap.passwordPlaceholder, 'new-password')}
          ${renderPasswordField('authSetPwConfirm', ap.confirmPasswordLabel, ap.confirmPasswordPlaceholder, 'new-password')}
          <div class="auth-pw-hint">${escapeHtml(ap.passwordHint)}</div>
          <button type="submit" class="btn btn-malina btn-full" ${authBusy ? 'disabled' : ''}>
            <span>${escapeHtml(ap.btnSetPwSubmit)}</span>
          </button>
        </form>
        <div class="auth-page-footer-links">
          <button type="button" class="auth-text-link" data-cancel-pw-setup>${escapeHtml(ap.cancelSetupBtn)}</button>
        </div>
      `;
    } else if (isSignup) {
      cardBodyHtml = `
        <div class="auth-mode-tabs">
          <button type="button" class="auth-mode-tab" data-landing-page="login">${escapeHtml(ap.loginTab)}</button>
          <button type="button" class="auth-mode-tab active" data-landing-page="signup">${escapeHtml(ap.signupTab)}</button>
        </div>
        <h1 class="auth-page-title">${escapeHtml(ap.signupTitle)}</h1>
        <p class="auth-page-sub">${escapeHtml(ap.signupSub)}</p>
        ${noticeHtml}
        <a href="${googleHref}" ${googleAttr} class="btn btn-white btn-full real-google-btn auth-google-cta">
          <span class="google-icon-pill">${window.PixelIcons.renderGoogleIcon(18)}</span>
          <span>${escapeHtml(ap.btnGoogleSignup)}</span>
        </a>
        <div class="auth-divider"><span>${escapeHtml(ap.orEmail)}</span></div>
        <form id="authSignupForm" class="auth-page-form" novalidate>
          <div class="form-group">
            <label for="authSignupName">${escapeHtml(ap.nameLabel)}</label>
            <input type="text" id="authSignupName" autocomplete="name" placeholder="${escapeHtml(ap.namePlaceholder)}" required />
          </div>
          <div class="form-group">
            <label for="authSignupEmail">${escapeHtml(ap.emailLabel)}</label>
            <input type="email" id="authSignupEmail" autocomplete="email" placeholder="${escapeHtml(ap.emailPlaceholder)}" value="${escapeHtml(authPrefillEmail)}" required />
          </div>
          ${renderPasswordField('authSignupPassword', ap.passwordLabel, ap.passwordPlaceholder, 'new-password')}
          ${renderPasswordField('authSignupConfirm', ap.confirmPasswordLabel, ap.confirmPasswordPlaceholder, 'new-password')}
          <div class="auth-pw-hint">${escapeHtml(ap.passwordHint)}</div>
          <button type="submit" class="btn btn-laym btn-full" ${authBusy ? 'disabled' : ''}>
            <span>${escapeHtml(ap.btnSignupSubmit)}</span>
          </button>
        </form>
        <div class="auth-page-footer-links">
          <button type="button" class="auth-text-link" data-landing-page="login">${escapeHtml(ap.switchToLogin)}</button>
        </div>
      `;
    } else {
      cardBodyHtml = `
        <div class="auth-mode-tabs">
          <button type="button" class="auth-mode-tab active" data-landing-page="login">${escapeHtml(ap.loginTab)}</button>
          <button type="button" class="auth-mode-tab" data-landing-page="signup">${escapeHtml(ap.signupTab)}</button>
        </div>
        <h1 class="auth-page-title">${escapeHtml(ap.loginTitle)}</h1>
        <p class="auth-page-sub">${escapeHtml(ap.loginSub)}</p>
        ${noticeHtml}
        <form id="authLoginForm" class="auth-page-form" novalidate>
          <div class="form-group">
            <label for="authLoginEmail">${escapeHtml(ap.emailLabel)}</label>
            <input type="email" id="authLoginEmail" autocomplete="email" placeholder="${escapeHtml(ap.emailPlaceholder)}" value="${escapeHtml(authPrefillEmail)}" required />
          </div>
          ${renderPasswordField('authLoginPassword', ap.passwordLabel, ap.passwordPlaceholder, 'current-password')}
          <button type="submit" class="btn btn-malina btn-full" ${authBusy ? 'disabled' : ''}>
            <span>${escapeHtml(ap.btnLoginSubmit)}</span>
          </button>
        </form>
        <div class="auth-divider"><span>${escapeHtml(ap.orEmail)}</span></div>
        <a href="${googleHref}" ${googleAttr} class="btn btn-white btn-full real-google-btn auth-google-cta">
          <span class="google-icon-pill">${window.PixelIcons.renderGoogleIcon(18)}</span>
          <span>${escapeHtml(ap.btnGoogleLogin)}</span>
        </a>
        <div class="auth-page-footer-links">
          <button type="button" class="auth-text-link" data-landing-page="signup">${escapeHtml(ap.switchToSignup)}</button>
          ${isNative ? '' : `<button type="button" class="auth-text-link" data-enter-demo>${escapeHtml(t.heroCtaSecondary)}</button>`}
        </div>
      `;
    }

    return `
      <div class="auth-page-shell">
        <div class="auth-page-topbar">
          <div class="brand-lockup" ${isNative ? '' : 'data-landing-page="home"'}>
            ${window.PixelIcons.renderBellLogo(36)}
            <span class="brand-wordmark" style="font-size:26px">Notiva</span>
          </div>
          <div class="auth-topbar-controls">
            ${renderThemeToggleButton(state, t)}
            <div class="pill-switch" role="group" aria-label="Language">
              <button class="pill-switch-btn ${state.lang === 'uz' ? 'active' : ''}" data-lang="uz">UZ</button>
              <button class="pill-switch-btn ${state.lang === 'ru' ? 'active' : ''}" data-lang="ru">RU</button>
              <button class="pill-switch-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
            </div>
            ${isNative ? '' : `<button type="button" class="btn btn-white btn-sm" data-landing-page="home">${escapeHtml(ap.backHome)}</button>`}
          </div>
        </div>

        <main class="auth-page-main">
          <div class="px-frame auth-page-card">
            <div class="px-frame-in auth-page-card-in">
              ${cardBodyHtml}
            </div>
          </div>
        </main>
      </div>
    `;
  }

  // ==========================================
  // RENDER ORCHESTRATOR
  // ==========================================
  function render() {
    const state = window.Store.getState();
    const t = getT();
    applyTheme(state.theme || 'light');
    applyStaticTranslations();

    // Preserve horizontal scroll positions so clicking a checkbox never snaps scroll back to Day 1!
    const prevGrid = document.getElementById('habitGridScroll');
    const savedGridScroll = prevGrid ? prevGrid.scrollLeft : null;
    const prevMonths = document.getElementById('monthTabs');
    const savedMonthsScroll = prevMonths ? prevMonths.scrollLeft : null;

    const root = document.getElementById('appRoot');
    if (!state.user) {
      if (window.NOTIVA_OFFLINE_APP && !['login', 'signup', 'set-password'].includes(landingPage)) {
        landingPage = 'login';
      }
      if (landingPage === 'login' || landingPage === 'signup' || landingPage === 'set-password') {
        const authTitles = {
          login: t.authPages.loginTab,
          signup: t.authPages.signupTab,
          'set-password': t.authPages.setPwTitle
        };
        document.title = 'Notiva — ' + (authTitles[landingPage] || t.navLogin);
        root.innerHTML = renderAuthPage(state, t, landingPage);
        return;
      }
      const pageTitleMap = {
        home: t.heroTitle,
        features: t.navFeatures,
        how: t.howHeading
      };
      document.title = 'Notiva — ' + (pageTitleMap[landingPage] || t.heroTitle);
      root.innerHTML = renderLandingPage(state, t);
      startHeroTypewriter(state.lang || 'uz');
      initScrollReveal();
      if (Date.now() < catCelebrateUntil) triggerCatHappy(null);
      return;
    }

    const viewTitleMap = {
      schedule: t.navSchedule,
      dashboard: t.navDashboard,
      analytics: t.navAnalytics,
      profile: t.navProfile
    };
    document.title = 'Notiva — ' + (viewTitleMap[state.activeView] || t.navSchedule);
    const analytics = window.Analytics.computeAnalytics(state);
    root.innerHTML = renderAppShell(state, analytics, t);

    // Restore horizontal scroll positions cleanly
    const nextGrid = document.getElementById('habitGridScroll');
    if (nextGrid && savedGridScroll !== null) nextGrid.scrollLeft = savedGridScroll;
    const nextMonths = document.getElementById('monthTabs');
    if (nextMonths && savedMonthsScroll !== null) nextMonths.scrollLeft = savedMonthsScroll;

    if (Date.now() < catCelebrateUntil) triggerCatHappy(null);

    // Hydrate charts for active dashboard view
    if (state.activeView === 'schedule') {
      const selectedDateKey = state.selectedScheduleDate || window.Store.getTodayKey();
      const items = window.Store.getScheduleItemsForDate(selectedDateKey);
      const doneCnt = items.filter((it) => window.Store.isScheduleDone(it.id, selectedDateKey)).length;
      const pct = items.length ? Math.round((doneCnt / items.length) * 100) : 0;
      window.Charts.renderSemiArcGauge(document.getElementById('scheduleGaugeContainer'), pct, t.completedWord);
    } else if (state.activeView === 'analytics') {
      window.Charts.renderWeekdayEffectivenessChart(document.getElementById('weekdayChartContainer'), analytics, t);
    }
  }

  // ==========================================
  // MODALS & GLOBAL EVENT DELEGATION
  // ==========================================
  function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
  function closeModal(id) {
    if (id === 'authModal') stopAppAuthPoll();
    document.getElementById(id).classList.add('hidden');
  }

  function addMinutesToTime(timeStr, mins) {
    const parts = String(timeStr || '07:00').split(':').map(Number);
    const total = ((parts[0] || 0) * 60 + (parts[1] || 0) + mins) % (24 * 60);
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function setFieldError(inputId, errorId, msg) {
    const inp = document.getElementById(inputId);
    const err = document.getElementById(errorId);
    if (!inp || !err) return;
    if (msg) {
      inp.classList.add('input-invalid');
      err.textContent = msg;
      err.classList.remove('hidden');
    } else {
      inp.classList.remove('input-invalid');
      err.textContent = '';
      err.classList.add('hidden');
    }
  }

  function openHabitModal(habitId) {
    const t = getT();
    const state = window.Store.getState();
    const daysInMonth = window.Analytics.getDaysInMonth(state.selectedYear, state.selectedMonth);
    const habit = habitId ? state.habits.find((h) => h.id === habitId) : null;
    const defaultSlot = habit ? (habit.timeSlot || 'morning') : 'morning';
    const slotDefaults = { morning: ['07:00', '07:30'], afternoon: ['14:00', '14:30'], evening: ['20:00', '20:30'] };
    const [defStart, defEnd] = slotDefaults[defaultSlot] || slotDefaults.morning;
    const hasLinkedSchedule = habit ? state.scheduleItems.some((s) => s.habitId === habit.id) : true;

    setFieldError('habitNameInput', 'habitNameError', '');
    setFieldError('habitGoalInput', 'habitGoalError', '');
    document.getElementById('habitModalTitle').textContent = habit ? t.modalHabitEditTitle : t.modalHabitAddTitle;
    document.getElementById('habitIdInput').value = habit ? habit.id : '';
    document.getElementById('habitNameInput').value = habit ? habit.name : '';
    document.getElementById('habitGoalInput').value = habit ? habit.goal : daysInMonth;
    document.getElementById('habitTimeSlotInput').value = defaultSlot;
    document.getElementById('habitStartTimeInput').value = habit ? (habit.startTime || defStart) : defStart;
    document.getElementById('habitEndTimeInput').value = habit ? (habit.endTime || addMinutesToTime(habit.startTime || defStart, 30)) : defEnd;
    document.getElementById('habitSyncScheduleInput').checked = hasLinkedSchedule;
    const hNotifEl = document.getElementById('habitNotifyInput');
    if (hNotifEl) hNotifEl.checked = habit ? (habit.notify !== false) : true;
    document.getElementById('habitCategoryInput').value = habit ? (habit.category || 'health') : 'health';
    document.getElementById('btnDeleteHabitModal').classList.toggle('hidden', !habit);
    renderIconPicker('habitIconPicker', 'habitEmojiInput', habit ? habit.emoji : 'flame');

    openModal('habitModal');
    setTimeout(() => document.getElementById('habitNameInput').focus(), 40);
  }

  function openScheduleModal(scheduleId) {
    const t = getT();
    const state = window.Store.getState();
    const item = scheduleId ? state.scheduleItems.find((s) => s.id === scheduleId) : null;

    const linkSelect = document.getElementById('scheduleHabitLinkInput');
    linkSelect.innerHTML = `<option value="">${t.noHabitLink}</option>` +
      state.habits.map((h) => `<option value="${h.id}">${escapeHtml(h.name)}</option>`).join('');

    setFieldError('scheduleTitleInput', 'scheduleTitleError', '');
    document.getElementById('scheduleModalTitle').textContent = item ? t.modalScheduleEditTitle : t.modalScheduleAddTitle;
    document.getElementById('scheduleIdInput').value = item ? item.id : '';
    document.getElementById('scheduleTitleInput').value = item ? item.title : '';
    document.getElementById('scheduleStartInput').value = item ? item.startTime : '09:00';
    document.getElementById('scheduleEndInput').value = item ? item.endTime : '10:00';
    document.getElementById('schedulePriorityInput').value = item ? item.priority : 'medium';
    document.getElementById('scheduleRepeatInput').value = item ? item.repeat : 'daily';
    linkSelect.value = item ? (item.habitId || '') : '';
    const sNotifEl = document.getElementById('scheduleNotifyInput');
    if (sNotifEl) sNotifEl.checked = item ? (item.notify !== false) : true;
    document.getElementById('btnDeleteScheduleModal').classList.toggle('hidden', !item);
    renderIconPicker('scheduleIconPicker', 'scheduleEmojiInput', item ? item.emoji : 'pin');

    openModal('scheduleModal');
    setTimeout(() => document.getElementById('scheduleTitleInput').focus(), 40);
  }

  function bindEvents() {
    const root = document.getElementById('appRoot');

    root.addEventListener('click', (e) => {
      const t = getT();

      // Mobile 3-Dot Menu Toggle
      if (e.target.closest('[data-toggle-mobile-menu]')) {
        e.preventDefault();
        mobileMenuOpen = !mobileMenuOpen;
        render();
        return;
      }

      // Close mobile menu when clicking outside drawer
      if (mobileMenuOpen && !e.target.closest('.mobile-menu-drawer') && !e.target.closest('.mobile-dash-drawer')) {
        mobileMenuOpen = false;
      }

      // Pet the Orange Cat
      const petBtn = e.target.closest('[data-pet-cat]');
      if (petBtn) {
        const catSvg = petBtn.querySelector('.notiva-cat-svg');
        if (catSvg) triggerCatHappy(catSvg);
        const lang = window.Store.getState().lang || 'uz';
        const purrs = {
          uz: ['Miyov! Zo‘r ketyapsiz — bugungi rejalarni oxirigacha yetkazing!', 'Miyov! Har kuni kichik qadam — katta natija!', 'Murr... Eng effektiv kuningizda rekord o‘rnating!'],
          ru: ['Мяу! Отличный темп — доведите сегодняшний план до конца!', 'Мурр... Маленькие шаги каждый день дают большой результат!'],
          en: ['Meow! Great momentum — finish today’s streak strong!', 'Purr... Small daily wins build huge results!']
        };
        const arr = purrs[lang] || purrs.uz;
        showToast(arr[Math.floor(Math.random() * arr.length)], 'heart');
        return;
      }

      // Open Dedicated Auth Page (Login or Sign Up)
      const openAuthBtn = e.target.closest('[data-open-auth]');
      if (openAuthBtn) {
        e.preventDefault();
        mobileMenuOpen = false;
        openAuthModal(openAuthBtn.dataset.openAuth || 'login');
        return;
      }

      // Cancel Google password setup -> clear temporary setup session and return home
      if (e.target.closest('[data-cancel-pw-setup]')) {
        e.preventDefault();
        fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'NotivaApp' }
        }).catch(() => {});
        pendingPasswordSetupUser = null;
        serverAuthState.needsPasswordSetup = false;
        serverAuthState.authenticated = false;
        serverAuthState.user = null;
        navigateLandingPage('home');
        return;
      }

      // Quick Demo Preview from Landing
      if (e.target.closest('[data-enter-demo]')) {
        enterDemoMode();
        return;
      }

      // Exit Demo Preview back to Landing
      if (e.target.closest('[data-exit-demo]')) {
        exitDemoMode();
        return;
      }

      // Interactive Landing Weekly Schedule Blocks
      const lBlock = e.target.closest('[data-landing-block]');
      if (lBlock) {
        const bid = lBlock.dataset.landingBlock;
        if (landingDoneBlocks.has(bid)) {
          landingDoneBlocks.delete(bid);
          if (landingLastBlockId === bid) landingLastBlockId = null;
        } else {
          landingDoneBlocks.add(bid);
          landingLastBlockId = bid;
          scheduleCatCelebrate();
        }
        render();
        return;
      }

      // Interactive Weekday Preview on Home Page
      const previewWdBtn = e.target.closest('[data-preview-wd]');
      if (previewWdBtn) {
        landingPreviewDay = Number(previewWdBtn.dataset.previewWd);
        render();
        return;
      }

      // First-Time Quick Starter Habit Chips
      const starterBtn = e.target.closest('[data-quick-starter]');
      if (starterBtn) {
        const starter = t.onboarding.starters[Number(starterBtn.dataset.quickStarter)];
        if (starter) {
          scheduleCatCelebrate();
          window.Store.addHabit({ ...starter, syncToSchedule: true });
          showToast(t.onboarding.addedToast(starter.name), 'sparkle');
        }
        return;
      }

      // Dedicated Landing Page Navigation (Home / Imkoniyatlar / 3 qadamda)
      const pageTrigger = e.target.closest('[data-landing-page]');
      if (pageTrigger) {
        e.preventDefault();
        mobileMenuOpen = false;
        navigateLandingPage(pageTrigger.dataset.landingPage);
        return;
      }

      // Jump straight to Downloads section on Home
      if (e.target.closest('[data-go-downloads]')) {
        e.preventDefault();
        mobileMenuOpen = false;
        if (landingPage !== 'home') {
          landingPage = 'home';
          revealedKeys.clear();
          history.pushState(null, '', '#/');
          render();
        }
        setTimeout(() => {
          const dl = document.getElementById('downloads');
          if (dl) dl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
        return;
      }

      // FAQ Accordion toggle
      const faqBtn = e.target.closest('[data-toggle-faq]');
      if (faqBtn) {
        const idx = Number(faqBtn.dataset.toggleFaq);
        openFaqIdx = openFaqIdx === idx ? -1 : idx;
        render();
        return;
      }

      // Single Theme Toggle & Language Switch
      if (e.target.closest('[data-toggle-theme]')) {
        const cur = window.Store.getState().theme;
        window.Store.setTheme(cur === 'dark' ? 'light' : 'dark');
        return;
      }

      const langBtn = e.target.closest('[data-lang]');
      if (langBtn) { window.Store.setLang(langBtn.dataset.lang); return; }

      // Scroll top
      if (e.target.closest('[data-scroll-top]')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Toggle Password Visibility Eye Button
      const eyeBtn = e.target.closest('[data-toggle-pw]');
      if (eyeBtn) {
        e.preventDefault();
        const inp = document.getElementById(eyeBtn.dataset.togglePw);
        if (inp) {
          const showing = inp.type === 'text';
          inp.type = showing ? 'password' : 'text';
          eyeBtn.innerHTML = ic(showing ? 'eye' : 'eyeOff', 17);
          eyeBtn.classList.toggle('is-showing', !showing);
          eyeBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
        }
        return;
      }

      // Toggle Full 31-day Matrix on Simple Dashboard
      if (e.target.closest('[data-toggle-full-matrix]')) {
        showFullMatrix = !showFullMatrix;
        render();
        return;
      }

      // Native Android App Google OAuth Trigger from Dedicated Login/Signup Page
      if (e.target.closest('[data-native-google-auth]')) {
        e.preventDefault();
        startNativeAppGoogleOAuth();
        return;
      }

      // Remove Profile Photo
      if (e.target.closest('#btnRemoveProfilePhoto')) {
        e.preventDefault();
        profileDraftPhoto = '';
        render();
        return;
      }

      // Master Notification Toggle in Profile
      if (e.target.closest('#btnToggleMasterNotif')) {
        e.preventDefault();
        const curOn = window.Store.getState().notificationsEnabled !== false;
        const nextOn = !curOn;
        window.Store.setNotificationsEnabled(nextOn);
        if (nextOn) {
          if (window.NotivaAndroid && typeof window.NotivaAndroid.requestNotificationPermission === 'function') {
            try { window.NotivaAndroid.requestNotificationPermission(); } catch { }
          } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
          }
          showToast(t.profile.notifOnToast, 'bell');
        } else {
          showToast(t.profile.notifOffToast, 'bellOff');
        }
        return;
      }

      // Explicit Allow Notification Permission Button in Profile
      if (e.target.closest('#btnRequestNotifPerm')) {
        e.preventDefault();
        if (window.NotivaAndroid && typeof window.NotivaAndroid.requestNotificationPermission === 'function') {
          try { window.NotivaAndroid.requestNotificationPermission(); } catch { }
        } else if (typeof Notification !== 'undefined') {
          if (Notification.permission === 'default') {
            Notification.requestPermission().then((perm) => {
              render();
              if (perm === 'granted') showToast(t.profile.notifOnToast, 'bell');
              else showToast(t.profile.notifDenied, 'bellOff');
            }).catch(() => {});
          } else {
            showToast(t.profile.notifDenied, 'bellOff');
          }
        }
        return;
      }

      // Test Notification Button in Profile
      if (e.target.closest('#btnTestNotification')) {
        e.preventDefault();
        const title = t.profile.notifTestTitle;
        const body = t.profile.notifTestBody;
        if (window.NotivaAndroid && typeof window.NotivaAndroid.sendTestNotification === 'function') {
          try {
            window.NotivaAndroid.sendTestNotification(title, body);
            showToast(title, 'bell');
          } catch { }
        } else if (typeof Notification !== 'undefined') {
          if (Notification.permission === 'granted') {
            try { new Notification(title, { body, icon: './icon.svg?v=45' }); } catch { }
            showToast(title, 'bell');
          } else if (Notification.permission === 'default') {
            Notification.requestPermission().then((perm) => {
              if (perm === 'granted') {
                try { new Notification(title, { body, icon: './icon.svg?v=45' }); } catch { }
                showToast(title, 'bell');
              } else {
                showToast(t.profile.notifDenied, 'bellOff');
              }
            }).catch(() => {});
          } else {
            showToast(t.profile.notifDenied, 'bellOff');
          }
        } else {
          showToast(body, 'bell');
        }
        return;
      }

      // Per-Habit Notification Bell Toggle
      const habitNotifBtn = e.target.closest('[data-toggle-habit-notify]');
      if (habitNotifBtn) {
        e.stopPropagation();
        const res = window.Store.toggleHabitNotify(habitNotifBtn.dataset.toggleHabitNotify);
        if (res && res.habit) {
          const tStr = res.habit.startTime || getSlotFallbackTime(res.habit.timeSlot);
          if (res.enabled && window.NotivaAndroid && typeof window.NotivaAndroid.requestNotificationPermission === 'function') {
            try { window.NotivaAndroid.requestNotificationPermission(); } catch { }
          }
          showToast(
            res.enabled ? t.profile.notifHabitOn(res.habit.name, tStr) : t.profile.notifHabitOff(res.habit.name),
            res.enabled ? 'bell' : 'bellOff'
          );
        }
        return;
      }

      // Per-Schedule Notification Bell Toggle
      const schedNotifBtn = e.target.closest('[data-toggle-schedule-notify]');
      if (schedNotifBtn) {
        e.stopPropagation();
        const res = window.Store.toggleScheduleNotify(schedNotifBtn.dataset.toggleScheduleNotify);
        if (res && res.item) {
          if (res.enabled && window.NotivaAndroid && typeof window.NotivaAndroid.requestNotificationPermission === 'function') {
            try { window.NotivaAndroid.requestNotificationPermission(); } catch { }
          }
          showToast(
            res.enabled ? t.profile.notifHabitOn(res.item.title, res.item.startTime) : t.profile.notifHabitOff(res.item.title),
            res.enabled ? 'bell' : 'bellOff'
          );
        }
        return;
      }

      // Dashboard Navigation
      const goViewBtn = e.target.closest('[data-go-view]');
      if (goViewBtn) {
        hoveredLineDay = null;
        profileNotice = { type: '', message: '' };
        profilePwNotice = { type: '', message: '' };
        profileDraftPhoto = null;
        window.Store.setView(goViewBtn.dataset.goView);
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        return;
      }

      // Logout -> clear server session + return to Landing Page (or local offline mode in native app)
      if (e.target.closest('#btnLogout')) {
        const curU = window.Store.getState().user;
        if (curU && curU.provider === 'guest') {
          exitDemoMode();
          return;
        }
        const tok = window.Store.getState().authToken;
        if (window.NOTIVA_OFFLINE_APP) {
          if (tok) {
            fetch(window.Store.getCloudOrigin() + '/api/auth/logout', {
              method: 'POST',
              headers: { 'Authorization': 'Bearer ' + tok }
            }).catch(() => {});
          }
        } else {
          fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'NotivaApp' }
          }).catch(() => {});
        }
        serverAuthState.authenticated = false;
        serverAuthState.needsPasswordSetup = false;
        serverAuthState.user = null;
        pendingPasswordSetupUser = null;
        landingPage = 'home';
        if (window.location.hash && window.location.hash !== '#/') {
          history.replaceState(null, '', '#/');
        }
        window.Store.logout();
        return;
      }

      // Open Settings
      if (e.target.closest('#btnOpenSettings')) {
        mobileMenuOpen = false;
        render();
        openModal('settingsModal');
        return;
      }

      // Year & Month Controls
      if (e.target.closest('#btnPrevYear')) {
        hoveredLineDay = null;
        const s = window.Store.getState();
        window.Store.setMonth(s.selectedYear - 1, s.selectedMonth);
        return;
      }
      if (e.target.closest('#btnNextYear')) {
        hoveredLineDay = null;
        const s = window.Store.getState();
        window.Store.setMonth(s.selectedYear + 1, s.selectedMonth);
        return;
      }
      const mTab = e.target.closest('[data-month]');
      if (mTab) {
        hoveredLineDay = null;
        const s = window.Store.getState();
        window.Store.setMonth(s.selectedYear, Number(mTab.dataset.month));
        return;
      }

      if (e.target.closest('#kpiJumpMatrix')) {
        const el = document.getElementById('habitMatrixSection');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      if (e.target.closest('#btnJumpTodayCol')) {
        const scrollWrap = document.getElementById('habitGridScroll');
        const todayHeader = scrollWrap ? scrollWrap.querySelector('.day-header-th.is-today') : null;
        if (scrollWrap && todayHeader) {
          const targetLeft = Math.max(0, todayHeader.offsetLeft - scrollWrap.clientWidth / 2);
          scrollWrap.scrollTo({ left: targetLeft, behavior: 'smooth' });
        }
        return;
      }

      // Habit Matrix & CRUD
      const habitBtn = e.target.closest('[data-toggle-habit]');
      if (habitBtn) {
        const wasChecked = habitBtn.classList.contains('checked') || !!habitBtn.querySelector('.checked');
        if (!wasChecked) scheduleCatCelebrate();
        window.Store.toggleHabitDay(habitBtn.dataset.toggleHabit, habitBtn.dataset.date);
        return;
      }

      const editHabitBtn = e.target.closest('[data-edit-habit]');
      if (editHabitBtn) { openHabitModal(editHabitBtn.dataset.editHabit); return; }

      const delHabitBtn = e.target.closest('[data-delete-habit]');
      if (delHabitBtn) {
        if (confirm(t.confirmDeleteHabit)) window.Store.deleteHabit(delHabitBtn.dataset.deleteHabit);
        return;
      }

      if (e.target.closest('#btnAddHabitTop') || e.target.closest('#btnAddHabitInline') || e.target.closest('[data-open-habit-add]')) {
        openHabitModal(null);
        return;
      }
      if (e.target.closest('#btnAddScheduleDash') || e.target.closest('#btnAddScheduleInline') || e.target.closest('[data-open-schedule-add]')) {
        openScheduleModal(null);
        return;
      }

      // Schedule Controls
      const dateChip = e.target.closest('[data-select-date]');
      if (dateChip) { window.Store.setScheduleDate(dateChip.dataset.selectDate); return; }

      if (e.target.closest('#btnTodaySched')) { window.Store.setScheduleDate(window.Store.getTodayKey()); return; }
      if (e.target.closest('#btnPrevWeekSched') || e.target.closest('#btnNextWeekSched')) {
        const delta = e.target.closest('#btnPrevWeekSched') ? -7 : 7;
        const d = window.Store.parseDateKey(window.Store.getState().selectedScheduleDate);
        d.setDate(d.getDate() + delta);
        window.Store.setScheduleDate(window.Store.toDateKey(d.getFullYear(), d.getMonth(), d.getDate()));
        return;
      }

      const periodBtn = e.target.closest('[data-period]');
      if (periodBtn) { window.Store.setSchedulePeriodFilter(periodBtn.dataset.period); return; }

      const schedToggle = e.target.closest('[data-toggle-schedule]');
      if (schedToggle) {
        if (!schedToggle.classList.contains('checked')) scheduleCatCelebrate();
        const res = window.Store.toggleScheduleItem(schedToggle.dataset.toggleSchedule, schedToggle.dataset.date);
        if (res.syncedHabit) showToast(t.toastHabitSynced, 'link');
        return;
      }

      const editSched = e.target.closest('[data-edit-schedule]');
      if (editSched) { openScheduleModal(editSched.dataset.editSchedule); return; }

      const delSched = e.target.closest('[data-delete-schedule]');
      if (delSched) { window.Store.deleteScheduleItem(delSched.dataset.deleteSchedule); return; }

      const hmCell = e.target.closest('[data-jump-schedule-date]');
      if (hmCell) {
        window.Store.setScheduleDate(hmCell.dataset.jumpScheduleDate);
        window.Store.setView('schedule');
        return;
      }
    });

    root.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!form || !['authLoginForm', 'authSignupForm', 'authSetPasswordForm', 'profileInfoForm', 'profilePasswordForm'].includes(form.id)) return;
      e.preventDefault();
      if (authBusy || profileBusy) return;

      const t = getT();
      const ap = t.authPages;
      const pr = t.profile;
      const errLookup = (code) => ({
        account_exists: form.id === 'authSignupForm' ? ap.errAccountExistsReg : ap.errAccountExistsGoogle,
        invalid_credentials: ap.errInvalidCredentials,
        weak_password: ap.errWeakPassword,
        password_mismatch: ap.errPasswordMismatch,
        invalid_email: ap.errInvalidEmail,
        invalid_name: ap.errInvalidName,
        rate_limited: ap.errRateLimited,
        password_not_set: ap.errPasswordNotSet,
        wrong_current_password: pr.errWrongCurPw,
        invalid_image: pr.errImageInvalid,
        image_too_large: pr.errImageInvalid
      }[code] || t.authFailedErr);

      if (form.id === 'profileInfoForm') {
        const name = (document.getElementById('profileNameInput')?.value || '').trim();
        if (name.length < 2) {
          profileNotice = { type: 'error', message: ap.errInvalidName };
          render();
          return;
        }
        profileBusy = true;
        profileNotice = { type: '', message: '' };
        render();
        try {
          const payload = { name };
          if (profileDraftPhoto !== null) payload.picture = profileDraftPhoto;
          const res = await apiFetch('/api/user/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok && data.user) {
            profileDraftPhoto = null;
            window.Store.updateUserProfile({ name: data.user.name, picture: data.user.picture });
            profileNotice = { type: 'ok', message: pr.savedToast };
            showToast(pr.savedToast, 'check');
          } else {
            profileNotice = { type: 'error', message: errLookup(data.error) };
          }
        } catch {
          profileNotice = { type: 'error', message: t.authFailedErr };
        }
        profileBusy = false;
        render();
        return;
      }

      if (form.id === 'profilePasswordForm') {
        const currentPassword = document.getElementById('profileCurPw')?.value || '';
        const newPassword = document.getElementById('profileNewPw')?.value || '';
        const confirmPassword = document.getElementById('profileConfirmPw')?.value || '';
        if (!currentPassword) {
          profilePwNotice = { type: 'error', message: pr.errWrongCurPw };
          render();
          return;
        }
        if (newPassword.length < 8 || !/[a-zA-Z\u0400-\u04FF]/.test(newPassword) || !/\d/.test(newPassword)) {
          profilePwNotice = { type: 'error', message: ap.errWeakPassword };
          render();
          return;
        }
        if (newPassword !== confirmPassword) {
          profilePwNotice = { type: 'error', message: ap.errPasswordMismatch };
          render();
          return;
        }
        profileBusy = true;
        profilePwNotice = { type: '', message: '' };
        render();
        try {
          const res = await apiFetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok) {
            if (data.token) window.Store.setAuthToken(data.token);
            profilePwNotice = { type: 'ok', message: pr.pwChangedToast };
            showToast(pr.pwChangedToast, 'check');
          } else {
            profilePwNotice = { type: 'error', message: errLookup(data.error) };
          }
        } catch {
          profilePwNotice = { type: 'error', message: t.authFailedErr };
        }
        profileBusy = false;
        render();
        return;
      }

      const finishAuthSuccess = async (userObj, tokenStr, toastMsg) => {
        authNotice = { type: '', message: '' };
        pendingPasswordSetupUser = null;
        serverAuthState.authenticated = true;
        serverAuthState.needsPasswordSetup = false;
        serverAuthState.user = userObj;
        landingPage = 'home';
        if (!window.NOTIVA_OFFLINE_APP) history.replaceState(null, '', '#/');
        if (tokenStr) window.Store.setAuthToken(tokenStr);
        window.Store.loginWithGoogle({
          sub: userObj.sub,
          name: userObj.name,
          email: userObj.email,
          picture: userObj.picture || '',
          provider: userObj.provider || 'password',
          verified: true
        });
        try {
          const dataRes = await apiFetch('/api/user/data', { cache: 'no-store' });
          if (dataRes.ok) {
            const payload = await dataRes.json();
            if (payload && payload.hasData && payload.data) {
              window.Store.applyServerWorkspace(payload.data);
            }
          }
        } catch { }
        showToast(toastMsg || t.welcomeBackToast(userObj.name), 'sparkle');
      };

      if (form.id === 'authLoginForm') {
        const email = (document.getElementById('authLoginEmail')?.value || '').trim().toLowerCase();
        const password = document.getElementById('authLoginPassword')?.value || '';
        authPrefillEmail = email;
        if (!email || !password) {
          authNotice = { type: 'error', message: ap.errInvalidCredentials };
          render();
          return;
        }
        authBusy = true;
        authNotice = { type: '', message: '' };
        render();
        try {
          const res = await apiFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok && data.user) {
            authBusy = false;
            await finishAuthSuccess(data.user, data.token || '');
            return;
          }
          authNotice = { type: 'error', message: errLookup(data.error) };
        } catch {
          authNotice = { type: 'error', message: t.authFailedErr };
        }
        authBusy = false;
        render();
        return;
      }

      if (form.id === 'authSignupForm') {
        const name = (document.getElementById('authSignupName')?.value || '').trim();
        const email = (document.getElementById('authSignupEmail')?.value || '').trim().toLowerCase();
        const password = document.getElementById('authSignupPassword')?.value || '';
        const confirm = document.getElementById('authSignupConfirm')?.value || '';
        authPrefillEmail = email;
        if (name.length < 2) {
          authNotice = { type: 'error', message: ap.errInvalidName };
          render();
          return;
        }
        if (password.length < 8 || !/[a-zA-Z\u0400-\u04FF]/.test(password) || !/\d/.test(password)) {
          authNotice = { type: 'error', message: ap.errWeakPassword };
          render();
          return;
        }
        if (password !== confirm) {
          authNotice = { type: 'error', message: ap.errPasswordMismatch };
          render();
          return;
        }
        authBusy = true;
        authNotice = { type: '', message: '' };
        render();
        try {
          const res = await apiFetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok && data.user) {
            authBusy = false;
            await finishAuthSuccess(data.user, data.token || '');
            return;
          }
          authNotice = { type: 'error', message: errLookup(data.error) };
        } catch {
          authNotice = { type: 'error', message: t.authFailedErr };
        }
        authBusy = false;
        render();
        return;
      }

      if (form.id === 'authSetPasswordForm') {
        const password = document.getElementById('authSetPwInput')?.value || '';
        const confirmPassword = document.getElementById('authSetPwConfirm')?.value || '';
        if (password.length < 8 || !/[a-zA-Z\u0400-\u04FF]/.test(password) || !/\d/.test(password)) {
          authNotice = { type: 'error', message: ap.errWeakPassword };
          render();
          return;
        }
        if (password !== confirmPassword) {
          authNotice = { type: 'error', message: ap.errPasswordMismatch };
          render();
          return;
        }
        authBusy = true;
        authNotice = { type: '', message: '' };
        render();
        try {
          const res = await apiFetch('/api/auth/set-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password, confirmPassword })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok && data.user) {
            authBusy = false;
            await finishAuthSuccess(data.user, data.token || '', ap.passwordSetSuccessToast);
            return;
          }
          authNotice = { type: 'error', message: errLookup(data.error) };
        } catch {
          authNotice = { type: 'error', message: t.authFailedErr };
        }
        authBusy = false;
        render();
      }
    });

    root.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'scheduleDatePicker' && e.target.value) {
        window.Store.setScheduleDate(e.target.value);
        return;
      }
      if (e.target && e.target.id === 'profilePhotoInput' && e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const size = 160;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            profileDraftPhoto = canvas.toDataURL('image/jpeg', 0.82);
            profileNotice = { type: '', message: '' };
            render();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      }
    });
    root.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'dayNoteTextarea') {
        window.Store.setDayNote(window.Store.getState().selectedScheduleDate, e.target.value);
      }
    });

    // Real Server-Side Google OAuth Modal Events
    document.getElementById('btnGoogleRealLogin').addEventListener('click', (e) => {
      if (window.NOTIVA_OFFLINE_APP) {
        e.preventDefault();
        startNativeAppGoogleOAuth();
        return;
      }
      if (serverAuthState.checked && !serverAuthState.configured) {
        e.preventDefault();
        showAuthError(getT().authNotConfiguredErr);
      }
    });

    window.addEventListener('online', () => {
      if (window.NOTIVA_OFFLINE_APP && window.Store.getState().authToken) {
        window.Store.pushWorkspaceToServer();
      }
    });

    document.getElementById('btnEnterGuestDemo').addEventListener('click', () => {
      closeModal('authModal');
      enterDemoMode();
    });

    // Modal Closers
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bg) => {
      bg.addEventListener('click', (e) => { if (e.target === bg) bg.classList.add('hidden'); });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((bg) => bg.classList.add('hidden'));
      }
    });

    // Icon Pickers
    document.getElementById('habitIconPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-icon]');
      if (btn) renderIconPicker('habitIconPicker', 'habitEmojiInput', btn.dataset.pickIcon);
    });
    document.getElementById('scheduleIconPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-icon]');
      if (btn) renderIconPicker('scheduleIconPicker', 'scheduleEmojiInput', btn.dataset.pickIcon);
    });

    // Smart Habit Time <-> TimeSlot Sync
    const habitStartInput = document.getElementById('habitStartTimeInput');
    const habitEndInput = document.getElementById('habitEndTimeInput');
    const habitSlotInput = document.getElementById('habitTimeSlotInput');

    habitStartInput.addEventListener('change', () => {
      const val = habitStartInput.value;
      if (!val) return;
      habitSlotInput.value = window.Analytics.getPeriodFromTime(val);
      if (!habitEndInput.value || habitEndInput.value <= val) {
        habitEndInput.value = addMinutesToTime(val, 30);
      }
    });

    habitSlotInput.addEventListener('change', () => {
      const slot = habitSlotInput.value;
      const curPeriod = habitStartInput.value ? window.Analytics.getPeriodFromTime(habitStartInput.value) : '';
      if (curPeriod !== slot) {
        const defaults = { morning: ['07:00', '07:30'], afternoon: ['14:00', '14:30'], evening: ['20:00', '20:30'] };
        const [s, en] = defaults[slot] || defaults.morning;
        habitStartInput.value = s;
        habitEndInput.value = en;
      }
    });

    // Clear custom inline validation errors as user types
    document.getElementById('habitNameInput').addEventListener('input', () => setFieldError('habitNameInput', 'habitNameError', ''));
    document.getElementById('habitGoalInput').addEventListener('input', () => setFieldError('habitGoalInput', 'habitGoalError', ''));
    document.getElementById('scheduleTitleInput').addEventListener('input', () => setFieldError('scheduleTitleInput', 'scheduleTitleError', ''));

    // Habit Form
    document.getElementById('habitForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = getT();
      const id = document.getElementById('habitIdInput').value;
      const startTime = habitStartInput.value || '';
      const endTime = habitEndInput.value || (startTime ? addMinutesToTime(startTime, 30) : '');
      const nameVal = document.getElementById('habitNameInput').value.trim();
      const goalVal = Number(document.getElementById('habitGoalInput').value);

      let hasErr = false;
      if (!nameVal) {
        setFieldError('habitNameInput', 'habitNameError', t.errHabitNameRequired);
        document.getElementById('habitNameInput').focus();
        hasErr = true;
      } else {
        setFieldError('habitNameInput', 'habitNameError', '');
      }
      if (!goalVal || goalVal < 1 || goalVal > 31) {
        setFieldError('habitGoalInput', 'habitGoalError', t.errHabitGoalRange);
        if (!hasErr) document.getElementById('habitGoalInput').focus();
        hasErr = true;
      } else {
        setFieldError('habitGoalInput', 'habitGoalError', '');
      }
      if (hasErr) return;

      const data = {
        emoji: document.getElementById('habitEmojiInput').value || 'star',
        name: nameVal,
        goal: goalVal,
        timeSlot: habitSlotInput.value,
        startTime,
        endTime,
        syncToSchedule: document.getElementById('habitSyncScheduleInput').checked,
        notify: document.getElementById('habitNotifyInput') ? document.getElementById('habitNotifyInput').checked : true,
        category: document.getElementById('habitCategoryInput').value
      };
      if (id) window.Store.updateHabit(id, data);
      else window.Store.addHabit(data);
      closeModal('habitModal');
      showToast(t.toastSaved, 'check');
    });
    document.getElementById('btnDeleteHabitModal').addEventListener('click', () => {
      const id = document.getElementById('habitIdInput').value;
      if (id && confirm(getT().confirmDeleteHabit)) {
        window.Store.deleteHabit(id);
        closeModal('habitModal');
      }
    });

    // Schedule Form
    document.getElementById('scheduleForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = getT();
      const id = document.getElementById('scheduleIdInput').value;
      const titleVal = document.getElementById('scheduleTitleInput').value.trim();
      if (!titleVal) {
        setFieldError('scheduleTitleInput', 'scheduleTitleError', t.errTaskTitleRequired);
        document.getElementById('scheduleTitleInput').focus();
        return;
      }
      setFieldError('scheduleTitleInput', 'scheduleTitleError', '');
      const data = {
        emoji: document.getElementById('scheduleEmojiInput').value || 'pin',
        title: titleVal,
        startTime: document.getElementById('scheduleStartInput').value,
        endTime: document.getElementById('scheduleEndInput').value,
        priority: document.getElementById('schedulePriorityInput').value,
        repeat: document.getElementById('scheduleRepeatInput').value,
        dateKey: window.Store.getState().selectedScheduleDate,
        notify: document.getElementById('scheduleNotifyInput') ? document.getElementById('scheduleNotifyInput').checked : true,
        habitId: document.getElementById('scheduleHabitLinkInput').value
      };
      if (id) window.Store.updateScheduleItem(id, data);
      else window.Store.addScheduleItem(data);
      closeModal('scheduleModal');
      showToast(t.toastSaved, 'check');
    });
    document.getElementById('btnDeleteScheduleModal').addEventListener('click', () => {
      const id = document.getElementById('scheduleIdInput').value;
      if (id) {
        window.Store.deleteScheduleItem(id);
        closeModal('scheduleModal');
      }
    });

    // Settings
    document.getElementById('btnExportData').addEventListener('click', () => {
      const blob = new Blob([window.Store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `notiva-backup-${window.Store.getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(getT().toastExported, 'download');
    });

    document.getElementById('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          window.Store.importJSON(reader.result);
          closeModal('settingsModal');
          showToast(getT().toastImported, 'upload');
        } catch {
          showToast(getT().toastImportError, 'bolt');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btnLoadDemoData').addEventListener('click', () => {
      window.Store.loadDemoData();
      closeModal('settingsModal');
      showToast(getT().toastDemoLoaded, 'sparkle');
    });

    document.getElementById('btnClearAllData').addEventListener('click', () => {
      if (confirm(getT().confirmClearAll)) {
        window.Store.clearCheckmarks();
        closeModal('settingsModal');
        showToast(getT().toastCleared, 'broom');
      }
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPwaPrompt = e;
    });

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Live OS / Device Theme Sync (Dark <-> Light)
    if (window.matchMedia) {
      const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      const onDeviceThemeChange = () => window.Store.syncSystemTheme();
      if (darkMq.addEventListener) darkMq.addEventListener('change', onDeviceThemeChange);
      else if (darkMq.addListener) darkMq.addListener(onDeviceThemeChange);
    }

    // 60fps Cursor-Tracking Spotlight Glow on Cards (Desktop Mouse / Fine Pointer)
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      let spotRaf = null;
      let lastX = -9999;
      let lastY = -9999;
      const PROXIMITY = 160;

      const updateSpotlightCards = () => {
        spotRaf = null;
        const cards = document.querySelectorAll('.px-frame, .landing-nav, .mini-stat-tile');
        for (let i = 0; i < cards.length; i++) {
          const el = cards[i];
          const rect = el.getBoundingClientRect();
          const near =
            lastX >= rect.left - PROXIMITY &&
            lastX <= rect.right + PROXIMITY &&
            lastY >= rect.top - PROXIMITY &&
            lastY <= rect.bottom + PROXIMITY;
          if (near) {
            el.style.setProperty('--mx', (lastX - rect.left).toFixed(1) + 'px');
            el.style.setProperty('--my', (lastY - rect.top).toFixed(1) + 'px');
            el.classList.add('is-lit');
          } else if (el.classList.contains('is-lit')) {
            el.classList.remove('is-lit');
          }
        }
      };

      document.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!spotRaf) spotRaf = requestAnimationFrame(updateSpotlightCards);
      }, { passive: true });

      document.addEventListener('pointerleave', () => {
        lastX = -9999;
        lastY = -9999;
        document.querySelectorAll('.is-lit').forEach((el) => el.classList.remove('is-lit'));
      });
    }
  }

  window.Store.subscribe(render);
  function handleHistoryNavigation() {
    const curUser = window.Store.getState().user;
    if (window.location.hash === '#/demo') {
      if (!curUser) {
        const t = getT();
        window.Store.loginWithGoogle({ name: t.guestLabel, email: '', provider: 'guest', avatarBg: '#56CCF2' });
        window.scrollTo(0, 0);
      }
      return;
    }
    const next = parseLandingHash();
    const pageChanged = next !== landingPage;
    if (pageChanged) {
      revealedKeys.clear();
      lastTypedHeroKey = '';
      landingPage = next;
    }
    if (curUser && curUser.provider === 'guest') {
      window.Store.logout();
      window.scrollTo(0, 0);
      return;
    }
    if (pageChanged) {
      render();
      window.scrollTo(0, 0);
    }
  }
  window.addEventListener('popstate', handleHistoryNavigation);
  window.addEventListener('hashchange', handleHistoryNavigation);
  document.addEventListener('DOMContentLoaded', () => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (window.NOTIVA_OFFLINE_APP) document.body.classList.add('is-native-app');
    if (window.location.hash === '#/demo') {
      history.replaceState(null, '', window.location.pathname + window.location.search + '#/');
    }
    const urlParams = new URLSearchParams(window.location.search);
    const authErr = urlParams.get('auth_error');
    const errEmail = urlParams.get('email') || '';
    if (authErr || errEmail) {
      urlParams.delete('auth_error');
      urlParams.delete('email');
      const cleanUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '') + window.location.hash;
      history.replaceState(null, '', cleanUrl);
    }
    landingPage = parseLandingHash();
    if (errEmail) authPrefillEmail = errEmail;
    if (authErr) {
      const t = getT();
      if (authErr === 'account_exists') {
        authNotice = { type: 'warn', message: t.authPages.errAccountExistsGoogle };
        landingPage = 'login';
        if (window.location.hash !== '#/login') history.replaceState(null, '', '#/login');
      } else {
        const errMap = {
          not_configured: t.authNotConfiguredErr,
          cancelled: t.authCancelledErr
        };
        authNotice = { type: 'error', message: errMap[authErr] || t.authFailedErr };
      }
    }
    hydrateStaticIcons();
    bindEvents();
    render();
    syncNotivaReminders(window.Store.getState());
    startWebReminderTicker();
    window.scrollTo(0, 0);
    requestAnimationFrame(() => window.scrollTo(0, 0));
    bootstrapServerAuth();

    if (authErr === 'account_exists') {
      setTimeout(() => {
        const pwInput = document.getElementById('authLoginPassword');
        if (pwInput) pwInput.focus();
      }, 80);
    } else if (authErr) {
      showToast(authNotice.message, 'bolt');
    }
  });
})();
