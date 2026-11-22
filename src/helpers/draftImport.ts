import type { ListDocument } from '@store/lists/single/types'
import { ERROR_CODES } from '@constants/errors'
import { dedupe } from './dedupe'
import { classifyError } from './error'
import { listLocalDrafts, markDraftMoved, pruneMovedDrafts, readLocalDraftEntry, readMovedDraft } from './localDraft'
import { reportError } from './reportError'

/**
 * Saving a guest's drafts (`helpers/localDraft`) to the account they signed in to. Nothing is
 * lost on the way: a draft is removed from this browser only once the server has the list, and
 * only if it was not written again meanwhile; a failed upload leaves it where it was.
 */

/** Creates the list in the account (`createListAPI`); a parameter, so this stays free of the API. */
export type CreateList = (doc: ListDocument) => Promise<{ id: string }>

/** `moved`: the draft is the account's list `listId` (now, or earlier). `missing`: no such draft here. */
export type DraftImport = { status: 'moved'; listId: string } | { status: 'missing' }

/** `left`: drafts still only in this browser; `error`: what stopped the rest (null when all went). */
export type DraftsImport = { moved: number; left: number; error: unknown }

/**
 * One draft at a time across tabs (Web Locks): two tabs signed in at once must not both upload
 * it. Where the API is missing the upload simply runs; the second tab then finds the draft gone.
 */
const withDraftLock = <T>(id: string, run: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? (locks.request(`guests:import-draft:${id}`, run) as Promise<T>) : run()
}

/** Saves one draft to the signed-in account. Rejects with the API's failure; the draft then stays. */
export const importDraft = (id: string, createList: CreateList): Promise<DraftImport> =>
  dedupe(`import-draft:${id}`, () =>
    withDraftLock(id, async (): Promise<DraftImport> => {
      const draft = readLocalDraftEntry(id)
      const moved = readMovedDraft(id)
      if (!draft) return moved ? { status: 'moved', listId: moved.listId } : { status: 'missing' }
      // The very copy an earlier import saved, left behind (its removal did not happen).
      if (moved?.savedAt === draft.savedAt) {
        markDraftMoved(id, moved.listId, draft.savedAt)
        return { status: 'moved', listId: moved.listId }
      }
      const created = await createList(draft.doc)
      markDraftMoved(id, created.id, draft.savedAt)
      return { status: 'moved', listId: created.id }
    })
  )

/**
 * Saves every draft in this browser to the account, oldest first, so the account lists them
 * (last changed on top) in the order this browser did. Never rejects: it stops at the first
 * failure — the account full, the network down — and says how many stayed behind.
 */
export const importLocalDrafts = (createList: CreateList): Promise<DraftsImport> =>
  dedupe(
    'import-drafts',
    async () => {
      pruneMovedDrafts()
      const drafts = listLocalDrafts().reverse()
      let moved = 0
      for (const [index, draft] of drafts.entries()) {
        try {
          if ((await importDraft(draft.id, createList)).status === 'moved') moved++
        } catch (error) {
          const failure = classifyError(error)
          if (failure.code !== ERROR_CODES.listLimitReached && !failure.retryable) reportError(error, 'drafts:import')
          return { moved, left: drafts.length - index, error }
        }
      }
      return { moved, left: 0, error: null }
    },
    0
  )
