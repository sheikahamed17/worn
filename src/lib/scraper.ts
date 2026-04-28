const MAX_CHARS = 1000

export interface ScrapeResult {
  text: string
  imageUrl: string | null
}

// URL patterns that indicate thumbnails/logos rather than product images
const SKIP_IMG = /logo|icon|favicon|sprite|banner|badge|star|rating|arrow|button|pixel|blank|spacer|transparent|checkout|cart|nav/i

function extractText(full: string): string {
  const h1 = full.indexOf('\n# ')
  const start = h1 > 0 ? h1 : 0
  return full
    .slice(start, start + MAX_CHARS * 4)
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CHARS)
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  try {
    // Fire both in parallel — Jina for text + image list, microlink for og:image
    const [jinaRes, mlRes] = await Promise.allSettled([
      fetch(`https://r.jina.ai/${url}`, {
        headers: { Accept: 'application/json' },
      }),
      fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`),
    ])

    // ── Text + Jina images ──────────────────────────────────────────────────
    let text = ''
    let jinaImageUrl: string | null = null

    if (jinaRes.status === 'fulfilled' && jinaRes.value.ok) {
      const ct = jinaRes.value.headers.get('content-type') ?? ''

      if (ct.includes('json')) {
        const json = await jinaRes.value.json()
        const content: string = json?.data?.content ?? json?.data?.text ?? ''
        text = extractText(content)

        // images is an object { "https://...": { alt: "..." } }
        const imgs: Record<string, unknown> = json?.data?.images ?? {}
        const candidates = Object.keys(imgs).filter(
          (u) => u.startsWith('http') && !SKIP_IMG.test(u)
        )
        jinaImageUrl = candidates[0] ?? null
      } else {
        // Jina returned plain text/markdown (fallback)
        const full = await jinaRes.value.text()
        if (full.length >= 100) {
          text = extractText(full)
          const mdImg = full.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/)
          const rawImg = full.match(
            /https?:\/\/m\.media-amazon\.com\/images\/[A-Za-z0-9\-_/+.%]+\.(?:jpg|jpeg|png|webp)/i
          )
          jinaImageUrl = mdImg?.[1] ?? rawImg?.[0] ?? null
        }
      }
    }

    // ── Microlink og:image ──────────────────────────────────────────────────
    let mlImageUrl: string | null = null

    if (mlRes.status === 'fulfilled' && mlRes.value.ok) {
      const ml = await mlRes.value.json()
      const img = ml?.data?.image
      // Require a real product-sized image (>200px on each side)
      if (img?.url && (img.width ?? 0) > 200 && (img.height ?? 0) > 200) {
        mlImageUrl = img.url
      }
    }

    // Prefer microlink's og:image; fall back to Jina's extracted image
    const imageUrl = mlImageUrl ?? jinaImageUrl

    return { text, imageUrl }
  } catch {
    return { text: '', imageUrl: null }
  }
}
