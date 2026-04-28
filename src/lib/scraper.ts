const MAX_CHARS = 1000

export async function scrapeUrl(url: string): Promise<string> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`)
    if (!res.ok) return ''
    const text = await res.text()
    if (text.length < 100) return ''

    const h1 = text.indexOf('\n# ')
    const start = h1 > 0 ? h1 : 0

    // Strip non-ASCII: Hindi/CJK chars tokenize at 2-3 tokens each and inflate context usage
    return text.slice(start, start + MAX_CHARS * 4)
      .replace(/[^\x20-\x7E\n]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_CHARS)
  } catch {
    return ''
  }
}
