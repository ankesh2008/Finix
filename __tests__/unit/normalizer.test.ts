import { cleanContent, normalizeDate, sanitizeUrl, isValidRawArticle } from '@/lib/ingestion/normalizer'

describe('cleanContent', () => {
  it('strips HTML tags', () => {
    expect(cleanContent('<p>Hello <b>world</b></p>')).toBe('Hello world')
  })

  it('removes script tags and their content', () => {
    const html = '<p>Content</p><script>alert("xss")</script>'
    expect(cleanContent(html)).not.toContain('alert')
    expect(cleanContent(html)).toContain('Content')
  })

  it('collapses whitespace', () => {
    expect(cleanContent('<p>Hello   \n   world</p>')).toBe('Hello world')
  })

  it('truncates to 2000 characters', () => {
    const long = '<p>' + 'a'.repeat(3000) + '</p>'
    expect(cleanContent(long).length).toBeLessThanOrEqual(2000)
  })

  it('returns empty string for empty input', () => {
    expect(cleanContent('')).toBe('')
  })
})

describe('normalizeDate', () => {
  it('converts a valid date string to ISO 8601', () => {
    const result = normalizeDate('Mon, 01 Jan 2024 00:00:00 GMT')
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('returns a valid ISO string for null input', () => {
    const result = normalizeDate(null)
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('returns a valid ISO string for undefined input', () => {
    const result = normalizeDate(undefined)
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('returns a valid ISO string for an invalid date string', () => {
    const result = normalizeDate('not-a-date')
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })
})

describe('sanitizeUrl', () => {
  it('passes valid HTTPS URLs', () => {
    expect(sanitizeUrl('https://example.com/article')).toBe('https://example.com/article')
  })

  it('passes valid HTTP URLs', () => {
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com/')
  })

  it('rejects javascript: URLs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull()
  })

  it('rejects null input', () => {
    expect(sanitizeUrl(null)).toBeNull()
  })

  it('rejects malformed URLs', () => {
    expect(sanitizeUrl('not a url at all')).toBeNull()
  })
})

describe('isValidRawArticle', () => {
  const valid = {
    url: 'https://example.com',
    title: 'Test Article',
    published_at: '2024-01-01T00:00:00.000Z',
    raw_content: 'Some content',
    feed_source_id: 1,
    niche_id: 1,
  }

  it('returns true for a valid article', () => {
    expect(isValidRawArticle(valid)).toBe(true)
  })

  it('returns false when url is missing', () => {
    expect(isValidRawArticle({ ...valid, url: '' })).toBe(false)
  })

  it('returns false when title is missing', () => {
    expect(isValidRawArticle({ ...valid, title: '' })).toBe(false)
  })

  it('returns false when feed_source_id is missing', () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { feed_source_id, ...rest } = valid
    expect(isValidRawArticle(rest)).toBe(false)
  })

  it('returns false when niche_id is missing', () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { niche_id, ...rest } = valid
    expect(isValidRawArticle(rest)).toBe(false)
  })
})
