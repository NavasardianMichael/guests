# Deployment

Push to `master` → GitHub Actions builds → two tarballs land on the server → symlink flip →
`systemctl restart` → health checks → a real PDF printed. Same machinery as Bookie and
Crossword, on the same host.

## Shape

```
      guests-seating-board.eapps.site ──► nginx ──► 127.0.0.1:7010  guests-seating-board-web  (Next standalone)
                                                    └────► /_next/static/, /fonts/  from disk
  api.guests-seating-board.eapps.site ──► nginx ──► 127.0.0.1:9010  guests-seating-board-api  (Express)
                                                                  │   └──► headless Chrome ──► 127.0.0.1:7010/render
                                                                  ▼
                                                       127.0.0.1:5010  Postgres (Docker)
```

Two origins, not one. The browser calls the **API** host directly, at `NEXT_PUBLIC_API_URL`,
so every browser request is cross-origin and the API answers CORS for exactly one origin:
`CORS_ORIGIN`, which names the **web** host. `requireSameOrigin`
(`server/src/middleware/csrf.ts`) checks the `Origin` of every state-changing request against
that same value, and the session cookie is set on the web host's name so the web's
`src/proxy.ts` sees it too (`server/src/lib/cookie-domain.ts`).

PDFs are printed by the API: Puppeteer's Chrome opens the **web** process's `/render` page
over loopback (`RENDER_ORIGIN=http://127.0.0.1:7010`, written by the deploy) and prints it.
So a PDF needs both services up, and the web bundle must serve its own static files.

On-host layout:

```
$APP_DIR/                         /home/michael/apps/guests-seating-board
  web/releases/<sha>/             server.js · .next · public · node_modules
  web/current        -> releases/<sha>
  api/releases/<sha>/             dist · prisma · package.json · node_modules
  api/current        -> releases/<sha>
  shared/.env.api                 mode 600, written by the deploy — outside every release
  db/docker-compose.prod.yml      written by the first API deploy, never rewritten
  db/.env                         POSTGRES_* derived from DATABASE_URL — same, mode 600
~/.cache/puppeteer/               Chrome, downloaded by the API install, shared by every release
```

`WorkingDirectory` in both units points at `current`; systemd resolves the symlink at start,
so `systemctl restart` is what promotes a release.

## One-time server setup

The app-specific manual steps — DNS, Chrome's system libraries, systemd, certificates, nginx,
the server env, GitHub secrets and the first deploy — in the order they have to happen, are
[PRODUCTION_SETUP.md](PRODUCTION_SETUP.md). The one ordering trap: both vhosts name Let's
Encrypt files, so the certificates are issued **before** either vhost is enabled, with
`certbot certonly --nginx`.

The first deploy creates the release directories, downloads Chrome, creates the database,
migrates and starts both services.

### The database is created by the first deploy, once

`ensure_database` in `deploy.yml` runs before every `prisma migrate deploy` and is create-only:

| State on the host                          | What it does                                                        |
| ------------------------------------------ | ------------------------------------------------------------------- |
| `guests-seating-board-postgres-prod` running         | nothing                                                             |
| container exists, stopped                  | `docker start` — no recreate, no config change                      |
| no container, no volume (first deploy)     | writes `db/docker-compose.prod.yml` + `db/.env` (from `DATABASE_URL`), `up -d --no-recreate` |
| no container, volume survives              | the same `up`, which **reattaches** the existing data               |
| `DATABASE_URL` not `127.0.0.1:5010`        | skipped — an external database is not ours to manage                |

It never runs `down`, `rm` or anything on a volume, and never rewrites an existing `db/.env`
or compose file. Postgres reads `POSTGRES_PASSWORD` only when it initialises an empty volume,
so changing the password later is done inside Postgres (see `deployment/db.env.example`), not
by editing either file. The password must be URL-safe (`openssl rand -hex 32`); the deploy
refuses anything else, since compose would interpolate `$` in `.env`.

There is **no seed** in production: `server/prisma/seed.ts` creates the dev test accounts
(`docs/DEV_CREDS.md`) and is not part of the release.

## GitHub configuration

**Secrets** (Settings → Secrets and variables → Actions):

| Name                   | Value                                                         |
| ---------------------- | ------------------------------------------------------------- |
| `SSH_HOST`             | server hostname or IP                                         |
| `SSH_USER`             | `michael`                                                     |
| `SSH_KEY`              | private half of the deploy key (full PEM)                     |
| `SSH_PORT`             | optional, defaults to 22                                      |
| `APP_DIR`              | `/home/michael/apps/guests-seating-board`                                   |
| `ENV_API_BASE64`       | see below                                                     |
| `NEXT_PUBLIC_API_URL`  | `https://api.guests-seating-board.eapps.site`                 |
| `NEXT_PUBLIC_SITE_URL` | `https://guests-seating-board.eapps.site`                     |

Optional, each one empty turns its feature off (setup: PRODUCTION_SETUP.md step 7):
`NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, and
`SENTRY_AUTH_TOKEN` + `SENTRY_ORG` + `SENTRY_PROJECT` for readable stack traces (source maps
uploaded at build).

The `NEXT_PUBLIC_*` values are public anyway (inlined into the browser bundle); the workflow
also accepts them as Variables (`secrets.*` first, then `vars.*`), so a Secret with the same
name as a Variable wins. Deploy fails closed if either origin is missing, loopback or
`http://`.

`ENV_API_BASE64` is `server/.env.production.local`, encoded: `DATABASE_URL`, `JWT_SECRET`,
`CORS_ORIGIN`, `API_PUBLIC_URL`, the mail engine (`MAIL_API_*`), Google OAuth (`GOOGLE_*`) and
photo import (`GEMINI_API_KEY`), checkout (`PAYMENT_GATEWAY`, `AMERIA_*` — docs/PAYMENTS.md) —
every key in `server/.env.example` except the
"Local dev only" ones. Do **not** put `NODE_ENV`, `PORT`, `HOST` or `RENDER_ORIGIN` in it: the
deploy strips and rewrites those four so they cannot drift from the units.

```bash
pnpm env:base64 production              # base64 on stdout, key names (never values) and warnings on stderr
pnpm env:base64 production | clip       # Windows
```

Values that must match something else exactly:

|                       | must equal                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| `CORS_ORIGIN`         | `NEXT_PUBLIC_SITE_URL` — CORS allows only it, `requireSameOrigin` compares `Origin` to it, and the session cookie's `Domain` is its hostname |
| `API_PUBLIC_URL`      | `NEXT_PUBLIC_API_URL`                                                                          |
| `GOOGLE_REDIRECT_URI` | `https://api.guests-seating-board.eapps.site/identity/google/callback`, and the same URI in Google Cloud console |
| `DATABASE_URL`        | the credentials the Postgres volume was created with — the first deploy derives `$APP_DIR/db/.env` from it, port 5010 |

## The workflows

|              |                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`     | PR → master. typecheck · typecheck:server · lint · unit tests · build · build:api. No database and no Chrome needed.                                     |
| `deploy.yml` | Push to `master` (or **Run workflow**). `changes` picks the sides, `config` checks every secret in seconds (`scripts/check-deploy-config.mjs`: SSH, `APP_DIR`, both origins, and inside `ENV_API_BASE64` `DATABASE_URL`, `JWT_SECRET` ≥ 32, `CORS_ORIGIN` = site, `API_PUBLIC_URL` = API, the Google callback, the Ameria set; optional features off are warnings), `verify` runs the non-build gates, `build-web` and `build-api` in parallel, `deploy`. Ignores a push that changes only content (`src/content/**`, `public/content/**`). |
| `content.yml` | Push to `master` changing `src/content/**` or `public/content/**` (or **Run workflow**). Content tests → `deploy.yml` with `scope: web` → IndexNow. See "Content" below. |

The API deploys **first**: the browser calls it the moment new pages serve, so the schema and
the API must be new before they do. API side: `pnpm install --prod --frozen-lockfile` (which
also downloads Chrome) → `prisma generate` → `ensure_chrome` (fails on missing system
libraries, before anything changes) → `ensure_database` (creates Postgres only if missing) →
a `pg_dump` to `$APP_DIR/backups/pre-deploy-*.dump` (the last 5 kept) → `prisma migrate deploy` →
flip → restart → poll `/health` (which also asks the database). Web side: extract, flip, restart,
poll `/`. Then, whichever side deployed, `check_pdf` prints the free black-and-white PDF of an
empty draft through the live API and web: the one check that covers Chrome and `/render`.

**Rollback is automatic for the code, not the schema.** If a health wait or `check_pdf` fails,
each side that deployed is pointed back at the release that was live before and restarted. A
migration that already ran stays: keep migrations additive, so the previous API runs on the new
schema; to undo one, restore the pre-deploy dump (docs/DRIVE_BACKUP.md, "Real restore"). A re-run of
an already-live commit installs into a side directory (`<sha>-rerun-<time>`), never over the
running one. The API stops gracefully on the restart (SIGTERM: in-flight prints and saves finish,
up to 25 s).

The web bundle is booted in CI before it ships (standalone output can miss traced files), and
the API ships as a standalone package with pinned dependencies
(`scripts/build-api-release.mjs`) — both for the reasons documented in Bookie's
`docs/DEPLOYMENT.md`. The runners skip Puppeteer's Chrome download (`PUPPETEER_SKIP_DOWNLOAD`);
only the host needs it.

## Content

The guides (`/guides`), event examples (`/examples`) and `/about` are typed Armenian data in
`src/content/`, one file per page named after its slug, rendered by ordinary routes and
prerendered by the web build. So they need no build of their own — `content.yml` only decides
**when** the web is rebuilt for them and what follows:

1. **Check content.** `tests/unit/content`: every file registered under its own slug, titles
   and descriptions within search-result lengths, links only to public pages that exist (and
   fonter.am), every page linked from another, each example's list unchanged by the API's
   save rules (a content-only push deploys no API), a current one-page picture of each example,
   the video's files, and Armenian punctuation (`՞` not `?`, `։` not `.`, `«»` not `"`).
2. **Deploy the web.** `deploy.yml` called with `scope: web`: its `config` and full `verify`,
   `build-web` and `deploy`, and no API. A push that also changes code is run by `deploy.yml`
   itself (its `paths-ignore` only skips pushes where *every* file is ignored); `content.yml`
   then waits for that run instead of deploying a second time. The two ignore lists
   (`deploy.yml`'s `paths-ignore`, `content.yml`'s "What else this push changed") must stay
   the same.
3. **Notify search engines.** `scripts/content/indexnow.mjs` sends the changed pages and their
   hub to IndexNow (Bing, Yandex, and through Bing, ChatGPT search). The key is
   `public/<32 hex>.txt`, served at the site root. Google does not take IndexNow: it reads
   `sitemap.xml`, where each page's `lastModified` is its `updated` date — bump `updated`
   whenever a page's text changes. A failed notification is a warning, not a failed run.

`deploy-production` is a job-level concurrency group on `deploy.yml`'s `deploy` job, so a
content deploy and a code deploy queue behind each other rather than overlapping.

Adding a page: a file in `src/content/guides/` or `src/content/examples/`, a line in
`src/content/index.ts`, for an example `pnpm content:images`, then `pnpm test`. Push — that
is the whole release.

**Pictures and video are made locally, then committed** (CI has no Chrome):

- `pnpm content:images` (web running) prints each example's list through `/render`, the PDF's
  own page, to `public/content/examples/<slug>.webp`, and records a fingerprint of the list
  (template design included) and its page count in `src/content/exampleImages.json`. Change an
  example without rerunning it, or let it run onto a second page, and the content tests fail —
  the pipeline never ships a stale picture. After restyling a template in `sheet.css`, rerun it
  with `--force` (CSS is not in the fingerprint).
- `pnpm content:video [name…]` (web + API running, ffmpeg on the PATH) records the tutorials
  in the real app — every scenario in `scripts/content/video/scenarios/` (one file per video,
  named as its guide), or only those named — adds music synthesised by `scripts/content/video/music.mjs` (original, so no
  licence or Content ID claim), and writes the MP4, its poster and a WebVTT captions file
  timed from the recording itself. One take makes two videos that differ only in the opening
  card: the site's in `public/content/video/` (committed), and YouTube's, whose card adds
  that the link is in the comment, in `out/youtube/` (not committed; uploaded by hand as
  `docs/youtube/<name>.md` says, with the chapter times the run prints). Rerun it when the
  templates gallery, a template's page or the editor changes visibly, then update the
  guide's `video.durationSeconds` from its output and the sheet's chapters.
  `CONTENT_VIDEO_DEBUG=1` logs each step and screenshots it into the work folder,
  `CONTENT_VIDEO_KEEP=1` keeps that folder. Making a new video, step by step: `docs/youtube/README.md`.

## Ports

| Port | What     | Declared in                                                                                                              |
| ---- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| 7010 | Next     | `guests-seating-board-web.service`, `guests-seating-board.eapps.site.conf`, `deploy.yml` (`WEB_PORT`, and so `RENDER_ORIGIN`) |
| 9010 | Express  | deploy's env file (`PORT`), API `.conf`, `deploy.yml` (`API_PORT`)                                                       |
| 5010 | Postgres | `docker-compose.prod.yml`, `DATABASE_URL` inside `ENV_API_BASE64`, `ensure_database` in `deploy.yml`                     |

Bookie holds 7004/9004/5004, Crossword 7007/9007/5007 and cv-builder 7009/9009/5009 on the
same host. The dev ports are
the same numbers (`package.json`, `server/src/config.ts`, `docker-compose.yml`). Changing a
port means editing every row above — grep for the old number afterwards.

## Operations

```bash
journalctl -u guests-seating-board-web -f
journalctl -u guests-seating-board-api -f
systemctl status guests-seating-board-web guests-seating-board-api

# rollback — migrations do NOT roll back
ls -t /home/michael/apps/guests-seating-board/web/releases
ln -sfn /home/michael/apps/guests-seating-board/web/releases/<sha> /home/michael/apps/guests-seating-board/web/current
sudo systemctl restart guests-seating-board-web                     # same shape for api

# backup to Drive now; restore: docs/DRIVE_BACKUP.md
/home/michael/apps/guests-seating-board/shared/backup-db.sh

# lists per kind
docker exec guests-seating-board-postgres-prod psql -U guests-seating-board -d guests-seating-board \
  -c 'select kind, count(*) from "GuestList" group by 1;'

# Chrome versions: a Puppeteer upgrade downloads a new one beside the old (~300MB each)
ls ~/.cache/puppeteer/chrome
rm -rf ~/.cache/puppeteer/chrome/linux-<old version>     # only versions no kept release uses
```

After the first deploy, submit `https://guests-seating-board.eapps.site/sitemap.xml` in Google
Search Console. `/llms.txt` summarises the site for AI
assistants.

## Gotchas

- **Three hostnames, two certificates.** `guests-seating-board.eapps.site` (the app) and
  `www.guests-seating-board.eapps.site` (301 to the app, HTTP and HTTPS) share one Let's
  Encrypt certificate, named after the app host; `api.guests-seating-board.eapps.site` (HTTPS only —
  its `:80` drops every connection) has its own. Both are issued and renewed by certbot over HTTP-01 with
  the nginx authenticator. If the zone is on Cloudflare, all three records stay **DNS only**:
  Universal SSL does not cover two-label names like `api.guests-seating-board…`, and proxying would break
  HTTP-01 renewal.
- **`/health` green does not mean PDFs work.** Chrome starts for each print and exits with it,
  never at boot — which is why the deploy ends with `check_pdf`. "No usable sandbox" there means the host
  blocks Chrome's sandbox: PRODUCTION_SETUP.md step 2.
- **Photo import is off until `GEMINI_API_KEY` is in `ENV_API_BASE64`**: the web says so in
  the import dialog; everything else works.
- **Nobody can buy full access until `PAYMENT_GATEWAY="ameria"` and the three `AMERIA_*`
  credentials are in `ENV_API_BASE64`**: the mock bank is refused in production, so checkout
  answers 503 and the dialog says payments are unavailable. Going live: docs/PAYMENTS.md.
- **`deploy` needs `verify` to have passed, not merely "not failed".** A failed `verify` skips
  both build jobs instead of failing them, so a "no failed build" condition let the deploy job
  start anyway.
- **Changing `NEXT_PUBLIC_*` requires a rebuild** — they are inlined.
- **Never add `proxy_cache`** to the web host, **never strip `Origin`/`Referer`** on the API
  host, **one API process only** — see `deployment/CLAUDE.md`.
- **The database is the only state** — releases and Chrome are disposable. The nightly Drive
  backup ([DRIVE_BACKUP.md](DRIVE_BACKUP.md)) dumps it, 22 days kept.
