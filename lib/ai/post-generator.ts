import Groq from 'groq-sdk'
import { GROQ_MODELS } from './groq'

export type Platform = 'linkedin' | 'newsletter' | 'youtube'
export type Tone = 'professional' | 'casual' | 'bold'

export interface GeneratePostInput {
  cluster_title: string
  summary: string
  key_insights: string[]
  articles: Array<{ title: string; url: string; source: string }>
  platform: Platform
  tone: Tone
  niche: string
}

export interface GeneratedPost {
  text: string
  platform: Platform
  tone: Tone
  character_count: number
  model_used: string
}

const PLATFORM_INSTRUCTIONS: Record<Platform, string> = {
  linkedin: `Write a LinkedIn post. Rules:
- Hook in the first line (no "I" opener, no "Excited to share")
- 150–300 words
- 3–5 short paragraphs, blank line between each
- End with 1 thought-provoking question or clear call-to-action
- 3–5 relevant hashtags on the last line
- No markdown bold or headers — plain text only`,

  newsletter: `Write a newsletter section. Rules:
- Start with a punchy subject-line-style headline (all caps, max 8 words)
- 200–400 words
- Use short paragraphs (2–3 sentences each)
- Include a "Why it matters:" sentence
- End with a "What to watch:" forward-looking sentence
- No hashtags`,

  youtube: `Write a YouTube video script outline. Rules:
- TITLE: (compelling, SEO-friendly, max 60 chars)
- HOOK: (first 30 seconds — the problem or surprising fact)
- SECTIONS: 3–5 bullet points with timestamps (e.g. 0:00, 1:30, 3:00)
- CTA: (subscribe/like prompt)
- DESCRIPTION: (100-word SEO description for the video)`,
}

const TONE_MODIFIERS: Record<Tone, string> = {
  professional: 'Tone: authoritative and data-driven. No slang. Cite numbers where available.',
  casual:       'Tone: conversational and approachable. Write like you are texting a smart friend.',
  bold:         'Tone: opinionated and direct. Take a clear stance. Use strong verbs.',
}

export async function generateReadyPost(
  input: GeneratePostInput
): Promise<GeneratedPost> {
  const sourceList = input.articles
    .slice(0, 5)
    .map((a, i) => `${i + 1}. "${a.title}" — ${a.source} (${a.url})`)
    .join('\n')

  const insightList = input.key_insights
    .map((ins, i) => `${i + 1}. ${ins}`)
    .join('\n')

  const prompt = `You are a content strategist helping someone post about a trending story in ${input.niche}.

TREND: ${input.cluster_title}
SUMMARY: ${input.summary}

KEY FACTS:
${insightList}

SOURCE ARTICLES:
${sourceList}

INSTRUCTIONS:
${PLATFORM_INSTRUCTIONS[input.platform]}

${TONE_MODIFIERS[input.tone]}

IMPORTANT:
- Only use facts from the sources above. Do not invent statistics.
- Do not mention "Finix" or that this was AI-generated.
- Output the post text only. No preamble, no explanation.`

  // Use Groq directly — fast, within 10s timeout
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) throw new Error('GROQ_API_KEY is not set')
  const client = new Groq({ apiKey })

  let lastError = ''

  for (const model of GROQ_MODELS) {
    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert content writer. Output only the requested content — no meta-commentary.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 800,
      })

      const text = completion.choices[0]?.message?.content?.trim() ?? ''
      if (!text) throw new Error('Empty response')

      return {
        text,
        platform: input.platform,
        tone: input.tone,
        character_count: text.length,
        model_used: model,
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
  }

  throw new Error(`All models failed generating post: ${lastError}`)
}
