const MAX_CHARS = 1000

export interface ScrapeResult {
  text: string
  imageUrl: string | null
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`)
    if (!res.ok) return { text: '', imageUrl: null }
    const full = await res.text()
    if (full.length < 100) return { text: '', imageUrl: null }

    // Pull first image URL from full markdown BEFORE truncating
    const imgMatch = full.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/)
    // Fallback: raw Amazon CDN URLs (not wrapped in markdown syntax)
    const amazonMatch = full.match(/https?:\/\/m\.media-amazon\.com\/images\/[A-Za-z0-9\-_\/+.%]+\.(?:jpg|jpeg|png|webp)/i)
    const imageUrl = imgMatch?.[1] ?? amazonMatch?.[0] ?? null

    const h1 = full.indexOf('\n# ')
    const start = h1 > 0 ? h1 : 0

    const text = full.slice(start, start + MAX_CHARS * 4)
      .replace(/[^\x20-\x7E\n]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_CHARS)

    return { text, imageUrl }
  } catch {
    return { text: '', imageUrl: null }
  }
}
