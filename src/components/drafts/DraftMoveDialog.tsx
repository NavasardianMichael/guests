'use client'

import { type FC, useCallback, useEffect, useState } from 'react'
import { App, Button, Modal } from 'antd'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@store/auth/store'
import { useDraftMoveStore, useDraftMoveStoreBase } from '@store/draftMove/store'
import type { DraftsImport } from '@helpers/draftImport'
import { classifyError, errorCopyKey } from '@helpers/error'

/** Says how a move went: how many reached the account, and why any stayed behind. */
export const useDraftMoveNotice = (): ((result: DraftsImport | null) => void) => {
  const t = useTranslations('DraftMove')
  const tErrors = useTranslations('Errors')
  const { message } = App.useApp()
  return useCallback(
    (result) => {
      if (!result) return
      if (result.moved) void message.success({ content: t('moved', { count: result.moved }), duration: 6 })
      if (result.error) void message.error({ content: tErrors(errorCopyKey(classifyError(result.error))), duration: 8 })
    },
    [message, t, tErrors]
  )
}

/**
 * After sign-in, the lists made in this browser without an account: moved straight into an
 * account that has none; into one that has lists only if the user chooses to — they go on top
 * of what is there, which is not touched — or deleted from this browser, after a confirm.
 * Closing the dialog decides nothing: they stay here, and the dashboard still offers the move.
 */
export const DraftMoveDialog: FC = () => {
  const t = useTranslations('DraftMove')
  const tCommon = useTranslations('Common')
  const { modal, message } = App.useApp()
  const userId = useAuthStore.use.user()?.id ?? null
  const status = useDraftMoveStore.use.status()
  const drafts = useDraftMoveStore.use.drafts()
  const accountLists = useDraftMoveStore.use.accountLists()
  const notify = useDraftMoveNotice()
  /** The move this dialog started: it stays open over it (a move from the dashboard does not open it). */
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const { check, reset } = useDraftMoveStoreBase.getState()
    if (!userId) return reset()
    void check(userId).then(notify)
  }, [notify, userId])

  const add = async () => {
    setAdding(true)
    notify(await useDraftMoveStoreBase.getState().moveAll())
    setAdding(false)
  }

  const discard = () =>
    modal.confirm({
      title: t('discardTitle', { count: drafts }),
      content: t('discardText'),
      okText: tCommon('delete'),
      okButtonProps: { danger: true },
      cancelText: tCommon('cancel'),
      onOk: () => {
        useDraftMoveStoreBase.getState().discardAll()
        void message.success(t('discarded'))
      },
    })

  const moving = status === 'moving'
  return (
    <Modal
      open={status === 'asking' || adding}
      title={t('title')}
      onCancel={() => {
        if (!moving) useDraftMoveStoreBase.getState().later()
      }}
      closable={!moving}
      mask={{ closable: false }}
      keyboard={!moving}
      footer={
        <div className='flex flex-wrap justify-end gap-2'>
          <Button danger disabled={moving} onClick={discard}>
            {t('discard')}
          </Button>
          <Button type='primary' loading={moving} onClick={() => void add()}>
            {t('add')}
          </Button>
        </div>
      }
    >
      <p className='mb-2'>{t('text', { count: drafts, existing: accountLists })}</p>
      <p className='m-0 text-sm text-muted'>{t('laterHint')}</p>
    </Modal>
  )
}
