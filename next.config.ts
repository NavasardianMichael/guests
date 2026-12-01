import { withSentryConfig } from '@sentry/nextjs/config'
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
// Relative, not `@constants/…`: the config is loaded before the path aliases exist.
import { contentSecurityPolicy } from './src/constants/security'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  output: 'standalone',
  // No `X-Powered-By: Next.js`: what the site runs on is nobody's business (the bank's review).
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  /**
   * User agents that get `generateMetadata`'s tags in `<head>`, blocking, instead of streamed
   * after the body. Next's default list plus the AI crawlers, which read raw HTML without
   * running scripts — without this, titles and descriptions reach them late or not at all.
   * Setting this *replaces* Next's default, so recheck it after a Next upgrade.
   */
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|SkypeUriPreview|Yeti|googleweblight|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Bytespider|Amazonbot|cohere-ai|DuckAssistBot|meta-externalagent|MistralAI-User/i,
  async headers() {
    return [
      {
        // The sheet fonts and their stylesheet are linked with a content hash (`?v=`, written by
        // `pnpm fonts:css`), so a changed file gets a new URL and these can be cached hard.
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // What may run and be framed here, and why each source is there: src/constants/security.ts.
          // HSTS is set by nginx (deployment/).
          { key: 'Content-Security-Policy', value: contentSecurityPolicy(process.env.NODE_ENV !== 'production') },
        ],
      },
    ]
  },
}

/**
 * Sentry's build step. Source maps go up only when the build has `SENTRY_AUTH_TOKEN` (with
 * `SENTRY_ORG` / `SENTRY_PROJECT`, which the plugin reads itself), and are then removed from
 * the bundle. Events reach Sentry through a tunnel route on this origin, so ad blockers that
 * drop requests to sentry.io do not drop the errors with them.
 */
export default withSentryConfig(withNextIntl(nextConfig), {
  silent: !process.env.CI,
  telemetry: false,
  tunnelRoute: true,
  widenClientFileUpload: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  // Errors only (`helpers/sentry.ts`): the tracing and debug code is dead weight in the bundle.
  bundleSizeOptimizations: { excludeDebugStatements: true, excludeTracing: true },
})
