import Groq from 'groq-sdk'
import { buildClusterPrompt } from './prompts'
import { ClusterOutputSchema } from './schemas'
import type { ClusterInput, ClusterOutput } from '@/types'

const getClient = () => {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) throw new Error('GROQ_API_KEY is not set')
  return new Groq({ apiKey })
}

// Active Groq text models in preference order
export const GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
]

export interface GroqSummarizeResult {
  output: ClusterOutput
  model_used: string
}

/**
 * Summarize a cluster using Groq (on-demand / fallback) and return model metadata.
 * Sub-second latency — safe within Vercel Hobby 10s timeout.
 * Tries model preference list in order on failure.
 */
export async function summarizeClusterWithGroqMeta(
  input: ClusterInput
): Promise<GroqSummarizeResult> {
  const client = getClient()
  const prompt = buildClusterPrompt(input)

  let lastError: Error | null = null

  for (const model of GROQ_MODELS) {
    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are a trend analyst. Respond only with valid JSON — no markdown, no explanation.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 1024,
      })

      const text = completion.choices[0]?.message?.content?.trim() ?? ''
      const cleaned = text
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/, '')
        .trim()

      const jsonMatch = cleaned.match(/\{[\s\S]*\}/)
      const candidate = jsonMatch ? jsonMatch[0] : cleaned

      let parsed: unknown
      try {
        parsed = JSON.parse(candidate)
      } catch {
        throw new Error(`Groq (${model}) returned non-JSON: ${cleaned.slice(0, 200)}`)
      }

      const validated = ClusterOutputSchema.safeParse(parsed)
      if (!validated.success) {
        throw new Error(
          `Groq (${model}) response failed schema validation: ${validated.error.message}`
        )
      }

      return { output: validated.data, model_used: model }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      // Try next model
    }
  }

  throw new Error(`All Groq models failed. Last error: ${lastError?.message}`)
}

/**
 * Summarize a cluster using Groq (returns ClusterOutput only).
 */
export async function summarizeClusterWithGroq(
  input: ClusterInput
): Promise<ClusterOutput> {
  const { output } = await summarizeClusterWithGroqMeta(input)
  return output
}
