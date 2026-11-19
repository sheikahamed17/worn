// Draws the demo wardrobe's pictures: flat illustrations, one per sample item, into
// public/demo/. They are original drawings, so the public demo shows no shop's photos.
// Run after changing a sample item in worker/demo.ts:  node scripts/demo-art.mjs
import { mkdirSync, writeFileSync } from 'node:fs'

const OUT = 'public/demo'
const BG = '#ECECE8'
const LINE = 'rgba(0,0,0,.22)'

const shade = (d) => `<path d="${d}" fill="url(#shade)"/>`
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>${shade(d)}`
const line = (d, color = LINE, width = 2, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${LINE}" stroke-width="1.5"/>`

// Light colours need a darker button and stitch to show at all.
const contrast = (hex) => (parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16) > 450 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.45)')

const TEE = 'M220 140 L150 165 L100 250 L160 282 L190 250 L190 480 L410 480 L410 250 L440 282 L500 250 L450 165 L380 140 Q300 186 220 140 Z'
const SHIRT = 'M225 135 L160 155 Q130 170 125 220 L110 425 L162 430 L188 252 L190 485 L410 485 L412 252 L438 430 L490 425 L475 220 Q470 170 440 155 L375 135 Z'
const KURTA = 'M230 130 L165 150 Q135 165 130 215 L115 420 L165 425 L190 250 L185 540 L285 540 L300 505 L315 540 L415 540 L410 250 L435 425 L485 420 L470 215 Q465 165 435 150 L370 130 Z'
const TROUSERS = 'M215 110 L385 110 L395 150 L420 525 L330 525 L305 225 L295 225 L270 525 L180 525 L205 150 Z'
const JOGGERS = 'M210 110 L390 110 L402 160 L405 470 L335 470 L308 230 L292 230 L265 470 L195 470 L198 160 Z'

const tops = {
  tee: (c, graphic) => [
    shape(TEE, c),
    line('M232 146 Q300 196 368 146', contrast(c), 3),
    graphic ? `<circle cx="300" cy="290" r="48" fill="none" stroke="${BG}" stroke-width="10"/>${line('M255 360 L345 360', BG, 8)}${line('M270 380 L330 380', BG, 8)}` : '',
  ],
  shirt: (c) => [
    shape(SHIRT, c),
    shape('M255 128 L300 176 L284 198 L238 150 Z', c),
    shape('M345 128 L300 176 L316 198 L362 150 Z', c),
    line('M300 178 L300 485', contrast(c)),
    ...[215, 265, 315, 365, 415, 460].map((y) => dot(300, y, 5, contrast(c))),
    line('M118 405 L166 410', contrast(c)), line('M482 405 L434 410', contrast(c)),
  ],
  polo: (c) => [
    shape(TEE, c),
    shape('M248 140 L300 168 L286 190 L236 156 Z', c),
    shape('M352 140 L300 168 L314 190 L364 156 Z', c),
    line('M300 170 L300 250', contrast(c)),
    dot(300, 200, 5, contrast(c)), dot(300, 232, 5, contrast(c)),
    line('M104 246 L158 276', contrast(c), 3), line('M496 246 L442 276', contrast(c), 3),
  ],
  kurta: (c) => [
    shape(KURTA, c),
    shape('M262 122 L338 122 L340 146 L260 146 Z', c),
    line('M300 146 L300 300', contrast(c)),
    ...[175, 215, 255].map((y) => dot(300, y, 5, contrast(c))),
  ],
  blazer: (c) => [
    shape(SHIRT, c),
    shape('M262 140 L300 300 L338 140 Z', '#F1F1EE'),
    shape('M262 140 L238 150 L278 250 L300 300 Z', c),
    shape('M338 140 L362 150 L322 250 L300 300 Z', c),
    line('M300 300 L300 485', 'rgba(0,0,0,.3)'),
    dot(300, 340, 6, '#1A1A1A'), dot(300, 395, 6, '#1A1A1A'),
    line('M215 400 L265 400', 'rgba(0,0,0,.3)', 3), line('M335 400 L385 400', 'rgba(0,0,0,.3)', 3),
    line('M335 230 L372 228', 'rgba(0,0,0,.3)', 3),
  ],
}

const bottoms = {
  trousers: (c) => [
    shape(TROUSERS, c),
    line('M215 140 L385 140', contrast(c)),
    line('M300 140 L300 215', contrast(c)),
    line('M222 150 Q250 160 258 190', contrast(c)), line('M378 150 Q350 160 342 190', contrast(c)),
  ],
  jeans: (c) => [
    shape(TROUSERS, c),
    line('M215 140 L385 140', '#C9A04A', 2, 'stroke-dasharray="6 5"'),
    line('M300 140 L300 215', '#C9A04A', 2, 'stroke-dasharray="6 5"'),
    line('M222 150 Q250 165 260 196', '#C9A04A', 2, 'stroke-dasharray="6 5"'),
    line('M378 150 Q350 165 340 196', '#C9A04A', 2, 'stroke-dasharray="6 5"'),
    dot(225, 128, 4, '#C9A04A'), dot(375, 128, 4, '#C9A04A'),
  ],
  joggers: (c) => [
    shape(JOGGERS, c),
    shape('M197 470 L265 470 L263 500 L199 500 Z', c),
    shape('M335 470 L405 470 L403 500 L337 500 Z', c),
    line('M210 140 L390 140', contrast(c)),
    line('M290 140 L280 185', '#F1F1EE', 3), line('M310 140 L320 185', '#F1F1EE', 3),
  ],
}

const SOLE = 'M118 402 L482 402 Q502 402 502 382 L502 372 L118 372 Q106 387 118 402 Z'
const footwear = {
  sneaker: (c, sole = '#F4F4F1') => [
    shape('M130 372 L130 300 Q134 268 172 264 L262 254 Q302 250 332 290 Q362 322 432 332 Q494 342 498 372 Z', c),
    shape(SOLE, sole),
    ...[0, 1, 2, 3].map((i) => line(`M${272 + i * 18} ${270 + i * 12} L${296 + i * 18} ${262 + i * 12}`, contrast(c), 4)),
    line('M140 330 L300 330', contrast(c), 2),
  ],
  runner: (c) => [
    shape('M130 368 L135 300 Q140 268 178 262 L262 252 Q304 248 334 286 Q366 318 436 330 Q494 340 498 368 Z', c),
    shape('M112 410 L486 410 Q506 408 506 382 L506 366 L116 366 Q98 388 112 410 Z', '#F4F4F1'),
    line('M118 390 L500 390', 'rgba(0,0,0,.18)', 3),
    line('M190 340 Q260 300 330 320', '#F4F4F1', 6), line('M210 356 Q280 318 360 336', '#F4F4F1', 6),
    ...[0, 1, 2, 3].map((i) => line(`M${274 + i * 18} ${268 + i * 12} L${298 + i * 18} ${260 + i * 12}`, contrast(c), 4)),
  ],
  loafer: (c) => [
    shape('M126 376 L128 322 Q132 300 166 298 L300 300 Q380 304 440 334 Q500 352 500 376 Z', c),
    shape('M118 400 L484 400 Q500 400 500 386 L500 376 L118 376 Q108 388 118 400 Z', '#3B2A1E'),
    shape('M300 304 Q340 300 372 318 L364 336 Q334 322 300 326 Z', 'rgba(0,0,0,.18)'),
    line('M300 314 Q336 312 368 326', contrast(c), 2, 'stroke-dasharray="4 4"'),
  ],
  derby: (c) => [
    shape('M126 376 L126 316 Q130 284 168 280 L260 272 Q306 270 336 300 Q372 330 452 346 Q508 356 506 376 Z', c),
    shape('M118 398 L492 398 Q508 398 508 386 L508 376 L118 376 Q108 388 118 398 Z', '#111111'),
    ...[0, 1, 2].map((i) => line(`M${268 + i * 20} ${284 + i * 11} L${292 + i * 20} ${276 + i * 11}`, contrast(c), 3)),
    line('M140 340 Q240 330 330 340', contrast(c), 1.5),
  ],
}

const accessories = {
  belt: (c) => [
    shape('M70 272 L530 272 Q540 272 540 282 L540 318 Q540 328 530 328 L70 328 Z', c),
    `<rect x="120" y="258" width="74" height="84" rx="10" fill="none" stroke="#B9B9B4" stroke-width="12"/>`,
    line('M157 300 L230 300', '#B9B9B4', 8),
    ...[400, 430, 460].map((x) => dot(x, 300, 6, BG)),
    line('M70 284 L530 284', contrast(c), 1.5, 'stroke-dasharray="5 5"'), line('M70 316 L530 316', contrast(c), 1.5, 'stroke-dasharray="5 5"'),
  ],
}

function svg(parts, groundY) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs><linearGradient id="shade" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient></defs>
<rect width="600" height="600" fill="${BG}"/>
<ellipse cx="300" cy="${groundY}" rx="200" ry="14" fill="#000" opacity=".07"/>
${parts.join('\n')}
</svg>
`
}

// One per sample item in worker/demo.ts, by the item id without its "demo-" prefix.
const ART = {
  oxford: svg(tops.shirt('#F4F4F1'), 505),
  linen: svg(tops.shirt('#1F2A44'), 505),
  'tee-grey': svg(tops.tee('#8E9196'), 500),
  'tee-black': svg(tops.tee('#1A1A1A', true), 500),
  polo: svg(tops.polo('#5D6238'), 500),
  kurta: svg(tops.kurta('#5E1A26'), 560),
  blazer: svg(tops.blazer('#1F2A44'), 505),
  jeans: svg(bottoms.jeans('#2E3A5C'), 545),
  chinos: svg(bottoms.trousers('#CDB99A'), 545),
  trousers: svg(bottoms.trousers('#3A3D42'), 545),
  joggers: svg(bottoms.joggers('#1A1A1A'), 520),
  sneakers: svg(footwear.sneaker('#F4F4F1'), 410),
  runners: svg(footwear.runner('#8E9196'), 418),
  loafers: svg(footwear.loafer('#6B4A32'), 408),
  derby: svg(footwear.derby('#1A1A1A'), 406),
  belt: svg(accessories.belt('#6B4A32'), 360),
}

mkdirSync(OUT, { recursive: true })
for (const [name, body] of Object.entries(ART)) writeFileSync(`${OUT}/${name}.svg`, body)
console.log(`wrote ${Object.keys(ART).length} drawings to ${OUT}/`)
