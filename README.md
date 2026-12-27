# Notiva — Habit Tracker, Daily Schedule & Peak-Day Analytics

**Notiva** is a high-concurrency pixel-styled habit tracker, time-blocked daily schedule, and most-effective-day analytics platform built with **NestJS + Fastify** (backend), **React 19 + TypeScript + Vite** (frontend), **PostgreSQL 16 + PgBouncer**, and **Redis 7** — architected for **10,000+ simultaneous users**.

See [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) for the complete architecture, capacity math, database schema, and scaling blueprint.

## Architecture
- **Backend (`backend/`):** NestJS 11 + Fastify 5, Prisma ORM (PostgreSQL 16), Redis 7 sessions & analytics caching, Google OAuth 2.0, `@nestjs/throttler` rate limiting, Swagger (`/api/docs`), and atomic two-way Habit ↔ Schedule sync.
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite 6 + Zustand, Notiva Pixel Design System (Light Muz & Obsidian Dark themes), UZ/RU/EN i18n, animated Notiva Cat, 31-day 5-week Habit Matrix, Daily Schedule, and Peak-Day Analytics.
- **Scale Stack (`docker-compose.yml`, `infra/nginx.conf`, `k6/load-test.js`):** Nginx load balancer, 4× NestJS API replicas, PgBouncer transaction pooler, PostgreSQL 16, Redis 7, and k6 10K VU load test.

## Local Development

### 1. Backend (NestJS + Fastify)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npm run start:dev
```
API listens on `http://localhost:8765` (Swagger docs at `http://localhost:8765/api/docs`).

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
App runs on `http://localhost:5173` and proxies `/api/*` to `http://127.0.0.1:8765`.

## Production Deployment (Docker Compose)
```bash
docker compose up -d --build
```

## Load Testing (10K VUs)
```bash
k6 run -e BASE_URL=http://127.0.0.1:8765 k6/load-test.js
```
