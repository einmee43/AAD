# AA Drop Tracker (Nexty Hub)

Real-time Roblox Anime Adventures farm, drop-log, inventory, and bot status tracker built with **Next.js (App Router)**, **Supabase (PostgreSQL + Auth + RLS)**, **Three.js**, and a **Roblox Lua** telemetry client (`aa_tracker.lua`).

## Features

- **Discord OAuth Authentication** via Supabase Auth with per-user Row Level Security (RLS).
- **Live Bot Telemetry & Drop Logging** (`/api/ingest`) with API key authentication, idempotent run deduplication, and optional Discord webhook alerts for rare drops.
- **Self-Hosted Lua Loader** (`/api/script`) served directly from your deployment.
- **Customer Share Links** (`/share/[token]`) signed with HMAC-SHA256 (`SHARE_TOKEN_SECRET`), supporting scoped bots/sections/currencies, configurable expiry, and one-click token revocation.
- **Interactive 3D Roblox Avatar Viewer** (`/api/avatar-3d`, `components/AvatarStage3D.tsx`) powered by Three.js.
- **Healthcheck Endpoint** (`/api/health`) for uptime monitoring and readiness probes.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS 4
- **Database & Auth**: Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Validation & Security**: Zod, HMAC-SHA256 share tokens, sliding-window rate limiting (in-memory or Upstash Redis), security response headers
- **Testing & Quality**: Vitest, ESLint 9 (`eslint-config-next`), GitHub Actions CI

## Prerequisites

- Node.js `>= 22`
- A Supabase project (PostgreSQL + Discord OAuth provider enabled)
- Vercel (or any Node.js host) for production deployment

## Quick Start (Local Development)

1. **Install dependencies**

   ```bash
   npm ci
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and fill in your credentials:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Required | Description |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (`Project Settings -> API`) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase `anon` public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase `service_role` secret key (server-only) |
   | `SHARE_TOKEN_SECRET` | Yes | Dedicated HMAC secret for share links (min 32 chars; generate with `openssl rand -hex 32`) |
   | `ROBLOX_OPEN_CLOUD_KEY` | No | Optional Roblox Open Cloud API key for 3D avatar lookups |
   | `UPSTASH_REDIS_REST_URL` | No | Optional Upstash Redis REST URL for distributed rate limiting |
   | `UPSTASH_REDIS_REST_TOKEN` | No | Optional Upstash Redis REST token |

3. **Initialize & harden the database**

   In Supabase SQL Editor:
   - Run `supabase/schema.sql` for a fresh database.
   - For existing databases upgrading to production hardening, run `supabase/migrations/0002_production_hardening.sql`.

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest suite once (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode |

## Deployment

See [SETUP.md](./SETUP.md) for the full step-by-step Thai deployment guide covering Supabase setup, Discord OAuth, Vercel environment variables, and Roblox/MuMu Lua configuration.
