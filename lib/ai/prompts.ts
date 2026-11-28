import type { ClusterInput } from '@/types'

/**
 * Builds the prompt sent to the LLM for cluster summarization.
 * Returns a structured JSON request string.
 *
 * Rules:
 * - Never invent facts not present in the articles.
 * - Preserve original meaning; do not editorialize.
 * - Output must be valid JSON matching ClusterOutput schema.
 */
export function buildClusterPrompt(input: ClusterInput): string {
  const articleList = input.articles
    .map(
      (a, i) =>
        `${i + 1}. Title: "${a.title}" | Source: ${a.source} | Published: ${a.published_at}${
          a.summary ? ` | Excerpt: ${a.summary.slice(0, 200)}` : ''
        }`
    )
    .join('\n')

  return `You are a trend analyst for the "${input.niche}" niche. Analyze the following articles that cover a related story or trend.

ARTICLES:
${articleList}

Respond with ONLY valid JSON in this exact shape — no markdown, no explanation:
{
  "cluster_title": "<concise headline for this trend, max 10 words>",
  "summary": "<3-5 sentence neutral summary of the trend, grounded only in the articles above>",
  "key_insights": [
    "<insight 1 — specific, factual, one sentence>",
    "<insight 2 — specific, factual, one sentence>",
    "<insight 3 — specific, factual, one sentence>"
  ],
  "content_ideas": {
    "linkedin": "<one LinkedIn post angle for a professional audience, 2-3 sentences>",
    "newsletter": "<one newsletter section angle, 2-3 sentences describing what the section would cover>",
    "youtube": "<one YouTube video concept title and 1-sentence description>"
  }
}

Constraints:
- Do not invent statistics, quotes, or facts not in the articles.
- Do not add opinions or predictions beyond what the articles state.
- Keep language plain and direct.`
}
