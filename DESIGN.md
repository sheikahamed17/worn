---
name: Worn
description: Your wardrobe, remembered.
colors:
  paper: "#FBFBF9"
  ink: "#111111"
  ink2: "#555555"
  tint: "#E9E9E6"
  red: "#B3122A"
typography:
  display:
    fontFamily: "Bodoni Moda, Didot, serif"
    fontSize: "56px"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bodoni Moda, Didot, serif"
    fontSize: "46px"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bodoni Moda, Didot, serif"
    fontSize: "30px"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Archivo Narrow, Arial Narrow, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Archivo Narrow, Arial Narrow, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    letterSpacing: "0.04em"
rounded:
  none: "0px"
spacing:
  tight: "6px"
  sm: "8px"
  md: "12px"
  gutter: "20px"
  section: "28px"
  nav-clearance: "96px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "52px"
  button-solid:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    height: "52px"
  button-destructive:
    backgroundColor: "{colors.red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    height: "52px"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "48px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "44px"
  tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    height: "44px"
  stitch-band:
    backgroundColor: "{colors.red}"
    height: "30px"
  bottom-nav:
    backgroundColor: "{colors.paper}"
    height: "68px"
  bottom-sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "20px 20px 32px"
---

# Design System: Worn

## Overview

**Creative North Star: "The Label Lookbook"**

Worn looks like two things from the world of clothes, joined. The first is the care label sewn into a garment: black print on white, ruled rows, small capitals, laundry symbols, a line of stitching. The second is a lookbook page: one large photograph and one large serif name. The label does the work; the lookbook shows the clothes.

The owner opens Worn half-dressed in the morning and in a shop's checkout queue, in daylight, one-handed. So the page is white, the print is black, and the photographs are the only colour. Nothing is boxed in a card. Groups are separated by ruled lines and space, the way a label separates fibre content from washing instructions.

**Key Characteristics:**
- Light only: label-white page, black print, no surfaces stacked on surfaces.
- Photographs and colour swatches carry all the colour. The interface adds one red.
- A large didone serif names things; a condensed sans does everything else.
- Square corners everywhere. Rules and space group content; boxes are for controls.
- Laundry symbols are the icon set for wash state.
- Mobile-first at 390px with a 20px gutter.

## Colors

### Neutral
- **Label White** (paper): the page, sheets, the nav.
- **Print Black** (ink): text, rules, borders, the solid button, the active tab.
- **Faded Print** (ink2): field names, metadata, inactive tabs, placeholders. 7:1 on Label White; never fade it further with opacity.
- **Lining** (tint): what shows behind a photo while it loads, skeletons, the empty part of a score bar, and the pressed state of an outline button.

### Accent
- **Stitch Red** (red): the stitched band under a lead photo, the Add button in the nav, *Needs wash*, the weak end of an Advisor score, and destructive buttons. It also colours the text caret and a focused field's rule.

### Swatches
An item with no photo is shown as a block of its own colour. `src/lib/swatch.ts` maps the item's colour words ("olive", "off-white") to one of the `swatch-*` tokens in `tailwind.config.ts`, and to Lining when it doesn't know the word. Swatches are content, like photographs; they are never used for interface.

### Named Rules
**The One Red Rule.** Stitch Red means *act here to add*, *this needs washing*, or *this destroys something*. It is never a heading colour, a background wash or decoration. There is no green or amber: *Clean* and *Worn* are said in black with their symbol.

**The Photographs Are The Colour Rule.** If a screen feels plain, the answer is a bigger photograph, not a tinted panel.

## Typography

**Display Font:** Bodoni Moda (optical size axis, weight 400; 700 for the wordmark only)
**Body Font:** Archivo Narrow (400, 500, 600, 700)

### Hierarchy
- **Display** (Bodoni Moda 400, 56px, line-height 0.95, -0.03em): today's outfit on Home.
- **Headline** (Bodoni Moda 400, 46px): a screen's title, an item's or outfit's name on its own page.
- **Title** (Bodoni Moda 400, 30px): section headings inside a screen ("Recently worn"), sheet titles, empty-state lines.
- **Body** (Archivo Narrow 400, 17px, line-height 1.4): sentences, values, list rows. Names inside rows are 600.
- **Label** (Archivo Narrow 400, 14–15px, uppercase, 0.04em): field names in spec rows, tab labels, wash states. Nav labels are 12px.
- **Buttons** (Archivo Narrow 700, 17px, uppercase, 0.05em).

### Named Rules
**The Serif Names Rule.** Bodoni Moda is for names and headings only, never below 26px, never for buttons, labels or sentences.

**The No Kicker Rule.** A heading is never preceded by a small label that introduces it. The heading speaks for itself.

**The Plain AI Rule.** Text written by the AI is set as ordinary body text directly under the thing it explains. No italics, no side rule, no sparkle.

## Layout

The base is a 390px phone with a 20px gutter. A screen is one column.

- **Lead photo:** detail screens and Home open with a full-width photograph (or swatch), then the stitched band, then the name. The photo is 388–400px tall on a phone.
- **Rules, not boxes:** a group starts with a 2px Print Black rule; rows inside it are separated by 1px rules. Space between groups is 28px.
- **Grids:** the wardrobe is two columns of 3:4 photographs with an 8px column gap and no borders.
- **Nav clearance:** every scrolling screen leaves 96px at the bottom for the fixed nav.
- **Desktop (1024px and up):** the bottom nav becomes a 240px left rail and content fills the rest of the width. Screens with a lead photo split in two: the photograph and its stitched band hold the left half at full height while the label scrolls on the right. The outfit builder puts the outfit on the left and the wardrobe on the right; grids gain columns; forms (Add item, Advisor) stay in a 720px column so fields don't stretch. Sheets are 560px wide. Desktop adapts the phone layout and never drives it.

## Elevation & Depth

None. There are no shadows, no blur and no stacked surface tones. A bottom sheet is the same Label White as the page, separated by a 2px Print Black rule on its top edge, over a Print Black scrim at 50%.

## Shapes

Every corner is square. Borders are 1px for joined tabs and 2px for buttons, the wash switch, group rules and the nav's top edge. A dashed 2px border means "put something here" (an empty photo slot). The stitched band is 30px of Stitch Red with two dashed Label White lines, 6px in from each edge.

## Components

### Buttons
- **Outline** (`.btn`): 52px tall, 2px Print Black border, bold capitals. The default.
- **Solid** (`.btn .btn-solid`): Print Black fill, Label White text. One per view: the action the screen exists for.
- **Destructive** (`.btn .btn-red`): Stitch Red fill. Only the final confirm of a delete.
- **Text action** (`.link`): semibold, underlined. For secondary navigation in headers ("Health", "Wishlist") and quiet actions.
- **Press:** outline buttons fill with Lining; there is no scale animation.

### Tabs (joined boxes)
Filters and switches are a row of boxes sharing borders: 44px tall, capitals, the active one Print Black with Label White text. The occasion filter and wardrobe categories use 1px borders; the wash switch on an item uses 2px and carries the laundry symbol.

### Fields
A field is a ruled line: no box, 48px tall, a 2px Print Black bottom rule that turns Stitch Red on focus. Its name sits above it in the Label style.

### Spec rows (`.row`)
Name on the left in the Label style, value on the right in semibold. Used for every list of facts: item details, outfit stats, the Advisor's measures.

### Wash state (signature)
The laundry tub symbol plus a word in the Label style. *Clean*: an empty tub. *Worn*: a tub with one mark. *Needs wash*: a tub with two bars, and the whole thing in Stitch Red. Icons live in `src/components/ui/icons.tsx`.

### Photo or swatch
`ItemPhoto` shows the item's photograph over its swatch, so a missing or broken photo leaves the swatch showing. On an item's own page the swatch is shorter than a photo and holds a dashed "Add a photo" button.

### Stitch band
`Stitch` sits directly under a lead photo and nowhere else.

### Navigation
- **Bottom nav (phone):** 68px, Label White, 2px top rule. Four word-only tabs in 12px capitals (active is Print Black bold, inactive Faded Print) around a 46px Stitch Red square with a plus: Add item.
- **Rail (desktop):** 240px with a 2px right rule, the wordmark in Bodoni Moda 700, the tabs as a list, and Add item as a red block button.
- **On photos:** back and menu are bare 44px icon buttons in Print Black, drawn over the photo's own background.

### Bottom sheet
Label White, square, 2px top rule, padded 20px with 32px at the bottom. A delete asks once more inside the sheet, which swaps its menu for the confirmation; never a browser `confirm()`.

### Score bar
An 8px Lining track with a Print Black fill; Stitch Red when the score is a bad sign.

### Accessibility in the controls
- **Keyboard focus:** a 2px outline in the element's own text colour, 2px out.
- **Touch targets:** at least 44px. Small text actions grow their hit area with `tap-target`.
- **Names:** every icon-only button has an `aria-label`, and the current tab carries `aria-current="page"`.
- **Icons are drawn, not typed:** SVG line icons at one stroke weight. No emoji and no Unicode glyphs as icons.

### Motion
Screens cross-fade in 150ms. Sheets slide up on a firm, well-damped spring. A score bar fills once when a verdict arrives. Nothing else moves, and nothing loops except loading skeletons.

## Do's and Don'ts

### Do:
- **Do** open detail screens with the photograph, the stitched band, then the serif name.
- **Do** group with a 2px rule, 1px row rules and space.
- **Do** say wash state with the tub symbol and a word.
- **Do** keep one solid black button per view.
- **Do** write copy the way the product talks: plain, short, second person, saying why.

### Don't:
- **Don't** put a border, background or radius around a block of content to make a card.
- **Don't** round a corner, add a shadow, a glow, a gradient or a blur.
- **Don't** use red for anything outside The One Red Rule, or add another accent colour.
- **Don't** put a coloured rule down one side of a block.
- **Don't** put a small label above a heading.
- **Don't** use emoji, sparkles or typed glyphs as icons.
- **Don't** add a fifth tab to the bottom nav; reach other screens from a screen's header.
- **Don't** start from desktop.
