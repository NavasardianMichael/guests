/**
 * The API's Content-Security-Policy, on every response (`app.ts`). Nothing it answers loads
 * anything — JSON, PDFs, redirects — so nothing is allowed. The development-only mock bank page
 * sets its own (`routes/payments.ts`). The web's policy: `src/constants/security.ts`.
 */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
