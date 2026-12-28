// Custom Duotone Pixel-Style SVG Icon Library for Notiva
// Inspired by crisp royal-blue outline + pastel-pink duotone retro icons (zero Windows emojis!)
(function () {
  const ICONS = {
    alarm: `
      <circle cx="12" cy="13" r="7" class="ic-fill"/>
      <circle cx="12" cy="13" r="7" class="ic-stroke"/>
      <path d="M12 9v4l3 2" class="ic-stroke"/>
      <path d="M4 6l3-3M20 6l-3-3M6 19l-2 2M18 19l2 2" class="ic-stroke"/>
    `,
    run: `
      <rect x="13" y="3" width="4" height="4" class="ic-fill ic-stroke"/>
      <path d="M7 10h6l3 3h4M12 10l-2 5 4 2 1 4M10 15l-4 3-2-1" class="ic-stroke"/>
    `,
    water: `
      <path d="M12 3L6 12a6 6 0 0 0 12 0L12 3z" class="ic-fill ic-stroke"/>
      <path d="M9.5 13.5a2.5 2.5 0 0 0 2.5 2.5" class="ic-stroke"/>
    `,
    shower: `
      <path d="M5 10h10v2H5z" class="ic-fill ic-stroke"/>
      <path d="M10 10V6a3 3 0 0 1 6 0v14" class="ic-stroke"/>
      <path d="M6 15v2M10 15v2M14 15v2M8 19v2M12 19v2" class="ic-stroke"/>
    `,
    book: `
      <path d="M3 5h7l2 2 2-2h7v13h-7l-2 2-2-2H3V5z" class="ic-fill ic-stroke"/>
      <path d="M12 7v13" class="ic-stroke"/>
    `,
    globe: `
      <rect x="4" y="4" width="16" height="16" rx="2" class="ic-fill ic-stroke"/>
      <path d="M4 12h16M12 4v16M8 4v16M16 4v16" class="ic-stroke" stroke-opacity="0.7"/>
    `,
    dumbbell: `
      <rect x="3" y="8" width="3" height="8" class="ic-fill ic-stroke"/>
      <rect x="6" y="6" width="2" height="12" class="ic-fill ic-stroke"/>
      <rect x="16" y="6" width="2" height="12" class="ic-fill ic-stroke"/>
      <rect x="18" y="8" width="3" height="8" class="ic-fill ic-stroke"/>
      <path d="M8 12h8" class="ic-stroke"/>
    `,
    meditate: `
      <rect x="10" y="3" width="4" height="4" class="ic-fill ic-stroke"/>
      <path d="M12 7v7M7 12l5-2 5 2M5 18h14l-3-4H8l-3 4z" class="ic-fill ic-stroke"/>
    `,
    moon: `
      <path d="M16 4a8 8 0 1 0 4 14 7 7 0 0 1-4-14z" class="ic-fill ic-stroke"/>
      <path d="M18 5v2M17 6h2" class="ic-stroke"/>
    `,
    sun: `
      <rect x="8" y="8" width="8" height="8" class="ic-fill ic-stroke"/>
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" class="ic-stroke"/>
    `,
    sunrise: `
      <path d="M6 16a6 6 0 0 1 12 0z" class="ic-fill ic-stroke"/>
      <path d="M3 16h18M3 20h18M12 4v4M6 8l2 2M18 8l-2 2" class="ic-stroke"/>
    `,
    laptop: `
      <rect x="4" y="5" width="16" height="11" class="ic-fill ic-stroke"/>
      <path d="M2 19h20M8 10l2 2-2 2M13 14h3" class="ic-stroke"/>
    `,
    target: `
      <circle cx="12" cy="12" r="8" class="ic-fill ic-stroke"/>
      <circle cx="12" cy="12" r="4" class="ic-stroke"/>
      <rect x="11" y="11" width="2" height="2" class="ic-solid"/>
      <path d="M16 8l4-4M17 4h3v3" class="ic-stroke"/>
    `,
    salad: `
      <path d="M4 12h16l-2 7H6l-2-7z" class="ic-fill ic-stroke"/>
      <path d="M7 12V8h4v4M13 12V7h4v5" class="ic-stroke"/>
    `,
    flame: `
      <path d="M12 3l4 5 2 4a6 6 0 1 1-12 0l2-5 2 2 2-6z" class="ic-fill ic-stroke"/>
      <path d="M12 13l2 3h-4l2-3z" class="ic-solid"/>
    `,
    trophy: `
      <path d="M6 4h12v6a6 6 0 0 1-12 0V4z" class="ic-fill ic-stroke"/>
      <path d="M6 6H3v3a3 3 0 0 0 3 3M18 6h3v3a3 3 0 0 1-3 3M12 16v4M8 20h8" class="ic-stroke"/>
    `,
    crown: `
      <path d="M3 17L5 7l4 4 3-5 3 5 4-4 2 10H3z" class="ic-fill ic-stroke"/>
      <path d="M3 20h18" class="ic-stroke"/>
    `,
    sparkle: `
      <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" class="ic-fill ic-stroke"/>
    `,
    bolt: `
      <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" class="ic-fill ic-stroke"/>
    `,
    check: `
      <rect x="3" y="3" width="18" height="18" class="ic-fill ic-stroke"/>
      <path d="M7 12l3 3 7-7" class="ic-stroke"/>
    `,
    calendar: `
      <rect x="3" y="5" width="18" height="16" class="ic-fill ic-stroke"/>
      <path d="M3 10h18M8 2v4M16 2v4M8 14h2M14 14h2M8 17h2M14 17h2" class="ic-stroke"/>
    `,
    clock: `
      <rect x="4" y="4" width="16" height="16" class="ic-fill ic-stroke"/>
      <path d="M12 8v4l3 2" class="ic-stroke"/>
    `,
    grid: `
      <rect x="3" y="3" width="7" height="7" class="ic-fill ic-stroke"/>
      <rect x="14" y="3" width="7" height="7" class="ic-fill ic-stroke"/>
      <rect x="3" y="14" width="7" height="7" class="ic-fill ic-stroke"/>
      <rect x="14" y="14" width="7" height="7" class="ic-fill ic-stroke"/>
    `,
    chart: `
      <path d="M3 19h18M5 15l4-4 4 3 6-7" class="ic-stroke"/>
      <path d="M15 7h4v4" class="ic-stroke"/>
      <rect x="4" y="14" width="2" height="2" class="ic-solid"/>
      <rect x="8" y="10" width="2" height="2" class="ic-solid"/>
      <rect x="12" y="13" width="2" height="2" class="ic-solid"/>
    `,
    pin: `
      <path d="M8 4h8v5l3 3v2H5v-2l3-3V4z" class="ic-fill ic-stroke"/>
      <path d="M12 14v7" class="ic-stroke"/>
    `,
    link: `
      <rect x="3" y="9" width="8" height="6" class="ic-fill ic-stroke"/>
      <rect x="13" y="9" width="8" height="6" class="ic-fill ic-stroke"/>
      <path d="M9 12h6" class="ic-stroke"/>
    `,
    repeat: `
      <path d="M4 9h14l-3-3M20 15H6l3 3" class="ic-stroke"/>
      <path d="M4 9v4M20 15v-4" class="ic-stroke"/>
    `,
    note: `
      <rect x="4" y="3" width="16" height="18" class="ic-fill ic-stroke"/>
      <path d="M8 8h8M8 12h8M8 16h5" class="ic-stroke"/>
    `,
    edit: `
      <path d="M4 20h4l11-11-4-4L4 16v4z" class="ic-fill ic-stroke"/>
      <path d="M13 7l4 4" class="ic-stroke"/>
    `,
    trash: `
      <path d="M5 7h14l-1 13H6L5 7z" class="ic-fill ic-stroke"/>
      <path d="M3 7h18M9 4h6v3H9V4zM10 11v5M14 11v5" class="ic-stroke"/>
    `,
    settings: `
      <rect x="8" y="8" width="8" height="8" class="ic-fill ic-stroke"/>
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" class="ic-stroke"/>
    `,
    download: `
      <rect x="4" y="15" width="16" height="5" class="ic-fill ic-stroke"/>
      <path d="M12 3v10M8 9l4 4 4-4" class="ic-stroke"/>
    `,
    upload: `
      <rect x="4" y="15" width="16" height="5" class="ic-fill ic-stroke"/>
      <path d="M12 13V3M8 7l4-4 4 4" class="ic-stroke"/>
    `,
    broom: `
      <path d="M6 14h12l2 6H4l2-6z" class="ic-fill ic-stroke"/>
      <path d="M12 3v11M9 20v-3M15 20v-3" class="ic-stroke"/>
    `,
    star: `
      <path d="M12 3l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1 3-6z" class="ic-fill ic-stroke"/>
    `,
    heart: `
      <path d="M12 20l-7-7V7h4l3 3 3-3h4v6l-7 7z" class="ic-fill ic-stroke"/>
    `,
    music: `
      <path d="M9 17V6l10-2v11" class="ic-stroke"/>
      <rect x="5" y="15" width="4" height="4" class="ic-fill ic-stroke"/>
      <rect x="15" y="13" width="4" height="4" class="ic-fill ic-stroke"/>
    `,
    palette: `
      <path d="M4 12a8 8 0 1 1 16 0c0 3-2 4-4 4h-2a2 2 0 0 0 0 4 8 8 0 0 1-10-8z" class="ic-fill ic-stroke"/>
      <rect x="8" y="9" width="2" height="2" class="ic-solid"/>
      <rect x="12" y="7" width="2" height="2" class="ic-solid"/>
      <rect x="15" y="10" width="2" height="2" class="ic-solid"/>
    `,
    pill: `
      <rect x="4" y="8" width="10" height="8" rx="4" transform="rotate(-35 9 12)" class="ic-fill ic-stroke"/>
      <circle cx="17" cy="16" r="3" class="ic-fill ic-stroke"/>
    `,
    rocket: `
      <path d="M12 3l5 5v6l-5 4-5-4V8l5-5z" class="ic-fill ic-stroke"/>
      <path d="M7 13l-3 3v3h3M17 13l3 3v3h-3M10 19l2 3 2-3" class="ic-stroke"/>
      <rect x="11" y="9" width="2" height="2" class="ic-solid"/>
    `,
    bulb: `
      <path d="M8 14a5 5 0 1 1 8 0l-1 3H9l-1-3z" class="ic-fill ic-stroke"/>
      <path d="M9 20h6M10 17h4" class="ic-stroke"/>
    `,
    plus: `
      <path d="M12 5v14M5 12h14" class="ic-stroke"/>
    `,
    arrowNe: `
      <path d="M7 17L17 7M9 7h8v8" class="ic-stroke"/>
    `,
    logout: `
      <path d="M10 4H4v16h6" class="ic-stroke"/>
      <path d="M14 8l5 4-5 4M9 12h10" class="ic-stroke"/>
    `,
    user: `
      <circle cx="12" cy="8" r="4" class="ic-fill ic-stroke"/>
      <path d="M4 20a8 8 0 0 1 16 0z" class="ic-fill ic-stroke"/>
    `,
    android: `
      <path d="M6 12a6 6 0 0 1 12 0v6H6v-6z" class="ic-fill ic-stroke"/>
      <path d="M8 6L6 3M16 6l2-3M6 12h12M3 13v4M21 13v4M9 18v3M15 18v3" class="ic-stroke"/>
      <rect x="9" y="9" width="1.5" height="1.5" class="ic-solid"/>
      <rect x="13.5" y="9" width="1.5" height="1.5" class="ic-solid"/>
    `,
    windows: `
      <rect x="3" y="4" width="8" height="7" class="ic-fill ic-stroke"/>
      <rect x="13" y="4" width="8" height="7" class="ic-fill ic-stroke"/>
      <rect x="3" y="13" width="8" height="7" class="ic-fill ic-stroke"/>
      <rect x="13" y="13" width="8" height="7" class="ic-fill ic-stroke"/>
    `,
    apple: `
      <path d="M12 7c2-2 5-2 6 1 1 3 0 9-3 12-1 1-2 1-3 0-1 1-2 1-3 0-3-3-4-9-3-12 1-3 4-3 6-1z" class="ic-fill ic-stroke"/>
      <path d="M12 6c0-2 1.5-3.5 3.5-4" class="ic-stroke"/>
    `,
    bell: `
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8z" class="ic-fill ic-stroke"/>
      <path d="M10 19a2 2 0 0 0 4 0" class="ic-stroke"/>
    `,
    bellOff: `
      <path d="M3 3l18 18" class="ic-stroke"/>
      <path d="M8.5 5.2A6 6 0 0 1 18 8c0 3.2.7 5.2 1.4 6.4" class="ic-stroke"/>
      <path d="M6.2 8.8C6 13.8 3 16 3 16h13M10 19a2 2 0 0 0 4 0" class="ic-stroke"/>
    `,
    eye: `
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" class="ic-fill ic-stroke"/>
      <circle cx="12" cy="12" r="3" class="ic-stroke"/>
    `,
    eyeOff: `
      <path d="M3 3l18 18" class="ic-stroke"/>
      <path d="M10.6 6.2A10.6 10.6 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 4" class="ic-stroke"/>
      <path d="M6.6 6.6C3.9 8.3 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.9" class="ic-stroke"/>
    `,
    camera: `
      <path d="M4 8h3l2-2h6l2 2h3v11H4V8z" class="ic-fill ic-stroke"/>
      <circle cx="12" cy="13" r="3" class="ic-stroke"/>
    `,
    lock: `
      <rect x="5" y="11" width="14" height="9" rx="2" class="ic-fill ic-stroke"/>
      <path d="M8 11V7a4 4 0 0 1 8 0v4" class="ic-stroke"/>
    `
  };

  // Seamless auto-mapping for any legacy emojis stored in localStorage
  const LEGACY_EMOJI_MAP = {
    '⏰': 'alarm',
    '🏃': 'run',
    '🚿': 'shower',
    '📚': 'book',
    '🇬🇧': 'globe',
    '💪': 'dumbbell',
    '💧': 'water',
    '🧘': 'meditate',
    '🌙': 'moon',
    '☀️': 'sun',
    '🌅': 'sunrise',
    '💻': 'laptop',
    '🥗': 'salad',
    '🎯': 'target',
    '🔥': 'flame',
    '🏆': 'trophy',
    '👑': 'crown',
    '📌': 'pin',
    '⭐': 'star',
    '✨': 'sparkle',
    '❤️': 'heart',
    '🎵': 'music',
    '🎨': 'palette',
    '💊': 'pill',
    '🚀': 'rocket',
    '💡': 'bulb'
  };

  const PICKER_ICONS = [
    'alarm', 'run', 'shower', 'book', 'globe', 'dumbbell',
    'water', 'meditate', 'moon', 'laptop', 'target', 'salad',
    'flame', 'trophy', 'heart', 'music', 'palette', 'pill',
    'rocket', 'bolt', 'star', 'pin', 'clock', 'sun'
  ];

  function resolveKey(keyOrEmoji) {
    if (!keyOrEmoji) return 'star';
    const trimmed = String(keyOrEmoji).trim();
    if (ICONS[trimmed]) return trimmed;
    if (LEGACY_EMOJI_MAP[trimmed]) return LEGACY_EMOJI_MAP[trimmed];
    return 'star';
  }

  function render(keyOrEmoji, size = 18, extraClass = '') {
    const key = resolveKey(keyOrEmoji);
    const body = ICONS[key] || ICONS.star;
    return `<svg class="px-icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // Official Notiva Pixel Calendar + Acid Lime Shield Logo
  function renderBellLogo(size = 38) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" shape-rendering="crispEdges" class="notiva-logo-svg" aria-hidden="true">
      <rect x="4" y="5" width="24" height="22" fill="#0A0A0A"/>
      <rect x="5" y="6" width="22" height="3" fill="#D4FF3F"/>
      <rect x="5" y="9" width="22" height="1" fill="#0A0A0A"/>
      <rect x="5" y="10" width="22" height="16" fill="#F5F5F5"/>
      <rect x="7" y="3" width="3" height="5" fill="#0A0A0A"/>
      <rect x="8" y="4" width="1" height="3" fill="#D4FF3F"/>
      <rect x="21" y="3" width="3" height="5" fill="#0A0A0A"/>
      <rect x="22" y="4" width="1" height="3" fill="#D4FF3F"/>
      <rect x="7" y="12" width="2" height="2" fill="#0A0A0A"/>
      <rect x="10" y="12" width="7" height="2" fill="#56CCF2"/>
      <rect x="18" y="12" width="7" height="2" fill="#FFB088"/>
      <rect x="7" y="15" width="2" height="2" fill="#56CCF2"/>
      <rect x="10" y="15" width="4" height="2" fill="#FFB088"/>
      <rect x="15" y="15" width="5" height="2" fill="#FFB088"/>
      <rect x="21" y="15" width="4" height="2" fill="#FFB088"/>
      <rect x="7" y="18" width="2" height="2" fill="#0A0A0A"/>
      <rect x="10" y="18" width="6" height="2" fill="#56CCF2"/>
      <rect x="17" y="18" width="8" height="2" fill="#56CCF2"/>
      <rect x="7" y="21" width="2" height="2" fill="#56CCF2"/>
      <rect x="10" y="21" width="4" height="2" fill="#FFB088"/>
      <rect x="15" y="21" width="5" height="2" fill="#FFB088"/>
      <rect x="7" y="24" width="2" height="1" fill="#0A0A0A"/>
      <rect x="10" y="24" width="6" height="1" fill="#56CCF2"/>
      <rect x="22" y="19" width="5" height="1" fill="#0A0A0A"/>
      <rect x="20" y="20" width="9" height="1" fill="#0A0A0A"/>
      <rect x="19" y="21" width="11" height="5" fill="#0A0A0A"/>
      <rect x="20" y="26" width="9" height="2" fill="#0A0A0A"/>
      <rect x="21" y="28" width="7" height="1" fill="#0A0A0A"/>
      <rect x="22" y="29" width="5" height="1" fill="#0A0A0A"/>
      <rect x="23" y="30" width="3" height="1" fill="#0A0A0A"/>
      <rect x="22" y="20" width="5" height="1" fill="#D4FF3F"/>
      <rect x="20" y="21" width="9" height="5" fill="#D4FF3F"/>
      <rect x="21" y="26" width="7" height="2" fill="#D4FF3F"/>
      <rect x="22" y="28" width="5" height="1" fill="#D4FF3F"/>
      <rect x="23" y="29" width="3" height="1" fill="#D4FF3F"/>
      <rect x="22" y="24" width="1" height="1" fill="#0A0A0A"/>
      <rect x="23" y="25" width="1" height="1" fill="#0A0A0A"/>
      <rect x="24" y="26" width="1" height="1" fill="#0A0A0A"/>
      <rect x="25" y="25" width="1" height="1" fill="#0A0A0A"/>
      <rect x="26" y="24" width="1" height="1" fill="#0A0A0A"/>
      <rect x="27" y="23" width="1" height="1" fill="#0A0A0A"/>
    </svg>`;
  }

  // Animated Orange Tabby Pixel Cat Mascot (crisp pixel art with idle breathing, blinking, ear twitch, tail wag & happy purr FX!)
  function renderCatMascot(size = 92) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" class="notiva-cat-svg" aria-hidden="true">
      <!-- Ground shadow -->
      <rect x="3" y="15" width="10" height="1" fill="#102A43" opacity="0.16" class="cat-shadow"/>

      <g class="cat-body-group">
        <!-- Animated Tail (anchored smoothly to right lower torso) -->
        <g class="cat-tail">
          <rect x="12" y="12" width="1" height="1" fill="#FF8C2E"/>
          <rect x="13" y="11" width="1" height="1" fill="#102A43"/>
          <rect x="13" y="12" width="1" height="1" fill="#FF8C2E"/>
          <rect x="14" y="10" width="1" height="2" fill="#D95F12"/>
          <rect x="14" y="9" width="1" height="1" fill="#FF8C2E"/>
        </g>

        <!-- Static lower body base so upper breathing never leaves a gap above paws -->
        <rect x="3" y="13" width="1" height="1" fill="#102A43"/>
        <rect x="12" y="13" width="1" height="1" fill="#102A43"/>
        <rect x="4" y="13" width="8" height="1" fill="#FF8C2E"/>
        <rect x="6" y="13" width="4" height="1" fill="#FFE0BD"/>

        <!-- Planted paws -->
        <g class="cat-paws">
          <rect x="4" y="14" width="3" height="1" fill="#102A43"/>
          <rect x="9" y="14" width="3" height="1" fill="#102A43"/>
        </g>

        <!-- Upper torso + head (gentle pixel idle breathing) -->
        <g class="cat-upper">
          <!-- Cozy collar + Laym bell + torso -->
          <rect x="4" y="11" width="8" height="1" fill="#D4FF3F"/>
          <rect x="7" y="11" width="2" height="1" fill="#D4FF3F" class="cat-bell"/>
          <rect x="3" y="11" width="1" height="3" fill="#102A43"/>
          <rect x="12" y="11" width="1" height="3" fill="#102A43"/>
          <rect x="4" y="12" width="8" height="2" fill="#FF8C2E"/>
          <rect x="6" y="12" width="4" height="2" fill="#FFE0BD"/>

          <!-- Head group -->
          <g class="cat-head">
            <!-- Left ear -->
            <g class="cat-ear-l">
              <rect x="3" y="2" width="1" height="1" fill="#102A43"/>
              <rect x="2" y="3" width="1" height="2" fill="#102A43"/>
              <rect x="3" y="3" width="1" height="1" fill="#FF8C2E"/>
              <rect x="4" y="3" width="1" height="1" fill="#102A43"/>
              <rect x="3" y="4" width="1" height="1" fill="#FFB8C6"/>
              <rect x="4" y="4" width="1" height="1" fill="#FF8C2E"/>
            </g>

            <!-- Right ear (subtle periodic cat twitch) -->
            <g class="cat-ear-r">
              <rect x="12" y="2" width="1" height="1" fill="#102A43"/>
              <rect x="11" y="3" width="1" height="1" fill="#102A43"/>
              <rect x="12" y="3" width="1" height="1" fill="#FF8C2E"/>
              <rect x="13" y="3" width="1" height="2" fill="#102A43"/>
              <rect x="11" y="4" width="1" height="1" fill="#FF8C2E"/>
              <rect x="12" y="4" width="1" height="1" fill="#FFB8C6"/>
            </g>

            <!-- Top of head + main face fill (Rich Orange #FF8C2E + ginger tabby stripes #D95F12) -->
            <rect x="5" y="4" width="6" height="1" fill="#102A43"/>
            <rect x="2" y="5" width="1" height="5" fill="#102A43"/>
            <rect x="13" y="5" width="1" height="5" fill="#102A43"/>
            <rect x="3" y="5" width="10" height="5" fill="#FF8C2E"/>

            <!-- Forehead tabby M stripes -->
            <rect x="7" y="5" width="2" height="1" fill="#D95F12"/>
            <rect x="6" y="6" width="1" height="1" fill="#D95F12"/>
            <rect x="9" y="6" width="1" height="1" fill="#D95F12"/>

            <!-- Cheek stripes -->
            <rect x="3" y="7" width="1" height="1" fill="#D95F12"/>
            <rect x="12" y="7" width="1" height="1" fill="#D95F12"/>

            <!-- Creamy muzzle highlight -->
            <rect x="6" y="8" width="4" height="2" fill="#FFE0BD"/>

            <!-- Eyes: Open (blinks naturally) -->
            <g class="cat-eyes-open">
              <rect x="4" y="6" width="2" height="2" fill="#102A43"/>
              <rect x="4" y="6" width="1" height="1" fill="#FFFFFF"/>
              <rect x="10" y="6" width="2" height="2" fill="#102A43"/>
              <rect x="10" y="6" width="1" height="1" fill="#FFFFFF"/>
            </g>

            <!-- Eyes: Blink frame -->
            <g class="cat-eyes-blink">
              <rect x="4" y="7" width="2" height="1" fill="#102A43"/>
              <rect x="10" y="7" width="2" height="1" fill="#102A43"/>
            </g>

            <!-- Eyes: Happy ^ ^ purr eyes + rosy blush (on hover / pet / habit done) -->
            <g class="cat-eyes-happy">
              <rect x="4" y="6" width="1" height="1" fill="#102A43"/>
              <rect x="3" y="7" width="1" height="1" fill="#102A43"/>
              <rect x="5" y="7" width="1" height="1" fill="#102A43"/>
              <rect x="11" y="6" width="1" height="1" fill="#102A43"/>
              <rect x="10" y="7" width="1" height="1" fill="#102A43"/>
              <rect x="12" y="7" width="1" height="1" fill="#102A43"/>
              <rect x="3" y="8" width="1" height="1" fill="#FF7EB3"/>
              <rect x="12" y="8" width="1" height="1" fill="#FF7EB3"/>
            </g>

            <!-- Cute Malina pink nose & tiny smile -->
            <rect x="7" y="8" width="2" height="1" fill="#D4FF3F"/>
            <rect x="7" y="9" width="1" height="1" fill="#102A43"/>
            <rect x="8" y="9" width="1" height="1" fill="#102A43"/>

            <!-- Chin outline -->
            <rect x="3" y="10" width="10" height="1" fill="#102A43"/>
          </g>
        </g>
      </g>

      <!-- Floating Pixel Heart & Laym Sparkle FX (appears on pet or habit completion) -->
      <g class="cat-fx">
        <rect x="12" y="0" width="1" height="1" fill="#D4FF3F"/>
        <rect x="14" y="0" width="1" height="1" fill="#D4FF3F"/>
        <rect x="12" y="1" width="3" height="1" fill="#D4FF3F"/>
        <rect x="12" y="1" width="1" height="1" fill="#FF7EB3"/>
        <rect x="13" y="2" width="1" height="1" fill="#D4FF3F"/>
        <rect x="1" y="1" width="1" height="1" fill="#D4FF3F"/>
      </g>
    </svg>`;
  }

  // Crisp Google 'G' Badge SVG
  function renderGoogleIcon(size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink:0">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>`;
  }

  window.PixelIcons = {
    ICONS,
    PICKER_ICONS,
    resolveKey,
    render,
    renderBellLogo,
    renderCatMascot,
    renderGoogleIcon
  };
})();
