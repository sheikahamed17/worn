import { scrapeUrl } from './scraper'
import { enrichFromText } from './groq'
import { isDemo } from './demo'
import { nameFromLink } from './demoAI'
import type { Item } from '@/types'

/**
 * Why a link gave no item: the shop walls off scrapers, the page had nothing
 * readable, or the AI step failed (groqFailureMessage() then says why).
 */
export type LinkFailure = 'blocked' | 'unreadable' | 'ai'

export type LinkRead =
  | { ok: true; item: Partial<Item> }
  | { ok: false; reason: LinkFailure }

/**
 * A product link to item fields: read the page, have the AI extract the item, and
 * attach the page's photo. Add item and the Advisor both start here, so a link
 * fails the same way in each; they differ only in what they suggest next.
 */
export async function readItemFromLink(url: string): Promise<LinkRead> {
  // The demo reads nothing off the web: it guesses the item from the words in the link.
  if (isDemo()) {
    const item = await enrichFromText(nameFromLink(url))
    return item ? { ok: true, item: { ...item, source_url: url } } : { ok: false, reason: 'unreadable' }
  }
  const { text, imageUrl, blocked } = await scrapeUrl(url)
  if (!text) return { ok: false, reason: blocked ? 'blocked' : 'unreadable' }

  const item = await enrichFromText(text)
  if (!item) return { ok: false, reason: 'ai' }

  // The scraped photo wins: it came off the page, while the AI's image_url was read out of text.
  return { ok: true, item: { ...item, source_url: url, image_url: imageUrl || item.image_url || undefined } }
}
