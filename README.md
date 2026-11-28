# Finix — AI-Powered Trend Intelligence

Finix is an AI-powered trend intelligence web application built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, and **Supabase (PostgreSQL + pgvector)**.

On a recurring 4-hour schedule, Finix ingests news from RSS feeds and the Currents API across 6 niches, deduplicates and normalizes articles, generates 1536-dimensional vector embeddings via Google Gemini, clusters related stories with `pgvector` cosine similarity, ranks trends with a deterministic 0–100 scoring engine, scores post opportunities by platform and urgency, and generates grounded summaries, key insights, and multi-platform content ideas (**LinkedIn**, **Newsletter**, **YouTube**).

> **Full Technical Documentation:** See [Finix_Documentation.pdf](./Finix_Documentation.pdf) and [Finix_Documentation.docx](./Finix_Documentation.docx) in the repository root for the complete architecture & working guide.

---

## Tech Stack

| Layer | Technology | Details |
| --- | --- | --- |
| Framework | Next.js 16.4.6 / React 19.3.0 | App Router, `cacheComponents: true`, `partialPrefetching: true` |
| Styling | Tailwind CSS 4.3.3 | `@tailwindcss/turbopack`, Geist & Geist Mono fonts |
| Database & Auth | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | PostgreSQL, RLS policies, Cookie SSR auth, Admin service client |
| Vector Search | `pgvector` (`VECTOR(1536)`) | HNSW cosine index (`vector_cosine_ops`) + RPC similarity search |
| Embeddings & Batch AI | Google Gemini (`@google/generative-ai`) | `gemini-embedding-001` (1536d) & `gemini-2.0-flash-lite` |
| Fast / Fallback AI | Groq (`groq-sdk`) | `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b` |
| Ingestion & Parsing | `rss-parser`, `cheerio` | RSS/XML feed parsing, HTML stripping & text cleanup |
| Validation | `zod` | API payload validation & strict LLM JSON output validation |
| Scheduling | Vercel Cron (`vercel.json`) | 3 staggered cron jobs every 4 hours, protected by `CRON_SECRET` |
| Testing | Jest / `ts-jest` | Unit tests for scoring, post opportunity, AI schemas, and normalizer |

---

## End-to-End Pipeline

1. **Ingest, Normalize, Embed & Cluster (`GET /api/cron/ingest` — `0 */4 * * *`)**
   - Protected by `CRON_SECRET` bearer verification (`lib/cron-guard.ts`).
   - Fetches active RSS feeds concurrently (and Currents API when configured), strips HTML via `cheerio` (`lib/ingestion/normalizer.ts`), and deduplicates via MD5 URL hashes (`lib/ingestion/dedup.ts`).
   - Generates 1536-dimensional embeddings with `gemini-embedding-001` (`lib/scoring/embedder.ts`) and clusters articles via `find_nearest_cluster()` with `CLUSTER_THRESHOLD = 0.75` (`lib/scoring/clustering.ts`).
2. **Summarize & Generate Content Ideas (`GET /api/cron/summarize` — `30 */4 * * *`)**
   - Queries active un-summarized or updated clusters, loads mapped articles, and calls `summarizeCluster()` (`lib/ai/provider.ts`) using Gemini Flash-Lite with automatic Groq fallback.
   - Validates structured JSON via `ClusterOutputSchema` (`lib/ai/schemas.ts`) and stores `title`, `summary`, `key_insights`, and 3 platform `content_ideas`.
3. **Deterministic Trend Scoring (`GET /api/cron/score` — `45 */4 * * *`)**
   - Computes a 0–100 `trend_score` (`lib/scoring/trend-score.ts`) with zero AI calls:
     `40% Recency + 25% Source Count + 20% Growth + 15% Relevance`.
4. **Post Opportunity Recommendations (`GET /api/recommendations` & `/recommendations`)**
   - Ranks trend clusters with `scorePostOpportunity()` (`lib/scoring/post-opportunity.ts`) to surface urgency (`now` / `soon` / `fading`), best platform (`linkedin` / `newsletter` / `youtube`), signal breakdowns, and ready-to-copy post angles.

---

## Project Structure

```text
app/
  page.tsx                              # Public landing page
  (auth)/login/page.tsx                 # Email/password sign-in
  (auth)/signup/page.tsx                # Sign-up -> /onboarding
  auth/callback/route.ts                # Supabase email confirmation callback
  onboarding/page.tsx                   # Niche subscription selector
  (dashboard)/dashboard/page.tsx        # Main trend briefing dashboard
  (dashboard)/recommendations/page.tsx  # Ranked "Best to post" recommendations
  (dashboard)/trend/[id]/page.tsx       # Detailed cluster view & source articles
  api/
    cron/{ingest,summarize,score}/      # Scheduled Vercel Cron handlers
    {dashboard,niches,recommendations,regenerate}/  # Authenticated REST APIs
components/
  dashboard/{TrendCard,NicheFilter,RecommendationCard}.tsx
  ui/Navbar.tsx
lib/
  ai/{provider,gemini,groq,prompts,schemas}.ts
  ingestion/{pipeline,rss,currents,normalizer,dedup}.ts
  scoring/{embedder,clustering,scorer,trend-score,post-opportunity}.ts
  supabase/{client,server}.ts
  cron-guard.ts
scripts/
  run-pipeline.mjs                      # Standalone local ingestion/scoring/summary runner
  summarise-clusters.mjs                # Standalone cluster summarization script
supabase/migrations/
  001_initial_schema.sql                # Tables, RLS policies, HNSW index, seed data
  002_rpc_functions.sql                 # find_nearest_cluster() & update_cluster_stats()
  003_fix_auth_trigger.sql              # Hardened on_auth_user_created profile trigger
  004_post_recommendations.sql          # post_opportunity column & content_ideas unique key
__tests__/unit/                         # Jest unit tests
proxy.ts                                # Session refresh & route protection middleware
vercel.json                             # 4-hour staggered cron schedule
```

---

## Getting Started

### 1. Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
CRON_SECRET=your_cron_bearer_secret
CURRENTS_API_KEY=optional_currents_api_key
```

### 2. Database Setup

Run the SQL migrations in `supabase/migrations/` in order (`001` through `004`) against your Supabase PostgreSQL database.

### 3. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Manual Pipeline Scripts (Optional)

Run the standalone pipeline or summarizer locally using your `.env.local` credentials:

```bash
node scripts/run-pipeline.mjs
node scripts/summarise-clusters.mjs
```

### 5. Run Tests & Lint

```bash
npm test
npm run lint
```
