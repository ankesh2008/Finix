import { GoogleGenerativeAI } from '@google/generative-ai'
import { buildClusterPrompt } from './prompts'
import { ClusterOutputSchema } from './schemas'
import type { ClusterInput, ClusterOutput } from '@/types'

const getClient = () => {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set')
  return new GoogleGenerativeAI(apiKey)
}

/**
 * Generate embeddings using gemini-embedding-001.
 * Returns one 1536-dimensional vector per input text.
 * Batches up to 100 texts per call.
 */
export async function embedWithGemini(texts: string[]): Promise<number[][]> {
  const client = getClient()
  const model = client.getGenerativeModel({ model: 'gemini-embedding-001' })

  const results: number[][] = []

  // Process in batches of 20 to stay within rate limits
  const BATCH_SIZE = 20
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE)

    const batchResults = await Promise.all(
      batch.map(async (text) => {
        const result = await model.embedContent({
          content: { parts: [{ text }], role: 'user' },
          // @ts-expect-error — outputDimensionality is supported but not yet in types
          outputDimensionality: 1536,
        })
        return result.embedding.values
      })
    )

    results.push(...batchResults)

    // Respect rate limits between batches
    if (i + BATCH_SIZE < texts.length) {
      await new Promise((r) => setTimeout(r, 500))
    }
  }

  return results
}

/**
 * Summarize a cluster using Gemini Flash-Lite.
 * Single structured JSON call — title, summary, insights, and content ideas.
 * Throws on 429 so the provider wrapper can fall back to Groq.
 */
export async function summarizeClusterWithGemini(
  input: ClusterInput
): Promise<ClusterOutput> {
  const client = getClient()
  const model = client.getGenerativeModel({ model: 'gemini-2.0-flash-lite' })

  const prompt = buildClusterPrompt(input)

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()

  // Strip markdown code fences if present
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()

  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    throw new Error(`Gemini returned non-JSON response: ${cleaned.slice(0, 200)}`)
  }

  const validated = ClusterOutputSchema.safeParse(parsed)
  if (!validated.success) {
    throw new Error(
      `Gemini response failed schema validation: ${validated.error.message}`
    )
  }

  return validated.data
}
