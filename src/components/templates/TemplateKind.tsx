'use client'

import { createContext, type FC, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { IdcardOutlined, LayoutOutlined, TableOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { useTranslations } from 'next-intl'
import { type PlanArrangement, PRINT_KINDS, type PrintKind } from '@store/lists/single/types'
import { TileButton } from '@components/ui/TileButton'

/** The print kinds' icons, as the galleries show them. */
export const KIND_ICON = {
  seating: TableOutlined,
  list: UnorderedListOutlined,
  plan: LayoutOutlined,
  cards: IdcardOutlined,
} as const

type KindChoice = {
  kind: PrintKind
  /** How the hall plan is set out on this page. */
  arrangement: PlanArrangement
  /** 1: the new sheet came in from the right; -1: from the left. */
  side: 1 | -1
  /** Shows `kind`, swiping in from `side` (else the shorter way round). */
  show: (kind: PrintKind, side?: 1 | -1) => void
  /** Autoplay stopped by the visitor (the pause button, keyboard focus, a kind picked) until played again. */
  stopped: boolean
  setStopped: (stopped: boolean) => void
}

const TemplateKindContext = createContext<KindChoice | null>(null)

/**
 * A template's page: the kind its carousel shows (`KindSlider`), shared with the kind picker
 * beside it, so picking a kind swipes the carousel to it and the carousel moving on lights the
 * kind it came to.
 */
export const TemplateKindProvider: FC<{ initialKind: PrintKind; arrangement: PlanArrangement; children: ReactNode }> = ({
  initialKind,
  arrangement,
  children,
}) => {
  const [view, setView] = useState<{ kind: PrintKind; side: 1 | -1 }>({ kind: initialKind, side: 1 })
  const [stopped, setStopped] = useState(false)
  const show = useCallback((kind: PrintKind, side?: 1 | -1) => {
    setView((current) => {
      if (current.kind === kind) return current
      const count = PRINT_KINDS.length
      const forward = (PRINT_KINDS.indexOf(kind) - PRINT_KINDS.indexOf(current.kind) + count) % count
      return { kind, side: side ?? (forward <= count - forward ? 1 : -1) }
    })
  }, [])
  const value = useMemo(() => ({ ...view, arrangement, show, stopped, setStopped }), [arrangement, show, stopped, view])
  return <TemplateKindContext.Provider value={value}>{children}</TemplateKindContext.Provider>
}

/** The kind (and hall arrangement) a template's page shows, when there is a provider. */
export const useShownKind = (): Pick<KindChoice, 'kind' | 'arrangement'> | null => useContext(TemplateKindContext)

export const useTemplateKind = (): KindChoice => {
  const choice = useContext(TemplateKindContext)
  if (!choice) throw new Error('useTemplateKind needs a TemplateKindProvider')
  return choice
}

/**
 * What the template prints, as tiles above the shapes: a pick shows that kind in the carousel
 * and holds it there (autoplay stops until play is pressed), so it can be looked at.
 */
export const TemplateKindPicker: FC = () => {
  const t = useTranslations('Templates')
  const tKinds = useTranslations('Editor.layout.kinds')
  const { kind, show, setStopped } = useTemplateKind()
  return (
    <div role='radiogroup' aria-label={t('kindsLabel')} className='grid grid-cols-2 gap-1.5 sm:grid-cols-4'>
      {PRINT_KINDS.map((value) => {
        const Icon = KIND_ICON[value]
        return (
          <TileButton
            key={value}
            role='radio'
            aria-checked={kind === value}
            active={kind === value}
            icon={<Icon />}
            className='font-medium'
            onClick={() => {
              setStopped(true)
              show(value)
            }}
          >
            {tKinds(value)}
          </TileButton>
        )
      })}
    </div>
  )
}
