/**
 * scripts/summarise-clusters.mjs
 *
 * Summarises all unsummarised clusters across all niches.
 * Run this independently of ingestion.
 *
 * Usage: node scripts/summarise-clusters.mjs
 */

import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

// Load .env.local if present when running directly via `node scripts/summarise-clusters.mjs`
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

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
const GROQ_API_KEY = process.env.GROQ_API_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GROQ_API_KEY) {
  console.error('Missing required environment variables. Ensure NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and GROQ_API_KEY are set (or present in .env.local).')
  process.exit(1)
}
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
const BATCH_PER_RUN = 60   // total clusters to summarise per script run

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

async function summarise(articles, nicheLabel) {
  const list = articles.slice(0, 8).map((a, i) =>
    `${i+1}. "${a.title}" | ${a.source} | ${a.published_at?.slice(0,10) ?? ''}`
  ).join('\n')

  const prompt = `You are a trend analyst for "${nicheLabel}". Analyse these related articles and respond with ONLY valid JSON — no markdown, no extra text:
{
  "cluster_title": "<concise headline max 10 words>",
  "summary": "<3-5 sentence neutral summary>",
  "key_insights": ["<fact 1>","<fact 2>","<fact 3>"],
  "content_ideas": {
    "linkedin": "<2-3 sentence LinkedIn post angle>",
    "newsletter": "<2-3 sentence newsletter section angle>",
    "youtube": "<video concept and 1-sentence description>"
  }
}

ARTICLES:
${list}

Do not invent facts not in the articles.`

  for (const model of GROQ_MODELS) {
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
            { role: 'system', content: 'You are a JSON-only responder. Output nothing except valid JSON.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 1200
        })
      })

      if (!res.ok) {
        const e = await res.text()
        console.warn(`    [${model}] HTTP ${res.status}: ${e.slice(0,80)}`)
        continue
      }

      const data = await res.json()
      const text = (data.choices?.[0]?.message?.content ?? '').trim()
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()

      // Extract JSON even if there's leading/trailing text
      const match = cleaned.match(/\{[\s\S]*\}/)
      if (!match) { console.warn(`    [${model}] No JSON found`); continue }

      return JSON.parse(match[0])
    } catch (e) {
      console.warn(`    [${model}] ${e.message.slice(0,80)}`)
    }
  }
  return null
}

async function main() {
  console.log('\n╔══════════════════════════════════╗')
  console.log('║  Finix Cluster Summariser         ║')
  console.log('╚══════════════════════════════════╝\n')

  // Count totals
  const { count: total } = await supabase
    .from('trend_clusters').select('*', { count: 'exact', head: true }).eq('is_active', true)
  const { count: done } = await supabase
    .from('trend_clusters').select('*', { count: 'exact', head: true })
    .eq('is_active', true).not('ai_generated_at', 'is', null)

  console.log(`Clusters total: ${total} | Already summarised: ${done} | Remaining: ${total - done}\n`)

  if (total - done === 0) {
    console.log('All clusters are summarised.\n')
    return
  }

  // Load niches for label lookup
  const { data: niches } = await supabase.from('niches').select('id,label')
  const nicheMap = Object.fromEntries((niches ?? []).map(n => [n.id, n.label]))

  // Load unsummarised clusters ordered by score (highest first)
  const { data: clusters } = await supabase
    .from('trend_clusters')
    .select('id,niche_id,title,trend_score')
    .eq('is_active', true)
    .is('ai_generated_at', null)
    .order('trend_score', { ascending: false })
    .limit(BATCH_PER_RUN)

  console.log(`Processing ${clusters.length} clusters this run...\n`)

  let success = 0, failed = 0

  for (const cluster of clusters) {
    const nicheLabel = nicheMap[cluster.niche_id] ?? 'Technology'

    // Load articles for this cluster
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

    process.stdout.write(`  [${nicheLabel}] "${(cluster.title ?? 'untitled').slice(0,45)}"... `)

    const output = await summarise(articles, nicheLabel)
    if (!output || !output.cluster_title || !output.summary) {
      console.log('FAILED')
      failed++
      continue
    }

    // Write summary to cluster
    await supabase.from('trend_clusters').update({
      title:           output.cluster_title,
      summary:         output.summary,
      key_insights:    output.key_insights,
      ai_generated_at: new Date().toISOString()
    }).eq('id', cluster.id)

    // Upsert content ideas
    await supabase.from('content_ideas').upsert([
      { cluster_id: cluster.id, idea_type: 'linkedin',   content: output.content_ideas.linkedin,   model_used: 'groq' },
      { cluster_id: cluster.id, idea_type: 'newsletter', content: output.content_ideas.newsletter, model_used: 'groq' },
      { cluster_id: cluster.id, idea_type: 'youtube',    content: output.content_ideas.youtube,    model_used: 'groq' },
    ], { onConflict: 'cluster_id,idea_type', ignoreDuplicates: false })

    console.log(`OK — "${output.cluster_title?.slice(0,50)}"`)
    success++

    // Brief pause between calls — respect Groq free-tier rate limits
    await new Promise(r => setTimeout(r, 1500))
  }

  const { count: nowDone } = await supabase
    .from('trend_clusters').select('*', { count: 'exact', head: true })
    .eq('is_active', true).not('ai_generated_at', 'is', null)

  console.log(`\n  Done: ${success} summarised, ${failed} failed`)
  console.log(`  Total summarised: ${nowDone}/${total}`)

  if (nowDone < total) {
    console.log(`  Run again to summarise the remaining ${total - nowDone} clusters.`)
  } else {
    console.log('  All clusters summarised!')
  }
  console.log()
}

main().catch(e => { console.error('Failed:', e); process.exit(1) })
