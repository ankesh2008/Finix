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

import { embedWithGemini, summarizeClusterWithGemini } from './gemini'
import { summarizeClusterWithGroqMeta } from './groq'
import type { ClusterInput, ClusterOutput } from '@/types'

export interface SummarizeOptions {
  /** Force a specific provider instead of the default routing */
  forceProvider?: 'gemini' | 'groq'
}

export interface SummarizeResult {
  output: ClusterOutput
  model_used: string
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
 * Summarize a cluster of articles and return both validated output and model name.
 * Uses Gemini by default; falls back to Groq on 429 or any error.
 */
export async function summarizeClusterWithMeta(
  input: ClusterInput,
  options: SummarizeOptions = {}
): Promise<SummarizeResult> {
  if (options.forceProvider === 'groq') {
    return summarizeClusterWithGroqMeta(input)
  }

  if (options.forceProvider === 'gemini') {
    const output = await summarizeClusterWithGemini(input)
    return { output, model_used: 'gemini-2.0-flash-lite' }
  }

  // Default: Gemini with Groq fallback
  try {
    const output = await summarizeClusterWithGemini(input)
    return { output, model_used: 'gemini-2.0-flash-lite' }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn(`[AI] Gemini failed, falling back to Groq. Reason: ${message}`)
    return summarizeClusterWithGroqMeta(input)
  }
}

/**
 * Summarize a cluster of articles and generate content ideas.
 * Uses Gemini by default; falls back to Groq on 429 or any error.
 */
export async function summarizeCluster(
  input: ClusterInput,
  options: SummarizeOptions = {}
): Promise<ClusterOutput> {
  const { output } = await summarizeClusterWithMeta(input, options)
  return output
}
