export async function scrapeUrl(url: string): Promise<string> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`)
    if (!res.ok) return ''
    return res.text()
  } catch {
    return ''
  }
}
