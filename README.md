# Notiva — Habit Tracker, Daily Schedule & Peak-Day Analytics

**Notiva** is a 100% free, zero-dependency pixel-styled habit tracker, time-blocked daily schedule, and most-effective-day analytics platform — available as a Web/PWA app plus offline native builds for **Android (.apk)**, **Windows (.exe)**, and **macOS (.app)**.

## Features
- **31-Day Habit Matrix:** 5 color-coded weekly blocks, per-habit goals, progress bars, current & longest streaks, and exact clock times (`startTime`–`endTime`).
- **Daily Time-Blocked Schedule:** Morning / Afternoon / Evening slots, priorities, repeat rules, daily reflection notes, and automatic two-way sync with habits.
- **Most Effective Day Analytics:** Weekday performance ranking (`Mon–Sun`), monthly activity heatmap, time-of-day breakdown, interactive charts, and smart insights.
- **Animated Notiva Cat & Daily XP:** Live pixel orange tabby mascot with blinking, tail wagging, ear twitches, and celebration effects.
- **Real Google OAuth 2.0 + Cross-Device Cloud Sync:** Server-side Authorization Code flow (`HttpOnly` cookies for web + Bearer token handoff with deep links for Android/Windows/macOS).
- **Offline Native Apps:** Prebuilt `downloads/Notiva-Android.apk`, `downloads/Notiva-Windows.exe`, and `downloads/Notiva-macOS.zip` with bundled offline fonts.
- **3 Languages & 2 Themes:** Uzbek (`UZ`), Russian (`RU`), English (`EN`) + Light (Muz) & true neutral obsidian Dark mode with automatic OS theme detection.

## Quick Start (Local Server)

1. Copy `.server-data/oauth.example.json` to `.server-data/oauth.json` and fill in your Google Cloud OAuth 2.0 Web `clientId` and `clientSecret` (optional — demo/offline mode works without it).
2. Run the multi-threaded PowerShell/.NET server:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\start-server.ps1
   ```
3. Open `http://localhost:8765/`.

## Security Note
Never commit `.server-data/oauth.json`, `.server-data/sessions.json`, or `.server-data/users/` — they are excluded by `.gitignore`.
