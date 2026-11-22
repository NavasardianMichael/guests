import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListDocument } from '@store/lists/single/types'
import { ERROR_CODES } from '@constants/errors'
import { importDraft, importLocalDrafts } from '@helpers/draftImport'
import { listLocalDrafts, readMovedDraft, startLocalDraft, writeLocalDraft } from '@helpers/localDraft'

vi.mock('@helpers/reportError', () => ({ reportError: () => undefined }))

const createListAPI = vi.fn<(doc: ListDocument) => Promise<{ id: string }>>()

const fakeStorage = (): Storage => {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  }
}

const doc = (title: string) => ({ title, content: { guests: [] }, design: { templateId: 'free', layout: {} } }) as unknown as ListDocument

/** An edited draft (an unedited one gives way to the next one started). */
const draft = (title: string, savedAt: string): string => {
  const id = startLocalDraft(doc(title))!
  writeLocalDraft(id, doc(title))
  const key = `guests:draft:v2:${id}`
  window.localStorage.setItem(key, JSON.stringify({ ...JSON.parse(window.localStorage.getItem(key)!), savedAt }))
  return id
}

const limitReached = (): AxiosError => {
  const error = new AxiosError('List limit reached', 'ERR_BAD_REQUEST')
  error.response = {
    status: 409,
    statusText: 'Conflict',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, data: null, error: { code: ERROR_CODES.listLimitReached, message: 'List limit reached' } },
  }
  return error
}

let created = 0

beforeEach(async () => {
  // A finished move is forgotten on the next tick (dedupe's hold), as between two visits.
  await new Promise((resolve) => setTimeout(resolve, 0))
  vi.stubGlobal('window', { localStorage: fakeStorage() })
  created = 0
  createListAPI.mockReset()
  createListAPI.mockImplementation(async () => ({ id: `list-${++created}` }))
})

describe('saving drafts to the account', () => {
  it('moves every draft, oldest first, and empties this browser', async () => {
    draft('newer', '2026-02-01T00:00:00.000Z')
    draft('older', '2026-01-01T00:00:00.000Z')

    const result = await importLocalDrafts(createListAPI)

    expect(result).toEqual({ moved: 2, left: 0, error: null })
    expect(createListAPI.mock.calls.map(([payload]) => (payload as ListDocument).title)).toEqual(['older', 'newer'])
    expect(listLocalDrafts()).toEqual([])
  })

  it('stops at a full account and keeps what it could not move', async () => {
    draft('first', '2026-01-01T00:00:00.000Z')
    const second = draft('second', '2026-02-01T00:00:00.000Z')
    createListAPI.mockImplementationOnce(async () => ({ id: 'list-1' })).mockImplementationOnce(async () => {
      throw limitReached()
    })

    const result = await importLocalDrafts(createListAPI)

    expect(result.moved).toBe(1)
    expect(result.left).toBe(1)
    expect(listLocalDrafts().map((item) => item.id)).toEqual([second])
  })

  it('a draft already moved is not uploaded again: its old link finds the list', async () => {
    const id = draft('a', '2026-01-01T00:00:00.000Z')
    await expect(importDraft(id, createListAPI)).resolves.toEqual({ status: 'moved', listId: 'list-1' })
    expect(readMovedDraft(id)?.listId).toBe('list-1')

    window.localStorage.setItem(
      'guests:draft-moved:v1:draft-gone',
      JSON.stringify({ listId: 'list-9', savedAt: '2026-01-01T00:00:00.000Z', at: new Date().toISOString() })
    )
    await expect(importDraft('draft-gone', createListAPI)).resolves.toEqual({ status: 'moved', listId: 'list-9' })
    expect(createListAPI).toHaveBeenCalledTimes(1)
  })

  it('a copy left behind after its upload is cleared, not uploaded twice', async () => {
    const id = draft('a', '2026-01-01T00:00:00.000Z')
    window.localStorage.setItem(
      `guests:draft-moved:v1:${id}`,
      JSON.stringify({ listId: 'list-0', savedAt: '2026-01-01T00:00:00.000Z', at: new Date().toISOString() })
    )

    await expect(importDraft(id, createListAPI)).resolves.toEqual({ status: 'moved', listId: 'list-0' })
    expect(createListAPI).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(`guests:draft:v2:${id}`)).toBeNull()
  })

  it('a draft edited after it was moved is saved again, so the edit is not lost', async () => {
    const id = draft('edited later', '2026-03-01T00:00:00.000Z')
    window.localStorage.setItem(
      `guests:draft-moved:v1:${id}`,
      JSON.stringify({ listId: 'list-0', savedAt: '2026-01-01T00:00:00.000Z', at: new Date().toISOString() })
    )

    await expect(importDraft(id, createListAPI)).resolves.toEqual({ status: 'moved', listId: 'list-1' })
    expect(createListAPI).toHaveBeenCalledTimes(1)
  })

  it('an unknown draft is missing', async () => {
    await expect(importDraft('draft-nothing', createListAPI)).resolves.toEqual({ status: 'missing' })
  })
})
