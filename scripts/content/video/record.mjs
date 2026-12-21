#!/usr/bin/env node
/**
 * `pnpm content:video` — records the tutorial video from the real app: the templates gallery
 * (opened from the landing page's first screen) scrolled through and redrawn in a few shapes
 * (ending on the arch), a template's page and each thing it prints, then the editor — a guest added and seated at another table, tables swapped,
 * the texts and table style, the paper, "fit to the page" and back to the template's sizes, the
 * PDF.
 *
 * Needs the web and the API running (`pnpm dev`) and ffmpeg on the PATH (or FFMPEG). Uses the
 * API's Puppeteer. The captions, the title cards and the visible cursor are injected into the
 * page for the recording only; the app ships none of them. The music is synthesised by
 * `music.mjs` (original, no licence involved).
 *
 * One recording, two videos, differing only in the opening card: the YouTube one adds "the
 * site's link is in the comment" (the channel cannot link from the description yet). Both cards
 * are recorded one after the other; each video keeps its own and drops the other.
 * - the site's: `public/content/video/<NAME>.{mp4,jpg,vtt}` (shipped, embedded in the guide);
 * - YouTube's: `out/youtube/<NAME>.{mp4,jpg,vtt}` (not committed; the upload sheet is
 *   `docs/youtube/<NAME>.md`).
 * MP4s are H.264 + AAC, 1920×1080, faststart; captions are timed as recorded. Prints the
 * duration for the guide's `video` field (`src/content/guides`) and YouTube's chapter times.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { musicWav } from './music.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const ORIGIN = (process.env.CONTENT_VIDEO_ORIGIN ?? 'http://localhost:7010').replace(/\/+$/, '')
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg'
const FFPROBE = process.env.FFPROBE ?? 'ffprobe'
const NAME = 'inchpes-kazmel-hyureri-tsutsak'
const OUT_DIR = path.join(ROOT, 'public/content/video')
const YOUTUBE_DIR = path.join(ROOT, 'out/youtube')
/** The layout size, in CSS pixels: what the app is laid out for while recording. */
const VIEW = { width: 1280, height: 720 }
/** Device pixels per CSS pixel: a 1280×720 layout captured as 1920×1080. */
const SCALE = 1.5
const OUT = { width: VIEW.width * SCALE, height: VIEW.height * SCALE }
const FPS = 30
/**
 * The finished video plays this many times faster than the recording: the app is recorded at
 * a pace a person follows, then sped up. What must stay readable (the title cards, the
 * download screen) is held longer while recording, so it lasts long enough after.
 */
const SPEED = 2
/** Recorded 4 px taller: the extra strip at the bottom carries the cue marker, cropped off at the end. */
const MARK_PX = 4
const MARK_DEVICE_PX = MARK_PX * SCALE
/**
 * Cue n is drawn in the strip as grey 20 + 14n, readable back from the decoded frames: room for
 * 16 cues below white, each 14 greys from the next (the decode is read back within ±6).
 */
const MARK_STEP = 14
const markGrey = (index) => 20 + MARK_STEP * index
const SITE_URL = 'https://guests-seating-board.eapps.site'

/** The template the video is made in, and its name in the gallery. */
const TEMPLATE = 'midnight'
const TEMPLATE_NAME = 'Կեսգիշեր'
/** The shapes clicked in the gallery; the last one is the video's. */
const SHAPES = ['Օվալ', 'Ալիքավոր', 'Վեցանկյուն', 'Կամար']
/** The caption whose last second is the poster. */
const POSTER_CUE = '6.'
/** The opening card's lines, the YouTube one with its note on where the link is. */
const OPENING = {
  title: 'Ինչպես կազմել հյուրերի ցուցակ',
  subtitle: 'Իմ հյուրերը',
  detail: 'Նստատեղերի ցուցանակ՝ մի քանի րոպեում',
  notes: [SITE_URL, 'Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար'],
  youtubeNote: 'Կայքի հղումը՝ մեկնաբանության մեջ',
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Installed in every document of the recording: the overlay styles, a cursor that follows the
 * mouse (headless Chrome draws none), the caption pill, and the title cards. The current
 * caption survives navigations through sessionStorage.
 */
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById('rec-style')) return
    const style = document.createElement('style')
    style.id = 'rec-style'
    style.textContent = `
      nextjs-portal { display: none !important; }
      #rec-cursor { position: fixed; z-index: 2147483647; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none;
        transform: translate(-3px, -2px); filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
      body:has(#rec-card) #rec-cursor { opacity: 0; }
      #rec-cursor.down::after { content: ''; position: absolute; left: -14px; top: -14px; width: 34px; height: 34px; border-radius: 50%;
        background: rgba(242,140,40,.35); animation: rec-ring .45s ease-out forwards; }
      @keyframes rec-ring { from { transform: scale(.4); opacity: 1 } to { transform: scale(1.4); opacity: 0 } }
      #rec-caption { position: fixed; z-index: 2147483646; left: 50%; bottom: 28px; transform: translateX(-50%);
        max-width: 80vw; padding: 12px 26px; border-radius: 999px; background: rgba(20,24,45,.92); color: #fff;
        font: 600 22px/1.3 Mardoto, 'GHEA Grapalat', system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,.25);
        transition: opacity .35s; pointer-events: none; }
      #rec-caption:empty { opacity: 0; }
      #rec-card { position: fixed; inset: 0; z-index: 2147483646; display: flex; flex-direction: column; align-items: center;
        justify-content: center; gap: 18px; background: #14182d; color: #fff; text-align: center; transition: opacity .6s;
        font-family: Mardoto, 'GHEA Grapalat', system-ui, sans-serif; }
      #rec-card .t { font-size: 54px; font-weight: 700; max-width: 1000px; line-height: 1.15; }
      #rec-card .s { font-size: 26px; color: #f2a65a; font-weight: 600; }
      #rec-card .d { font-size: 22px; color: rgba(255,255,255,.7); }
      #rec-card .t.url { font-size: 42px; }
      #rec-card .n { display: flex; flex-direction: column; gap: 6px; margin-top: 22px; font-size: 16px; color: rgba(255,255,255,.55); }
      #rec-card .n div:first-child { font-size: 18px; color: rgba(255,255,255,.85); letter-spacing: .01em; }
      #rec-marker { position: fixed; left: 0; right: 0; bottom: 0; height: 4px; z-index: 2147483647; pointer-events: none; }`
    document.head.append(style)
    const cursor = document.createElement('div')
    cursor.id = 'rec-cursor'
    cursor.innerHTML =
      '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11.2-6.6 1 3.9 6.9-2.6 1.4-3.9-6.9L5 20z" fill="#fff" stroke="#14182d" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    const caption = document.createElement('div')
    caption.id = 'rec-caption'
    caption.textContent = sessionStorage.getItem('rec-caption') ?? ''
    const marker = document.createElement('div')
    marker.id = 'rec-marker'
    marker.style.background = sessionStorage.getItem('rec-mark') ?? 'rgb(20,20,20)'
    document.body.append(cursor, caption, marker)
    const at = sessionStorage.getItem('rec-xy')
    if (at) {
      const [x, y] = at.split(',')
      cursor.style.left = `${x}px`
      cursor.style.top = `${y}px`
    }
    addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX}px`
      cursor.style.top = `${e.clientY}px`
      sessionStorage.setItem('rec-xy', `${e.clientX},${e.clientY}`)
    }, true)
    addEventListener('mousedown', () => {
      cursor.classList.remove('down')
      void cursor.offsetWidth
      cursor.classList.add('down')
    }, true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install)
  else install()
}

/**
 * Records the page with Chrome's own screencast, at device resolution (Puppeteer's
 * `page.screencast` takes CSS-pixel frames, 1280 wide at most). Frames come only when the screen
 * changes; each is placed on a 30 fps timeline by Chrome's timestamp, repeated until the next,
 * and piped as JPEG (quality 95) into a near-lossless H.264 intermediate. Returns `stop()`.
 */
const startRecording = async (page, file) => {
  const client = await page.createCDPSession()
  const ffmpeg = spawn(
    FFMPEG,
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-vf', `scale=${OUT.width}:${OUT.height + MARK_DEVICE_PX}:force_original_aspect_ratio=decrease,pad=${OUT.width}:${OUT.height + MARK_DEVICE_PX}`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-pix_fmt', 'yuv420p',
      file,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const finished = new Promise((resolve, reject) => ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`)))))
  const put = (frame) => new Promise((resolve) => (ffmpeg.stdin.write(frame) ? resolve() : ffmpeg.stdin.once('drain', resolve)))

  let first = null
  let last = null
  let lastAt = 0
  let lastWall = 0
  let written = 0
  let queue = Promise.resolve()
  const fillTo = async (timestamp) => {
    const target = Math.round((timestamp - first) * FPS)
    while (last && written < target) {
      await put(last)
      written += 1
    }
  }
  client.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    client.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
    const frame = Buffer.from(data, 'base64')
    const at = metadata.timestamp ?? Date.now() / 1000
    queue = queue.then(async () => {
      if (first === null) first = at
      await fillTo(at)
      last = frame
      lastAt = at
      lastWall = Date.now() / 1000
    })
  })
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 95,
    maxWidth: OUT.width,
    maxHeight: OUT.height + MARK_DEVICE_PX,
    everyNthFrame: 1,
  })

  return async () => {
    await client.send('Page.stopScreencast')
    queue = queue.then(async () => {
      // The screen held still since the last frame: hold it to the moment recording stopped.
      await fillTo(lastAt + (Date.now() / 1000 - lastWall))
      if (last) await put(last)
      ffmpeg.stdin.end()
    })
    await queue
    await finished
    await client.detach()
  }
}

const main = async () => {
  for (const [bin, args] of [[FFMPEG, ['-version']], [FFPROBE, ['-version']]]) {
    try {
      execFileSync(bin, args, { stdio: 'ignore' })
    } catch {
      throw new Error(`${bin} is not on the PATH (set FFMPEG / FFPROBE)`)
    }
  }
  try {
    await fetch(`${ORIGIN}/`, { signal: AbortSignal.timeout(120_000) })
  } catch {
    throw new Error(`the web is not answering at ${ORIGIN}: start the app (pnpm dev) and run again`)
  }

  const puppeteer = createRequire(path.join(ROOT, 'server/package.json'))('puppeteer')
  // Puppeteer hides scrollbars by default; a visitor sees them, and scrolling reads as scrolling.
  const browser = await puppeteer.launch({
    headless: 'shell',
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: [`--window-size=${VIEW.width},${VIEW.height + MARK_PX}`],
  })
  const work = path.join(os.tmpdir(), `guests-video-${Date.now()}`)
  mkdirSync(work, { recursive: true })

  let page = null
  try {
    page = await browser.newPage()
    await page.emulateTimezone('Asia/Yerevan')
    // Chrome's capture is the whole viewport, scrollbars included (as a visitor sees it):
    // 1280×724 CSS pixels at 1.5× is 1920×1086, the cue strip being the last 6 rows.
    await page.setViewport({ width: VIEW.width, height: VIEW.height + MARK_PX, deviceScaleFactor: SCALE })

    // Warm every page first: a dev server compiling mid-recording shows as a long blank wait.
    // The gallery scrolled to its end too, so every template's fonts are cached before the take.
    for (const warm of ['/', '/templates', `/templates/${TEMPLATE}`, `/editor/new?template=${TEMPLATE}&shape=arch`]) {
      await page.goto(`${ORIGIN}${warm}`, { waitUntil: 'networkidle0', timeout: 180_000 })
      if (warm !== '/templates') continue
      for (let y = 0; y < (await page.evaluate(() => document.documentElement.scrollHeight)); y += 500) {
        await page.evaluate((top) => scrollTo(0, top), y)
        await wait(250)
      }
      await page.waitForNetworkIdle({ timeout: 60_000 }).catch(() => undefined)
    }
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })
    await page.evaluateOnNewDocument(OVERLAY)

    // Captions for the <track>. Each caption or card is cue n, and the page paints grey n in
    // the marker strip; reading the strip back from the recording times the cues exactly.
    const cues = []
    const mark = async (text) => {
      cues.push({ index: cues.length + 1, text })
      if (markGrey(cues.length) > 245) throw new Error('too many cues for the marker strip: lower MARK_STEP')
      const grey = markGrey(cues.length)
      await page.evaluate((colour) => {
        sessionStorage.setItem('rec-mark', colour)
        const element = document.getElementById('rec-marker')
        if (element) element.style.background = colour
      }, `rgb(${grey},${grey},${grey})`)
    }

    const caption = async (text) => {
      if (process.env.CONTENT_VIDEO_DEBUG) console.log(`  step: ${text || '(blank)'}`)
      await mark(text)
      await page.evaluate((value) => {
        sessionStorage.setItem('rec-caption', value)
        const element = document.getElementById('rec-caption')
        if (element) element.textContent = value
      }, text)
    }
    /**
     * A full-screen title card: `subtitle` small above, `title`, `detail` below it, and `notes` in
     * small print under them (an address first). `url` sets a title that is an address smaller.
     * Its captions cue carries every line. Replaces a card already up, and clears the caption.
     */
    const card = async ({ title, subtitle, detail, notes = [], url = false }, ms) => {
      await mark([`${subtitle}․ ${title}։ ${detail}։`, ...notes].join(String.fromCharCode(10)))
      await page.evaluate(
        (t, s, d, n, u) => {
          sessionStorage.setItem('rec-caption', '')
          const caption = document.getElementById('rec-caption')
          if (caption) caption.textContent = ''
          // A card fills the screen: the page's scrollbar must not show through at its edge.
          document.documentElement.style.overflow = 'hidden'
          document.getElementById('rec-card')?.remove()
          const element = document.createElement('div')
          element.id = 'rec-card'
          const line = (className, text) => {
            const div = document.createElement('div')
            div.className = className
            div.textContent = text
            return div
          }
          element.append(line('s', s), line(u ? 't url' : 't', t), line('d', d))
          if (n.length) {
            const small = line('n', '')
            small.append(...n.map((text) => line('', text)))
            element.append(small)
          }
          document.body.append(element)
        },
        title,
        subtitle,
        detail,
        notes,
        url
      )
      await wait(ms)
    }
    const dropCard = async () => {
      await mark('')
      await page.evaluate(() => {
        const element = document.getElementById('rec-card')
        if (!element) return
        // Back before the fade, while the card still covers the page settling under it.
        document.documentElement.style.overflow = ''
        element.style.opacity = '0'
        setTimeout(() => element.remove(), 700)
      })
      await wait(700)
    }
    /**
     * Where an element sits relative to what shows it: its nearest scrolling ancestor (an editor
     * panel) or the window. `offset` is how far that container must scroll to centre the
     * element; `x`/`y` a point inside the container to put the cursor while scrolling it.
     */
    const placement = (handle) =>
      handle.evaluate((element) => {
        let box = null
        // The document itself scrolls as the window, not as a panel.
        for (let node = element.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node)
          if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) {
            box = node
            break
          }
        }
        const view = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight, left: 0, right: innerWidth }
        const rect = element.getBoundingClientRect()
        const margin = 48
        const visible = rect.top >= view.top + margin && rect.bottom <= view.bottom - margin
        const offset = visible ? 0 : rect.top + rect.height / 2 - (view.top + view.bottom) / 2
        const x = Math.min(Math.max(rect.left + rect.width / 2, view.left + 24), view.right - 24)
        return { offset, x, y: (view.top + view.bottom) / 2 }
      })
    /**
     * Scrolls an element into view the way a person does: the cursor moves over the panel, then
     * the wheel turns in small steps (the scrollbar and the content move visibly), re-measuring
     * as it goes, until the element is comfortably on screen.
     */
    const scrollTo = async (handle) => {
      let plan = await placement(handle)
      if (Math.abs(plan.offset) < 4) return
      await page.mouse.move(plan.x, plan.y, { steps: 22 })
      await wait(250)
      let still = 0
      for (let i = 0; i < 240 && Math.abs(plan.offset) >= 4; i += 1) {
        // Faster mid-way, slower at the ends: a hand on the wheel, not a constant crawl.
        const step = Math.sign(plan.offset) * Math.min(Math.abs(plan.offset), 18 + Math.min(i, 8) * 7)
        await page.mouse.wheel({ deltaY: step })
        await wait(24)
        const next = await placement(handle)
        // Chrome animates each wheel tick, so one still reading means nothing yet; many in a
        // row mean the container cannot scroll further. Stop then rather than spin.
        still = Math.abs(next.offset - plan.offset) < 1 ? still + 1 : 0
        if (still >= 10) break
        plan = next
      }
      await wait(250)
    }
    /** The element's box once it has stopped moving (a wheel scroll glides on after the last tick). */
    const settled = async (handle) => {
      let previous = null
      for (let i = 0; i < 40; i += 1) {
        const box = await handle.boundingBox()
        if (box && previous && Math.abs(box.x - previous.x) < 0.5 && Math.abs(box.y - previous.y) < 0.5) return box
        previous = box
        await wait(50)
      }
      return previous
    }
    /** Scrolls the element into view if it is not (`scrollTo`), glides the cursor to it and clicks. */
    const clickOn = async (handle, pause = 350) => {
      if (process.env.CONTENT_VIDEO_DEBUG) console.log(`    click: ${(await handle.evaluate((element) => element.textContent?.trim().slice(0, 30) || element.getAttribute('aria-label'))) ?? '?'} @ ${page.url()}`)
      await scrollTo(handle)
      const box = await settled(handle)
      if (!box) throw new Error('element not visible')
      if (box.y < 0 || box.y + box.height > VIEW.height || box.x < 0 || box.x + box.width > VIEW.width) {
        throw new Error(`could not bring "${await handle.evaluate((element) => element.textContent?.trim().slice(0, 30))}" into view`)
      }
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 28 })
      await wait(pause)
      // Measured again: what lies under the cursor now is what gets clicked.
      const at = (await settled(handle)) ?? box
      if (Math.abs(at.x - box.x) > 1 || Math.abs(at.y - box.y) > 1) await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 8 })
      await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
    }
    const byText = (selector, text) =>
      page.waitForFunction(
        (s, t) => [...document.querySelectorAll(s)].find((element) => element.textContent?.trim() === t && element.getBoundingClientRect().width > 0),
        { timeout: 60_000 },
        selector,
        text
      )
    const byLabel = (label) => page.waitForSelector(`[aria-label="${label}"]`, { visible: true, timeout: 60_000 })
    /** Scrolls the page by `dy` with the wheel, at the cursor, over about `ms`. */
    const scrollBy = async (dy, ms) => {
      const steps = Math.max(1, Math.round(ms / 24))
      for (let i = 0; i < steps; i += 1) {
        await page.mouse.wheel({ deltaY: dy / steps })
        await wait(24)
      }
    }

    /** The canvas zoom, as the top bar's percentage reads it ("Մասշտաբ՝ 60%, …"). */
    const zoomLevel = async () => {
      const label = await page.$eval('[aria-label^="Մասշտաբ՝"]', (element) => element.getAttribute('aria-label') ?? '')
      const percent = Number(/(\d+)%/.exec(label)?.[1])
      if (!Number.isFinite(percent)) throw new Error(`zoom not readable: ${label}`)
      return percent / 100
    }
    /**
     * Zooms the canvas out so `bottomOf()` (a screen y) lies above the caption, in one go: the
     * level is worked out from where it is now (the sheet scales from the first page's top, which
     * stays put), then the cursor glides to "zoom out" once and presses it that many times in a
     * quick run, as a person does. A second run only if the estimate fell short.
     */
    const zoomToShow = async (bottomOf) => {
      const limit = VIEW.height - 96
      for (let attempt = 0; attempt < 2; attempt += 1) {
        // Read once the sheet has stopped changing (a new paper re-lays it out for a moment).
        let bottom = await bottomOf()
        for (let i = 0; i < 30; i += 1) {
          await wait(100)
          const next = await bottomOf()
          if (Math.abs(next - bottom) < 1) break
          bottom = next
        }
        if (bottom < limit) return
        const top = await page.evaluate(() => document.querySelector('section[data-page]')?.getBoundingClientRect().top ?? 0)
        const zoom = await zoomLevel()
        // The largest tenth that fits; each press goes down to the next tenth (stepZoom).
        // Aimed a little short of the limit, so the estimate never needs a second run.
        const target = Math.max(0.3, Math.floor(((zoom * (limit - 24 - top)) / (bottom - top)) * 10) / 10)
        // Already as far out as the editor goes (30%): the edge may sit behind the caption.
        if (target >= zoom) return
        if (process.env.CONTENT_VIDEO_DEBUG) console.log(`    zoom ${zoom} → ${target} (attempt ${attempt + 1})`)
        const presses = Math.max(1, Math.ceil(zoom * 10 - 1e-6) - Math.round(target * 10))
        const button = await byLabel('Փոքրացնել')
        await clickOn(button, 250)
        const box = await button.boundingBox()
        for (let i = 1; i < presses; i += 1) {
          await wait(140)
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        }
        await wait(1000)
      }
    }
    /**
     * The editor's button pinned at the bottom-right corner, by its text or label: the one nearest
     * that corner, as the panel's foot and the top bar have the same buttons.
     */
    const cornerButton = async (text) => {
      await page.waitForFunction(
        (t) => [...document.querySelectorAll('button')].some((b) => (b.textContent?.trim() === t || b.getAttribute('aria-label') === t) && b.getBoundingClientRect().width > 0),
        { timeout: 60_000 },
        text
      )
      const handles = await page.$$('button')
      let best = null
      let reach = -Infinity
      for (const handle of handles) {
        const matches = await handle.evaluate((b, t) => b.textContent?.trim() === t || b.getAttribute('aria-label') === t, text)
        const box = matches ? await handle.boundingBox() : null
        if (box && box.width > 0 && box.x + box.y > reach) {
          reach = box.x + box.y
          best = handle
        }
      }
      return best
    }
    /** One of the editor's steps, by its label (the step bar's buttons read "2Ձևանմուշ"). */
    const step = (label) =>
      page.waitForFunction(
        (l) => [...document.querySelectorAll('button')].find((b) => /^\d/.test(b.textContent?.trim() ?? '') && b.textContent.trim().endsWith(l) && b.getBoundingClientRect().width > 0),
        { timeout: 60_000 },
        label
      )
    /** A choice tile in the open step (a kind, a template, a paper): its text starts with `text`, or a part of it is exactly `text`. */
    const choice = (text) =>
      page.waitForFunction(
        (t) =>
          [...document.querySelectorAll('[role=radio]')].find(
            (element) =>
              element.getBoundingClientRect().width > 0 &&
              (element.textContent?.trim().startsWith(t) || [...element.querySelectorAll('*')].some((part) => part.textContent?.trim() === t))
          ),
        { timeout: 60_000 },
        text
      )
    /** A name on the canvas, inside its table. */
    const nameOnSheet = (name) =>
      page.waitForFunction(
        (n) => [...document.querySelectorAll('[data-seats] [data-guest-id]')].find((element) => element.textContent?.trim() === n && element.getBoundingClientRect().width > 0),
        { timeout: 60_000 },
        name
      )
    /** A table on the canvas by its name, exactly; `part` a selector inside it (its heading, to drag it by). */
    const tableOnSheet = (name, part = null) =>
      page.waitForFunction(
        (n, p) => {
          const table = [...document.querySelectorAll('[data-seats]')].find(
            (element) => element.querySelector('.sh-table-name')?.textContent?.trim().toLocaleLowerCase() === n.toLocaleLowerCase() && element.getBoundingClientRect().width > 0
          )
          return table && p ? table.querySelector(p) : table
        },
        { timeout: 60_000 },
        name,
        part
      )
    /** Selects a text field's content and types over it, as a person does. */
    const typeInto = async (handle, text, delay = 95) => {
      await clickOn(handle)
      await page.keyboard.down('Control')
      await page.keyboard.press('KeyA')
      await page.keyboard.up('Control')
      await page.keyboard.type(text, { delay })
    }
    /** Drags an element onto another (a name onto a table): press, a slow glide, a beat over it, release. */
    const dragTo = async (handle, target) => {
      const from = await settled(handle)
      const to = await settled(target)
      if (!from || !to) throw new Error('drag: element not visible')
      const x = from.x + from.width / 2
      const y = from.y + from.height / 2
      await page.mouse.move(x, y, { steps: 26 })
      await wait(350)
      await page.mouse.down()
      await wait(200)
      const tx = to.x + to.width / 2
      const ty = to.y + to.height * 0.6
      for (let i = 1; i <= 34; i += 1) {
        await page.mouse.move(x + (tx - x) * (i / 34), y + (ty - y) * (i / 34))
        await wait(26)
      }
      await wait(400)
      await page.mouse.up()
    }

    /** With CONTENT_VIDEO_DEBUG, a screenshot into the work folder: what a step looked like. */
    const snap = async (label) => {
      if (process.env.CONTENT_VIDEO_DEBUG) await page.screenshot({ path: path.join(work, `${label}.png`) })
    }

    await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle0' })
    await page.mouse.move(VIEW.width * 0.62, VIEW.height * 0.55)

    // Opening: YouTube's card (up before the first frame), then the site's. Each video keeps its
    // own card, its fade and the beat after it, and drops the other's (`versions` below).
    const OPENING_MS = 4200 * SPEED
    const AFTER_OPENING_MS = 900
    await card({ ...OPENING, notes: [...OPENING.notes, OPENING.youtubeNote] }, 0)
    const stopRecording = await startRecording(page, path.join(work, 'screen.mkv'))
    await wait(OPENING_MS)
    await dropCard()
    await wait(AFTER_OPENING_MS)
    await card(OPENING, OPENING_MS)
    await dropCard()
    await wait(AFTER_OPENING_MS)
    /** The cues of the two opening cards and their fades, by index (`mark` counts from 1). */
    const INTRO = { youtube: 1, youtubeOut: 2, site: 3, siteOut: 4 }

    // 1. The gallery, from the landing page's first screen ("see the templates", no scrolling
    // there): scrolled down through the variety, then back up.
    await caption('1. Ընտրեք ձևանմուշը')
    await clickOn(await byText('main a', 'Դիտել ձևանմուշները'))
    await page.waitForFunction(() => location.pathname === '/templates')
    await wait(1400)
    await page.mouse.move(VIEW.width * 0.5, VIEW.height * 0.62, { steps: 18 })
    await scrollBy(1300, 2600)
    await wait(1000)
    await scrollBy(1300, 2600)
    await wait(1200)
    await snap('1-gallery')

    // 2. The shape: a few, every template redrawn in each, ending on the arch; then the template
    // (which keeps the shape).
    await caption('2. Ընտրեք թերթի ձևը')
    for (const shape of SHAPES) {
      await clickOn(await choice(shape), 300)
      await wait(1900)
    }
    await snap('2-shapes')
    await clickOn(await byText('main h2, main h3', TEMPLATE_NAME))
    await page.waitForFunction((id) => location.pathname === `/templates/${id}`, {}, TEMPLATE)
    await wait(1600)

    // 3. What it prints: each kind on the template's page, ending on the seating board, which
    // "use this template" then starts the list with.
    await caption('3. Ընտրեք՝ ինչ տպել')
    for (const kind of ['Հյուրերի ցուցակ', 'Սրահի հատակագիծ', 'Անվանաքարտեր', 'Նստատեղերի ցուցանակ']) {
      await clickOn(await choice(kind), 300)
      await wait(2000)
    }
    await snap('3-kinds')
    await clickOn(await byText('main a', 'Օգտագործել այս ձևանմուշը'))
    await page.waitForFunction(() => location.pathname.startsWith('/editor/draft'), { timeout: 120_000 })
    await page.waitForSelector('[data-seats]', { visible: true, timeout: 120_000 })
    await wait(900)
    const banner = await page.$('[aria-label="Փակել ծանուցումը"]')
    if (banner) await banner.click()
    await wait(600)

    // 4. Guests: one added at a table, one moved to another table.
    await caption('4. Ավելացրեք հյուրերին և նստեցրեք')
    await clickOn(await step('Հյուրեր'))
    await wait(900)
    // The arch's curve pushes the tables down: zoomed out so the three dragged below show above
    // the caption.
    await zoomToShow(async () => {
      const box = await (await tableOnSheet('Սեղան 3')).boundingBox()
      return box ? box.y + box.height : 0
    })
    await typeInto(await page.waitForSelector('input[aria-label="Ավելացնել հյուր՝ Սեղան 1"]', { visible: true }), 'Սոֆի Մարտիրոսյան')
    await page.keyboard.press('Enter')
    await wait(1200)
    await dragTo(await nameOnSheet('Գագիկ Սարգսյան'), await tableOnSheet('Սեղան 3'))
    await wait(1600)
    await snap('4-guests')

    // 5. Tables: two swapped by dragging one by its heading onto the other.
    await caption('5. Դասավորեք սեղանները')
    await clickOn(await cornerButton('Հաջորդը՝ Դասավորություն'), 600)
    await wait(1200)
    await dragTo(await tableOnSheet('Սեղան 1', '.sh-table-head'), await tableOnSheet('Սեղան 3'))
    await wait(1600)
    await dragTo(await tableOnSheet('Սեղան 2', '.sh-table-head'), await tableOnSheet('Սեղան 1'))
    await wait(1600)
    // Nothing left selected: its toolbar would sit under the page's corner buttons later.
    await page.keyboard.press('Escape')
    await snap('5-tables')

    // 6. The texts and the table style (one that keeps the names on the dark ground).
    await caption('6. Փոխեք տեքստերը և սեղանների ոճը')
    await clickOn(await step('Դիզայն'))
    await wait(800)
    await typeInto(await page.waitForSelector('input[placeholder="Վերնագիր"]', { visible: true }), 'Դավիթ և Մարիամ')
    await wait(900)
    await typeInto(await page.waitForSelector('input[placeholder="Ենթավերնագիր (ամսաթիվ, անուններ)"]', { visible: true }), '20 հունիսի 2027 · Երևան', 70)
    await wait(900)
    await clickOn(await choice('Ընդգծված'))
    await wait(1600)
    await snap('6-look')

    // 7. Paper: a bigger sheet.
    await caption('7. Ընտրեք թղթի չափը')
    await clickOn(await step('Թուղթ'))
    await wait(800)
    await clickOn(await choice('A3'))
    await wait(1200)
    // The whole page in view, so fitting it and going back read as changes to the page.
    await zoomToShow(() => page.evaluate(() => document.querySelector('section[data-page]')?.getBoundingClientRect().bottom ?? 0))

    // 8. The buttons at the page's top-right corner: fit to the page, then back to the
    // template's sizes. The cursor rests on each until its hint shows.
    await caption('8. Տեղավորեք էջում կամ վերականգնեք չափերը')
    await clickOn(await byLabel('Տեղավորել էջում'), 1500)
    await wait(2200)
    await snap('8-fit')
    await clickOn(await byLabel('Ձևանմուշի չափերը'), 1500)
    await wait(2200)
    await snap('8-reset')

    // 9. Download.
    await caption('9. Ներբեռնեք PDF')
    await clickOn(await cornerButton('Ներբեռնել PDF'), 600)
    await wait(2400 * SPEED)
    await snap('9-download')

    // Closing card.
    await card({ title: SITE_URL, subtitle: 'Իմ հյուրերը', detail: 'Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար', url: true }, 3000 * SPEED)
    await mark('')
    await wait(300)
    await stopRecording()

    // Every step below works on the same timeline: the recording sped up and resampled to 30 fps
    // (the screencast's WebM carries no duration), frames counted from 0.
    const screen = path.join(work, 'screen.mkv')
    const timeline = `setpts=PTS/${SPEED},fps=${FPS}`

    // When each cue's grey first shows in the marker strip.
    const strip = execFileSync(FFMPEG, [
      '-loglevel', 'error', '-i', screen,
      '-vf', `${timeline},crop=${OUT.width}:${MARK_DEVICE_PX}:0:${OUT.height},scale=1:1:flags=area,format=gray`,
      '-f', 'rawvideo', '-',
    ], { maxBuffer: 64 * 1024 * 1024 })
    if (process.env.CONTENT_VIDEO_DEBUG) {
      const runs = []
      strip.forEach((grey, frame) => {
        if (!runs.length || Math.abs(runs.at(-1).grey - grey) > 3) runs.push({ grey, frame })
      })
      console.log(runs.map((run) => `${run.frame}:${run.grey}`).join(' '))
    }
    const total = strip.length
    const firstFrame = new Map()
    strip.forEach((raw, frame) => {
      // The decode expands video (16-235) range to 0-255; undo it to get the painted grey.
      const grey = (raw * 219) / 255 + 16
      const index = Math.round((grey - markGrey(0)) / MARK_STEP)
      if (index >= 1 && index <= cues.length && Math.abs(grey - markGrey(index)) <= 6 && !firstFrame.has(index)) firstFrame.set(index, frame)
    })
    // A blank gap shown for a frame or two may go unseen; a caption or card never should, nor
    // the fades the two videos are cut at.
    const lost = cues.filter((cue) => (cue.text || Object.values(INTRO).includes(cue.index)) && !firstFrame.has(cue.index))
    if (lost.length) throw new Error(`cues not found in the recording: ${lost.map((cue) => cue.text || `#${cue.index}`).join(' | ')}`)
    const timed = cues.filter((cue) => firstFrame.has(cue.index)).map((cue) => ({ ...cue, from: firstFrame.get(cue.index) }))
    for (const [i, cue] of timed.entries()) cue.to = timed[i + 1]?.from ?? total

    // The two videos as frame ranges of that timeline. YouTube's: its card, fade and beat, then
    // straight to the frame the site's card's beat ends on (the same page, the cursor not moved).
    // The site's: from its own card on.
    const at = (index) => firstFrame.get(index)
    const afterIntro = at(INTRO.siteOut) + (at(INTRO.site) - at(INTRO.youtubeOut))
    // The site serves its file itself, so it is encoded lighter; YouTube re-encodes what it gets,
    // so it is given the best.
    const versions = [
      { label: 'site', dir: OUT_DIR, crf: 23, ranges: [[at(INTRO.site), total]] },
      { label: 'YouTube', dir: YOUTUBE_DIR, crf: 18, ranges: [[at(INTRO.youtube), at(INTRO.site)], [afterIntro, total]] },
    ]

    const pad = (n, w = 2) => String(n).padStart(w, '0')
    for (const version of versions) {
      const { dir, ranges } = version
      mkdirSync(dir, { recursive: true })
      // The picture, cut and joined in one pass from the recording.
      const cut = ranges.map(([from, to], i) => `[s${i}]trim=start_frame=${from}:end_frame=${to},setpts=PTS-STARTPTS[p${i}]`)
      const filter = [
        `[0:v]${timeline},crop=${OUT.width}:${OUT.height}:0:0,split=${ranges.length}${ranges.map((_, i) => `[s${i}]`).join('')}`,
        ...cut,
        `${ranges.map((_, i) => `[p${i}]`).join('')}concat=n=${ranges.length}:v=1:a=0,format=yuv420p[v]`,
      ].join(';')
      const silent = path.join(work, `silent-${version.label}.mp4`)
      execFileSync(FFMPEG, [
        '-y', '-loglevel', 'error', '-i', screen, '-filter_complex', filter, '-map', '[v]',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', String(version.crf), '-profile:v', 'high', '-an',
        silent,
      ])
      const seconds = Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', silent]).toString().trim())
      if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('could not read the duration of the recording')
      // Music cut to its length, then both into the final file.
      const music = path.join(work, `music-${version.label}.wav`)
      writeFileSync(music, musicWav(seconds))
      const mp4 = path.join(dir, `${NAME}.mp4`)
      execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', silent, '-i', music, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4])

      // The captions, moved onto this video's time: each cue's part inside each range kept.
      const shown = []
      let offset = 0
      for (const [from, to] of ranges) {
        for (const cue of timed) {
          if (cue.to <= from || cue.from >= to) continue
          shown.push({ text: cue.text, start: (offset + Math.max(cue.from, from) - from) / FPS, end: (offset + Math.min(cue.to, to) - from) / FPS })
        }
        offset += to - from
      }
      const captions = shown.filter((cue) => cue.text && cue.end > cue.start)
      const stamp = (t) => {
        const ms = Math.round(Math.min(Math.max(t, 0), seconds) * 1000)
        return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`
      }
      const vtt = ['WEBVTT', '', ...captions.flatMap((cue, index) => [String(index + 1), `${stamp(cue.start)} --> ${stamp(cue.end)}`, cue.text, ''])]
      writeFileSync(path.join(dir, `${NAME}.vtt`), vtt.join(String.fromCharCode(10)))

      // The poster: the sheet restyled and its texts typed, just before the step ends, once its
      // last click has landed (a fixed fraction could land on a template still loading its fonts).
      const design = captions.find((cue) => cue.text.startsWith(POSTER_CUE))
      const posterAt = design ? Math.max(design.start, design.end - 0.3) : seconds * 0.55
      execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', posterAt.toFixed(2), '-i', mp4, '-frames:v', '1', '-q:v', '2', path.join(dir, `${NAME}.jpg`)])

      console.log(`${version.label}: ${mp4} (${seconds.toFixed(1)} s, ${Math.round(statSync(mp4).size / 1024)} KB)`)
      if (dir === OUT_DIR) console.log(`  put durationSeconds: ${Math.round(seconds)} in the guide's video field`)
      else {
        // YouTube's chapters: the opening from 0:00, then each numbered step.
        const clock = (t) => `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}`
        console.log('  chapters:')
        for (const cue of captions.filter((item, index) => index === 0 || /^\d+\./.test(item.text))) {
          console.log(`    ${clock(cue === captions[0] ? 0 : cue.start)} ${cue.text.split(String.fromCharCode(10))[0]}`)
        }
      }
    }
  } catch (error) {
    // What was on screen when it failed, beside the kept recording.
    const shot = path.join(work, 'failed.png')
    await page?.screenshot({ path: shot }).catch(() => undefined)
    console.log(`  screen at failure: ${shot}`)
    throw error
  } finally {
    await browser.close()
    // Windows can hold a file a moment after ffmpeg exits; a leftover temp folder is harmless.
    // CONTENT_VIDEO_KEEP=1 keeps it, to look at the raw recording.
    if (process.env.CONTENT_VIDEO_KEEP) console.log(`  kept ${work}`)
    else try {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 })
    } catch {
      console.log(`  (could not remove ${work})`)
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
