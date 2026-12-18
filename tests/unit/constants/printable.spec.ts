import { describe, expect, it } from 'vitest'
import { processAccessResponse } from '@api/purchases/processors'
import type { PrintKind, SheetShape } from '@store/lists/single/types'
import { accessAfterPurchase, accessDaysLeft, isAccessActive, PASS_DAYS } from '@constants/pricing'
import { FREE_TEMPLATE_ID, isPrintable, type TemplateId } from '@constants/templates'
import { freePrintDesign, templateDesign } from '@helpers/listFactory'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 9, 12)

describe('isPrintable', () => {
  const design = (templateId: TemplateId, shape: SheetShape = 'rectangle', kind: PrintKind = 'seating') => ({ templateId, shape, kind })

  it('prints the free template with or without a pass', () => {
    expect(isPrintable(design(FREE_TEMPLATE_ID), false)).toBe(true)
    expect(isPrintable(design(FREE_TEMPLATE_ID), true)).toBe(true)
  })

  it('prints a premium template only while a pass runs', () => {
    expect(isPrintable(design('ivory'), false)).toBe(false)
    expect(isPrintable(design('ivory'), true)).toBe(true)
  })

  it('prints a shaped sheet only while a pass runs; place cards are rectangles whatever the shape', () => {
    expect(isPrintable(design(FREE_TEMPLATE_ID, 'oval'), false)).toBe(false)
    expect(isPrintable(design(FREE_TEMPLATE_ID, 'oval'), true)).toBe(true)
    expect(isPrintable(design(FREE_TEMPLATE_ID, 'oval', 'cards'), false)).toBe(true)
  })
})

describe('freePrintDesign', () => {
  it('restyles in the free template, on a rectangle', () => {
    const shaped = templateDesign('ivory', 'plan', 'arch')
    const free = freePrintDesign(shaped)
    expect(free.templateId).toBe(FREE_TEMPLATE_ID)
    expect(free.shape).toBe('rectangle')
    expect(free.kind).toBe('plan')
    expect(isPrintable(free, false)).toBe(true)
  })
})

describe('access window helpers', () => {
  it('runs until its end, not at it', () => {
    expect(isAccessActive(null, NOW)).toBe(false)
    expect(isAccessActive(NOW + 1, NOW)).toBe(true)
    expect(isAccessActive(NOW, NOW)).toBe(false)
  })

  it('counts a started day as a day left', () => {
    expect(accessDaysLeft(NOW + PASS_DAYS * DAY, NOW)).toBe(PASS_DAYS)
    expect(accessDaysLeft(NOW + 2.1 * DAY, NOW)).toBe(3)
    expect(accessDaysLeft(NOW - DAY, NOW)).toBe(0)
    expect(accessDaysLeft(null, NOW)).toBe(0)
  })

  it('reads a pass just bought as PASS_DAYS, though the page clock lags the server', () => {
    // `useNow` rounds down to the minute; the device may also run a little behind.
    expect(accessDaysLeft(NOW + PASS_DAYS * DAY + 59 * 1000, NOW)).toBe(PASS_DAYS)
    expect(accessDaysLeft(NOW + PASS_DAYS * DAY + 20 * 60 * 1000, NOW)).toBe(PASS_DAYS)
    // Two passes stacked still read both.
    expect(accessDaysLeft(NOW + 2 * PASS_DAYS * DAY + 59 * 1000, NOW)).toBe(2 * PASS_DAYS)
  })

  it('shows a day left until the very end', () => {
    expect(accessDaysLeft(NOW + 10 * 60 * 1000, NOW)).toBe(1)
  })

  it('adds a new pass on top of a running one, else from now', () => {
    expect(accessAfterPurchase(null, NOW)).toBe(NOW + PASS_DAYS * DAY)
    expect(accessAfterPurchase(NOW - 5 * DAY, NOW)).toBe(NOW + PASS_DAYS * DAY)
    expect(accessAfterPurchase(NOW + 5 * DAY, NOW)).toBe(NOW + (5 + PASS_DAYS) * DAY)
  })
})

describe('processAccessResponse', () => {
  it('reads the end date and the payment status', () => {
    const until = new Date(NOW).toISOString()
    expect(processAccessResponse({ value: { accessUntil: until, payment: 'succeeded' }, error: null })).toEqual({ until: NOW, payment: 'succeeded' })
  })

  it('treats no date, or an unreadable one, as no access', () => {
    expect(processAccessResponse({ value: { accessUntil: null, payment: null }, error: null })).toEqual({ until: null, payment: null })
    expect(processAccessResponse({ value: { accessUntil: 'soon', payment: null }, error: null })).toEqual({ until: null, payment: null })
  })
})
