# Design System — Worn

## Identity
- App name: **Worn**
- Tagline: *Your wardrobe, remembered.*
- Aesthetic: Refined editorial dark — luxury fashion magazine meets calm productivity.
  Dark surfaces, warm cream typography, warm gold accents.

## Palette (Tailwind config keys → hex)

```
bg:           #0D0D0D   /* page background */
surface:      #161616   /* cards, bottom sheets */
surface2:     #1E1E1E   /* elevated, inputs, segmented controls */
border:       #2A2A2A   /* all dividers and card borders */
text1:        #F0EBE0   /* primary — warm cream, NOT white */
text2:        #7A7570   /* muted — warm gray */
accent:       #C9A96E   /* gold — CTAs, active states, highlights */
accent-bg:    #C9A96E1A /* gold tint background */
accent-border:#C9A96E33 /* gold tint border */
danger:       #E05C5C   /* needs wash state */
danger-bg:    #E05C5C1A
danger-border:#E05C5C33
success:      #4CAF82   /* clean state */
success-bg:   #4CAF821A
success-border:#4CAF8233
warning:      #E8A030   /* worn state */
warning-bg:   #E8A0301A
warning-border:#E8A03033
```

## Typography

Fonts (import via Google Fonts in index.css):
```css
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400&family=DM+Sans:wght@400;500&display=swap');
```

Rules:
- `font-display` = Cormorant Garamond — item names, screen headings, outfit names, stats values
- `font-body` = DM Sans — all UI labels, metadata, body copy, buttons
- Headings: Cormorant weight-300, NOT weight-400 (lighter = more elegant)
- Uppercase labels: DM Sans weight-500, text-[11px], tracking-[0.08em]
- Body / metadata: DM Sans weight-400, text-[13px] or text-[14px]
- Never use system fonts. Always specify font-display or font-body.

Tailwind config additions:
```js
fontFamily: {
  display: ['Cormorant Garamond', 'serif'],
  body: ['DM Sans', 'sans-serif'],
}
```

## Spacing & Layout
- Mobile base: 390px
- Horizontal gutter: px-5 (20px)
- Card border-radius: rounded-2xl (16px)
- Bottom sheet corner: rounded-t-3xl (24px)
- Bottom nav height: 72px (pb-[72px] on all screen content)
- FAB position: bottom-[88px] right-5

## Component Specs

### Item Card
```
bg-surface border border-border rounded-2xl overflow-hidden
image: aspect-[4/3] object-cover w-full
content padding: p-3
```

### Wash State Badge
```
Clean:       bg-success-bg text-success border border-success-border
Worn:        bg-warning-bg text-warning border border-warning-border
Needs wash:  bg-danger-bg  text-danger  border border-danger-border
All:         font-body font-medium text-[11px] px-2.5 py-0.5 rounded-full
```

### Input Field
```
bg-surface2 border border-border rounded-xl px-4 py-3.5
text-text1 font-body text-sm
placeholder:text-border
focus:border-accent focus:outline-none transition-colors
```

### Primary Button (gold)
```
bg-accent text-bg font-body font-medium text-[15px]
rounded-xl h-[52px] w-full
active:scale-[0.97] transition-transform
```

### Ghost Button
```
bg-transparent border border-border text-text1 font-body font-medium text-[15px]
rounded-xl h-[52px] w-full
active:scale-[0.97] transition-transform
```

### Tag Pill
```
bg-surface2 border border-border text-text2 font-body font-medium text-xs
px-3 py-1 rounded-full
Active state: border-accent text-accent
```

### AI Reasoning Text Block
```
font-body italic text-[13px] text-text2
border-l-2 border-accent/25 pl-3 my-2
```

### Bottom Nav Bar
```
fixed bottom-0 left-0 right-0 h-[72px]
bg-bg border-t border-border
flex items-center justify-around px-2
Tab active:  text-accent
Tab inactive: text-text2
Label: font-body font-medium text-[10px] tracking-wide
```

### Bottom Sheet
```
bg-surface rounded-t-3xl pt-3 px-5 pb-8
Handle: w-9 h-1 bg-border rounded-full mx-auto mb-4
```

### Score Bar (Advisor screen)
```
Track: h-1.5 bg-border rounded-full w-full
Fill:  h-1.5 rounded-full transition-all duration-700
  success fill: bg-success
  accent fill:  bg-accent
  danger fill:  bg-danger
```

### Segmented Control (Wash state)
```
Container: bg-surface2 rounded-xl p-1 flex gap-1
Segment:   flex-1 h-10 rounded-lg font-body font-medium text-[13px]
Active:    bg-accent/10 text-accent border border-accent/30
Inactive:  text-text2
```

### FAB
```
w-[52px] h-[52px] rounded-full bg-accent
flex items-center justify-center
text-bg text-2xl font-medium
shadow-[0_4px_20px_#C9A96E40]
```

## Motion (Framer Motion)

Page transitions: fade + slide up (y: 16 → 0, opacity: 0 → 1, duration 0.25)
Card stagger: staggerChildren 0.06s, each card: same fade-slide
Bottom sheet: spring { stiffness: 400, damping: 40 }
State badge change: layoutId for smooth swap
Button press: whileTap scale 0.97

## Unsplash Image Strategy
Use these search terms for realistic clothing images:
- Tops: `photo-1521572163474-6864f9cf17ab` (white shirt)
- Bottoms: `photo-1542272604-787c3835535d` (chinos)
- Sneakers: `photo-1542291026-7eec264c27ff` (white sneaker)
- Flat-lay outfits: `photo-1558618666-fcd25c85cd64`
Format: `https://images.unsplash.com/{photo-id}?w=400&q=80&fit=crop`
