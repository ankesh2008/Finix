# Finix — AI Trend Intelligence

Finix monitors curated industry feeds across 6 niches, clusters related stories with `pgvector` embeddings, ranks emerging trends deterministically, scores post opportunities, and drafts ready-to-copy content for LinkedIn, newsletters, and YouTube.

## Features

- **Automated 4-Hour Pipeline** (`vercel.json`):
  - `/api/cron/ingest` — Fetches 34 RSS feeds (plus Currents API if configured), extracts OG images, deduplicates by URL hash and embedding similarity (`0.95` threshold), embeds with Gemini `gemini-embedding-001` (1536d), and clusters via `pgvector` (`0.75` threshold).
  - `/api/cron/summarize` — Summarizes active clusters with Gemini Flash-Lite (`gemini-2.0-flash-lite`) and automatic Groq fallback, validated with Zod.
  - `/api/cron/score` — Calculates deterministic `trend_score` (0–100) and `post_opportunity` signals (`now` / `soon` / `fading` + best platform).
- **Dashboard & Recommendations**:
  - `/dashboard` — Personalized briefing with niche filtering, **Saved** bookmarks filter, cover/source imagery, on-demand **Regenerate**, and inline **CopyPostPanel**.
  - `/recommendations` — "Best to post" ranking by post opportunity score, urgency, and platform fit.
  - `/trend/[id]` — Full cluster insights, personal bookmark notes (`SaveTrendButton`), ready-to-copy post generator, and source articles.
- **Email Auth & Onboarding**:
  - `/signup`, `/login`, `/auth/callback`, `/onboarding`, and Next.js 16 `proxy.ts` session refresh.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `GROQ_API_KEY`
   - `CRON_SECRET`
   - `CURRENTS_API_KEY` (optional)
3. Apply SQL migrations in `supabase/migrations/` (`001` through `005`) in the Supabase SQL Editor, and add `http://localhost:3000/auth/callback` to Supabase Auth Redirect URLs.
4. Run locally or seed data manually:
   ```bash
   npm run dev
   node scripts/run-pipeline.mjs
   node scripts/summarise-clusters.mjs
   ```

## Verification

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
