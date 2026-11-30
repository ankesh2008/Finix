import type { SupabaseClient } from '@supabase/supabase-js'

export interface ContentIdeaInput {
  cluster_id: string
  idea_type: 'linkedin' | 'newsletter' | 'youtube'
  content: string
  model_used: string
}

/**
 * Upserts content ideas for a cluster.
 * Falls back to delete+insert if the UNIQUE (cluster_id, idea_type) constraint
 * from migration 004/005 has not been applied yet.
 */
export async function upsertContentIdeas(
  supabase: SupabaseClient,
  rows: ContentIdeaInput[]
): Promise<void> {
  if (rows.length === 0) return

  const { error } = await supabase.from('content_ideas').upsert(rows, {
    onConflict: 'cluster_id,idea_type',
    ignoreDuplicates: false,
  })

  if (!error) return

  if (error.code === '42P10' || error.message.includes('ON CONFLICT')) {
    const clusterId = rows[0].cluster_id
    const types = rows.map((r) => r.idea_type)
    await supabase
      .from('content_ideas')
      .delete()
      .eq('cluster_id', clusterId)
      .in('idea_type', types)
    await supabase.from('content_ideas').insert(rows)
    return
  }

  console.error('[ContentIdeas] Upsert error:', error.message)
}

/**
 * Caches a generated ready-to-copy post on content_ideas without overwriting
 * an existing short content angle. Gracefully no-ops if ready_post column
 * from migration 005 has not been applied yet.
 */
export async function saveReadyPost(
  supabase: SupabaseClient,
  params: {
    cluster_id: string
    idea_type: 'linkedin' | 'newsletter' | 'youtube'
    text: string
    model_used: string
  }
): Promise<void> {
  const { cluster_id, idea_type, text, model_used } = params
  const now = new Date().toISOString()

  const { data: existing, error: selectErr } = await supabase
    .from('content_ideas')
    .select('id')
    .eq('cluster_id', cluster_id)
    .eq('idea_type', idea_type)
    .limit(1)
    .maybeSingle()

  if (selectErr) return

  if (existing?.id) {
    const { error } = await supabase
      .from('content_ideas')
      .update({
        ready_post: text,
        ready_post_generated_at: now,
        model_used,
      })
      .eq('id', existing.id)

    if (error && !error.message.includes('ready_post')) {
      console.error('[ContentIdeas] Update ready_post error:', error.message)
    }
    return
  }

  const { error } = await supabase.from('content_ideas').insert({
    cluster_id,
    idea_type,
    content: text.slice(0, 200) + '…',
    ready_post: text,
    ready_post_generated_at: now,
    model_used,
  })

  if (error && !error.message.includes('ready_post')) {
    console.error('[ContentIdeas] Insert ready_post error:', error.message)
  }
}
