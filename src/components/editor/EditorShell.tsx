'use client'

import { type FC, useCallback, useDeferredValue, useEffect, useState } from 'react'
import { CloseOutlined } from '@ant-design/icons'
import { App, Button, Drawer, Spin } from 'antd'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createListAPI, getListAPI } from '@api/lists/main'
import { useAuthStore } from '@store/auth/store'
import { useDraftMoveStore } from '@store/draftMove/store'
import { useEditorUiStore } from '@store/editorUi/store'
import { useListEditorStore, useListEditorStoreBase } from '@store/lists/single/store'
import type { ListDocument } from '@store/lists/single/types'
import { COMPACT_QUERY, useMediaQuery } from '@hooks/useMediaQuery'
import { editorPath, newListPath, RETURN_TO_QUERY, ROUTES } from '@constants/routes'
import { importDraft } from '@helpers/draftImport'
import { classifyError, errorCopyKey } from '@helpers/error'
import { isDraftId, LEGACY_DRAFT_ID, listLocalDrafts, readLocalDraft, readMovedDraft } from '@helpers/localDraft'
import { ErrorState } from '@components/ui/ErrorState'
import { CanvasZoomControl } from './canvas/CanvasZoomControl'
import { EditorCanvas } from './canvas/EditorCanvas'
import { EditorBottomBar } from './EditorBottomBar'
import { EditorNextButton } from './EditorNextButton'
import { EditorSidebar } from './EditorSidebar'
import { EditorSteps } from './EditorSteps'
import { EditorTopBar } from './EditorTopBar'
import { PanelBody, TabResetButton } from './panels/EditorPanel'
import { PreviewModal } from './PreviewModal'
import { Autosave } from './useAutosave'

type Props = { listId: string }

/** The "no account" notice, once closed, stays closed for this browser session. */
const BANNER_KEY = 'guests:guest-banner-closed'

const bannerClosed = (): boolean => {
  try {
    return sessionStorage.getItem(BANNER_KEY) === '1'
  } catch {
    return false
  }
}

/*
 * The editor's dialogs, closed until asked for, are not in the editor's first load. Import and
 * the spreadsheet mount the first time they open, and stay (so they still animate closed).
 * Checkout is mounted at once: back from signing in to pay, it opens itself.
 */
const ImportModal = dynamic(() => import('./import/ImportModal').then((loaded) => loaded.ImportModal), { ssr: false })
const SpreadsheetModal = dynamic(() => import('./spreadsheet/SpreadsheetModal').then((loaded) => loaded.SpreadsheetModal), {
  ssr: false,
})
const CheckoutModal = dynamic(() => import('./download/CheckoutModal').then((loaded) => loaded.CheckoutModal), { ssr: false })

/** Whether `open` has ever been true. */
const useOpenedOnce = (open: boolean): boolean => {
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  return opened || open
}

const EditorDialogs: FC = () => {
  const importOpened = useOpenedOnce(useEditorUiStore.use.importSource() !== null)
  const spreadsheetOpened = useOpenedOnce(useEditorUiStore.use.spreadsheetOpen())
  return (
    <>
      {importOpened && <ImportModal />}
      {spreadsheetOpened && <SpreadsheetModal />}
      <CheckoutModal />
    </>
  )
}

type LoadState = { phase: 'loading' } | { phase: 'ready' } | { phase: 'error'; error: unknown }

/** The guests panel takes most of the screen; the others leave the sheet in view above them. */
const SHEET_SIZES = { kind: '62dvh', template: '70dvh', guests: '88dvh', layout: '62dvh', design: '70dvh', paper: '55dvh' } as const

/**
 * A list with guests opens at them; an empty one at the first step, what is being made. A list
 * just created opens at the first step too, though it has the sample guests (`markJustCreated`).
 */
const startStep = (doc: ListDocument) => (doc.content.guests.length > 0 ? 'guests' : 'kind')

/**
 * Opens one guest list for editing.
 *
 * - A server list needs a session (or this browser's guest key). Without either the user is
 *   sent to sign in and back.
 * - `draft-…` is a guest's local list. Signed in, it waits for what the user chose for this
 *   browser's drafts (`DraftMoveDialog`): moved — the URL follows it to the account's list;
 *   deleted — back to the dashboard; kept here (put off, or the account full) — it opens from
 *   this browser, with a banner offering to save it to the account.
 */
export const EditorShell: FC<Props> = ({ listId }) => {
  const t = useTranslations('Editor')
  const tCommon = useTranslations('Common')
  const tDrafts = useTranslations('DraftMove')
  const tErrors = useTranslations('Errors')
  const { message } = App.useApp()
  const router = useRouter()
  const user = useAuthStore.use.user()
  const isResolved = useAuthStore.use.isResolved()
  const draftMove = useDraftMoveStore.use.status()
  const [saving, setSaving] = useState(false)
  const loadDocument = useListEditorStore.use.loadDocument()
  const doc = useListEditorStore.use.doc()
  // The sheet draws the document at a lower priority than the controls: while a colour, a
  // slider or a name is changing, the control answers at once and the sheet follows when it
  // can (an interrupted render of it is dropped for the newer document).
  const deferredDoc = useDeferredValue(doc)
  // A drop on the canvas is drawn at once: its glide starts from the layout it leaves.
  const drawNow = useEditorUiStore.use.drawNow()
  const setDrawNow = useEditorUiStore.use.setDrawNow()
  const sheetDoc = drawNow ? doc : deferredDoc
  useEffect(() => {
    if (drawNow && deferredDoc === doc) setDrawNow(false)
  }, [deferredDoc, doc, drawNow, setDrawNow])
  const openListId = useListEditorStore.use.listId()
  const select = useListEditorStore.use.select()
  const tab = useEditorUiStore.use.tab()
  const sheetOpen = useEditorUiStore.use.sheetOpen()
  const setSheetOpen = useEditorUiStore.use.setSheetOpen()
  const [state, setState] = useState<LoadState>({ phase: 'loading' })
  const [zoom, setZoom] = useState<number | null>(null)
  const [fitZoom, setFitZoom] = useState(1)
  const [pages, setPages] = useState(1)
  const [previewing, setPreviewing] = useState(false)
  const [bannerHidden, setBannerHidden] = useState(bannerClosed)
  /**
   * As cv-builder's hints: a close button. Only for the session, not for good: it says the list
   * lives in this browser alone, which is worth seeing again on the next visit.
   */
  const closeBanner = () => {
    setBannerHidden(true)
    try {
      sessionStorage.setItem(BANNER_KEY, '1')
    } catch {
      // Private mode: the notice comes back on the next load, which is harmless.
    }
  }
  /** A draft kept in this browser while signed in, saved to the account on request. */
  const saveDraftToAccount = async () => {
    if (!isDraftId(openListId)) return
    setSaving(true)
    try {
      const outcome = await importDraft(openListId, createListAPI)
      if (outcome.status === 'moved') router.replace(`${editorPath(outcome.listId)}${window.location.search}`)
    } catch (error) {
      void message.error({ content: tErrors(errorCopyKey(classifyError(error))), duration: 8 })
    } finally {
      setSaving(false)
    }
  }
  const compact = useMediaQuery(COMPACT_QUERY)
  const tTabs = useTranslations('Editor.tabs')

  const load = useCallback(async () => {
    if (listId === LEGACY_DRAFT_ID) {
      // A link from before drafts had ids (a sign-in's way back): the last saved draft is that one.
      const latest = listLocalDrafts()[0]
      return router.replace(latest ? `${editorPath(latest.id)}${window.location.search}` : newListPath())
    }
    if (isDraftId(listId)) {
      // Signed in: nothing opens until the user has chosen what becomes of this browser's drafts.
      if (user && draftMove !== 'settled') return
      const draft = readLocalDraft(listId)
      if (!draft) {
        // Saved to an account from this browser: that list. `?checkout=1` (back from signing in
        // to buy) follows it to its new address.
        const moved = readMovedDraft(listId)
        if (moved && user) return router.replace(`${editorPath(moved.listId)}${window.location.search}`)
        if (moved) return router.replace(`${ROUTES.signIn}?${RETURN_TO_QUERY}=${encodeURIComponent(editorPath(moved.listId))}`)
        // Deleted when the user chose so on signing in, or never here.
        return router.replace(user ? ROUTES.dashboard : newListPath())
      }
      loadDocument({ listId, doc: draft })
      useEditorUiStore.getState().startAt(startStep(draft), listId)
      return setState({ phase: 'ready' })
    }

    let list
    try {
      list = await getListAPI({ id: listId })
    } catch (error) {
      // Signed out and not this browser's guest list: it may be an account's, so sign in and back.
      const { kind } = classifyError(error)
      if (user || (kind !== 'unauthorized' && kind !== 'notFound')) throw error
      return router.replace(`${ROUTES.signIn}?${RETURN_TO_QUERY}=${encodeURIComponent(editorPath(listId))}`)
    }
    const loaded: ListDocument = { title: list.title, content: list.content, design: list.design }
    loadDocument({ listId: list.id, doc: loaded, updatedAt: list.updatedAt })
    useEditorUiStore.getState().startAt(startStep(loaded), list.id)
    setState({ phase: 'ready' })
  }, [draftMove, listId, loadDocument, router, user])

  useEffect(() => {
    if (!isResolved) return
    // Opening the document reads localStorage (a guest's draft) and the API once the session
    // is known — the external systems this effect exists to synchronise with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((error: unknown) => setState({ phase: 'error', error }))
  }, [isResolved, load])

  // Leaving the editor drops the document, so the next one never flashes the previous.
  useEffect(
    () => () => {
      useListEditorStoreBase.getState().reset()
      useEditorUiStore.getState().setSheetOpen(false)
    },
    []
  )

  if (state.phase === 'error') {
    return (
      <div className='grid min-h-dvh place-items-center bg-canvas p-6'>
        <ErrorState
          error={state.error}
          title={t('loadFailed')}
          onRetry={() => {
            setState({ phase: 'loading' })
            load().catch((error: unknown) => setState({ phase: 'error', error }))
          }}
          extra={
            <Link href={user ? ROUTES.dashboard : ROUTES.home}>
              <Button>{tCommon('back')}</Button>
            </Link>
          }
        />
      </div>
    )
  }

  if (state.phase !== 'ready' || !doc) {
    return (
      <div className='grid min-h-dvh place-items-center bg-canvas'>
        <Spin size='large' description={draftMove === 'moving' && isDraftId(listId) ? t('importing') : tCommon('loading')} />
      </div>
    )
  }

  const openPreview = () => {
    select([])
    setPreviewing(true)
  }

  return (
    <div className='flex h-dvh flex-col bg-canvas'>
      <Autosave />
      <EditorTopBar zoom={zoom} fitZoom={fitZoom} pages={pages} onZoomChange={setZoom} onPreview={openPreview} />
      <EditorSteps />
      {user && isDraftId(openListId) && (
        <div className='flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-accent-soft px-3 py-1 text-center text-[11px] leading-snug sm:px-4 sm:py-1.5 sm:text-xs'>
          <span>{tDrafts('localOnly')}</span>
          <Button size='small' type='primary' loading={saving} onClick={() => void saveDraftToAccount()}>
            {tDrafts('saveToAccount')}
          </Button>
        </div>
      )}
      {!user && isDraftId(openListId) && !bannerHidden && (
        <div className='relative flex shrink-0 items-center justify-center gap-3 bg-accent-soft py-1 pr-9 pl-3 text-center text-[11px] leading-snug sm:py-1.5 sm:pr-10 sm:pl-4 sm:text-xs'>
          <span>{t('guestBanner')}</span>
          <Link
            href={`${ROUTES.signIn}?${RETURN_TO_QUERY}=${encodeURIComponent(editorPath(openListId))}`}
            className='shrink-0 font-semibold text-ink underline'
          >
            {t('guestBannerCta')}
          </Link>
          {/* Placed by a native wrapper: antd's own `position: relative` would beat `absolute`. */}
          <span className='absolute top-1/2 right-1 flex -translate-y-1/2 sm:right-2'>
            <Button type='text' size='small' className='text-muted' icon={<CloseOutlined />} aria-label={t('guestBannerClose')} onClick={closeBanner} />
          </span>
        </div>
      )}
      <div className='flex min-h-0 flex-1'>
        <EditorSidebar />
        <div className='relative flex min-w-0 flex-1'>
          <EditorCanvas
            doc={sheetDoc ?? doc}
            zoom={zoom}
            onZoomChange={setZoom}
            previewing={previewing}
            onPagesChange={setPages}
            onFitZoomChange={setFitZoom}
          />
          {compact && <CanvasZoomControl zoom={zoom} fitZoom={fitZoom} onZoomChange={setZoom} />}
          <EditorNextButton />
        </div>
      </div>
      <EditorBottomBar onPreview={openPreview} />
      <PreviewModal open={previewing} onClose={() => setPreviewing(false)} doc={doc} />
      {compact && (
        <Drawer
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          placement='bottom'
          size={SHEET_SIZES[tab]}
          title={tTabs(tab)}
          extra={<TabResetButton tab={tab} />}
          destroyOnHidden
          styles={{
            wrapper: { borderRadius: '16px 16px 0 0', overflow: 'hidden' },
            header: { padding: '12px 16px' },
            body: { padding: '16px 16px calc(32px + env(safe-area-inset-bottom))' },
            mask: { background: 'rgba(20, 24, 45, 0.18)' },
          }}
        >
          <PanelBody tab={tab} />
        </Drawer>
      )}
      <EditorDialogs />
    </div>
  )
}
