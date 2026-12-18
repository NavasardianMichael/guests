import { describe, expect, it } from 'vitest'
import { FREE_TEMPLATE_IDS } from '../../../server/src/lib/catalogue'
import { accessWindow, printedDesign, printTerms } from '../../../server/src/services/entitlement'
import { isUnusedSince, RETENTION_DAYS, retentionCutoff } from '../../../server/src/services/retention'

const DAY = 24 * 60 * 60 * 1000
const T0 = Date.UTC(2026, 10, 1)
const paid = (id: string, day: number) => ({ id, paidAt: new Date(T0 + day * DAY) })

describe('printTerms', () => {
  it('prints everything clean while a pass runs', () => {
    expect(printTerms({ templateId: 'ivory', active: true })).toEqual({ allowed: true, watermark: false, shaped: true })
    expect(printTerms({ templateId: FREE_TEMPLATE_IDS[0], active: true })).toEqual({ allowed: true, watermark: false, shaped: true })
  })

  it('without one, prints only the free template, with the "made with" line, as a rectangle', () => {
    expect(printTerms({ templateId: FREE_TEMPLATE_IDS[0], active: false })).toEqual({ allowed: true, watermark: true, shaped: false })
    expect(printTerms({ templateId: 'ivory', active: false })).toEqual({ allowed: false, watermark: true, shaped: false })
  })
})

describe('printedDesign', () => {
  it('prints the shape under a pass, and a rectangle without one', () => {
    const oval = { templateId: FREE_TEMPLATE_IDS[0], shape: 'oval' }
    expect(printedDesign(oval, { shaped: true })).toBe(oval)
    expect(printedDesign(oval, { shaped: false })).toEqual({ ...oval, shape: 'rectangle' })
    const rectangle = { ...oval, shape: 'rectangle' }
    expect(printedDesign(rectangle, { shaped: false })).toBe(rectangle)
  })
})

describe('accessWindow', () => {
  it('is empty with no payment', () => {
    expect(accessWindow([], 21)).toEqual({ until: null, chain: [] })
  })

  it('runs the pass days from the payment', () => {
    const window = accessWindow([paid('a', 0)], 21)
    expect(window.until).toEqual(new Date(T0 + 21 * DAY))
    expect(window.chain.map((p) => p.id)).toEqual(['a'])
  })

  it('adds a pass bought while one runs on top, whatever order the rows come in', () => {
    const window = accessWindow([paid('b', 10), paid('a', 0)], 21)
    expect(window.until).toEqual(new Date(T0 + 42 * DAY))
    expect(window.chain.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('starts a new window after a gap, leaving the old payments out of it', () => {
    const window = accessWindow([paid('a', 0), paid('b', 30)], 21)
    expect(window.until).toEqual(new Date(T0 + 51 * DAY))
    expect(window.chain.map((p) => p.id)).toEqual(['b'])
  })

  it('counts a payment made the moment the last one ends as a new window', () => {
    const window = accessWindow([paid('a', 0), paid('b', 21)], 21)
    expect(window.until).toEqual(new Date(T0 + 42 * DAY))
    expect(window.chain.map((p) => p.id)).toEqual(['b'])
  })
})

describe('retentionCutoff', () => {
  it('is a year back', () => {
    expect(RETENTION_DAYS).toBe(365)
    expect(retentionCutoff(new Date(T0))).toEqual(new Date(T0 - 365 * DAY))
  })
})

describe('isUnusedSince', () => {
  const cutoff = new Date(T0)
  const longAgo = new Date(T0 - 400 * DAY)
  const recently = new Date(T0 + 30 * DAY)

  it('removes only what was not used, not downloaded and had no access for the whole year', () => {
    expect(isUnusedSince({ lastUsedAt: longAgo, lastDownloadAt: null, accessUntil: null }, cutoff)).toBe(true)
    expect(isUnusedSince({ lastUsedAt: longAgo, lastDownloadAt: longAgo, accessUntil: new Date(T0 - DAY) }, cutoff)).toBe(true)
  })

  it('keeps it after any use, any download, or any access within the year', () => {
    expect(isUnusedSince({ lastUsedAt: recently, lastDownloadAt: null, accessUntil: null }, cutoff)).toBe(false)
    expect(isUnusedSince({ lastUsedAt: longAgo, lastDownloadAt: recently, accessUntil: null }, cutoff)).toBe(false)
    // A pass that ended inside the year counts: its days were in use.
    expect(isUnusedSince({ lastUsedAt: longAgo, lastDownloadAt: null, accessUntil: recently }, cutoff)).toBe(false)
  })
})
