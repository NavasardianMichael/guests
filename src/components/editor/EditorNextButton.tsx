'use client'

import type { FC } from 'react'
import { ArrowRightOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { useTranslations } from 'next-intl'
import { useEditorUiStore } from '@store/editorUi/store'
import { EDITOR_TABS } from './panels/EditorPanel'
import { PdfActions } from './PdfActions'

/**
 * The way on, pinned at the bottom-right corner over the sheet (outside its scrolling, so it
 * never moves): the next step, and on the last one the download. Phones and tablets have it
 * above the zoom buttons, clear of the bottom bar; there it opens the next step's sheet.
 */
export const EditorNextButton: FC = () => {
  const t = useTranslations('Editor')
  const tab = useEditorUiStore.use.tab()
  const openTab = useEditorUiStore.use.openTab()
  const next = EDITOR_TABS[EDITOR_TABS.indexOf(tab) + 1]
  return (
    // Placed by a native wrapper: antd's own `position` would beat `absolute`.
    <div className='pointer-events-none absolute right-6 bottom-6 z-30 max-lg:right-3 max-lg:bottom-16'>
      <div className='pointer-events-auto rounded-lg shadow-[0_12px_32px_-10px_rgba(20,24,45,0.55)]'>
        {next ? (
          <Button type='primary' size='large' icon={<ArrowRightOutlined />} iconPlacement='end' onClick={() => openTab(next)}>
            {t('steps.next', { step: t(`tabs.${next}`) })}
          </Button>
        ) : (
          <PdfActions label size='large' />
        )}
      </div>
    </div>
  )
}
