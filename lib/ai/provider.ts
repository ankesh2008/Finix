/**
 * Unified AI provider wrapper.
 *
 * Call sites import ONLY from this file — never from gemini.ts or groq.ts directly.
 *
 * Routing logic:
 *   embed()            → always Gemini (no Groq embedding support)
 *   summarizeCluster() → Gemini (batch cron) with automatic Groq fallback on 429/error
 *
 * To force a specific backend (e.g. for on-demand /api/regenerate):
 *   summarizeCluster(input, { forceProvider: 'groq' })
 */

import { embedWithGemini } from './gemini'
import { summarizeClusterWithGemini } from './gemini'
import { summarizeClusterWithGroq } from './groq'
import type { ClusterInput, ClusterOutput } from '@/types'

export interface SummarizeOptions {
  /** Force a specific provider instead of the default routing */
  forceProvider?: 'gemini' | 'groq'
}

/**
 * Generate embeddings for an array of texts.
 * Returns one 1536-dimensional float array per input.
 */
export async function embed(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return []
  return embedWithGemini(texts)
}

/**
 * Summarize a cluster of articles and generate content ideas.
 * Uses Gemini by default; falls back to Groq on 429 or any error.
 */
export async function summarizeCluster(
  input: ClusterInput,
  options: SummarizeOptions = {}
): Promise<ClusterOutput> {
  if (options.forceProvider === 'groq') {
    return summarizeClusterWithGroq(input)
  }

  if (options.forceProvider === 'gemini') {
    return summarizeClusterWithGemini(input)
  }

  // Default: Gemini with Groq fallback
  try {
    return await summarizeClusterWithGemini(input)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn(`[AI] Gemini failed, falling back to Groq. Reason: ${message}`)
    return summarizeClusterWithGroq(input)
  }
}
