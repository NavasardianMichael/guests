import type { FC } from 'react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { APP_NAME, CV_BUILDER_URL, SOCIAL_PROFILES } from '@constants/app'
import { FONTS_SOURCE_URL } from '@constants/fonts'
import { examplePath, guidePath, ROUTES } from '@constants/routes'
import { EVENT_EXAMPLES, GUIDES } from '@content/index'
import { GA_ID } from '@helpers/analytics'
import { ConsentSettingsLink } from '@components/analytics/ConsentSettingsLink'
import { FacebookFilled, InstagramFilled } from '@components/ui/icons'
import { BrandLogo } from './BrandLogo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { PreferredSourceBadge } from './PreferredSourceBadge'

const SOCIAL_ICONS = { Facebook: FacebookFilled, Instagram: InstagramFilled } as const

export const Footer: FC = async () => {
  const t = await getTranslations('Footer')
  const tNav = await getTranslations('Nav')

  const columns = [
    {
      title: t('product'),
      links: [
        { href: ROUTES.templates, label: tNav('templates') },
        { href: ROUTES.pricing, label: tNav('pricing') },
        { href: ROUTES.about, label: tNav('about') },
        { href: ROUTES.contact, label: tNav('contact') },
        { href: ROUTES.signIn, label: tNav('signIn') },
      ],
    },
    {
      // Every article and example from every page: how they are found and crawled.
      title: t('resources'),
      links: [
        { href: ROUTES.guides, label: tNav('guides') },
        ...GUIDES.map((guide) => ({ href: guidePath(guide.slug), label: guide.shortTitle })),
        { href: ROUTES.examples, label: tNav('examples') },
        ...EVENT_EXAMPLES.map((example) => ({ href: examplePath(example.slug), label: example.shortTitle })),
      ],
    },
    {
      title: t('legal'),
      links: [
        { href: ROUTES.terms, label: t('terms') },
        { href: ROUTES.privacy, label: t('privacy') },
        { href: ROUTES.refundPolicy, label: t('refund') },
      ],
      // Reopens the analytics banner, to change the answer (helpers/consent.ts).
      extra: GA_ID ? (
        <li>
          <ConsentSettingsLink className='cursor-pointer border-0 bg-transparent p-0 text-left font-[inherit] text-sm text-muted hover:text-ink' />
        </li>
      ) : null,
    },
  ]

  return (
    <footer className='mt-24 border-t border-line bg-surface'>
      <div className='mx-auto grid max-w-page gap-10 px-4 py-12 md:grid-cols-[2fr_1.2fr_1fr] md:px-6 lg:grid-cols-[2fr_1fr_1.4fr_1fr]'>
        <div className='max-w-sm'>
          <BrandLogo />
          <p className='mt-4 text-sm leading-relaxed text-muted'>{t('tagline')}</p>
          <p className='mt-3 text-xs text-muted'>
            {t.rich('fonts', {
              link: (chunks) => (
                <a
                  href={FONTS_SOURCE_URL}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-muted underline hover:text-ink'
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
          <p className='mt-2 text-xs text-muted'>
            {t.rich('sisterApp', {
              link: (chunks) => (
                <a href={CV_BUILDER_URL} target='_blank' rel='noopener' className='text-muted underline hover:text-ink'>
                  {chunks}
                </a>
              ),
            })}
          </p>
          {/* `rel=me`: the profile and the site name each other, as the `sameAs` data says. */}
          <ul className='m-0 mt-4 flex list-none gap-3 p-0'>
            {SOCIAL_PROFILES.map(({ network, url }) => {
              const Icon = SOCIAL_ICONS[network]
              const label = t('socialProfile', { network })
              return (
                <li key={url}>
                  <a
                    href={url}
                    target='_blank'
                    rel='me noopener noreferrer'
                    aria-label={label}
                    title={label}
                    className='inline-flex text-xl text-muted hover:text-ink'
                  >
                    <Icon />
                  </a>
                </li>
              )
            })}
          </ul>
          <div className='mt-5'>
            <PreferredSourceBadge />
          </div>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className='mb-3 text-sm font-semibold text-ink'>{column.title}</h2>
            <ul className='m-0 flex list-none flex-col p-0'>
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className='text-sm text-muted no-underline hover:text-ink'>
                    {link.label}
                  </Link>
                </li>
              ))}
              {'extra' in column && column.extra}
            </ul>
          </nav>
        ))}
      </div>
      <div className='border-t border-line'>
        <div className='mx-auto flex max-w-page flex-col-reverse items-center justify-between gap-3 px-4 py-4 sm:flex-row md:px-6'>
          <p className='m-0 text-xs text-muted'>{t('rights', { year: new Date().getFullYear(), name: APP_NAME })}</p>
          {/* The only language switch on the site: the interface language is a cookie, set rarely. */}
          <LanguageSwitcher size='small' />
        </div>
      </div>
    </footer>
  )
}
