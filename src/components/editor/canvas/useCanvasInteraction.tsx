'use client'

import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { produce } from 'immer'
import { useEditorUiStoreBase } from '@store/editorUi/store'
import { MIN_BLOCK_SIZE, moveBefore, useListEditorStore, useListEditorStoreBase } from '@store/lists/single/store'
import { FOOTER_ID, HEADER_ID, type ListDocument, type Position, type Size } from '@store/lists/single/types'
import { measureText } from '@helpers/measureText'
import { clampToPage, compareNames, layoutSheet, lineHeight, round, type SheetBlock, type SheetLayout } from '@helpers/sheetLayout'
import { type EditTarget, type SheetInteraction, targetBlockId } from '@components/sheet/SheetInteraction'
import { MM_TO_PX } from '@components/sheet/SheetPreview'
import { InlineEditor } from './InlineEditor'

/** The space between stacked pages on the canvas, mm. */
export const PAGE_GAP_MM = 12
/** How close an edge must come to another object's line to snap to it, screen px. */
const SNAP_PX = 4
/** A press that moves less than this is a click, px. */
const DRAG_THRESHOLD_PX = 4
/** How blocks glide into place once dropped (the in-drag shuffle is in `sheet.css`). */
const SETTLE_MS = 200
const SETTLE = `translate ${SETTLE_MS}ms cubic-bezier(0.2, 0, 0, 1)`

/** A line two objects share: at `at` across the `axis`, drawn from `from` to `to` along it, mm. */
export type Guide = { page: number; axis: 'x' | 'y'; at: number; from: number; to: number }
export type Marquee = { page: number; x0: number; y0: number; x1: number; y1: number }

type BlockDrag = {
  type: 'block'
  primary: SheetBlock
  ids: string[]
  startX: number
  startY: number
  /** Where in the primary block it was grabbed, mm. */
  grabX: number
  grabY: number
  moved: boolean
  /** Free placement (free mode, or a header/footer in any mode) rather than reordering. */
  free: boolean
  result: { dx: number; dy: number; dpage: number }
  /** Grid mode: the block whose place the dragged one would take; null, its own place. */
  target: string | null
}

/** A rectangle relative to the sheet's own corner, screen px — taken once, when a name drag begins. */
type Box = { left: number; top: number; right: number; bottom: number }

/** Where a dragged name would sit: at `tableId`, before `beforeId` (null: after its last guest). */
type Seat = { tableId: string; beforeId: string | null }

type NameDrag = {
  type: 'name'
  guestId: string
  element: HTMLElement
  startX: number
  startY: number
  /**
   * From the pointer to the name's centre, px, at the press. A name grabbed by its grip is held
   * outside its left end — outside its table — so a drag straight down never has the pointer over
   * a table; the name's centre is (`seatAt`).
   */
  grab: { x: number; y: number }
  moved: boolean
  /** The table it was taken from, raised above the others for the drag. */
  table: HTMLElement | null
  /** Every table and name as they stood when the drag began: what the pointer is measured on. */
  boxes: { tables: { id: string; box: Box }[]; names: { id: string; tableId: string; box: Box }[] } | null
  /** The seat a drop would take; null, its own. */
  seat: Seat | null
  /** Whether a drop on `seat` changes anything the sheet shows. */
  changes: boolean
  /** How far its own table has been slid to make room, mm: the name keeps to the pointer regardless. */
  tableShift: { dx: number; dy: number }
  /** The pointer's travel so far, mm. */
  lastDx: number
  lastDy: number
  /** Tables given a preview size, and the size they had. */
  sizes: Map<HTMLElement, { width: string; height: string }>
}

type MarqueeDrag = { type: 'marquee'; additive: boolean }

/** A block resized from its corner: the latest size asked for, applied once a frame. */
type ResizeDrag = { type: 'resize'; block: SheetBlock; startX: number; startY: number; next: Size | null; frame: number }

type Drag = BlockDrag | NameDrag | MarqueeDrag | ResizeDrag

/** One place card's face, mm, as the API coerces it (`cardWidth` / `cardHeight`). */
const CARD_LIMITS = { minW: 30, maxW: 300, minH: 20, maxH: 300 }

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max))

const isFreeBlock = (block: SheetBlock): boolean => block.id === HEADER_ID || block.id === FOOTER_ID

/** Where `id` goes so that it takes `target`'s place: after it when moving forward, before it when back. */
const beforeFor = (items: { id: string }[], id: string, target: string): string | null => {
  const from = items.findIndex((item) => item.id === id)
  const to = items.findIndex((item) => item.id === target)
  return from < to ? (items[to + 1]?.id ?? null) : target
}

/** A hand-placed guest makes the order manual: the guests are first put in the order shown. */
const toManualOrder = (draft: ListDocument) => {
  const { layout } = draft.design
  if (layout.sort === 'manual') return
  const sign = layout.sort === 'za' ? -1 : 1
  draft.content.guests.sort((a, b) => compareNames(a.name, b.name) * sign)
  layout.sort = 'manual'
}

/** The document as a grid drop of `primary` on `target` would leave it — what `onFinish` commits. */
const reordered = (doc: ListDocument, primary: SheetBlock, target: string): ListDocument =>
  produce(doc, (draft) => {
    if (primary.type === 'table') {
      moveBefore(draft.content.tables, primary.id, beforeFor(draft.content.tables, primary.id, target))
      return
    }
    toManualOrder(draft)
    moveBefore(draft.content.guests, primary.id, beforeFor(draft.content.guests, primary.id, target))
  })

/** The document as dropping `guestId` on `seat` would leave it. */
const reseated = (doc: ListDocument, guestId: string, seat: Seat): ListDocument =>
  produce(doc, (draft) => {
    toManualOrder(draft)
    const guest = draft.content.guests.find((item) => item.id === guestId)
    if (!guest) return
    guest.tableId = seat.tableId
    moveBefore(draft.content.guests, guestId, seat.beforeId)
  })

/** A table a guest's name can be dropped on: on a seating board, or on the hall plan. */
const isSeatBlock = (block: SheetBlock): boolean => block.type === 'table' || block.type === 'plantable'

/** Each table's names, in order: what a seat change shows. */
const seatingOf = (sheet: SheetLayout): string =>
  sheet.blocks
    .map((block) =>
      block.type === 'table' || block.type === 'plantable' ? `${block.id}:${block.guests.map(({ guest }) => guest.id).join(',')}` : ''
    )
    .join('|')

/**
 * Where each name sits inside its table, mm: on a board under the head, one after the other;
 * on the hall plan where the layout put it.
 */
const nameSpots = (sheet: SheetLayout, nameLH: number): Map<string, { x: number; y: number }> => {
  const spots = new Map<string, { x: number; y: number }>()
  for (const block of sheet.blocks) {
    if (block.type === 'plantable') {
      for (const { guest, x, y } of block.guests) spots.set(guest.id, { x, y })
      continue
    }
    if (block.type !== 'table') continue
    let y = block.pad + block.headH + block.headGap
    for (const { guest, lines } of block.guests) {
      spots.set(guest.id, { x: 0, y })
      y += Math.max(1, lines.length) * nameLH
    }
  }
  return spots
}

/**
 * The hall plan pins every table and hall item where it stands the first time one is moved or
 * sized, so what the app placed stays put once the user arranges by hand: the places of those
 * not pinned yet (nothing, off the plan).
 */
const unpinnedPlan = (doc: ListDocument, sheet: SheetLayout): Record<string, Position> => {
  const positions: Record<string, Position> = {}
  if (doc.design.kind !== 'plan') return positions
  for (const block of sheet.blocks) {
    if ((block.type === 'plantable' || block.type === 'venue') && !doc.design.plan.positions[block.id])
      positions[block.id] = { page: block.page, x: round(block.x), y: round(block.y) }
  }
  return positions
}

/** A block or a table's name, as one element across a re-render (a header repeats per page). */
const flipKey = (element: HTMLElement): string => {
  const { guestId, blockId, blockType } = element.dataset
  if (guestId) return `name:${guestId}`
  if (blockType === 'header' || blockType === 'footer')
    return `${blockId}@${element.closest<HTMLElement>('section[data-page]')?.dataset.page}`
  return blockId ?? ''
}

const sameGuides = (a: Guide[], b: Guide[]): boolean =>
  a.length === b.length && a.every((guide, i) => guide.page === b[i].page && guide.axis === b[i].axis && guide.at === b[i].at && guide.from === b[i].from && guide.to === b[i].to)

/** First instance of each block (a header repeated on every page counts once). */
const blockIndex = (layout: SheetLayout): Map<string, SheetBlock> => {
  const index = new Map<string, SheetBlock>()
  for (const block of layout.blocks) if (!index.has(block.id)) index.set(block.id, block)
  return index
}

type Options = {
  layout: SheetLayout
  scale: number
  /** The element holding the stacked pages. */
  sheetRef: RefObject<HTMLDivElement | null>
}

/**
 * Everything the pointer does on the sheet. Dragging moves the real elements with a CSS
 * `translate` while the pointer is down — no re-layout per frame — and commits to the store
 * once, on release, as one undo step; then everything that moved glides from where it was
 * shown to where the new layout put it.
 *
 * - **Grid mode:** a block dropped on another takes its place (the order of guests or tables).
 *   While dragging, the others already slide to where the drop would leave them (the layout
 *   is recomputed once per change of target, not per frame).
 * - **Free mode:** blocks go where they are dropped, on any page, snapping to the edges and
 *   centres of the blocks around them (Alt turns snapping off). A selection moves together.
 * - **The hall plan** is always free; its first move or resize pins every table and hall item.
 * - **A name inside a table** is dragged on its own, in any mode: over a table, the names there
 *   make room where it would go (those it left close up, the tables resize and move), and the
 *   drop seats the guest there — at another table, or elsewhere in its own.
 * - **The corner handle** resizes a block: its width (the text re-wraps) and a least height. In
 *   a grid it stays within its column; place cards all take the new card size.
 * - **Empty paper:** a drag draws a selection rectangle; Shift/Ctrl+click adds to a selection.
 */
export const useCanvasInteraction = ({ layout, scale, sheetRef }: Options) => {
  const selection = useListEditorStore.use.selection()
  // Everything on the hall plan goes where it is dropped.
  const mode = useListEditorStoreBase((state) => (state.doc?.design.kind === 'plan' ? 'free' : (state.doc?.design.layout.mode ?? 'grid')))
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [guides, setGuides] = useState<Guide[]>([])
  const [marquee, setMarqueeState] = useState<Marquee | null>(null)
  const dragRef = useRef<Drag | null>(null)
  /** The last press on a block or a name: what it was, whether it was already selected, whether it moved. */
  const pressRef = useRef<{ id: string; wasSelected: boolean; moved: boolean } | null>(null)
  /** Where a click opened the text being edited (a character offset). */
  const caretRef = useRef<number | undefined>(undefined)
  const marqueeRef = useRef<Marquee | null>(null)
  const layoutRef = useRef(layout)
  const scaleRef = useRef(scale)
  const modeRef = useRef(mode)
  useEffect(() => {
    layoutRef.current = layout
    scaleRef.current = scale
    modeRef.current = mode
  })

  const setMarquee = (next: Marquee | null) => {
    marqueeRef.current = next
    setMarqueeState(next)
  }

  const pxPerMm = (): number => scaleRef.current * MM_TO_PX

  /** The page under a point (the nearest one, between pages), and the point in its mm. */
  const pageAt = (clientX: number, clientY: number): { page: number; x: number; y: number } | null => {
    const sections = sheetRef.current?.querySelectorAll<HTMLElement>('section[data-page]')
    if (!sections?.length) return null
    let best: { page: number; rect: DOMRect; distance: number } | null = null
    for (const section of sections) {
      const rect = section.getBoundingClientRect()
      const distance = clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0
      if (!best || distance < best.distance) best = { page: Number(section.dataset.page), rect, distance }
    }
    if (!best) return null
    const k = pxPerMm()
    return { page: best.page, x: (clientX - best.rect.left) / k, y: (clientY - best.rect.top) / k }
  }

  const elementsOf = (ids: string[]): HTMLElement[] => {
    const root = sheetRef.current
    if (!root) return []
    return ids.flatMap((id) => Array.from(root.querySelectorAll<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`)))
  }

  /** The dragged element, under the pointer and above the rest. */
  const lift = (element: HTMLElement, dx: number, dy: number) => {
    element.style.translate = `${dx}mm ${dy}mm`
    element.style.zIndex = '20'
    element.classList.add('sh-dragging')
  }

  /**
   * Grid mode: the block of the dragged one's kind nearest the pointer, on the page under it.
   * Measured on the layout as it was when the drag began, not on the sliding elements, so a
   * block making room never moves out from under the pointer and back.
   */
  const sortTarget = (drag: BlockDrag, clientX: number, clientY: number): string | null => {
    const at = pageAt(clientX, clientY)
    if (!at) return drag.target
    let best: { id: string; distance: number } | null = null
    for (const block of layoutRef.current.blocks) {
      if (block.page !== at.page || block.type !== drag.primary.type) continue
      const inside = at.x >= block.x && at.x <= block.x + block.w && at.y >= block.y && at.y <= block.y + block.h
      const distance = inside ? 0 : Math.hypot(at.x - (block.x + block.w / 2), at.y - (block.y + block.h / 2))
      if (!best || distance < best.distance) best = { id: block.id, distance }
    }
    return !best || best.id === drag.primary.id ? null : best.id
  }

  /** Slides every other block of the dragged one's kind to where dropping it now would leave them. */
  const shuffle = (drag: BlockDrag) => {
    const root = sheetRef.current
    const doc = useListEditorStoreBase.getState().doc
    if (!root || !doc) return
    root.dataset.sorting = ''
    const sheet = layoutRef.current
    const preview = drag.target ? blockIndex(layoutSheet(reordered(doc, drag.primary, drag.target), measureText)) : null
    const stride = sheet.height + PAGE_GAP_MM
    const elements = new Map<string, HTMLElement[]>()
    for (const element of root.querySelectorAll<HTMLElement>('[data-block-id]')) {
      const id = element.dataset.blockId ?? ''
      elements.set(id, [...(elements.get(id) ?? []), element])
    }
    for (const block of blockIndex(sheet).values()) {
      if (block.id === drag.primary.id || block.type !== drag.primary.type) continue
      const to = preview?.get(block.id)
      const dx = to ? to.x - block.x : 0
      const dy = to ? to.y - block.y + (to.page - block.page) * stride : 0
      const value = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? '' : `${dx}mm ${dy}mm`
      for (const element of elements.get(block.id) ?? []) element.style.translate = value
    }
  }

  /** The tables and names as they stand, relative to the sheet's corner: measured once per drag. */
  const nameBoxes = (): NonNullable<NameDrag['boxes']> => {
    const root = sheetRef.current
    if (!root) return { tables: [], names: [] }
    const origin = root.getBoundingClientRect()
    const boxOf = (element: HTMLElement): Box => {
      const rect = element.getBoundingClientRect()
      return {
        left: rect.left - origin.left,
        top: rect.top - origin.top,
        right: rect.right - origin.left,
        bottom: rect.bottom - origin.top,
      }
    }
    return {
      tables: [...root.querySelectorAll<HTMLElement>('[data-seats]')].map((element) => ({
        id: element.dataset.blockId ?? '',
        box: boxOf(element),
      })),
      names: [...root.querySelectorAll<HTMLElement>('[data-guest-id]')].map((element) => ({
        id: element.dataset.guestId ?? '',
        tableId: element.closest<HTMLElement>('[data-block-id]')?.dataset.blockId ?? '',
        box: boxOf(element),
      })),
    }
  }

  /**
   * The seat the dragged name is over: in the table under the pointer — or, failing that, under
   * the name's centre — before the first name whose middle is below the name's own. Measured on
   * the sheet as the drag found it, so names making room never move out from under the pointer
   * and back.
   */
  const seatAt = (drag: NameDrag, clientX: number, clientY: number): Seat | null => {
    const root = sheetRef.current
    if (!root || !drag.boxes) return null
    const origin = root.getBoundingClientRect()
    const y = clientY + drag.grab.y - origin.top
    const over = (x: number) =>
      drag.boxes?.tables.find(({ box }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
    const table = over(clientX - origin.left) ?? over(clientX + drag.grab.x - origin.left)
    if (!table) return null
    const next = drag.boxes.names.find(
      (name) => name.tableId === table.id && name.id !== drag.guestId && (name.box.top + name.box.bottom) / 2 > y
    )
    return { tableId: table.id, beforeId: next?.id ?? null }
  }

  /** Puts back the sizes a preview gave the tables. */
  const restoreSizes = (drag: NameDrag) => {
    for (const [element, size] of drag.sizes) Object.assign(element.style, size)
    drag.sizes.clear()
  }

  /**
   * Slides the names and tables to where dropping the name on `drag.seat` would leave them: the
   * names below its old place close up, those below its new one make room, and the tables grow,
   * shrink and move as the new layout has them.
   */
  const shuffleNames = (drag: NameDrag) => {
    const root = sheetRef.current
    const doc = useListEditorStoreBase.getState().doc
    if (!root || !doc) return
    root.dataset.sorting = ''
    const sheet = layoutRef.current
    const preview = drag.seat ? layoutSheet(reseated(doc, drag.guestId, drag.seat), measureText) : sheet
    drag.changes = seatingOf(preview) !== seatingOf(sheet)
    const target = drag.changes ? preview : sheet
    const to = blockIndex(target)
    const nameLH = lineHeight(doc.design.type.name, doc.design.textScale)
    const fromSpots = nameSpots(sheet, nameLH)
    const toSpots = nameSpots(target, nameLH)
    const stride = sheet.height + PAGE_GAP_MM
    const ownTable = drag.table?.dataset.blockId
    drag.tableShift = { dx: 0, dy: 0 }
    restoreSizes(drag)

    for (const block of blockIndex(sheet).values()) {
      if (!isSeatBlock(block)) continue
      const next = to.get(block.id)
      const dx = next ? next.x - block.x : 0
      const dy = next ? next.y - block.y + (next.page - block.page) * stride : 0
      if (block.id === ownTable) drag.tableShift = { dx, dy }
      for (const element of elementsOf([block.id])) {
        element.style.translate = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? '' : `${dx}mm ${dy}mm`
        if (next && (Math.abs(next.h - block.h) >= 0.01 || Math.abs(next.w - block.w) >= 0.01)) {
          drag.sizes.set(element, { width: element.style.width, height: element.style.height })
          element.style.height = `${next.h}mm`
          element.style.width = `${next.w}mm`
        }
      }
    }
    // A name moves within its own table (the table carries it): from one spot to the other.
    for (const element of root.querySelectorAll<HTMLElement>('[data-guest-id]')) {
      const id = element.dataset.guestId ?? ''
      if (id === drag.guestId) continue
      const from = fromSpots.get(id)
      const spot = from ? (toSpots.get(id) ?? from) : null
      const dx = from && spot ? spot.x - from.x : 0
      const dy = from && spot ? spot.y - from.y : 0
      element.style.translate = Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? '' : `${dx}mm ${dy}mm`
    }
    // Its own table may have slid: the name stays under the pointer.
    lift(drag.element, drag.lastDx - drag.tableShift.dx, drag.lastDy - drag.tableShift.dy)
    setDropTarget(drag.changes && drag.seat && drag.seat.tableId !== ownTable ? drag.seat.tableId : null)
  }

  /** Where every block and table name is on screen, before a drop re-renders them. */
  const capture = (): Map<string, DOMRect> => {
    const rects = new Map<string, DOMRect>()
    for (const element of sheetRef.current?.querySelectorAll<HTMLElement>('[data-block-id], [data-guest-id]') ?? [])
      rects.set(flipKey(element), element.getBoundingClientRect())
    return rects
  }

  /**
   * Once the store has re-rendered (synchronously, through `flushSync`): drops every drag-time
   * translate, then moves each element back to where `before` saw it and lets it glide to its
   * new place. Reads and writes are batched — one reflow for the blocks, one for the names
   * (measured inside their already-offset tables).
   */
  const settle = (before: Map<string, DOMRect>) => {
    const root = sheetRef.current
    if (!root) return
    delete root.dataset.sorting
    const k = pxPerMm()
    const blocks = [...root.querySelectorAll<HTMLElement>('[data-block-id]')]
    const names = [...root.querySelectorAll<HTMLElement>('[data-guest-id]')]
    const all = [...blocks, ...names]
    const lifted = all.filter((element) => element.classList.contains('sh-dragging'))
    // A name is lifted with its table, or it would glide home under the tables around.
    for (const element of [...lifted]) {
      const table = element.dataset.guestId ? element.closest<HTMLElement>('[data-seats]') : null
      if (table) lifted.push(table)
    }
    for (const element of all) {
      element.style.transition = 'none'
      element.style.translate = ''
      element.classList.remove('sh-dragging')
      if (!lifted.includes(element)) element.style.zIndex = ''
    }
    const moving: HTMLElement[] = []
    const offset = (elements: HTMLElement[]) => {
      const deltas = elements.map((element) => {
        const was = before.get(flipKey(element))
        if (!was) return null
        const now = element.getBoundingClientRect()
        return { dx: (was.left - now.left) / k, dy: (was.top - now.top) / k }
      })
      elements.forEach((element, i) => {
        const delta = deltas[i]
        if (!delta || (Math.abs(delta.dx) < 0.05 && Math.abs(delta.dy) < 0.05)) return
        element.style.translate = `${delta.dx}mm ${delta.dy}mm`
        moving.push(element)
      })
    }
    offset(blocks)
    offset(names)
    // The start positions are laid out before the transition is switched on.
    void root.offsetWidth
    for (const element of all) element.style.transition = moving.includes(element) ? SETTLE : ''
    for (const element of moving) element.style.translate = ''
    window.setTimeout(() => {
      for (const element of moving) element.style.transition = ''
      for (const element of lifted) element.style.zIndex = ''
    }, SETTLE_MS + 50)
  }

  /** Free placement with snapping: the primary block's new corner and the guides it met. */
  const place = (drag: BlockDrag, clientX: number, clientY: number, snap: boolean) => {
    const at = pageAt(clientX, clientY)
    if (!at) return null
    const sheet = layoutRef.current
    const { primary } = drag
    let x = at.x - drag.grabX
    let y = at.y - drag.grabY
    const found: Guide[] = []
    if (snap) {
      const others = sheet.blocks.filter((block) => block.page === at.page && !drag.ids.includes(block.id))
      // The same few screen pixels at any zoom.
      const reach = SNAP_PX / pxPerMm()
      /**
       * One axis: each of the dragged block's edges against the same edge of another block, its
       * centre against their centres — the line of another object it meets, nearest first; null,
       * none in reach.
       */
      const snapAxis = (start: number, size: number, axis: 'x' | 'y') => {
        const near = (b: SheetBlock) => (axis === 'x' ? [b.x, b.w] : [b.y, b.h])
        let best: { delta: number; at: number } | null = null
        for (const block of others) {
          const [from, length] = near(block)
          // Left to left, centre to centre, right to right (top, middle, bottom on the other axis).
          const pairs: [number, number][] = [
            [start, from],
            [start + size / 2, from + length / 2],
            [start + size, from + length],
          ]
          for (const [edge, line] of pairs) {
            const delta = line - edge
            if (Math.abs(delta) <= reach && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at: line }
          }
        }
        return best
      }
      const sx = snapAxis(x, primary.w, 'x')
      const sy = snapAxis(y, primary.h, 'y')
      if (sx) x += sx.delta
      if (sy) y += sy.delta
      /** The guide along `line`: from the dragged block to the farthest block on that line. */
      const guideAlong = (axis: 'x' | 'y', line: number) => {
        const lines = (b: { x: number; y: number; w: number; h: number }) =>
          axis === 'x' ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]
        const span = (b: { x: number; y: number; w: number; h: number }) => (axis === 'x' ? [b.y, b.y + b.h] : [b.x, b.x + b.w])
        const moved = { x, y, w: primary.w, h: primary.h }
        const met = [moved, ...others.filter((b) => lines(b).some((value) => Math.abs(value - line) < 0.05))]
        const ends = met.flatMap(span)
        found.push({ page: at.page, axis, at: line, from: Math.min(...ends), to: Math.max(...ends) })
      }
      if (sx) guideAlong('x', sx.at)
      if (sy) guideAlong('y', sy.at)
    }
    return { position: clampToPage({ page: at.page, x, y }, primary, sheet), guides: found }
  }

  /** The size the pointer asks for, kept on the page (and in its column, in a grid). */
  const resized = (drag: ResizeDrag, clientX: number, clientY: number): Size => {
    const k = pxPerMm()
    const sheet = layoutRef.current
    const { block } = drag
    const w = block.w + (clientX - drag.startX) / k
    const h = block.h + (clientY - drag.startY) / k
    if (block.type === 'card') return { w: clamp(w, CARD_LIMITS.minW, Math.min(CARD_LIMITS.maxW, sheet.area.w)), h }
    const maxW =
      modeRef.current === 'free' ? sheet.width - block.x : isFreeBlock(block) ? sheet.area.w : sheet.column
    return {
      w: clamp(w, MIN_BLOCK_SIZE.w, maxW),
      h: clamp(h, MIN_BLOCK_SIZE.h, sheet.height - block.y),
    }
  }

  const applySize = (drag: ResizeDrag) => {
    const size = drag.next
    const store = useListEditorStoreBase.getState()
    if (!size || !store.doc) return
    const pin = unpinnedPlan(store.doc, layoutRef.current)
    if (drag.block.type === 'card') {
      // Cards are cut from one sheet: they share a size. A tent card's block is two faces.
      const faces = store.doc.design.layout.cardFold ? 2 : 1
      const cardHeight = clamp(size.h / faces, CARD_LIMITS.minH, CARD_LIMITS.maxH)
      store.setLayout({ cardWidth: round(size.w, 0.5), cardHeight: round(cardHeight, 0.5) })
      return
    }
    store.setSize(drag.block.id, { w: round(size.w), h: round(size.h) }, Object.keys(pin).length ? pin : undefined)
  }

  const onMove = (event: PointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    if (drag.type === 'resize') {
      drag.next = resized(drag, event.clientX, event.clientY)
      // The sheet re-lays out on a size change: at most once a frame, however fast the pointer.
      if (!drag.frame)
        drag.frame = requestAnimationFrame(() => {
          drag.frame = 0
          applySize(drag)
        })
      return
    }
    if (drag.type === 'marquee') {
      const current = marqueeRef.current
      const at = pageAt(event.clientX, event.clientY)
      if (!current || !at) return
      // Kept to the page it started on.
      const sheet = layoutRef.current
      const x1 = at.page === current.page ? at.x : at.page > current.page ? sheet.width : 0
      const y1 = at.page === current.page ? at.y : at.page > current.page ? sheet.height : 0
      setMarquee({ ...current, x1, y1 })
      return
    }
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD_PX) return
    // The closed hand for the whole drag, whatever the pointer crosses (`sheet.css`).
    if (!drag.moved) document.documentElement.dataset.canvasDragging = ''
    drag.moved = true
    if (pressRef.current) pressRef.current.moved = true
    const k = pxPerMm()
    const dx = (event.clientX - drag.startX) / k
    const dy = (event.clientY - drag.startY) / k

    if (drag.type === 'name') {
      if (!drag.boxes) {
        drag.boxes = nameBoxes()
        // Its table above the rest, so the name it carries passes over the other tables.
        drag.table = drag.element.closest<HTMLElement>('[data-seats]')
        if (drag.table) drag.table.style.zIndex = '20'
      }
      drag.lastDx = dx
      drag.lastDy = dy
      lift(drag.element, dx - drag.tableShift.dx, dy - drag.tableShift.dy)
      const seat = seatAt(drag, event.clientX, event.clientY)
      if (seat?.tableId === drag.seat?.tableId && seat?.beforeId === drag.seat?.beforeId) return
      drag.seat = seat
      shuffleNames(drag)
      return
    }

    if (drag.free) {
      const placed = place(drag, event.clientX, event.clientY, !event.altKey)
      if (!placed) return
      const sheet = layoutRef.current
      drag.result = {
        dx: placed.position.x - drag.primary.x,
        dy: placed.position.y - drag.primary.y,
        dpage: placed.position.page - drag.primary.page,
      }
      const visualDy = drag.result.dy + drag.result.dpage * (sheet.height + PAGE_GAP_MM)
      for (const element of elementsOf(drag.ids)) lift(element, drag.result.dx, visualDy)
      // Only when they change: a new array every frame would re-render the canvas every frame.
      setGuides((current) => (sameGuides(current, placed.guides) ? current : placed.guides))
      return
    }

    for (const element of elementsOf([drag.primary.id])) lift(element, dx, dy)
    const target = sortTarget(drag, event.clientX, event.clientY)
    if (target === drag.target) return
    drag.target = target
    shuffle(drag)
  }

  /**
   * A drop, committed: the store and the sheet re-render before this returns, the sheet from the
   * new document itself, not its deferred copy, so `settle` glides from the dropped place to
   * the new layout with nothing drawn in between.
   */
  const commit = (change: () => void) =>
    flushSync(() => {
      useEditorUiStoreBase.getState().setDrawNow(true)
      change()
    })

  const onFinish = (event: PointerEvent) => {
    const drag = dragRef.current
    dragRef.current = null
    delete document.documentElement.dataset.canvasDragging
    setDropTarget(null)
    setGuides([])
    const store = useListEditorStoreBase.getState()
    const doc = store.doc
    const cancelled = event.type === 'pointercancel'
    if (!drag || !doc) return

    if (drag.type === 'resize') {
      cancelAnimationFrame(drag.frame)
      if (!cancelled) applySize(drag)
      document.documentElement.style.cursor = ''
      for (const element of elementsOf([drag.block.id])) delete element.dataset.resizing
      return
    }

    if (drag.type === 'marquee') {
      const box = marqueeRef.current
      setMarquee(null)
      if (!box || cancelled) return
      const left = Math.min(box.x0, box.x1)
      const right = Math.max(box.x0, box.x1)
      const top = Math.min(box.y0, box.y1)
      const bottom = Math.max(box.y0, box.y1)
      // A click on empty paper (no rectangle drawn) clears the selection.
      if (right - left < 0.5 && bottom - top < 0.5) {
        if (!drag.additive) store.select([])
        return
      }
      const hit = layoutRef.current.blocks
        .filter((b) => b.page === box.page && b.x < right && b.x + b.w > left && b.y < bottom && b.y + b.h > top)
        .map((b) => b.id)
      store.select([...new Set(drag.additive ? [...store.selection, ...hit] : hit)])
      return
    }

    const before = capture()

    if (drag.type === 'name') {
      // The tables take their sizes from the store again (the same ones, once it has the drop).
      restoreSizes(drag)
      const seat = drag.seat
      commit(() => {
        if (!drag.moved || cancelled || !seat || !drag.changes) return
        // A guest placed by hand: the printed order is the list's own from now on.
        if (doc.design.layout.sort !== 'manual') store.sortGuests(doc.design.layout.sort)
        store.seatGuest(drag.guestId, seat.tableId, seat.beforeId)
      })
      settle(before)
      return
    }

    if (!drag.moved || cancelled) {
      settle(before)
      return
    }

    if (drag.free) {
      const index = blockIndex(layoutRef.current)
      const positions: Record<string, Position> = unpinnedPlan(doc, layoutRef.current)
      for (const id of drag.ids) {
        const block = index.get(id)
        if (!block) continue
        const next = clampToPage(
          { page: block.page + drag.result.dpage, x: block.x + drag.result.dx, y: block.y + drag.result.dy },
          block,
          layoutRef.current
        )
        positions[id] = { page: next.page, x: round(next.x), y: round(next.y) }
      }
      commit(() => store.setPositions(positions))
      settle(before)
      return
    }

    const sortTo = drag.target
    commit(() => {
      if (!sortTo) return
      if (drag.primary.type === 'table') {
        store.moveTable(drag.primary.id, beforeFor(doc.content.tables, drag.primary.id, sortTo))
        return
      }
      // A guest or a card: the printed order is the list's own once it is manual.
      if (doc.design.layout.sort !== 'manual') store.sortGuests(doc.design.layout.sort)
      const guests = useListEditorStoreBase.getState().doc?.content.guests ?? []
      store.moveGuest(drag.primary.id, beforeFor(guests, drag.primary.id, sortTo))
    })
    settle(before)
  }

  // Window listeners are attached once per drag; they call the latest handlers through refs.
  const moveRef = useRef(onMove)
  const finishRef = useRef(onFinish)
  useEffect(() => {
    moveRef.current = onMove
    finishRef.current = onFinish
  })
  /** Detaches the current drag's listeners, if a drag is under way. */
  const stopRef = useRef<(() => void) | null>(null)
  const startListening = () => {
    stopRef.current?.()
    const controller = new AbortController()
    const { signal } = controller
    // Pointer moves come faster than the screen draws: only the latest one is handled, once a frame.
    let pending: PointerEvent | null = null
    let frame = 0
    const flush = () => {
      cancelAnimationFrame(frame)
      frame = 0
      const event = pending
      pending = null
      if (event) moveRef.current(event)
    }
    const finish = (event: PointerEvent) => {
      controller.abort()
      stopRef.current = null
      // The last move first: the drop lands where the pointer was let go.
      if (event.type !== 'pointercancel') flush()
      else cancelAnimationFrame(frame)
      finishRef.current(event)
    }
    window.addEventListener(
      'pointermove',
      (event) => {
        pending = event
        if (!frame) frame = requestAnimationFrame(flush)
      },
      { signal }
    )
    window.addEventListener('pointerup', finish, { signal })
    window.addEventListener('pointercancel', finish, { signal })
    stopRef.current = () => {
      cancelAnimationFrame(frame)
      controller.abort()
    }
  }
  // Unmounting mid-drag leaves no listeners behind.
  useEffect(
    () => () => {
      stopRef.current?.()
      delete document.documentElement.dataset.canvasDragging
    },
    []
  )

  const onBlockPointerDown = (event: ReactPointerEvent, block: SheetBlock) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('input, textarea')) return
    event.stopPropagation()
    const store = useListEditorStoreBase.getState()
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      store.toggleSelect(block.id)
      return
    }
    const ids = store.selection.includes(block.id) ? store.selection : [block.id]
    pressRef.current = { id: block.id, wasSelected: store.selection.includes(block.id), moved: false }
    if (!store.selection.includes(block.id)) store.select([block.id])
    const index = blockIndex(layoutRef.current)
    const at = pageAt(event.clientX, event.clientY)
    dragRef.current = {
      type: 'block',
      primary: block,
      ids: ids.filter((id) => index.has(id)),
      startX: event.clientX,
      startY: event.clientY,
      grabX: at ? at.x - block.x : 0,
      grabY: at ? at.y - block.y : 0,
      moved: false,
      free: modeRef.current === 'free' || isFreeBlock(block),
      result: { dx: 0, dy: 0, dpage: 0 },
      target: null,
    }
    startListening()
  }

  const onResizePointerDown = (event: ReactPointerEvent, block: SheetBlock) => {
    // Tables and hall items only (the blocks with a handle); every other block is moved, not sized.
    if (event.button !== 0 || !(block.type === 'table' || block.type === 'plantable' || block.type === 'venue')) return
    event.stopPropagation()
    event.preventDefault()
    const store = useListEditorStoreBase.getState()
    if (store.selection.length !== 1 || store.selection[0] !== block.id) store.select([block.id])
    // Never a click: the text under the corner must not open for typing.
    pressRef.current = { id: block.id, wasSelected: false, moved: true }
    dragRef.current = { type: 'resize', block, startX: event.clientX, startY: event.clientY, next: null, frame: 0 }
    // A data attribute, not a class: React rewrites `className` when the selection re-renders.
    for (const element of elementsOf([block.id])) element.dataset.resizing = ''
    document.documentElement.style.cursor = 'nwse-resize'
    startListening()
  }

  const onNamePointerDown = (event: ReactPointerEvent, guestId: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('input, textarea')) return
    event.stopPropagation()
    const store = useListEditorStoreBase.getState()
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      store.toggleSelect(guestId)
      return
    }
    pressRef.current = { id: guestId, wasSelected: store.selection.includes(guestId), moved: false }
    store.select([guestId])
    const element = event.currentTarget as HTMLElement
    const rect = element.getBoundingClientRect()
    dragRef.current = {
      type: 'name',
      guestId,
      element,
      startX: event.clientX,
      startY: event.clientY,
      grab: { x: rect.left + rect.width / 2 - event.clientX, y: rect.top + rect.height / 2 - event.clientY },
      moved: false,
      table: null,
      boxes: null,
      seat: null,
      changes: false,
      tableShift: { dx: 0, dy: 0 },
      lastDx: 0,
      lastDy: 0,
      sizes: new Map(),
    }
    startListening()
  }

  /** Around the blocks: empty paper starts a selection rectangle, the desk clears the selection. */
  const onBackgroundPointerDown = (event: ReactPointerEvent) => {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('[data-block-id], input, button, [data-canvas-ui]')) return
    const store = useListEditorStoreBase.getState()
    const at = target.closest('section[data-page]') ? pageAt(event.clientX, event.clientY) : null
    if (!at) {
      store.select([])
      return
    }
    dragRef.current = { type: 'marquee', additive: event.shiftKey || event.ctrlKey || event.metaKey }
    setMarquee({ page: at.page, x0: at.x, y0: at.y, x1: at.x, y1: at.y })
    startListening()
  }

  const interaction = useMemo<SheetInteraction>(
    () => ({
      selection: new Set(selection),
      dropTarget,
      editing,
      onBlockPointerDown,
      onNamePointerDown,
      onResizePointerDown,
      onEdit: (target, caret) => {
        caretRef.current = caret
        setEditing(target)
      },
      clickOpensEditor: (target) => {
        const press = pressRef.current
        return Boolean(press && press.id === targetBlockId(target) && press.wasSelected && !press.moved)
      },
      renderEditor: (target) => <InlineEditor target={target} caret={caretRef.current} onDone={() => setEditing(null)} />,
    }),
    // The handlers read everything else through refs and the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selection, dropTarget, editing]
  )

  /** Opens a text from outside the sheet (the toolbar): the caret at its end. */
  const openEditor = useCallback((target: EditTarget | null) => {
    caretRef.current = undefined
    setEditing(target)
  }, [])

  return { interaction, guides, marquee, editing, setEditing: openEditor, onBackgroundPointerDown }
}
