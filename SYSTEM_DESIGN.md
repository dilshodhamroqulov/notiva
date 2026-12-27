# Notiva — 10K Concurrent Users System Design & Full-Stack Architecture Plan

**Date:** 2026-12-27  
**Repository:** `dilshodhamroqulov/notiva` (`main` branch)  
**Target Scale:** 10,000+ simultaneous active users (VUs), < 50ms p95 API latency, 99.95% availability, zero data loss.

---

## 1. Current Project & GitHub Audit

| Area | Current State | Bottleneck at 10K Concurrent Users |
|---|---|---|
| **GitHub Repo** | `dilshodhamroqulov/notiva` (`main`, clean working tree) | Latest deploy workflow (`da71eb8`) succeeded on AWS Lightsail |
| **Backend** | Single-file Python `server.py` (`ThreadingHTTPServer`) | 1 OS thread per request; global `threading.RLock()` serializes all writes; `sessions.json` rewritten in full on every login/logout; no DB/cache |
| **Storage** | Flat JSON files `.server-data/users/<sha256>.json` | Full-blob overwrites cause lost updates across devices, disk I/O contention, no indexing, no queryable analytics |
| **Frontend** | Vanilla JS (`app.js` 2.5k LOC, `styles.css` 3k LOC) | Global mutable state, full DOM re-render on every toggle, no code splitting, no optimistic sync queue |
| **Auth** | In-memory dict + file `sessions.json` | Cannot scale horizontally across >1 instance; sessions lost on crash |

---

## 2. Target Architecture for 10,000 Concurrent Users

### 2.1 High-Level Traffic & Capacity Math
Assuming **10,000 concurrent users** (active in browser/PWA/native app):
- **Average user behavior:** 1 interaction (toggle habit / schedule check / view switch) every 15–30 seconds → **~400–700 RPS steady state**, **~2,500–4,000 RPS burst** (e.g., 08:00 / 21:00 daily check-in peaks).
- **Static assets (React SPA + fonts + icons):** Served via **Cloudflare CDN / Nginx** with immutable hashed filenames (`Cache-Control: public, max-age=31536000, immutable`). Offloads ~90% of bandwidth from origin servers.
- **API layer:** **NestJS 11 + Fastify 5** (`@nestjs/platform-fastify`) running behind Nginx/Cloudflare Load Balancer:
  - 1 Fastify/Node.js worker handles ~3,000–5,000 JSON RPS on 1 vCPU.
  - **4 stateless NestJS replicas** (2 vCPU each, or 4 cluster workers) easily sustain **10,000+ RPS** with < 25ms p95 latency and zero single point of failure.
- **Database layer:** **PostgreSQL 16 + PgBouncer (transaction pooling)**:
  - Max 500–1,000 client connections multiplexed into 40–60 real PostgreSQL backend connections.
  - Composite B-tree indexes on `(user_id, date_key)` and `(habit_id, date_key)` keep point reads/writes under **2ms**.
  - Monthly/yearly partitioning-ready schema on `habit_completions` and `schedule_completions`.
- **Cache & Session layer:** **Redis 7 (AOF persistence)**:
  - Session tokens (`session:<sha256(token)>`, TTL 30 days) → O(1) auth lookup in < 0.5ms (zero DB hit per authenticated request!).
  - OAuth CSRF `state` & native `app_code` handoff tokens (TTL 5–10 min).
  - Analytics read-through cache (`analytics:<userId>:<YYYY-MM>`, TTL 60s, invalidated on mutation).
  - Distributed rate limiting (`@nestjs/throttler` with Redis storage) protecting against bursts and abuse.

### 2.2 System Architecture Diagram

```mermaid
flowchart TB
    Clients["10,000+ Concurrent Users\n(Web React SPA, PWA, Android, Windows, macOS)"]
    CDN["Cloudflare Edge / CDN\n(TLS, DDoS, Static Asset Caching)"]
    LB["Nginx Reverse Proxy & Load Balancer\n(HTTP/2, Gzip/Brotli, Keepalive, Rate Limit)"]

    subgraph AppTier["Stateless API Cluster (Horizontal Auto-Scale)"]
        API1["NestJS + Fastify #1"]
        API2["NestJS + Fastify #2"]
        API3["NestJS + Fastify #3"]
        API4["NestJS + Fastify #4"]
    end

    subgraph DataTier["Data & State Tier"]
        Redis[("Redis 7\nSessions • OAuth State • Rate Limits • Analytics Cache")]
        PgBouncer["PgBouncer\nTransaction Connection Pooler"]
        PG[("PostgreSQL 16\nNormalized Tables + JSONB Sync")]
    end

    Google["Google OAuth 2.0 / OIDC"]

    Clients --> CDN
    CDN -->|Static JS/CSS/Assets| LB
    CDN -->|/api/*| LB
    LB --> API1 & API2 & API3 & API4
    API1 & API2 & API3 & API4 --> Redis
    API1 & API2 & API3 & API4 --> PgBouncer
    PgBouncer --> PG
    API1 & API2 & API3 & API4 -.->|OAuth Code Exchange| Google
```

---

## 3. Database Schema (PostgreSQL 16 + Prisma ORM)

Normalized relational tables for atomic, conflict-free concurrent updates across devices, **plus** full backward compatibility with the legacy `/api/user/data` snapshot endpoint (so existing offline Android/Windows/macOS apps keep working without breaking!).

### Core Models
1. **`User`**
   - `id` (UUID PK), `googleSub` (unique), `email` (unique, indexed), `name`, `picture`, `provider`, `lang` (`uz|ru|en`), `theme` (`dark|light`), `hasCreatedFirstItem` (boolean), `createdAt`, `updatedAt`.
2. **`Habit`**
   - `id` (String PK / CUID), `userId` (FK → User, indexed), `emoji`, `name`, `goal` (1–31), `timeSlot` (`morning|afternoon|evening`), `startTime`, `endTime`, `category` (`health|sport|study|work|mind|other`), `sortOrder`, `createdAt`, `updatedAt`.
   - Index: `(userId, sortOrder)`.
3. **`HabitCompletion`**
   - `habitId` (FK → Habit, onDelete Cascade), `userId` (FK → User), `dateKey` (`YYYY-MM-DD`, CHAR(10)), `completedAt`.
   - Composite PK: `(habitId, dateKey)`.
   - Index: `(userId, dateKey)` for instant monthly matrix & analytics queries.
4. **`ScheduleItem`**
   - `id` (String PK), `userId` (FK → User), `emoji`, `title`, `startTime`, `endTime`, `priority` (`high|medium|low`), `repeat` (`daily|weekdays|weekends|once`), `dateKey` (nullable), `habitId` (nullable FK → Habit, onDelete SetNull), `createdAt`, `updatedAt`.
   - Index: `(userId, startTime)`.
5. **`ScheduleCompletion`**
   - `scheduleItemId` (FK → ScheduleItem, onDelete Cascade), `userId` (FK → User), `dateKey` (`YYYY-MM-DD`), `completedAt`.
   - Composite PK: `(scheduleItemId, dateKey)`.
   - Index: `(userId, dateKey)`.
6. **`DayNote`**
   - `userId` (FK → User), `dateKey` (`YYYY-MM-DD`), `content` (TEXT), `updatedAt`.
   - Composite PK: `(userId, dateKey)`.

---

## 4. Backend Architecture (`backend/` — NestJS + Fastify)

### 4.1 Module Layout
```text
backend/
├── prisma/
│   └── schema.prisma              # PostgreSQL schema + indexes
├── src/
│   ├── main.ts                    # FastifyAdapter, Helmet, CORS, Compression, ValidationPipe, Swagger
│   ├── app.module.ts              # Root module + ThrottlerModule + ConfigModule
│   ├── config/                    # Typed env validation (Zod/class-validator)
│   ├── prisma/                    # PrismaService with graceful shutdown
│   ├── redis/                     # RedisService (ioredis with in-memory fallback for local dev/tests)
│   ├── health/                    # GET /api/health (liveness) & /api/health/ready (DB + Redis)
│   ├── auth/                      # Google OAuth 2.0, HttpOnly cookies, Bearer tokens, native app poll
│   │   ├── auth.controller.ts     # /api/auth/me, /api/auth/google, /api/auth/google/callback, /api/auth/logout, /api/app/auth/poll
│   │   ├── auth.service.ts
│   │   ├── guards/auth.guard.ts   # O(1) Redis session lookup (Bearer or HttpOnly cookie)
│   │   └── decorators/current-user.decorator.ts
│   ├── habits/                    # REST CRUD + atomic completion toggle with two-way schedule sync
│   │   ├── habits.controller.ts   # /api/v1/habits, /api/v1/habits/:id, /api/v1/habits/:id/toggle
│   │   ├── habits.service.ts
│   │   └── dto/
│   ├── schedule/                  # REST CRUD + atomic completion toggle + day notes
│   │   ├── schedule.controller.ts # /api/v1/schedule, /api/v1/schedule/:id/toggle, /api/v1/notes/:dateKey
│   │   ├── schedule.service.ts
│   │   └── dto/
│   ├── analytics/                 # Server-side Peak-Day, Streak, Weekly & Time-of-Day engine (Redis cached)
│   │   ├── analytics.controller.ts # GET /api/v1/analytics/monthly?year=&month=
│   │   └── analytics.service.ts
│   └── sync/                      # Backward-compatible full workspace sync + JSON import/export
│       ├── sync.controller.ts     # GET/POST /api/user/data (100% compatible with legacy & native apps)
│       └── sync.service.ts
├── test/                          # Unit & E2E tests
├── Dockerfile                     # Multi-stage Node 22 Alpine build
└── package.json
```

### 4.2 Performance & Reliability Guarantees
- **Fastify + `fastify-compress` (Brotli/Gzip) + `@fastify/helmet` + `@fastify/cookie`**.
- **Atomic DB Transactions** for two-way Habit ↔ Schedule completion syncing.
- **ETag / Cache-Control** on read endpoints + Redis cache invalidation on writes.
- **Graceful Shutdown** (`app.enableShutdownHooks()`) so rolling deploys drop zero in-flight requests.
- **Rate Limiting**: Tiered throttler (e.g. 120 req/min general, 20 req/min auth endpoints).
- **Resilient Local Dev**: `RedisService` uses `ioredis` when `REDIS_URL` is set and falls back seamlessly to an LRU in-memory store for zero-config local development and unit tests.

---

## 5. Frontend Architecture (`frontend/` — React 19 + TypeScript + Vite)

### 5.1 Design System Preservation
Preserves Notiva's signature **Refined Modern Pixel Design System**:
- **Themes:** Light (`#F1F9F8` Muz Ice + `#102A43` Dengiz Ink) & True Neutral Obsidian Dark (`#09090C` + `#121216`, zero blue tint), with automatic OS detection + manual toggle.
- **Brand Palette:** Malina `#C81E5B` / `#D92B6B`, Osmon `#56CCF2`, Laym `#B8EF43`, Shaftoli `#FFB088`.
- **Typography:** `Pixelify Sans` (display/headers/badges) + `Plus Jakarta Sans` & `Inter` (UI body).
- **Languages:** Uzbek (`uz`), Russian (`ru`), English (`en`).
- **Mascot:** Animated Notiva Pixel Cat with happy celebration reactions and daily XP bar.

### 5.2 Folder Structure
```text
frontend/
├── index.html
├── vite.config.ts                 # Code splitting, gzip/brotli ready, /api proxy
├── src/
│   ├── main.tsx
│   ├── App.tsx                    # Router (Landing: /, /features, /how | App: /app, /demo)
│   ├── styles/
│   │   └── theme.css              # Design tokens, pixel frames, cursor spotlight, responsive grid
│   ├── types/
│   │   └── notiva.ts              # Shared TypeScript interfaces
│   ├── i18n/
│   │   └── translations.ts        # Full UZ / RU / EN dictionary
│   ├── lib/
│   │   ├── api.ts                 # Typed HTTP client with optimistic retry & offline queue
│   │   ├── analytics.ts           # Deterministic client-side analytics engine (works offline & in demo)
│   │   └── demoData.ts            # Realistic localized demo dataset
│   ├── store/
│   │   └── useNotivaStore.ts      # Zustand store with localStorage persistence + debounced cloud sync
│   ├── components/
│   │   ├── PixelCard.tsx          # .px-frame with cursor-tracking spotlight glow
│   │   ├── PixelIcon.tsx          # Crisp SVG pixel icon library
│   │   ├── NotivaCat.tsx          # Animated orange tabby mascot + celebration trigger
│   │   ├── TopNav.tsx             # Landing & App navigation bars, theme/lang switches
│   │   ├── HabitMatrix.tsx        # 31-day 5-week color-coded matrix + streaks + progress
│   │   ├── ScheduleView.tsx       # Time-blocked Morning/Afternoon/Evening planner + daily note
│   │   ├── AnalyticsView.tsx      # Peak-day ranking, SVG bar/line charts, heatmap, time-of-day
│   │   ├── Modals/                # AuthModal, HabitModal, ScheduleModal, SettingsModal
│   │   └── Toast.tsx
│   └── pages/
│       ├── LandingPage.tsx        # Home, Features, How It Works + interactive preview + FAQ
│       └── DashboardPage.tsx      # Authenticated & Demo workspace (Overview, Habits, Schedule, Analytics)
└── Dockerfile                     # Multi-stage Vite build -> Nginx 1.27 Alpine
```

---

## 6. Deployment, Load Testing & Verification Plan

1. **Docker Compose (`docker-compose.scale.yml`)**:
   - `nginx` (load balancer + SPA static host)
   - `api` (NestJS + Fastify, `deploy.replicas: 4`)
   - `pgbouncer` (transaction pooler, `MAX_CLIENT_CONN=2000`, `DEFAULT_POOL_SIZE=50`)
   - `postgres` (PostgreSQL 16 tuned for high concurrency)
   - `redis` (Redis 7 with AOF & `maxmemory-policy allkeys-lru`)
2. **Load Test (`k6/load-test.js`)**:
   - Ramps to **10,000 VUs**, exercises `/api/health`, `/api/auth/me`, `/api/v1/habits`, `/api/v1/analytics/monthly`, and checks p95 < 100ms and error rate < 0.5%.
3. **CI Pipeline (`.github/workflows/ci.yml`)**:
   - Runs backend TypeScript build + Jest tests, frontend TypeScript typecheck + Vite production build on every push/PR.

---

## 7. Phased Build Checklist
- [x] Phase 1: Project & GitHub audit + System Design specification (`SYSTEM_DESIGN.md`)
- [x] Phase 2: NestJS + Fastify + Prisma + Redis backend (`backend/`)
- [x] Phase 3: React 19 + TypeScript + Vite frontend (`frontend/`)
- [x] Phase 4: Production Docker stack (`docker-compose.scale.yml`), Nginx LB (`infra/nginx.conf`), k6 10K load test (`k6/load-test.js`), CI workflow
- [x] Phase 5: Automated build, typecheck, and test verification
