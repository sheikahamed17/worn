/**
 * An item with no photo is shown as a block of its own colour. Items store colour as
 * words the AI or the owner typed ("olive", "off-white", "light blue"), so this maps a
 * word to one of the swatch tokens in tailwind.config.ts.
 *
 * The class names are written out in full because Tailwind only ships classes it can
 * find as whole strings in the source.
 */
const SWATCHES: Array<{ words: string[]; className: string }> = [
  { words: ['off-white', 'off white', 'ivory', 'ecru'], className: 'bg-swatch-cream text-ink' },
  // Before "slate" and "grey" claim them: a slate blue is blue, a dark grey is charcoal.
  { words: ['slate blue', 'steel blue', 'dusty blue'], className: 'bg-swatch-blue text-paper' },
  { words: ['dark grey', 'dark gray', 'anthracite'], className: 'bg-swatch-charcoal text-paper' },
  { words: ['charcoal', 'graphite', 'slate'], className: 'bg-swatch-charcoal text-paper' },
  { words: ['navy', 'midnight'], className: 'bg-swatch-navy text-paper' },
  { words: ['light blue', 'sky', 'powder', 'baby blue'], className: 'bg-swatch-sky text-ink' },
  { words: ['maroon', 'burgundy', 'wine', 'oxblood'], className: 'bg-swatch-maroon text-paper' },
  { words: ['mustard', 'ochre'], className: 'bg-swatch-mustard text-ink' },
  { words: ['olive', 'army', 'military'], className: 'bg-swatch-olive text-paper' },
  { words: ['khaki', 'camel', 'sand'], className: 'bg-swatch-khaki text-ink' },
  { words: ['beige', 'tan', 'taupe', 'stone', 'nude'], className: 'bg-swatch-beige text-ink' },
  { words: ['cream'], className: 'bg-swatch-cream text-ink' },
  { words: ['lavender', 'lilac', 'mauve'], className: 'bg-swatch-lavender text-ink' },
  { words: ['mint', 'sage', 'pistachio'], className: 'bg-swatch-mint text-ink' },
  { words: ['teal', 'turquoise', 'aqua'], className: 'bg-swatch-teal text-paper' },
  { words: ['coral', 'peach', 'salmon'], className: 'bg-swatch-coral text-ink' },
  { words: ['brown', 'chocolate', 'coffee', 'rust'], className: 'bg-swatch-brown text-paper' },
  { words: ['black'], className: 'bg-swatch-black text-paper' },
  { words: ['white'], className: 'bg-swatch-white text-ink' },
  { words: ['grey', 'gray', 'silver'], className: 'bg-swatch-grey text-ink' },
  { words: ['denim', 'indigo', 'blue'], className: 'bg-swatch-blue text-paper' },
  { words: ['green'], className: 'bg-swatch-green text-paper' },
  { words: ['yellow', 'gold'], className: 'bg-swatch-yellow text-ink' },
  { words: ['orange'], className: 'bg-swatch-orange text-ink' },
  { words: ['red', 'crimson', 'scarlet'], className: 'bg-swatch-red text-paper' },
  { words: ['pink', 'rose', 'magenta'], className: 'bg-swatch-pink text-ink' },
  { words: ['purple', 'violet', 'plum'], className: 'bg-swatch-purple text-paper' },
]

const UNKNOWN = 'bg-tint text-ink'

/** Background and text classes for an item's first recognisable colour word; neutral when none is. */
export function swatchClass(colors: string[] | null | undefined): string {
  for (const raw of colors ?? []) {
    const color = raw.toLowerCase()
    // More specific words come first in the list, so "light blue" wins over "blue".
    const match = SWATCHES.find((s) => s.words.some((w) => color.includes(w)))
    if (match) return match.className
  }
  return UNKNOWN
}
