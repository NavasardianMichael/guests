# Making another tutorial video

How the two videos so far were made, so a third one only needs its own steps written. Everything
else — the opening and closing cards, the captions, the cursor, the music, the two copies (site and
YouTube), the subtitles, the poster, the chapter times — the recorder already does.

| Video | Scenario | Guide | Upload sheet |
|---|---|---|---|
| Ինչպես կազմել հյուրերի ցուցակ և նստատեղերի ցուցանակ | `scripts/content/video/scenarios/inchpes-kazmel-hyureri-tsutsak.mjs` | `src/content/guides/inchpes-kazmel-hyureri-tsutsak.ts` | `inchpes-kazmel-hyureri-tsutsak.md` |
| Ինչպես սրահում դասավորել հյուրերին և սեղանները | `scripts/content/video/scenarios/srahi-hatakagits.mjs` | `src/content/guides/srahi-hatakagits.ts` | `srahi-hatakagits.md` |

## 1. Decide the video (ask, don't guess)

Agree these before writing anything:

1. **Which guide it belongs to.** The file name is the guide's slug (`<name>`). One video per guide.
2. **The title** (opening card, guide's `video.title`, YouTube title) and a one-line detail under it.
3. **The start.** Both videos start on the landing page and click the hero's «Դիտել ձևանմուշները»,
   with no scrolling. Then a gallery tab, a shape, a template, «Օգտագործել այս ձևանմուշը».
4. **The steps**, each one caption (`N. Imperative sentence`), in the order they happen. Keep each
   step to one idea. Two short ideas can share a caption («Ավելացրեք, նստեցրեք և հեռացրեք հյուրերին»).
5. **The template and shape** to show, and the **paper** to end on.
6. **The ending**: always the download button (the corner «Ներբեռնել PDF»), which opens the checkout.

Same for every video, not to be asked again: audio (the synthesised music), the opening card's
lines (site address, «Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար», and on YouTube's copy
«Կայքի հղումը՝ մեկնաբանության մեջ»), the closing card, 1920×1080, Armenian interface.

## 2. Write the scenario

Copy the closer of the two existing scenarios to `scripts/content/video/scenarios/<name>.mjs` and
change its `scenario` object:

```js
export const scenario = {
  name: '<name>',                       // = the guide's slug = the output files' name
  opening: { title: '…', detail: '…' },  // the card's big line and the line under it
  posterCue: '6.',                       // the caption whose last moment is the thumbnail
  warm: ['/', '/templates?kind=…', …],   // pages opened once before recording (compiles them in dev)
  warmScroll: [],                        // of those, the ones to scroll through (loads their previews)
  run: async (r) => { … },               // the steps
}
```

`run` gets the page and the recorder's helpers (`r.*`):

| Helper | What it does |
|---|---|
| `caption(text)` | Shows the step's caption; also a chapter and a subtitle cue |
| `clickOn(handle, pause)` | Scrolls it into view, glides the cursor there, clicks |
| `byText(selector, text)` / `byLabel(aria)` / `choice(text)` / `step(label)` | Finds a visible element by exact text / `aria-label` / a choice tile (`role=radio`) / an editor step |
| `cornerButton(text)` | The editor's button pinned at the bottom-right corner («Հաջորդը՝ …», «Ներբեռնել PDF») |
| `openEditor()` | «Օգտագործել այս ձևանմուշը» on a template's page, waits for the editor, closes its notice |
| `typeInto(handle, text)` | Selects the field and types letter by letter (names) |
| `typeValue(handle, text)` | Puts a number in at once, then Enter (a field that applies as typed would otherwise apply 1, 15, 150…) |
| `fieldByLabel(text)` | The input of a `<label>` whose caption is `text` (Լայնություն, Բարձրություն) |
| `tableOnSheet(name, part)` / `nameOnSheet(name)` | A table / a guest's name on the editor's own sheet |
| `dragTo(handle, target)` | Drags onto another element (a name onto a table) |
| `dragBy(handle, dx, dy)` | Drags by screen pixels |
| `dragToPage(block, fx, fy, grab)` | Moves a block's centre to a point of the first page, given as fractions of it |
| `resizeBy(block, dx, dy)` | Hovers a table, drags its bottom-right handle |
| `zoomToShow(bottomOf)` | Zooms out in one run of presses until `bottomOf()` clears the caption; `pageBottom` or `contentBottom` (the lowest block) |
| `snap(label)` | With `CONTENT_VIDEO_DEBUG`, a screenshot into the work folder |
| `page`, `wait(ms)`, `SPEED`, `VIEW` | Puppeteer's page; waits are real time (the video plays `SPEED`× faster) |

A helper used by one scenario only stays in that scenario (the hall plan's `sideDoor`, `cellEdit`);
one two scenarios need goes into `record.mjs` and into the object `run` gets.

### Pitfalls already met

- **Scope sheet lookups to `.sh-interactive`.** The panels draw small sheet previews (arrangement
  and template tiles) with the same table names, `[data-seats]` and `section[data-page]`.
- **Small blocks: grab away from the bottom-right corner.** A table's or hall item's resize handle
  (and its hit area) covers most of a small block, so a drag from its centre resizes it. Use
  `dragToPage(…, { x: 0.15, y: 0.3 })` or similar.
- **Coordinates are CSS pixels of a 1280×720 layout**, captured at 1.5× to 1920×1080. Frames and
  snapshots are 1920 wide; divide by 1.5 when comparing with the recorder's numbers.
- **Zoom once, never step and check.** `zoomToShow` works out the presses and makes them in a quick
  run. Judge by `contentBottom` when the page's own bottom margin needn't show (the hall plan got
  50% instead of 40% this way). A paper change fits the page by itself (the editor's own fit), so
  don't zoom after it.
- **Fields that apply as typed** (paper sides, margins): `typeValue`, not `typeInto`.
- **The spreadsheet scrolls sideways:** bring a cell into view (`scrollIntoView` with smooth
  behaviour) before clicking it; empty a cell to remove its guest; Enter moves down a row.
- **The guests panel's rows** are `input[aria-label="Անուն"]`; the bin beside one is
  `[aria-label="Ջնջել հյուրին"]`; a table's quick add is `input[aria-label="Ավելացնել հյուր՝ <table>"]`.
- **A list starts as the sample wedding** (`src/helpers/listFactory.ts`): its guest names are
  what the steps can drag, rename or delete (Սեղան 1: Արամ Պետրոսյան, Անի Պետրոսյան, Գագիկ
  Սարգսյան, Լիլիթ Սարգսյան, Վահե Հակոբյան, Մարիամ Հակոբյան).
- **YouTube chapters need at least 10 s each**: plan steps so neighbours can merge (see §5).

## 3. Record and review

The web and the API must be running (`pnpm dev`; if they already are, use them), ffmpeg on the PATH.

```bash
CONTENT_VIDEO_DEBUG=1 CONTENT_VIDEO_KEEP=1 node scripts/content/video/record.mjs <name>
```

- `CONTENT_VIDEO_DEBUG=1` prints every step and click, the zoom estimates and a snapshot per
  `snap()`. `CONTENT_VIDEO_KEEP=1` keeps the work folder (`%TEMP%/guests-video-<time>`). On a
  failure it saves `failed.png` there and prints the error.
- Look at the snapshots of every step, then at a contact sheet of a step as it plays:

  ```bash
  ffmpeg -ss 48 -t 13 -i public/content/video/<name>.mp4 -vf "fps=1,scale=640:-1,tile=4x4" -frames:v 1 sheet.png
  ```

- Fix and record again until every step reads at a glance. A take is about a minute and a half.
- The final take: `pnpm content:video <name>` (no debug). It writes:
  - `public/content/video/<name>.{mp4,jpg,vtt}`, the site's copy, committed;
  - `out/youtube/<name>.{mp4,jpg,vtt}`, YouTube's copy, not committed;
  - and prints the duration and the chapter times.

## 4. The guide

In `src/content/guides/<name>.ts`:

```ts
video: {
  file: '<name>',
  title: '…',                      // the video's title
  description: 'Տեսանյութ՝ քայլ առ քայլ․ …',  // what it shows, the steps in one sentence
  durationSeconds: 75,             // from the run's output
  uploaded: 'YYYY-MM-DD',          // the day of the final take
  width: 1920,
  height: 1080,
},
```

Set `updated` to the same day. The guide page embeds the video and adds its `VideoObject` data.

## 5. The upload sheet

Copy `srahi-hatakagits.md` to `docs/youtube/<name>.md` and change:

- **Title**, the video's title.
- **Description**: what it does, in one paragraph; «Քայլ առ քայլ ուղեցույցը՝ մեկնաբանության
  մեջ»; the chapters; the Latin and Cyrillic transliterations, English and Russian keyword lines;
  hashtags. No web addresses: the channel can't link from the description yet.
- **Chapters** from the run's output, merged so each lasts at least 10 s. The first is always
  `00:00` (the opening card is only 5 s, so it merges with step 1 and usually 2).
- **Tags**, **Thumbnail** (`<name>.jpg`), **Settings** (recording date), **Captions** (the `.vtt`
  from `out/youtube/`), **Comment** (the guide's and the app's addresses), the **playlist** (the
  app's one playlist, described in `inchpes-kazmel-hyureri-tsutsak.md`), **LinkedIn** post and
  its first comment.
- After uploading: the **Published** line, and the video link in the LinkedIn post.

## 6. Finish

- If the recorder or its usage changed, update `docs/DEPLOYMENT.md` («Content») and the
  `pnpm content:video` line in `CLAUDE.md`.
- `pnpm verify`, then commit the scenario, the site's video files, the guide and the sheet.

## Questions to ask next time

Ask these together, with the defaults filled in:

1. Which guide, and the title?
2. Start: the gallery from the landing page (default), or straight into the editor?
3. Kind, template and shape shown?
4. The steps to show, in order (offer the features of that guide as choices)?
5. The paper to end on, and whether to fit the text («Տեղավորել էջում»)?
6. Anything in the app that looked wrong in the last video, to fix before recording?
