import { create } from 'zustand'
import { combine } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import { createListAPI, getListsAPI } from '@api/lists/main'
import { appendSelectors } from '@store/appendSelectors'
import { type DraftsImport, importLocalDrafts } from '@helpers/draftImport'
import { clearLocalDraft, listLocalDrafts } from '@helpers/localDraft'

/**
 * - `idle`: not asked yet (signed out, or the session not known).
 * - `checking`: signed in, looking at what this browser and the account hold.
 * - `asking`: the account already has lists — the user chooses (`DraftMoveDialog`).
 * - `moving`: the drafts are being saved to the account.
 * - `settled`: nothing more to do this visit. Drafts may remain (put off, or the account full).
 */
export type DraftMoveStatus = 'idle' | 'checking' | 'asking' | 'moving' | 'settled'

type DraftMoveState = {
  status: DraftMoveStatus
  /** The account the status is for. */
  userId: string | null
  /** While asking: this browser's drafts, and the lists the account already has. */
  drafts: number
  accountLists: number
  /** Grows whenever drafts were moved or deleted, so the lists on screen reload. */
  version: number
}

type DraftMoveActions = {
  /**
   * Once per signed-in account: no drafts here — settled; an empty account — they are moved at
   * once; else the user is asked. Answers what was moved, when anything was.
   */
  check: (userId: string) => Promise<DraftsImport | null>
  /** Saves this browser's drafts to the account. Never rejects (`DraftsImport.error`). */
  moveAll: () => Promise<DraftsImport>
  /** Deletes this browser's drafts. Only after the user has confirmed it. */
  discardAll: () => void
  /** Leaves the drafts in this browser and stops asking in this tab. */
  later: () => void
  /** Signed out: the next sign-in asks again. */
  reset: () => void
}

const initialState: DraftMoveState = { status: 'idle', userId: null, drafts: 0, accountLists: 0, version: 0 }

/** "Decide later", for this tab's session: the dashboard still offers the move. */
const LATER_KEY = 'guests:drafts-later'

const putOff = (userId: string): boolean => {
  try {
    return sessionStorage.getItem(LATER_KEY) === userId
  } catch {
    return false
  }
}

/**
 * What becomes of the lists a guest made in this browser once they sign in. Moved without a
 * question into an account that has none; into one that has lists only when the user says so —
 * or deleted, when they say that.
 */
export const useDraftMoveStoreBase = create<DraftMoveState & DraftMoveActions>()(
  immer(
    combine(initialState, (set, get): DraftMoveActions => {
      const moveAll = async (): Promise<DraftsImport> => {
        set({ status: 'moving' })
        const result = await importLocalDrafts(createListAPI)
        set((state) => {
          state.status = 'settled'
          state.version += 1
        })
        return result
      }

      return {
        check: async (userId) => {
          if (get().userId === userId && get().status !== 'idle') return null
          set({ status: 'checking', userId })
          const drafts = listLocalDrafts().length
          if (!drafts || putOff(userId)) {
            set({ status: 'settled' })
            return null
          }
          // Not known (the request failed): ask, which loses nothing either way.
          const accountLists = await getListsAPI().then(
            (lists) => lists.length,
            () => -1
          )
          if (get().userId !== userId) return null
          if (accountLists === 0) return moveAll()
          set({ status: 'asking', drafts, accountLists: Math.max(accountLists, 0) })
          return null
        },
        moveAll,
        discardAll: () => {
          for (const draft of listLocalDrafts()) clearLocalDraft(draft.id)
          set((state) => {
            state.status = 'settled'
            state.version += 1
          })
        },
        later: () => {
          const { userId } = get()
          try {
            if (userId) sessionStorage.setItem(LATER_KEY, userId)
          } catch {
            // Private mode: asked again on the next load, which is harmless.
          }
          set({ status: 'settled' })
        },
        reset: () => set({ ...initialState, version: get().version }),
      }
    })
  )
)

export const useDraftMoveStore = appendSelectors(useDraftMoveStoreBase)
