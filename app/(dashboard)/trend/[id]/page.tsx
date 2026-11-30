import { Suspense } from 'react'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { Navbar } from '@/components/ui/Navbar'
import { CopyPostPanel } from '@/components/dashboard/CopyPostPanel'
import { SaveTrendButton } from '@/components/dashboard/SaveTrendButton'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

interface PageProps {
  params: Promise<{ id: string }>
}

interface ArticleRow {
  id: string
  title: string
  url: string
  author: string | null
  published_at: string | null
  feed_sources: { name: string } | null
  similarity: number
}

interface ContentIdeaRow {
  id: string
  idea_type: string
  content: string
  model_used: string | null
}

const IDEA_LABELS: Record<string, string> = {
  linkedin:   '💼 LinkedIn',
  newsletter: '📧 Newsletter',
  youtube:    '▶️ YouTube',
}

async function TrendDetailContent({ params }: PageProps) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Load cluster, articles, content ideas, and user bookmark in parallel
  const [
    { data: cluster },
    { data: articleMaps },
    { data: ideas },
    { data: savedRow },
  ] = await Promise.all([
    supabase
      .from('trend_clusters')
      .select(`*, niches ( label, slug )`)
      .eq('id', id)
      .single(),
    supabase
      .from('article_cluster_map')
      .select(`
        similarity,
        articles (
          id, title, url, author, published_at,
          feed_sources ( name )
        )
      `)
      .eq('cluster_id', id)
      .order('similarity', { ascending: false }),
    supabase
      .from('content_ideas')
      .select('*')
      .eq('cluster_id', id),
    supabase
      .from('user_saved_trends')
      .select('cluster_id, notes')
      .eq('user_id', user.id)
      .eq('cluster_id', id)
      .maybeSingle(),
  ])

  if (!cluster) notFound()

  type ArticleMapRow = {
    similarity: number
    articles: Omit<ArticleRow, 'similarity'> | null
  }

  const articles: ArticleRow[] = ((articleMaps ?? []) as unknown as ArticleMapRow[])
    .map((m) =>
      m.articles ? { ...m.articles, similarity: m.similarity } : null
    )
    .filter((a): a is ArticleRow => a !== null)

  const ideaMap = Object.fromEntries(
    ((ideas ?? []) as ContentIdeaRow[]).map((i) => [i.idea_type, i])
  )

  const niche = cluster.niches as { label: string; slug: string } | null
  const keyInsights: string[] = Array.isArray(cluster.key_insights) ? cluster.key_insights : []

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <Link
        href="/dashboard"
        className="mb-6 inline-block text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        ← Back to dashboard
      </Link>

      {/* Cluster header */}
      <div className="mb-8 space-y-4">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-zinc-800 px-3 py-1 text-sm text-zinc-400">
            {niche?.label}
          </span>
          <span className="text-sm font-bold text-emerald-400">
            Score: {Math.round(cluster.trend_score)}
          </span>
        </div>

        <h1 className="text-3xl font-bold leading-tight text-white">
          {cluster.title}
        </h1>

        {cluster.summary && (
          <p className="text-lg leading-relaxed text-zinc-400">{cluster.summary}</p>
        )}

        <SaveTrendButton
          clusterId={cluster.id}
          initialSaved={Boolean(savedRow)}
          initialNotes={savedRow?.notes ?? null}
        />
      </div>

      {/* Key insights */}
      {keyInsights.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-600">
            Key insights
          </h2>
          <ul className="space-y-2">
            {keyInsights.map((insight, i) => (
              <li key={i} className="flex gap-3 rounded-lg bg-zinc-900 px-4 py-3 text-zinc-300">
                <span className="mt-0.5 text-emerald-500">→</span>
                {insight}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Content ideas */}
      {Object.keys(ideaMap).length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-600">
            Content ideas
          </h2>
          <div className="space-y-3">
            {(['linkedin', 'newsletter', 'youtube'] as const).map((type) => {
              const idea = ideaMap[type]
              if (!idea) return null
              return (
                <div key={type} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <div className="mb-2 text-xs font-semibold text-zinc-500">
                    {IDEA_LABELS[type]}
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-300">{idea.content}</p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Ready-to-copy post generator */}
      <section className="mb-8">
        <CopyPostPanel
          clusterId={cluster.id}
          clusterTitle={cluster.title ?? ''}
        />
      </section>

      {/* Articles */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-600">
          {articles.length} source article{articles.length !== 1 ? 's' : ''}
        </h2>
        <div className="space-y-3">
          {articles.map((article) => (
            <a
              key={article.id}
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block rounded-xl border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-600 transition-colors"
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="text-xs text-zinc-600">{article.feed_sources?.name}</span>
                {article.published_at && (
                  <span className="text-xs text-zinc-700">
                    · {new Date(article.published_at).toLocaleDateString()}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-medium text-zinc-200 group-hover:text-white transition-colors">
                {article.title}
              </h3>
              {article.author && (
                <p className="mt-1 text-xs text-zinc-600">{article.author}</p>
              )}
            </a>
          ))}
        </div>
      </section>
    </main>
  )
}

export default function TrendDetailPage({ params }: PageProps) {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Suspense
        fallback={
          <main className="mx-auto max-w-3xl px-6 py-8">
            <div className="text-zinc-500">Loading trend…</div>
          </main>
        }
      >
        <TrendDetailContent params={params} />
      </Suspense>
    </div>
  )
}
