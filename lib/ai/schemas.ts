import { z } from 'zod'

/**
 * Zod schema for LLM cluster output.
 * All writes to the DB are validated against this before execution.
 */
export const ClusterOutputSchema = z.object({
  cluster_title: z.string().min(1).max(200),
  summary: z.string().min(10).max(2000),
  key_insights: z
    .array(z.string().min(1).max(500))
    .min(1)
    .max(10),
  content_ideas: z.object({
    linkedin:   z.string().min(1).max(1000),
    newsletter: z.string().min(1).max(1000),
    youtube:    z.string().min(1).max(1000),
  }),
})

export type ValidatedClusterOutput = z.infer<typeof ClusterOutputSchema>
