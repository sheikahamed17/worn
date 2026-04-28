const CHUNK = 20000
const MAX_EXTRACT = 3000

export async function scrapeUrl(url: string): Promise<string> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { 'X-Return-Format': 'text' },
    })
    if (!res.ok) return ''
    const text = await res.text()

    // Jina pages start with nav/header junk; find first heading or meaningful line
    const firstHeading = text.indexOf('\n# ')
    const start = firstHeading > 0 && firstHeading < CHUNK ? firstHeading : 0
    return text.slice(start, start + MAX_EXTRACT)
  } catch {
    return ''
  }
}
