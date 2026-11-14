import { apiFetch } from './api'

const MAX_CHARS = 6000

// Amazon renders product images via JS — static scrapers only get UI sprites
const AMAZON_HOST = /amazon\.(com|in|co\.uk|de|fr|ca|com\.au|co\.jp)/i
// Amazon product image CDN path — distinct from sprite/icon paths
const AMAZON_PRODUCT_IMG = /m\.media-amazon\.com\/images\/I\//i
// Sites that use Akamai/bot-protection — microlink returns 400, so skip it
const SKIP_MICROLINK = /amazon\.(com|in|co\.uk|de|fr|ca|com\.au|co\.jp)|ajio\.com|myntra\.com|flipkart\.com/i
// Akamai/bot-protection page signatures — means Jina got blocked
const BLOCKED_CONTENT = /403 Forbidden|You don't have permission to access|access denied|enable JavaScript and cookies|unusual traffic|I'm not a robot|captcha/i
// Shops whose product pages never reach us, so an empty read there means a wall, not a bad link
const WALLED_SHOPS = /ajio\.com|myntra\.com|flipkart\.com/i

export interface ScrapeResult {
  text: string
  imageUrl: string | null
  /** No text because the shop walls off scrapers; a photo of the product is the way in. */
  blocked: boolean
}

// URL patterns that indicate thumbnails/logos rather than product images
const SKIP_IMG = /logo|icon|favicon|sprite|banner|badge|star|rating|arrow|button|pixel|blank|spacer|transparent|checkout|cart|nav/i

// Section headings used by Amazon, Flipkart, AJIO, Myntra etc. for structured style attributes
const STYLE_SECTION = /\n#{1,3} ?(style|product details?|specifications?|technical details?|item details?|product information|more information|style details?|additional information)/i

function extractText(full: string, titlePrefix = ''): string {
  const clean = (s: string) =>
    s.replace(/[^\x20-\x7E\n]/g, ' ').replace(/[ \t]+/g, ' ').trim()

  const h1 = full.indexOf('\n# ')
  const styleMatch = STYLE_SECTION.exec(full)
  const start = h1 > 0 ? h1 : 0
  const prefix = titlePrefix ? clean(titlePrefix) + '\n' : ''

  if (styleMatch && styleMatch.index > start + 800) {
    // Style/spec section is deeper in the page — extract intro + that section separately
    // so both product description AND structured attributes reach Groq
    const intro = clean(full.slice(start, start + 2000))
    const styleSection = clean(full.slice(styleMatch.index, styleMatch.index + 4500))
    return (prefix + intro + '\n\n' + styleSection).slice(0, MAX_CHARS)
  }

  return (prefix + clean(full.slice(start, start + MAX_CHARS * 2))).slice(0, MAX_CHARS)
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  try {
    const isAmazon = AMAZON_HOST.test(url)
    const skipMl = SKIP_MICROLINK.test(url)

    // Always through our Worker (server-side fetch + browser engine + optional Jina proxy key).
    // `npm run dev` runs the same Worker locally, so dev and prod take one path.
    const jinaFetch = apiFetch(`/api/scrape?url=${encodeURIComponent(url)}`)

    // Fire both in parallel — Jina for text + image list, microlink for og:image
    // Skip microlink for known bot-protected sites (returns 400/403 causing console errors)
    const [jinaRes, mlRes] = await Promise.allSettled([
      jinaFetch,
      skipMl ? Promise.reject('skip') : fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`),
    ])

    // ── Text + Jina images ──────────────────────────────────────────────────
    let text = ''
    let walled = false
    let jinaImageUrl: string | null = null

    if (jinaRes.status === 'fulfilled' && jinaRes.value.ok) {
      const ct = jinaRes.value.headers.get('content-type') ?? ''

      if (ct.includes('json')) {
        const json = await jinaRes.value.json()
        const title: string = json?.data?.title ?? ''
        const content: string = json?.data?.content ?? json?.data?.text ?? ''
        // Detect bot-protection pages (Akamai 403) — leave text empty and say so, for a specific error
        if (BLOCKED_CONTENT.test(content.slice(0, 500))) {
          walled = true
        } else if (content) {
          text = extractText(content, title)
        }

        // Jina's images summary, when present, maps alt text to URL (older responses
        // keyed by URL). Without it the content's own markdown images are the list;
        // in page order, so a product page's main photo comes first.
        const imgs: Record<string, unknown> = json?.data?.images ?? {}
        const inContent = [...content.matchAll(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g)].map((m) => m[1])
        const candidates = [...Object.keys(imgs), ...Object.values(imgs), ...inContent].filter(
          (u): u is string => typeof u === 'string' && u.startsWith('http') && !SKIP_IMG.test(u)
        )
        // For Amazon, require the /images/I/ CDN path (product photos); others take first candidate
        jinaImageUrl = isAmazon
          ? (candidates.find((u) => AMAZON_PRODUCT_IMG.test(u)) ?? null)
          : (candidates[0] ?? null)
      } else {
        // Jina returned plain text/markdown (fallback)
        const full = await jinaRes.value.text()
        if (BLOCKED_CONTENT.test(full.slice(0, 500))) {
          walled = true
        } else if (full.length >= 100) {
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
    // For Amazon, mlImageUrl is always null (microlink skipped), so jinaImageUrl is used
    const imageUrl = mlImageUrl ?? jinaImageUrl

    return { text, imageUrl, blocked: !text && (walled || WALLED_SHOPS.test(url)) }
  } catch {
    return { text: '', imageUrl: null, blocked: false }
  }
}
