import { ClusterOutputSchema } from '@/lib/ai/schemas'

describe('ClusterOutputSchema', () => {
  const valid = {
    cluster_title: 'GPT-5 Launches with Multimodal Capabilities',
    summary: 'OpenAI released GPT-5 with significant improvements in reasoning and multimodal understanding.',
    key_insights: [
      'GPT-5 scores 90% on MMLU benchmark',
      'Supports image, audio, and video inputs natively',
      'Available via API starting at $0.01 per 1K tokens',
    ],
    content_ideas: {
      linkedin: 'GPT-5 is live — here is what it means for your workflow.',
      newsletter: 'This week we cover the GPT-5 release and its impact on AI tooling.',
      youtube: 'GPT-5 Deep Dive: Testing Every New Feature',
    },
  }

  it('validates a correct response', () => {
    const result = ClusterOutputSchema.safeParse(valid)
    expect(result.success).toBe(true)
  })

  it('rejects missing cluster_title', () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { cluster_title, ...rest } = valid
    expect(ClusterOutputSchema.safeParse(rest).success).toBe(false)
  })

  it('rejects empty summary', () => {
    expect(ClusterOutputSchema.safeParse({ ...valid, summary: '' }).success).toBe(false)
  })

  it('rejects empty key_insights array', () => {
    expect(ClusterOutputSchema.safeParse({ ...valid, key_insights: [] }).success).toBe(false)
  })

  it('rejects missing linkedin idea', () => {
    const bad = { ...valid, content_ideas: { ...valid.content_ideas, linkedin: '' } }
    expect(ClusterOutputSchema.safeParse(bad).success).toBe(false)
  })

  it('rejects extra fields gracefully (strips them)', () => {
    const withExtra = { ...valid, hallucinated_field: 'should be stripped' }
    const result = ClusterOutputSchema.safeParse(withExtra)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(Object.prototype.hasOwnProperty.call(result.data, 'hallucinated_field')).toBe(false)
    }
  })
})
