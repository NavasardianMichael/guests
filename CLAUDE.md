# guests (Իմ հյուրերը)

Guest lists for Armenian events, printed. Users build a list (typed, pasted, Excel/CSV, or a
photo read by Gemini — full access only, 15 per pass), arrange it on a sheet and print one of four **kinds**: a seating board
(guests under their tables), a plain guest list, place cards, or the hall plan (round and long
tables with their guests inside, chairs around, plus stage / dance floor / entrance, placed
by hand). Any paper size, 46 templates,
40 Armenian fonts, interface in hy (default) / ru / en. No account needed. Building, previewing
and printing in the free template are free; **full access** — every template and kind, clean —
is a 21-day pass (Ameriabank vPOS, as cv-builder), days adding up when bought while one runs.
Nothing is deleted when it ends; what is unused for a year is (`docs/PAYMENTS.md`). Built from `../cv-builder` —
same stack, conventions, auth, guest mode, PDF printing, payments and deploy.

**Stack:** Next.js 16 · React 19 · TypeScript · Ant Design 6 · Tailwind 4 · Zustand (immer) ·
next-intl (hy/ru/en, cookie) · pnpm · Express 5 + Prisma 6 + PostgreSQL · Puppeteer (PDF) ·
`@google/genai` (photo import) · papaparse + read-excel-file (file import) · @dnd-kit (panel row sorting)

## Commands

```bash
pnpm install        # + Prisma generate; locally also creates missing env files, starts the
                    # Docker Postgres (:5010) if down, applies pending migrations, seeds.
                    # Skipped when CI / NODE_ENV=production / SKIP_DB_SETUP (scripts/postinstall.mjs)
pnpm db:up          # Postgres in Docker on :5010, by hand
pnpm dev            # web :7010 + api :9010
pnpm verify         # typecheck → typecheck:server → lint → test → build — run before calling anything done
pnpm test           # vitest (tests/unit)
pnpm fonts:css      # public/fonts/manifest.json -> public/fonts/sheet-fonts.css (+ src/constants/sheetFontsVersion.ts, the ?v= hash)
pnpm content:images # event example pictures (public/content/examples), needs the web running; a stale one fails the content tests
pnpm content:video [name]  # the tutorial videos, one per scenarios/<name>.mjs (public/content/video; YouTube's copy
                           # in out/youtube), needs web + API running and ffmpeg
pnpm build:api      # server/dist -> out/api, the standalone API release the deploy ships
pnpm env:base64 production | clip   # server/.env.production.local -> the ENV_API_BASE64 secret
pnpm payments:reverse refund 12 13  # money back through the gateway (refund | cancel), by Payment.orderNumber —
                                    # only with AMERIA_API_REVERSALS=true; without the bank's permission refund in Ameria's dashboard
```

Seeded test accounts (all `guests-dev-1234`): `docs/DEV_CREDS.md`.

The API's `dev` script is `node --watch-path=src --import tsx`, **not** `tsx watch` (see
cv-builder's notes: under `concurrently` on Windows `tsx watch` never starts the child).

## Path alias

`@<folder>/*` → `./src/<folder>/*` (not `@/`): `@helpers/sheetLayout`, `@store/lists/single/store`.
`@test/*` → `./tests/*`. One entry per `src/` folder in `tsconfig.json`, never a bare `@*`.

## Where things live

| Looking for | Go to |
|---|---|
| The document type | `src/store/lists/single/types.ts` — twin of `server/src/services/listDocument.ts` |
| Templates (palette, typography, table style, free/premium) | `src/constants/templates.ts`; decor in `src/components/sheet/sheet.css` under `.sht-<id>` |
| Sheet shapes (arch, oval, circle, hexagon, wavy…; place cards stay rectangles) | outlines + content region `src/helpers/sheetShape.ts` · each template's frame along an outline `src/constants/templateFrames.ts` · picker `components/templates/ShapePicker.tsx` (editor Template step; template page via `TemplateShape.tsx`) |
| Paper formats | `src/constants/paper.ts` |
| **Layout engine** (where every block sits, mm; text wrapping) | `src/helpers/sheetLayout.ts` · browser text metrics `src/helpers/measureText.ts` · re-layout when fonts load `src/hooks/useSheetLayout.ts` |
| "Fit to the page" (button at the first page's top-right corner): columns + text size, fewest pages, names whole | `src/helpers/fitSheet.ts` · store `fitToPage` · button in `EditorCanvas` page extras |
| The renderer (editor, previews, PDF) | `src/components/sheet/SheetDocument.tsx` + `sheet.css`; scaled previews `SheetPreview.tsx` (laid out — and its fonts fetched — only once near the screen) |
| Hall plan (tables, chairs, stage / dance floor / entrance) | layout `PLAN`, `placePlan`, `roundDiameter` in `src/helpers/sheetLayout.ts` · views `PlanTableView` / `VenueView` in `SheetDocument.tsx`, `.sh-plan-*` / `.sh-venue-*` in `sheet.css` · arrangement presets (rows, around the dance floor, two sides, long tables, staggered, horseshoe, along the walls, head table) `src/helpers/planArrangement.ts`, picked in the Template step (`components/editor/plan/ArrangementPicker.tsx`, `setArrangement`) · add buttons `components/editor/plan/PlanAdd.tsx` (canvas toolbar + Layout step) · shape and chairs in `SelectionBar` |
| Editor interactions (drag, drop, snap, marquee, inline edit) | `src/components/editor/canvas/useCanvasInteraction.tsx`, given to the sheet through `SheetInteraction.tsx`; selection actions `SelectionBar.tsx`; keys `useCanvasShortcuts.ts` |
| Editor state, undo/redo | `src/store/lists/single/store.ts` · autosave `src/components/editor/useAutosave.ts` (sends `baseUpdatedAt`; a list saved elsewhere since answers 409 → `conflict`, reload asked; other 4xx → `stopped`, no retry loop) · chrome state `src/store/editorUi/store.ts` |
| Panels = the editor's steps, in order (`EDITOR_TABS`) | `src/components/editor/panels/` — Kind, Template (shape + template), Design, Guests (quick add, by-table view, rows sorted with @dnd-kit across tables), Layout, Paper. A new list starts with the sample wedding as its own, editable guests and opens at Kind (`newListDocument`, `markJustCreated`). On desktop the column folds to a rail by the button at its top-right corner (`EditorSidebar`, remembered in localStorage; a step click unfolds it) |
| Reset buttons (top bar: all; tab header; section header) | what each scope puts back `src/helpers/designReset.ts` · button + confirm `src/components/editor/controls/ResetButton.tsx` · paper change maths `src/helpers/paperChange.ts` |
| "Leave this page?" while unsaved | `src/components/LeaveGuard.tsx` (tab close/reload, links, Back) · register with `useLeaveGuard` (`src/hooks/`) — the editor's autosave does |
| Print preview (fullscreen modal) | `src/components/editor/PreviewModal.tsx` |
| Import | `src/components/editor/import/` · parsing `src/helpers/guestImport.ts` · photo → `server/src/routes/ai.ts` → `services/guestReader.ts` (Gemini); full access only, 15 reads per pass: rule `services/photoQuota.ts`, rows `services/photoReads.ts` (`PhotoRead`), status `GET /ai/photo`, docs `docs/PAYMENTS.md#photo-reading` |
| Guest drafts (localStorage) | `src/helpers/localDraft.ts` — any number, one key each, id `draft-…` (`isDraftId`) is the editor URL; listed on the dashboard (the proxy lets a signed-out visitor through). On sign-in (`components/drafts/DraftMoveDialog.tsx`, store `store/draftMove/`): an account with no lists gets them all at once; one with lists is asked — add on top, or delete them (closing decides later; the dashboard offers it again). Upload `helpers/draftImport.ts`: a draft is removed only after the server has it and only if not rewritten meanwhile; a `draft-moved` record sends old `/editor/draft-…` links to the new list. A draft left while signed in opens from the browser with “Save to my account” |
| PDF | `server/src/services/pdf.ts` prints the web's `/render` page (`src/app/render/`); the editor and dashboard only download it (`src/hooks/usePdfDownload.ts`, `PdfActions`) — no browser printing |
| Who may print what | `server/src/services/entitlement.ts` (pure: `printTerms`, `accessWindow`): the free template (`memorial`, shown as “Classic”) for anyone on a rectangular sheet (`printedDesign` drops a shape), everything while the owner's pass runs — `printTermsFor` in `services/payments.ts`; web twin `isPrintable` (+ `freePrintDesign`, the checkout's free option) |
| Payments (21-day access pass) | `docs/PAYMENTS.md` · server `services/pricing.ts`, `services/payments.ts` (settle, reconcile, open-payment resume), `services/gateways/` (Ameria + dev mock, as cv-builder), `routes/purchases.ts` (access, checkout), `routes/payments.ts` (bank return) · admin mails on checkout and success `services/paymentNotifications.ts` + `paymentMail.ts` (device facts `lib/request-info.ts` ← web `helpers/clientInfo.ts`) · operator refunds `pnpm payments:reverse` (`server/src/cli/`) · web `constants/pricing.ts`, `store/purchases/` + `hooks/useAccess.ts`, `hooks/useCheckout.ts`, `components/editor/download/{CheckoutModal,AccessChip}.tsx`, `dashboard/AccessBanner.tsx`, `/payment/result`, `/pricing`, `/refund-policy` · hourly settle of payments left pending `services/paymentSweep.ts` |
| Retention (wholly unused for a year → deleted) | policy `server/src/services/retention.ts`, daily sweep `retentionSweep.ts`, `User.lastActiveAt` stamped in `middleware/auth.ts` |
| Languages | `src/i18n/request.ts` (cookie `NEXT_LOCALE`, default hy) · `src/messages/{hy,ru,en}.json` · switcher `components/layout/LanguageSwitcher.tsx` |
| Auth (password + Google), guest key | as cv-builder: `server/src/routes/identity*.ts`, `lib/guest.ts`, `services/guestLists.ts` |
| CI/CD, production | `.github/workflows/{ci,deploy,content}.yml` (secrets checked first by `scripts/check-deploy-config.mjs`) · `docs/DEPLOYMENT.md` · `docs/PRODUCTION_SETUP.md` · `deployment/` |
| Guides, event examples, About (SEO content) | `src/content/` (typed Armenian copy, one file per slug, registry `index.ts`; an example's list `exampleDocument.ts`, its picture `exampleImages.ts` + `scripts/content/example-images.mjs`; tutorial videos `scripts/content/video/` (runner `record.mjs`, one scenario per video in `scenarios/`) — music synthesised there, no third-party audio; its YouTube upload sheet `docs/youtube/`, how to make the next video `docs/youtube/README.md`; `/about` copy `about.ts`) · routes `app/(site)/{guides,examples,about}` · `components/content/` · "use this example" `/editor/new?example=` · checks `tests/unit/content` · own pipeline `.github/workflows/content.yml` + IndexNow `scripts/content/indexnow.mjs` (`docs/DEPLOYMENT.md`, "Content") |
| SEO | `src/helpers/metadata.ts`, `src/constants/seo.ts`, `src/linkedDataSchema/site.ts`, `src/app/{sitemap,robots}.ts`, `src/app/llms.txt/` · backlink and SEO/GEO strategy (channels, plan, steps, copy, pictures): `docs/promo/BACKLINK_STRATEGY.md` |
| Analytics consent (GA4 Consent Mode v2: asked only in the EU/EEA, UK and Switzerland, told by the device's time zone — `src/constants/consent.ts`; denied there until accepted or the banner is closed, granted elsewhere) | `src/helpers/consent.ts` · banner `components/analytics/ConsentBanner.tsx` (site pages only, never the editor or `/render`) · footer "Cookie settings" `ConsentSettingsLink.tsx` |
| Backups, rate-limit keys | nightly dump to Google Drive, 22 days kept: `deployment/backup-db.sh`, `docs/DRIVE_BACKUP.md`, a dump before each migration in deploy.yml · every limiter keys on `clientAddress` (`server/src/lib/request.ts`: an IPv6 client is its /64) |

## Architecture facts that are easy to get wrong

- **The layout is computed, not CSS-flowed.** `layoutSheet` places every block (header,
  footer, guest, table, card) in mm on fixed-size pages and wraps every text into lines with
  the real font's metrics; `SheetDocument` draws exactly that. A block's height therefore is its
  printed height. Change line height, paddings or table-style metrics in `sheetLayout.ts`
  (`LINE_HEIGHT`, `TABLE_STYLE_METRICS`), never only in CSS.
- **Layout needs the browser.** Measurement uses a canvas, so a sheet is laid out only on the
  client, and again whenever a font finishes loading. `SheetPreview` draws nothing on the
  server (a server estimate would not hydrate); `/render` lays out only after its fonts load
  and then sets `data-sheet-ready`, which the API waits for.
- **One renderer for everything.** The editor turns `SheetDocument` interactive by wrapping it
  in `SheetInteractionProvider`; sheet components never import the editor. Editor-only marks
  (page labels, snap guides, marquee) come in through `renderPageExtras`, which the PDF never
  passes.
- **Shapes print on rectangular paper.** `design.shape` outlines the sheet: the template's
  background and decor sit on `.sh-face`, clipped to the outline with a 1.5 mm bleed, outside
  is plain paper, and a dashed cut line runs along the edge. `layoutSheet` keeps every block
  inside the outline drawn at the margin (`shapeRegion`): the title drops into a curve until it
  has room, rows are centred in the room at their height, a block that cannot fit anywhere
  sets `overflow` (which "fit to page" rejects). A template's CSS frame is rectangular, so on a
  shaped sheet it is hidden and `TEMPLATE_FRAMES` redraws it along the outline — a new framed
  template needs an entry there. Rectangles keep the original code path.
- **Grid vs free.** In grid mode a drag reorders (guests or tables) and a name dropped on
  another table re-seats the guest. In free mode `layout.positions` pins blocks; a block never
  dragged keeps its grid place. Changing the grid (columns, gaps, cards) clears positions in
  grid mode; changing the paper scales them.
- **The hall plan (`kind: 'plan'`) keeps its own arrangement** in `design.plan`
  (`arrangement`/`positions`/`sizes`), not `layout`, so switching kinds never loses it (`placementOf` in the
  store picks the record; `forgetBlocks` cleans both). Every block on it is free. Blocks with
  no position are placed by `placePlan` in `sheetLayout.ts` — set out by `plan.arrangement`
  while nothing is pinned (centred rows, or a preset in `arrangeHall`, which flags `overflow`
  when it does not fit so the text is fitted smaller; its rings and rows keep every table clear of the others by its real outline — a round table as a circle — so a bigger size is never refused below one that fits), else the first free spot — and the first drag or resize pins *every* table and hall
  item (`unpinnedPlan` in `useCanvasInteraction`), so the app's arrangement never jumps.
  Table shape and chairs live on `GuestTable` (`shape`, `seats`); hall items in
  `content.venue`. Names drop on any block marked `data-seats` (board or plan tables).
  Above 100% text the hall's gaps grow with the letters (`hallGap` in `layoutSheet`), so
  "fit to page" on large paper gives the same hall, larger, up to the walls.
  Picking the plan turns the page landscape (other kinds turn it back) and, if it runs
  onto a second page, fits the text (`startingPlanScale` in `fitSheet.ts`).
- **Resizing** is for tables only (the handle at a table's bottom-right corner); guests, cards,
  header and footer are moved by grabbing, not sized. It writes `layout.sizes[id]` in any
  mode: `w` re-wraps the text (capped at the column in a grid, at the sheet when free), `h` is
  a *least* height — `layoutSheet` never makes a block shorter than its text. Sizes saved on
  other blocks earlier still apply until reset. Place cards are sized in the Layout step
  (`cardWidth`/`cardHeight`, for all). Sizes are cleaned up wherever positions are, and scaled
  with the paper.
- **Sheet colours and typography are document data**, so hex values live in `templates.ts`,
  not `tokens.ts`. App-chrome colours live only in `tokens.ts`.
- **The API coerces, it does not reject**, every list write (`coerceContent`/`coerceDesign`):
  colours `#rrggbb`, fonts/templates/paper from the catalogue, ids short tokens, limits capped.
- **Twins, pinned by `tests/unit/server/twins.spec.ts`:** template ids and which are free,
  fonts, table styles, kinds, text roles, paper formats/sizes/limits, list limits, price, pass days, retention days,
  default title, guest cookie, error codes, server-built paths, photo reads per pass — and every template's design
  survives the server's coercion unchanged.
- **Interface language is a cookie, not a URL.** Pages are indexed in Armenian. Calls with an
  explicit locale (`getTranslations({ locale: 'hy' })`, used by static OG images and llms.txt)
  must stay explicit so those routes stay static. Legal pages, guides, event examples and /about are Armenian in every language (their chrome is translated).
- **A list is owned by an account or a guest key**, never both (CHECK constraint); every
  `/lists` route scopes by `listOwnerOf(req)`.
- **What is bought is time, not a template or a list.** The owner's `succeeded` `Payment`
  rows are their passes; `accessWindow` folds them by `paidAt` (21 days each, on top of a
  running one). Nothing is locked to a template. A guest's payments follow the guest key and
  move to the account on sign-in with the lists (`services/guestLists.ts`). Every place money
  is asked for also says when the days end and that nothing is deleted then — keep it so.
- **One click is charged once** (cv-builder's live-bank fixes): checkout first reconciles (a
  lost redirect that went through answers `earlierPaymentSucceeded`), then offers to continue
  a bank page that may still be open in another tab (`returnedAt`/`reopenedAt`) rather than
  start a second order. Back from the bank with nothing charged reads as failed, not
  "processing". The description sent to the bank stays Latin (Ameria drops Unicode).
- **Nothing is deleted for not paying; a year unused is.** The daily sweep
  (`services/retentionSweep.ts`) removes accounts and guest lists only when wholly unused for a
  year (`isUnusedSince`): not used (`lastActiveAt` / a guest list's `updatedAt`), not downloaded
  (`PdfDownload`, free prints of saved lists included), no pass running. Payments and download
  records stay.
- **Dates shown to the reader go through `formatDate` (`src/helpers/date.ts`; components use
  `useFormatDate`), never `Intl`/`format.dateTime` directly**: Chrome has no Armenian locale
  data and prints `hy` dates in English, so Armenian month names are ours.
- **Server Components cannot import `@ant-design/icons`**: import from `@components/ui/icons`.
- **antd styles are unlayered and beat Tailwind utilities** — override antd's own
  `display`/`height`/`white-space` inline or on a wrapper. Hide or show an antd control at a
  breakpoint through a native wrapper (as `LanguageSwitcher` does), and use `ui/TileButton`, not
  an antd `Button`, for icon-over-label choices: antd's fixed height and `nowrap` make long
  Armenian labels overflow.
- **Three widths, checked:** phones (bottom bar + bottom-sheet panels, `< lg`), tablets (the
  same, wider sheet), desktop (side panel). Hover-only controls also show on touch
  (`pointer-coarse:`); row drag handles exist only for a fine pointer.

## Working rules

As cv-builder: named inline exports (default only where Next requires it), explicit types,
endpoints only in `src/api/<domain>/endpoints.ts`, stores `create<S & A>()(immer(combine(…)))`,
every async failure shown with translated copy, never a server message. Every new UI string
goes into all three message files.

## Env files

Never read or print `.env*` files except `*.env.example`. A missing env file is created by
copying its `.env.example`.
