import { NextRequest } from 'next/server'
import { verifyCronSecret } from '@/lib/cron-guard'
import { buildClusterPrompt } from '@/lib/ai/prompts'

describe('verifyCronSecret', () => {
  const origSecret = process.env.CRON_SECRET

  afterEach(() => {
    if (origSecret === undefined) {
      delete process.env.CRON_SECRET
    } else {
      process.env.CRON_SECRET = origSecret
    }
  })

  it('returns 500 when CRON_SECRET is not configured', () => {
    delete process.env.CRON_SECRET
    const req = new NextRequest('http://localhost/api/cron/ingest')
    const res = verifyCronSecret(req)
    expect(res?.status).toBe(500)
  })

  it('returns 401 when authorization header is missing or invalid', () => {
    process.env.CRON_SECRET = 'test-secret-123'
    const req = new NextRequest('http://localhost/api/cron/ingest', {
      headers: { authorization: 'Bearer wrong-secret' },
    })
    const res = verifyCronSecret(req)
    expect(res?.status).toBe(401)
  })

  it('returns null when authorization header matches CRON_SECRET', () => {
    process.env.CRON_SECRET = 'test-secret-123'
    const req = new NextRequest('http://localhost/api/cron/ingest', {
      headers: { authorization: 'Bearer test-secret-123' },
    })
    expect(verifyCronSecret(req)).toBeNull()
  })
})

describe('buildClusterPrompt', () => {
  it('formats niche, article metadata, and JSON output instructions', () => {
    const prompt = buildClusterPrompt({
      niche: 'Artificial Intelligence',
      articles: [
        {
          title: 'Model Release Notes',
          source: 'TechCrunch AI',
          published_at: '2026-11-30T10:00:00.000Z',
          summary: 'A concise excerpt about the release.',
        },
      ],
    })

    expect(prompt).toContain('Artificial Intelligence')
    expect(prompt).toContain('Model Release Notes')
    expect(prompt).toContain('TechCrunch AI')
    expect(prompt).toContain('A concise excerpt about the release.')
    expect(prompt).toContain('"cluster_title"')
    expect(prompt).toContain('"content_ideas"')
  })
})
