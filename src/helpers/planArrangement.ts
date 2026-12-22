import type { PlanArrangement, VenueKind } from '@store/lists/single/types'
import type { ShapeRegion } from '@helpers/sheetShape'

/**
 * A table or hall item to set out, mm; `venue` names a hall item's kind. `round`: a round table,
 * a circle (its chairs included) in its square box, kept clear of others as a circle.
 */
export type HallItem = { id: string; w: number; h: number; venue?: VenueKind; round?: boolean }

type Shape = { x: number; y: number; w: number; h: number; round?: boolean }

/**
 * Whether two blocks are at least `gap` apart, by their real outlines: a round table is the
 * circle in its box, so two of them on a ring may let their boxes' corners meet across the
 * diagonal, as the tables themselves do not.
 */
const apart = (a: Shape, b: Shape, gap: number): boolean => {
  if (a.round || b.round) {
    const [circle, other] = a.round ? [a, b] : [b, a]
    const r = circle.w / 2
    const cx = circle.x + r
    const cy = circle.y + circle.h / 2
    if (other.round) return Math.hypot(cx - (other.x + other.w / 2), cy - (other.y + other.h / 2)) >= r + other.w / 2 + gap - 0.01
    // The circle against a box: from its centre to the box's nearest point.
    const nx = Math.min(Math.max(cx, other.x), other.x + other.w)
    const ny = Math.min(Math.max(cy, other.y), other.y + other.h)
    return Math.hypot(cx - nx, cy - ny) >= r + gap - 0.01
  }
  return a.x >= b.x + b.w + gap - 0.01 || b.x >= a.x + a.w + gap - 0.01 || a.y >= b.y + b.h + gap - 0.01 || b.y >= a.y + a.h + gap - 0.01
}

/** The room the hall is set out in (the body of the first page), mm, and the space kept between blocks. */
export type HallRoom = { x: number; y: number; w: number; h: number; gap: number; region: ShapeRegion | null }

type Spot = { x: number; y: number }

/** Points around an ellipse at equal distances along it, the first half a step clockwise from its top. */
const aroundEllipse = (cx: number, cy: number, rx: number, ry: number, count: number): Spot[] => {
  const SAMPLES = 720
  const points: Spot[] = []
  const lengths: number[] = [0]
  for (let i = 0; i <= SAMPLES; i += 1) {
    const angle = -Math.PI / 2 + (i / SAMPLES) * Math.PI * 2
    points.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) })
    if (i > 0) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y))
  }
  const total = lengths[SAMPLES]
  const spots: Spot[] = []
  let at = 0
  for (let n = 0; n < count; n += 1) {
    const want = ((n + 0.5) * total) / count
    while (at < SAMPLES && lengths[at + 1] < want) at += 1
    spots.push(points[at])
  }
  return spots
}

/** The length round an ellipse (Ramanujan's approximation). */
const perimeter = (rx: number, ry: number): number => Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))

/**
 * The hall set out by a preset (not `rows`, which `placePlan` lays out itself): the first stage
 * at the top in the middle, the first entrance at the bottom in the middle, and between them
 *
 * - `around`: the dance floor in the middle, the tables round it on one ring — or more, when
 *   one round the room cannot seat them all;
 * - `sides`: the dance floor in the middle, the tables in columns down both sides of it;
 * - `banquet`: the dance floor under the stage, the (long) tables in rows below it;
 * - `staggered`: as `banquet`, every other row one table fewer, set in the gaps of the row above;
 * - `horseshoe`: the dance floor in the middle, the tables in a U round it, open towards the stage;
 * - `perimeter`: the dance floor in the middle, the tables on all four sides of it (a hollow square);
 * - `head`: the first table (the couple's) alone under the stage, the others down both sides of
 *   the dance floor below it.
 *
 * Everything goes on the first page. Whatever does not fit there — a block across the room's
 * edge or the shape's outline, or two blocks on top of each other — sets `overflow`, which
 * "fit to the page" answers with smaller letters (and so smaller tables).
 */
export const arrangeHall = (
  arrangement: Exclude<PlanArrangement, 'rows'>,
  items: HallItem[],
  room: HallRoom
): { placed: Map<string, Spot>; overflow: boolean } => {
  const placed = new Map<string, Spot>()
  const { gap } = room
  const cx = room.x + room.w / 2
  const top = room.y
  const bottom = room.y + room.h
  const first = (kind: VenueKind) => items.find((item) => item.venue === kind)
  const stage = first('stage')
  const floor = first('dancefloor')
  const entrance = first('entrance')
  const anchors = new Set([stage, floor, entrance].filter(Boolean))
  const seats = items.filter((item) => !anchors.has(item))
  /** A block centred on a point. */
  const centreOn = (item: HallItem, x: number, y: number) => placed.set(item.id, { x: x - item.w / 2, y: y - item.h / 2 })
  /** Set when a preset could not fit its own pattern, even where the blocks happen not to cross anything. */
  let squeezed = false

  if (stage) placed.set(stage.id, { x: cx - stage.w / 2, y: top })
  if (entrance) placed.set(entrance.id, { x: cx - entrance.w / 2, y: bottom - entrance.h })
  const innerTop = stage ? top + stage.h + gap : top
  const innerBottom = entrance ? bottom - entrance.h - gap : bottom
  const innerH = Math.max(0, innerBottom - innerTop)
  // Every table gets the room of the largest, so rows and rings line up.
  const cellW = Math.max(0, ...seats.map((item) => item.w))
  const cellH = Math.max(0, ...seats.map((item) => item.h))

  /** The dance floor in the middle of a band, `group` in columns down both sides of it. */
  const besideFloor = (group: HallItem[], bandTop: number, bandH: number): void => {
    const floorW = floor?.w ?? 0
    if (floor) centreOn(floor, cx, bandTop + bandH / 2)
    const aisle = floor ? floorW / 2 + gap : gap
    const rows = Math.max(1, Math.floor((bandH + gap) / (cellH + gap)))
    const leftCount = Math.ceil(group.length / 2)
    const sides: [HallItem[], 1 | -1][] = [
      [group.slice(0, leftCount), -1],
      [group.slice(leftCount), 1],
    ]
    for (const [half, side] of sides) {
      if (!half.length) continue
      const columns = Math.ceil(half.length / rows)
      const used = Math.ceil(half.length / columns)
      const y0 = bandTop + (bandH - (used * cellH + (used - 1) * gap)) / 2
      // Down the column by the dance floor first, then the next one out.
      half.forEach((item, n) => {
        const column = Math.floor(n / used)
        const row = n % used
        const middle = cx + side * (aisle + cellW / 2 + column * (cellW + gap))
        centreOn(item, middle, y0 + row * (cellH + gap) + cellH / 2)
      })
    }
  }

  if (arrangement === 'around') {
    const cy = innerTop + innerH / 2
    if (floor) centreOn(floor, cx, cy)
    const floorW = floor?.w ?? 0
    const floorH = floor?.h ?? 0
    const step = Math.max(cellW, cellH) + gap
    // The ring closest to the floor, and the widest the room takes.
    const inner = { rx: floorW / 2 + gap + cellW / 2, ry: floorH / 2 + gap + cellH / 2 }
    const outer = { rx: Math.max(inner.rx, room.w / 2 - cellW / 2), ry: Math.max(inner.ry, innerH / 2 - cellH / 2) }
    const fits = (rx: number, ry: number) => Math.max(1, Math.floor(perimeter(rx, ry) / step))
    type Ring = { rx: number; ry: number }
    /** The tables' centres on `set`, shared out by each ring's length. */
    const spotsOn = (set: Ring[]): Spot[] => {
      const capacity = set.map((ring) => fits(ring.rx, ring.ry))
      const all = capacity.reduce((sum, n) => sum + n, 0)
      let left = seats.length
      return set.flatMap((ring, k) => {
        const count = k === set.length - 1 ? left : Math.min(left, Math.round((seats.length * capacity[k]) / all))
        left -= count
        return aroundEllipse(cx, cy, ring.rx, ring.ry, count)
      })
    }
    // The length round a ring is not the room between two tables on it: across the diagonals
    // blocks meet sooner, and the inner ring can reach the dance floor's corners. A set of rings
    // is taken only when every table on it is clear of the others, the floor, the stage and the
    // entrance by their real outlines (`apart`: a round table as a circle) — so a bigger hall is
    // the same hall, larger, never one with tables on top of each other, and no wider than its
    // tables need ("fit to the page" grows the letters until the hall meets the walls).
    const fixed: Shape[] = items.flatMap((item) => {
      const at = placed.get(item.id)
      return at ? [{ ...at, w: item.w, h: item.h }] : []
    })
    const clear = (spots: Spot[]): boolean => {
      const shapes: Shape[] = spots.map((spot, i) => {
        const item = seats[i]
        return { x: spot.x - item.w / 2, y: spot.y - item.h / 2, w: item.w, h: item.h, round: item.round }
      })
      return shapes.every((a, i) => fixed.every((b) => apart(a, b, gap)) && shapes.slice(i + 1).every((b) => apart(a, b, gap)))
    }
    let rings: Ring[] = []
    if (seats.length) {
      // One ring, as close to the floor as seats them all.
      for (let t = 0; t <= 1.0001 && !rings.length; t += 0.025) {
        const ring = { rx: inner.rx + (outer.rx - inner.rx) * t, ry: inner.ry + (outer.ry - inner.ry) * t }
        if (fits(ring.rx, ring.ry) >= seats.length && clear(spotsOn([ring]))) rings = [ring]
      }
      // Or more, from the floor to the walls, as many as it takes.
      for (let count = 2; !rings.length && count <= 6; count += 1) {
        const set = Array.from({ length: count }, (_, k) => ({
          rx: inner.rx + ((outer.rx - inner.rx) * k) / (count - 1),
          ry: inner.ry + ((outer.ry - inner.ry) * k) / (count - 1),
        }))
        const enough = set.reduce((sum, ring) => sum + fits(ring.rx, ring.ry), 0) >= seats.length
        if ((enough && clear(spotsOn(set))) || count === 6) rings = set
      }
    }
    spotsOn(rings).forEach((spot, index) => centreOn(seats[index], spot.x, spot.y))
  } else if (arrangement === 'sides') {
    besideFloor(seats, innerTop, innerH)
  } else if (arrangement === 'head') {
    // The couple's table alone under the stage, facing the hall; the guests' tables either side of the floor below it.
    const [head, ...rest] = seats
    let bandTop = innerTop
    if (head) {
      placed.set(head.id, { x: cx - head.w / 2, y: innerTop })
      bandTop = innerTop + head.h + gap
    }
    besideFloor(rest, bandTop, Math.max(0, innerBottom - bandTop))
  } else if (arrangement === 'horseshoe' || arrangement === 'perimeter') {
    const cy = innerTop + innerH / 2
    if (floor) centreOn(floor, cx, cy)
    const floorW = floor?.w ?? 0
    const floorH = floor?.h ?? 0
    const stepX = cellW + gap
    const stepY = cellH + gap
    const open = arrangement === 'horseshoe'
    // Table centres on a rectangle round the floor, from hugging it to along the walls. The
    // horseshoe leaves the side towards the stage open and runs its two arms up to the top.
    const inner = { x: floorW / 2 + gap + cellW / 2, y: floorH / 2 + gap + cellH / 2 }
    const outer = { x: Math.max(inner.x, room.w / 2 - cellW / 2), y: Math.max(inner.y, innerH / 2 - cellH / 2) }
    /** The places on each side, rows left to right and columns top to bottom; columns stop short of the corners. */
    const slotsAt = (halfX: number, halfY: number): { top: Spot[]; bottom: Spot[]; left: Spot[]; right: Spot[] } => {
      const across = Math.max(1, Math.floor((2 * halfX) / stepX) + 1)
      const row = (y: number): Spot[] =>
        Array.from({ length: across }, (_, k) => ({ x: across === 1 ? cx : cx - halfX + (2 * halfX * k) / (across - 1), y }))
      const yTop = open ? innerTop + cellH / 2 : cy - halfY
      const yBottom = cy + halfY
      // Down a side, between the corners (or from the top, for the horseshoe's open arms).
      const column = (x: number): Spot[] => {
        const spots: Spot[] = []
        const last = open ? yTop - 0.01 : yTop + stepY - 0.01
        for (let y = yBottom - stepY; y >= last; y -= stepY) spots.push({ x, y })
        return spots.reverse()
      }
      return { top: open ? [] : row(yTop), bottom: row(yBottom), left: column(cx - halfX), right: column(cx + halfX) }
    }
    /** `count` of `list`, spread evenly from end to end (one: the middle). */
    const spread = (list: Spot[], count: number): Spot[] => {
      if (count <= 0) return []
      if (count >= list.length) return list
      if (count === 1) return [list[Math.floor((list.length - 1) / 2)]]
      return Array.from({ length: count }, (_, k) => list[Math.round((k * (list.length - 1)) / (count - 1))])
    }
    if (seats.length) {
      const total = (sides: ReturnType<typeof slotsAt>) => sides.top.length + sides.bottom.length + sides.left.length + sides.right.length
      // As close to the floor as seats them all — with room down the sides too, once there are
      // enough tables for the shape to read as a U or a square and not two rows.
      let sides = slotsAt(inner.x, inner.y)
      for (let t = 0; t <= 1.0001; t += 0.05) {
        sides = slotsAt(inner.x + (outer.x - inner.x) * t, inner.y + (outer.y - inner.y) * t)
        if (total(sides) >= seats.length && (sides.left.length > 0 || seats.length < 4)) break
      }
      const n = seats.length
      const rows = open ? 1 : 2
      const column = sides.left.length
      // Each side's share by the places it has: the two columns alike, the rest across the row(s).
      let down = Math.min(column, Math.round((n * column) / Math.max(1, total(sides))))
      if (n >= 4 && column > 0) down = Math.max(1, down)
      while (down < column && n - 2 * down > rows * sides.bottom.length) down += 1
      down = Math.min(down, Math.floor(n / 2))
      const across = n - 2 * down
      const bottomCount = open ? across : Math.floor(across / 2)
      const spots = [
        ...spread(sides.top, across - bottomCount),
        ...spread(sides.right, down),
        ...spread(sides.bottom, bottomCount),
        ...spread(sides.left, down),
      ]
      // A hall too small for them all doubles up, which `overflow` reports (smaller letters).
      seats.forEach((item, k) => {
        const spot = spots[k] ?? sides.bottom[k % sides.bottom.length]
        centreOn(item, spot.x, spot.y)
      })
    }
  } else {
    let tablesTop = innerTop
    if (floor) {
      placed.set(floor.id, { x: cx - floor.w / 2, y: innerTop })
      tablesTop = innerTop + floor.h + gap
    }
    if (seats.length) {
      const bandH = Math.max(0, innerBottom - tablesTop)
      const most = Math.max(1, Math.floor((room.w + gap) / (cellW + gap)))
      // Staggered rows alternate one table fewer, set in the gaps of the row above (a chessboard:
      // every table sees the stage between two in front of it).
      if (arrangement === 'staggered') {
        /** Row sizes, top to bottom, `n` to a full row. */
        const fill = (n: number): number[] => {
          const out: number[] = []
          for (let total = 0; total < seats.length; ) {
            const size = Math.min(out.length % 2 ? Math.max(1, n - 1) : n, seats.length - total)
            out.push(size)
            total += size
          }
          return out
        }
        const fitsBand = (rows: number) => rows * cellH + (rows - 1) * gap <= bandH + 0.01
        let n = Math.min(most, 2)
        while (n < most && !fitsBand(fill(n).length)) n += 1
        const sizes = fill(n)
        if (!fitsBand(sizes.length)) squeezed = true
        const full = sizes.map((_, row) => (row % 2 ? Math.max(1, n - 1) : n))
        const stepX = cellW + gap
        const gridH = sizes.length * cellH + (sizes.length - 1) * gap
        const y0 = tablesTop + Math.max(0, (bandH - gridH) / 2)
        let index = 0
        sizes.forEach((size, row) => {
          // A short last row sits in the middle of the places its row has.
          const first = Math.floor((full[row] - size) / 2)
          const x0 = cx - ((full[row] - 1) * stepX) / 2
          for (let k = 0; k < size; k += 1) centreOn(seats[index++], x0 + (first + k) * stepX, y0 + row * (cellH + gap) + cellH / 2)
        })
      } else {
        const rows = Math.ceil(seats.length / most)
        const columns = Math.ceil(seats.length / rows)
        const gridW = columns * cellW + (columns - 1) * gap
        const gridH = rows * cellH + (rows - 1) * gap
        const x0 = cx - gridW / 2
        const y0 = tablesTop + Math.max(0, (bandH - gridH) / 2)
        seats.forEach((item, n) => {
          const row = Math.floor(n / columns)
          // The last row, when shorter, centred under the others.
          const inRow = row === rows - 1 ? seats.length - row * columns : columns
          const rowX = x0 + ((columns - inRow) * (cellW + gap)) / 2
          centreOn(item, rowX + (n % columns) * (cellW + gap) + cellW / 2, y0 + row * (cellH + gap) + cellH / 2)
        })
      }
    }
  }

  // Across the room's edge, outside the outline, or on top of another: not set out in full.
  const boxes: Shape[] = items.flatMap((item) => {
    const at = placed.get(item.id)
    return at ? [{ ...at, w: item.w, h: item.h, round: item.round }] : []
  })
  const outside = boxes.some((box) => {
    if (box.x < room.x - 0.01 || box.y < top - 0.01 || box.x + box.w > room.x + room.w + 0.01 || box.y + box.h > bottom + 0.01) return true
    const span = room.region?.span(box.y, box.y + box.h)
    return room.region ? !span || box.x < span[0] - 0.01 || box.x + box.w > span[1] + 0.01 : false
  })
  const crossing = boxes.some((a, i) => boxes.slice(i + 1).some((b) => !apart(a, b, 0)))
  return { placed, overflow: outside || crossing || squeezed }
}
