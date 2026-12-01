/**
 * The web's Content-Security-Policy, sent on every page by `next.config.ts`.
 *
 * `script-src` names everything that runs here: our own bundles, the inline scripts Next
 * (flight data), antd and the GA consent defaults write without nonces, and Google's tag
 * (`@next/third-parties` loads gtag.js from googletagmanager.com, which loads only from there).
 * Nonces would make every page dynamic, so inline is allowed by `'unsafe-inline'` instead.
 * Sentry posts through a tunnel on this origin. Development adds `'unsafe-eval'`: React's dev
 * build and Turbopack's hot reload evaluate code; the production build never does.
 *
 * `frame-src`: nothing is framed — the bank and Google sign-in are top-level navigations — so
 * only this origin. `connect-src`, `img-src`, `style-src` and `font-src` stay unset on purpose:
 * the API is another origin, GA beacons go to several Google hosts, antd injects styles, and a
 * `default-src` would have to list all of that correctly or quietly break a flow.
 *
 * Adding a third-party script or iframe means adding its origin here.
 */
export const GOOGLE_TAG_SCRIPT_SOURCE = 'https://*.googletagmanager.com'

export const contentSecurityPolicy = (development: boolean): string =>
  [
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''} ${GOOGLE_TAG_SCRIPT_SOURCE}`,
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join('; ')
