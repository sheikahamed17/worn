const MAX_CHARS = 3000

export async function scrapeUrl(url: string): Promise<string> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`)
    if (!res.ok) return ''
    const text = await res.text()
    if (text.length < 100) return ''

    // Jina markdown: product title is the first # heading; skip nav above it
    const h1 = text.indexOf('\n# ')
    const start = h1 > 0 ? h1 : 0
    return text.slice(start, start + MAX_CHARS)
  } catch {
    return ''
  }
}
