/**
 * scripts/run-pipeline.mjs
 *
 * Standalone script that runs the full ingestion pipeline once.
 * Use this to seed data locally without waiting for the Vercel cron.
 *
 * Usage:
 *   node scripts/run-pipeline.mjs
 */

import { createClient } from '@supabase/supabase-js'
import Parser from 'rss-parser'
import * as cheerio from 'cheerio'
import { createHash } from 'crypto'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

// Load .env.local if present when running directly via `node scripts/run-pipeline.mjs`
const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '')
    if (!(key in process.env)) process.env[key] = val
  }
}

// ── Config ────────────────────────────────────────────────────────
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY
const GROQ_API_KEY = process.env.GROQ_API_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GEMINI_API_KEY || !GROQ_API_KEY) {
  console.error('Missing required environment variables. Ensure NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, and GROQ_API_KEY are set (or present in .env.local).')
  process.exit(1)
}

const MAX_ARTICLES_PER_FEED = 10
const CLUSTER_SIMILARITY_THRESHOLD = 0.75
const DEDUP_SIMILARITY_THRESHOLD = 0.95
const EMBEDDING_BATCH = 5   // small batch — free tier rate limits

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

const rssParser = new Parser({
  timeout: 10000,
})

const RSS_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
}

// ── Helpers ───────────────────────────────────────────────────────

function cleanHtml(html) {
  if (!html) return ''
  const $ = cheerio.load(html)
  $('script,style,noscript,nav,header,footer').remove()
  return $.text().replace(/\s+/g, ' ').trim().slice(0, 1500)
}

function md5(str) {
  return createHash('md5').update(str).digest('hex')
}

function sanitizeUrl(url) {
  if (!url) return null
  try {
    const u = new URL(url)
    return ['http:', 'https:'].includes(u.protocol) ? u.toString() : null
  } catch { return null }
}

function normalizeDate(str) {
  if (!str) return new Date().toISOString()
  const d = new Date(str)
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

// ── Embedding via Gemini REST ─────────────────────────────────────

async function embedTexts(texts) {
  const results = []
  for (let i = 0; i < texts.length; i += EMBEDDING_BATCH) {
    const batch = texts.slice(i, i + EMBEDDING_BATCH)
    for (const text of batch) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'models/gemini-embedding-001',
              content: { parts: [{ text }] },
              outputDimensionality: 1536
            })
          }
        )
        if (!res.ok) {
          const err = await res.text()
          console.warn(`  [Embed] HTTP ${res.status}: ${err.slice(0,100)}`)
          results.push(null)
        } else {
          const data = await res.json()
          results.push(data.embedding?.values ?? null)
        }
      } catch (e) {
        console.warn(`  [Embed] Error: ${e.message}`)
        results.push(null)
      }
      // 200ms between calls to respect free-tier rate limits
      await new Promise(r => setTimeout(r, 200))
    }
    if (i + EMBEDDING_BATCH < texts.length) {
      await new Promise(r => setTimeout(r, 1000))
    }
  }
  return results
}

// ── Cosine similarity ─────────────────────────────────────────────

function cosineSim(a, b) {
  if (!a || !b || a.length !== b.length) return 0
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na  += a[i] * a[i]
    nb  += b[i] * b[i]
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10)
}

// ── Trend scoring ─────────────────────────────────────────────────

function trendScore({ hoursSinceLast, sourceCount, articlesLast24h, articlesPrior24h, avgSim }) {
  const recency      = Math.exp(-0.03 * hoursSinceLast)
  const sourceFactor = Math.min(1, Math.log10(sourceCount + 1) / Math.log10(11))
  const growth       = articlesLast24h === 0 ? 0
                     : articlesPrior24h === 0 ? 1
                     : Math.min(1, 1 - 1 / (1 + Math.log2(articlesLast24h / articlesPrior24h + 1)))
  const relevance    = Math.min(1, avgSim)
  return Math.round((recency * 0.4 + sourceFactor * 0.25 + growth * 0.2 + relevance * 0.15) * 100 * 1000) / 1000
}

// ── Post opportunity scoring ──────────────────────────────────────

const LINKEDIN_KW   = ['funding','raises','launch','hire','layoff','ipo','acquisition','partnership','enterprise','regulation','policy','strategy','career','startup','ceo','leadership','revenue','growth','business','market','investment','series','valuation','breach','compliance']
const YOUTUBE_KW    = ['how to','tutorial','review','demo','build','install','setup','guide','explained','deep dive','hands on','benchmark','performance','test','showcase','walkthrough']
const NEWSLETTER_KW = ['research','analysis','report','study','data','survey','findings','update','weekly','roundup','digest','trend','forecast','outlook','insight','breakdown','why','implications']
const NICHE_DEFAULT = { ai:'linkedin', cybersecurity:'newsletter', startups:'linkedin', web3:'newsletter', 'climate-tech':'newsletter', marketing:'linkedin' }

function countKw(text, kws) { const l = text.toLowerCase(); return kws.filter(k => l.includes(k)).length }

function bestPlatform(text, nicheSlug) {
  const li = countKw(text, LINKEDIN_KW), yt = countKw(text, YOUTUBE_KW), nl = countKw(text, NEWSLETTER_KW)
  const total = li + yt + nl
  if (total === 0) return { platform: NICHE_DEFAULT[nicheSlug] ?? 'linkedin', fit: 0.5 }
  const best = li >= yt && li >= nl ? 'linkedin' : yt >= nl ? 'youtube' : 'newsletter'
  return { platform: best, fit: Math.min(1, Math.max(li,yt,nl) / total) }
}

function postOpportunity(cluster, nicheSlug, now) {
  const recencyHours = (now - new Date(cluster.last_updated_at).getTime()) / 3600000
  const ageHours = (now - new Date(cluster.first_seen_at).getTime()) / 3600000
  const isNew = ageHours <= 24
  const last24 = isNew ? cluster.article_count : Math.ceil(cluster.article_count * 0.3)
  const prior24 = isNew ? 0 : Math.floor(cluster.article_count * 0.7)
  const velocity = Math.min(1, (last24 / Math.max(1, Math.min(recencyHours, 24))) / 5)
  const srcDiv   = cluster.article_count > 0 ? Math.min(1, cluster.source_count / cluster.article_count) : 0
  const growthR  = prior24 > 0 ? last24 / prior24 : last24 > 0 ? 2 : 0
  const topicText = `${cluster.title ?? ''} ${cluster.summary ?? ''}`
  const { platform, fit } = bestPlatform(topicText, nicheSlug)

  const urgency = recencyHours <= 6 && velocity > 0.3 ? 'now'
                : recencyHours <= 24 && growthR >= 1   ? 'now'
                : recencyHours <= 48                   ? 'soon'
                : 'fading'

  const base = (cluster.trend_score ?? 0) / 100
  const score = Math.min(100, Math.round((base*0.5 + velocity*0.25 + fit*0.15 + srcDiv*0.1) * 10000) / 100)

  const pl = { linkedin: 'LinkedIn', newsletter: 'newsletter', youtube: 'YouTube' }[platform]
  const timeLabel = recencyHours < 2 ? 'in the last hour'
    : recencyHours < 24 ? `${Math.round(recencyHours)}h ago` : `${Math.round(recencyHours/24)}d ago`

  const reason = urgency === 'now'
    ? `This story is breaking — ${cluster.source_count} source${cluster.source_count!==1?'s':''} covered it, latest update ${timeLabel}. Posting on ${pl} now puts you ahead of the conversation.`
    : urgency === 'soon'
    ? `Coverage is building across ${cluster.source_count} source${cluster.source_count!==1?'s':''} (last update ${timeLabel}). The window to post on ${pl} before saturation is open for another day or two.`
    : `This story peaked ${timeLabel}. It still has ${pl} value as a recap or analysis piece, but the first-mover advantage has passed.`

  return { post_score: score, urgency, best_platform: platform, reason,
    signals: { velocity_score: Math.round(velocity*100)/100, source_diversity: Math.round(srcDiv*100)/100,
               recency_hours: Math.round(recencyHours*10)/10, audience_fit: Math.round(fit*100)/100 } }
}

// ── LLM summarisation via Groq ────────────────────────────────────

async function summariseCluster(articles, nicheLabel) {
  const list = articles.slice(0, 8).map((a, i) =>
    `${i+1}. "${a.title}" | ${a.source} | ${a.published_at?.slice(0,10) ?? ''}`
  ).join('\n')

  const prompt = `You are a trend analyst for "${nicheLabel}". Analyse these related articles and respond with ONLY valid JSON (no markdown):
{
  "cluster_title": "<concise headline, max 10 words>",
  "summary": "<3-5 sentence neutral summary grounded only in the articles>",
  "key_insights": ["<fact 1>","<fact 2>","<fact 3>"],
  "content_ideas": {
    "linkedin": "<2-3 sentence LinkedIn post angle>",
    "newsletter": "<2-3 sentence newsletter section angle>",
    "youtube": "<video concept title and 1-sentence description>"
  }
}

ARTICLES:
${list}

Do not invent facts. Keep language plain and direct.`

  const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
  for (const model of models) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: 'Respond only with valid JSON.' },
            { role: 'user',   content: prompt }
          ],
          temperature: 0.3,
          max_tokens: 1200
        })
      })
      if (!res.ok) {
        const e = await res.text()
        console.warn(`  [LLM] ${model} HTTP ${res.status}: ${e.slice(0,100)}`)
        continue
      }
      const data = await res.json()
      const text = data.choices?.[0]?.message?.content?.trim() ?? ''
      const cleaned = text.replace(/^```json\s*/i,'').replace(/```\s*$/,'').trim()
      return JSON.parse(cleaned)
    } catch (e) {
      console.warn(`  [LLM] ${model} failed: ${e.message}`)
    }
  }
  return null
}

// ── Main pipeline ─────────────────────────────────────────────────

async function main() {
  console.log('\n╔══════════════════════════════════════╗')
  console.log('║   Finix Ingestion Pipeline (manual)  ║')
  console.log('╚══════════════════════════════════════╝\n')

  // Load all active niches
  const { data: niches, error: nichesErr } = await supabase
    .from('niches').select('*').eq('is_active', true)
  if (nichesErr) { console.error('Failed to load niches:', nichesErr.message); process.exit(1) }
  console.log(`Niches: ${niches.map(n => n.slug).join(', ')}\n`)

  for (const niche of niches) {
    console.log(`\n── Niche: ${niche.label} ──────────────────────`)

    // ── 1. Fetch RSS feeds ──────────────────────────────────────
    const { data: sources } = await supabase
      .from('feed_sources')
      .select('*')
      .eq('niche_id', niche.id)
      .eq('is_active', true)
      .eq('source_type', 'rss')

    console.log(`  Sources: ${sources.length}`)

    const rawArticles = []
    for (const source of sources) {
      try {
        const res = await fetch(source.url, {
          headers: RSS_HEADERS,
          signal: AbortSignal.timeout(10000),
        })
        if (!res.ok) throw new Error(`Status code ${res.status}`)
        const xml = (await res.text()).replace(/^\uFEFF/, '').trimStart()
        const feed = await rssParser.parseString(xml)
        const items = (feed.items ?? []).slice(0, MAX_ARTICLES_PER_FEED)
        for (const item of items) {
          const url = sanitizeUrl(item.link ?? item.guid ?? null)
          if (!url) continue
          const title = (item.title ?? '').trim().slice(0, 500)
          if (!title) continue
          rawArticles.push({
            url,
            title,
            author: item.creator ?? item.author ?? null,
            published_at: normalizeDate(item.pubDate ?? item.isoDate),
            raw_content: cleanHtml(item['content:encoded'] ?? item.content ?? item.contentSnippet ?? ''),
            feed_source_id: source.id,
            niche_id: niche.id,
            source_name: source.name
          })
        }
        process.stdout.write(`  ✓ ${source.name} (${items.length})\n`)
      } catch (e) {
        process.stdout.write(`  ✗ ${source.name}: ${e.message.slice(0,60)}\n`)
      }
    }
    console.log(`  Raw articles fetched: ${rawArticles.length}`)

    // ── 2. Dedup by URL hash ────────────────────────────────────
    if (rawArticles.length === 0) continue

    const hashes = rawArticles.map(a => md5(a.url))
    const { data: existing } = await supabase
      .from('articles').select('url_hash').in('url_hash', hashes)
    const existingSet = new Set((existing ?? []).map(r => r.url_hash))
    const newArticles = rawArticles.filter(a => !existingSet.has(md5(a.url)))
    console.log(`  New after dedup: ${newArticles.length}`)
    if (newArticles.length === 0) { console.log('  (all already ingested)'); continue }

    // ── 3. Insert new articles ──────────────────────────────────
    const rows = newArticles.map(a => ({
      url: a.url, title: a.title, author: a.author,
      published_at: a.published_at,
      raw_content: a.raw_content, cleaned_text: a.raw_content,
      feed_source_id: a.feed_source_id, niche_id: a.niche_id
    }))

    let insertedIds = []
    for (let i = 0; i < rows.length; i += 50) {
      const { data: ins, error: insErr } = await supabase
        .from('articles').insert(rows.slice(i, i+50)).select('id,title,feed_source_id')
      if (insErr) console.warn(`  Insert batch error: ${insErr.message}`)
      else insertedIds.push(...(ins ?? []))
    }
    console.log(`  Inserted: ${insertedIds.length}`)

    // ── 4. Generate embeddings ──────────────────────────────────
    console.log(`  Generating embeddings for ${insertedIds.length} articles...`)
    const texts = insertedIds.map((a,i) =>
      `${a.title}\n\n${(newArticles[i]?.raw_content ?? '').slice(0,400)}`
    )
    const embeddings = await embedTexts(texts)
    const embedded = embeddings.filter(Boolean).length
    console.log(`  Embedded: ${embedded}/${insertedIds.length}`)

    // Update articles with their embeddings
    for (let i = 0; i < insertedIds.length; i++) {
      if (!embeddings[i]) continue
      await supabase.from('articles')
        .update({ embedding: embeddings[i] })
        .eq('id', insertedIds[i].id)
    }

    // ── 5. Cluster articles ─────────────────────────────────────
    console.log('  Clustering...')

    // Load existing cluster centroids for this niche
    const { data: existingClusters } = await supabase
      .from('trend_clusters')
      .select('id,title')
      .eq('niche_id', niche.id)
      .eq('is_active', true)

    // Load one representative embedding per existing cluster
    const clusterEmbeddings = []
    for (const cluster of (existingClusters ?? [])) {
      const { data: rep } = await supabase
        .from('article_cluster_map')
        .select('articles(embedding)')
        .eq('cluster_id', cluster.id)
        .limit(1)
        .single()
      const emb = rep?.articles?.embedding ?? null
      clusterEmbeddings.push({ id: cluster.id, embedding: emb })
    }

    let clustersCreated = 0, clustersUpdated = 0

    for (let i = 0; i < insertedIds.length; i++) {
      const articleEmb = embeddings[i]
      if (!articleEmb) continue
      const articleId = insertedIds[i].id

      // Check if already mapped
      const { data: alreadyMapped } = await supabase
        .from('article_cluster_map').select('cluster_id').eq('article_id', articleId).limit(1)
      if (alreadyMapped?.length > 0) continue

      // Find best matching existing cluster
      let bestClusterId = null, bestSim = 0
      for (const c of clusterEmbeddings) {
        if (!c.embedding) continue
        const sim = cosineSim(articleEmb, c.embedding)
        if (sim > bestSim) { bestSim = sim; bestClusterId = c.id }
      }

      if (bestSim >= DEDUP_SIMILARITY_THRESHOLD) {
        await supabase.from('articles').update({ is_duplicate: true }).eq('id', articleId)
        continue
      }

      if (bestSim >= CLUSTER_SIMILARITY_THRESHOLD && bestClusterId) {
        // Add to existing cluster
        await supabase.from('article_cluster_map').upsert({
          article_id: articleId, cluster_id: bestClusterId,
          similarity: bestSim, is_primary: true
        })
        // Update cluster stats
        const { data: mapRows } = await supabase
          .from('article_cluster_map')
          .select('articles(feed_source_id)')
          .eq('cluster_id', bestClusterId)
        const articleCount = mapRows?.length ?? 1
        const sourceCount = new Set(
          (mapRows ?? []).map(r => r.articles?.feed_source_id).filter(Boolean)
        ).size || 1
        await supabase.from('trend_clusters').update({
          article_count: articleCount,
          source_count: sourceCount,
          last_updated_at: new Date().toISOString()
        }).eq('id', bestClusterId)
        clustersUpdated++
      } else {
        // Create new singleton cluster
        const { data: newCluster } = await supabase
          .from('trend_clusters').insert({
            niche_id: niche.id,
            title: insertedIds[i].title,
            article_count: 1, source_count: 1,
            first_seen_at: newArticles[i]?.published_at ?? new Date().toISOString(),
            last_updated_at: new Date().toISOString()
          }).select('id').single()

        if (newCluster) {
          await supabase.from('article_cluster_map').insert({
            article_id: articleId, cluster_id: newCluster.id,
            similarity: 1.0, is_primary: true
          })
          clusterEmbeddings.push({ id: newCluster.id, embedding: articleEmb })
          clustersCreated++
        }
      }
    }
    console.log(`  Clusters: ${clustersCreated} created, ${clustersUpdated} updated`)

    // ── 6. Score clusters ───────────────────────────────────────
    const { data: clusters } = await supabase
      .from('trend_clusters').select('id,title,summary,article_count,source_count,last_updated_at,first_seen_at,trend_score')
      .eq('niche_id', niche.id).eq('is_active', true)

    const now = Date.now()
    for (const c of (clusters ?? [])) {
      const hrs = (now - new Date(c.last_updated_at).getTime()) / 3600000
      const score = trendScore({
        hoursSinceLast: hrs,
        sourceCount: c.source_count ?? 1,
        articlesLast24h: c.article_count ?? 1,
        articlesPrior24h: Math.max(0, (c.article_count ?? 1) - 1),
        avgSim: 0.8
      })
      const opp = postOpportunity(c, niche.slug, now)
      await supabase.from('trend_clusters')
        .update({ trend_score: score, post_opportunity: opp }).eq('id', c.id)
    }
    console.log(`  Scored ${(clusters ?? []).length} clusters`)

    // ── 7. AI summarisation ─────────────────────────────────────
    const { data: unsummarised } = await supabase
      .from('trend_clusters')
      .select('id')
      .eq('niche_id', niche.id)
      .eq('is_active', true)
      .is('ai_generated_at', null)
      .order('trend_score', { ascending: false })
      .limit(15) // cap per niche to control Groq rate limits

    console.log(`  Summarising ${(unsummarised ?? []).length} clusters...`)

    for (const cluster of (unsummarised ?? [])) {
      const { data: maps } = await supabase
        .from('article_cluster_map')
        .select('articles(title,cleaned_text,published_at,feed_sources(name))')
        .eq('cluster_id', cluster.id)
        .limit(8)

      const articles = (maps ?? [])
        .map(m => m.articles).filter(Boolean)
        .map(a => ({
          title: a.title,
          source: a.feed_sources?.name ?? 'Unknown',
          published_at: a.published_at
        }))

      if (articles.length === 0) continue

      const output = await summariseCluster(articles, niche.label)
      if (!output) { console.warn(`  [LLM] Cluster ${cluster.id} failed`); continue }

      await supabase.from('trend_clusters').update({
        title:           output.cluster_title,
        summary:         output.summary,
        key_insights:    output.key_insights,
        ai_generated_at: new Date().toISOString()
      }).eq('id', cluster.id)

      const ideaRows = [
        { cluster_id: cluster.id, idea_type: 'linkedin',   content: output.content_ideas.linkedin,   model_used: 'groq' },
        { cluster_id: cluster.id, idea_type: 'newsletter', content: output.content_ideas.newsletter, model_used: 'groq' },
        { cluster_id: cluster.id, idea_type: 'youtube',    content: output.content_ideas.youtube,    model_used: 'groq' },
      ]
      await supabase.from('content_ideas').upsert(ideaRows, {
        onConflict: 'cluster_id,idea_type', ignoreDuplicates: false
      })
      process.stdout.write(`  ✓ Summarised: "${output.cluster_title?.slice(0,50)}"\n`)

      await new Promise(r => setTimeout(r, 500)) // rate limit pause
    }
  }

  // ── Final count ─────────────────────────────────────────────────
  const { count: articleCount } = await supabase
    .from('articles').select('*', { count: 'exact', head: true })
  const { count: clusterCount } = await supabase
    .from('trend_clusters').select('*', { count: 'exact', head: true })
    .not('ai_generated_at', 'is', null)

  console.log('\n╔══════════════════════════════════════╗')
  console.log(`║  Done! Articles: ${String(articleCount).padEnd(5)} Clusters: ${String(clusterCount).padEnd(4)}  ║`)
  console.log('╚══════════════════════════════════════╝\n')
  console.log('Refresh your dashboard — trends should now appear.\n')
}

main().catch(e => { console.error('Pipeline failed:', e); process.exit(1) })
