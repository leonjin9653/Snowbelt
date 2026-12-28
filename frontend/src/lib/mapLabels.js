// Picks where each name label goes around its point, so labels never cover each other
// or another resort's dot. Works in screen pixels at the current zoom.
//
// Greedy, in priority order (lowest number first): each label takes the first of
// eight spots around its point that is free. A label with no free spot is hidden; its
// dot stays, and the name shows on hover or keyboard focus. A label marked mustShow
// (the selected resort) is never hidden: it takes the spot with the fewest clashes.

// Beside first, then beside but shifted up or down (so two near-identical points stack
// their labels on one side, like Dagmar and Lakeridge), then above and below
export const SIDES = [
  'right',
  'left',
  'upper-right',
  'lower-right',
  'upper-left',
  'lower-left',
  'above',
  'below',
]
export const HIDDEN = 'hidden'
export const SIGN_HEIGHT = 26 // the pill label's height (app.css .map-marker__sign)
const OFFSET = 12 // gap between the point and a label beside, above or below it
const SHIFT = 2 // a shifted label's edge stays this far above or below the point
const DOT_RADIUS = 7

// Width of a pill label in pixels, from Jost 600 at 15px plus 12px padding each side.
// Errs on the wide side (measured Dec 28: Brimacombe 109 px, Chicopee 89 px,
// Mount St. Louis Moonstone 209 px): too wide only moves a label, too narrow overlaps.
export function estimateSignWidth(name) {
  return name.length * 8 + 30
}

// The "You're about here" label: Jost 500 at 13px plus 10px padding each side
export function estimateNoteWidth(text) {
  return text.length * 7 + 24
}

export function boxFor({ x, y, width }, side) {
  const h = SIGN_HEIGHT
  switch (side) {
    case 'right':
      return { left: x + OFFSET, right: x + OFFSET + width, top: y - h / 2, bottom: y + h / 2 }
    case 'left':
      return { left: x - OFFSET - width, right: x - OFFSET, top: y - h / 2, bottom: y + h / 2 }
    case 'above':
      return { left: x - width / 2, right: x + width / 2, top: y - OFFSET - h, bottom: y - OFFSET }
    case 'below':
      return { left: x - width / 2, right: x + width / 2, top: y + OFFSET, bottom: y + OFFSET + h }
    case 'upper-right':
      return { left: x + OFFSET, right: x + OFFSET + width, top: y - SHIFT - h, bottom: y - SHIFT }
    case 'lower-right':
      return { left: x + OFFSET, right: x + OFFSET + width, top: y + SHIFT, bottom: y + SHIFT + h }
    case 'upper-left':
      return { left: x - OFFSET - width, right: x - OFFSET, top: y - SHIFT - h, bottom: y - SHIFT }
    default: // lower-left
      return { left: x - OFFSET - width, right: x - OFFSET, top: y + SHIFT, bottom: y + SHIFT + h }
  }
}

export function overlaps(a, b, pad = 3) {
  return (
    a.left < b.right + pad &&
    a.right + pad > b.left &&
    a.top < b.bottom + pad &&
    a.bottom + pad > b.top
  )
}

// items: [{ slug, x, y, width, priority?, mustShow?, dot? }] -> { slug: side or 'hidden' }
// dot: false for a point with no dot of its own to keep clear (the "about here" circle)
export function placeLabels(items) {
  const dots = items
    .filter((item) => item.dot !== false)
    .map((item) => ({
      item,
      left: item.x - DOT_RADIUS,
      right: item.x + DOT_RADIUS,
      top: item.y - DOT_RADIUS,
      bottom: item.y + DOT_RADIUS,
    }))
  // Stable: equal priorities keep their order
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item.priority ?? 0) - (b.item.priority ?? 0) || a.index - b.index)
    .map(({ item }) => item)

  const placed = new Map() // item -> { side, box }
  // What a label at this box would cover: other shown labels, and other resorts' dots
  const clashesAt = (item, box) => [
    ...[...placed].filter(([other, p]) => other !== item && overlaps(box, p.box)).map(([other]) => other),
    ...dots.filter((dot) => dot.item !== item && overlaps(box, dot)).map(() => null),
  ]
  const freeSide = (item) => SIDES.find((side) => clashesAt(item, boxFor(item, side)).length === 0)

  const sides = {}
  for (const item of order) {
    let side = freeSide(item)
    // Repair: if a spot is blocked by just one other label, and that label has another
    // free spot, move it there so both fit
    for (const candidate of side ? [] : SIDES) {
      const box = boxFor(item, candidate)
      const blockers = clashesAt(item, box)
      if (blockers.length !== 1 || blockers[0] === null) continue
      const other = blockers[0]
      const before = placed.get(other)
      placed.delete(other)
      placed.set(item, { side: candidate, box })
      const move = SIDES.find((s) => s !== before.side && clashesAt(other, boxFor(other, s)).length === 0)
      placed.delete(item)
      if (move) {
        placed.set(other, { side: move, box: boxFor(other, move) })
        sides[other.slug] = move
        side = candidate
        break
      }
      placed.set(other, before)
    }
    if (!side && item.mustShow) {
      // Never hidden: the spot with the fewest clashes
      side = SIDES.reduce((best, s) =>
        clashesAt(item, boxFor(item, s)).length < clashesAt(item, boxFor(item, best)).length ? s : best,
      )
    }
    if (!side) {
      sides[item.slug] = HIDDEN
      continue
    }
    sides[item.slug] = side
    placed.set(item, { side, box: boxFor(item, side) })
  }
  return sides
}
