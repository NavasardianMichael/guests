/**
 * "How to make a hall plan": the templates gallery (from the landing page's first screen) turned
 * to the hall plan, the ticket shape and the Botanical template, then the editor — the hall's
 * tables and an entrance added, the ready arrangements taking them in (ending on the tables
 * around the dance floor), the added entrance moved to a wall and a table made the long head
 * table by hand, guests added, seated and deleted in the panel, then edited in the spreadsheet, a large
 * custom paper (1500×1500 mm) with its text fitted, the PDF. Shown in the guide `srahi-hatakagits`.
 */

const TEMPLATE = 'botanical'
const TEMPLATE_NAME = 'Բուսական'
const SHAPE = 'Տոմս'
/** Where the added entrance goes (a side door on the left wall), as fractions of the page. */
const DOOR = { x: 0.085, y: 0.55 }
/** Where table 8, made the long head table, goes: before the stage. */
const HEAD = { x: 0.5, y: 0.33 }
/** The custom paper the plan ends on, mm. */
const PAPER = { width: 1500, height: 1500 }
/** The arrangements clicked through; the last one is the hall the video goes on with. */
const ARRANGEMENTS = ['Պայտաձև', 'Երկար սեղաններ', 'Նորապսակների սեղանը առջևում', 'Պարահրապարակի շուրջ']

export const scenario = {
  name: 'srahi-hatakagits',
  opening: {
    title: 'Ինչպես սրահում դասավորել հյուրերին և սեղանները',
    detail: 'Սեղանների դասավորություն՝ մի քանի րոպեում',
  },
  /** The caption whose last moment is the poster: the hall arranged by hand, guests seated. */
  posterCue: '6.',
  warm: ['/', '/templates?kind=plan', `/templates/${TEMPLATE}?kind=plan`, `/editor/new?template=${TEMPLATE}&shape=ticket&kind=plan`],
  warmScroll: [],

  run: async (r) => {
    const { page, wait, SPEED } = r
    /** A button of the canvas toolbar that adds to the hall. */
    const addButton = (text) => r.byText('[aria-label="Ավելացնել սրահում"] button', text)
    /** A guest's name field in the guests step, by the name. */
    const guestRow = (name) =>
      page.waitForFunction((n) => [...document.querySelectorAll('input[aria-label="Անուն"]')].find((input) => input.value === n), { timeout: 60_000 }, name)
    /** The bin beside a guest's row in the guests step. */
    const removeButton = (name) =>
      page.waitForFunction(
        (n) => [...document.querySelectorAll('input[aria-label="Անուն"]')].find((input) => input.value === n)?.parentElement?.querySelector('[aria-label="Ջնջել հյուրին"]'),
        { timeout: 60_000 },
        name
      )
    /** A spreadsheet cell's address ("row:col") by the name in it. */
    const cellOf = (name) =>
      page.evaluate((n) => [...document.querySelectorAll('.ant-modal input[data-cell]')].find((input) => input.value === n)?.dataset.cell, name)
    /** Types over a spreadsheet cell (empty `text` clears it) and leaves it with Enter, as in a spreadsheet. */
    const cellEdit = async (cell, text) => {
      if (!cell) throw new Error('spreadsheet: cell not found')
      const input = await page.waitForSelector(`.ant-modal input[data-cell="${cell}"]`)
      // The grid scrolls sideways: its column brought into view first, as a person scrolls to it.
      await input.evaluate((element) => element.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }))
      await wait(700)
      await r.clickOn(input, 300)
      await page.keyboard.down('Control')
      await page.keyboard.press('KeyA')
      await page.keyboard.up('Control')
      await wait(200)
      if (text) await page.keyboard.type(text, { delay: 95 })
      else await page.keyboard.press('Backspace')
      await wait(300)
      await page.keyboard.press('Enter')
      await wait(400)
    }
    /** The added entrance: the higher of the two on the sheet (the first stays at the foot). */
    const sideDoor = () =>
      page.waitForFunction(() => {
        const doors = [...document.querySelectorAll('.sh-interactive .sh-venue-entrance')].map((face) => face.closest('[data-block-id]'))
        return doors.length > 1 ? doors.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] : null
      }, { timeout: 60_000 })

    // 1. The gallery from the landing page's first screen, turned to the hall plan: every
    // template redrawn as a hall.
    await r.caption('1. Ընտրեք «Սրահի հատակագիծ»')
    await r.clickOn(await r.byText('main a', 'Դիտել ձևանմուշները'))
    await page.waitForFunction(() => location.pathname === '/templates')
    await wait(1200)
    await r.clickOn(await r.byText('button[role=tab]', 'Սրահի հատակագիծ'), 300)
    await wait(2400)
    await r.snap('1-gallery-plan')

    // 2. The sheet's shape, then the template (which keeps the shape and the hall plan).
    await r.caption('2. Ընտրեք թերթի ձևը և ձևանմուշը')
    await r.clickOn(await r.choice(SHAPE), 300)
    await wait(2200)
    await r.clickOn(await r.byText('main h2, main h3', TEMPLATE_NAME))
    await page.waitForFunction((id) => location.pathname === `/templates/${id}`, {}, TEMPLATE)
    await wait(1800)
    await r.snap('2-template')
    await r.openEditor()
    await r.zoomToShow(r.contentBottom)

    // 3. More tables and a second entrance, from the canvas toolbar.
    await r.caption('3. Ավելացրեք սեղաններ և մուտք')
    for (const item of ['Կլոր սեղան', 'Երկար սեղան', 'Մուտք']) {
      await r.clickOn(await addButton(item), 400)
      await wait(1500)
    }
    await page.keyboard.press('Escape')
    await wait(500)
    await r.snap('3-added')

    // 4. The hall's ready arrangements, the added tables taken in, ending on the tables around
    // the dance floor.
    await r.caption('4. Ընտրեք սրահի դասավորությունը')
    await r.clickOn(await r.cornerButton('Հաջորդը՝ Ձևանմուշ'), 600)
    await wait(1000)
    for (const arrangement of ARRANGEMENTS) {
      await r.clickOn(await r.choice(arrangement), 300)
      await wait(1900)
    }
    await r.snap('4-arrangements')

    // 5. By hand: the added entrance moved to the left wall as a side door; table 8 turned
    // long, given chairs, made longer and set before the stage as the head table.
    await r.caption('5. Տեղափոխեք և փոխեք սեղանները')
    // Held near its top-left: a small block's resize corner covers most of it.
    await r.dragToPage(await sideDoor(), DOOR.x, DOOR.y, { x: 0.15, y: 0.3 })
    await wait(1200)
    await r.clickOn(await r.tableOnSheet('Սեղան 8', '.sh-plan-head'), 300)
    await wait(700)
    await r.clickOn(await r.byText('[aria-label="Սեղանի ձևը"] *', 'Երկար'), 400)
    await wait(1300)
    await r.typeValue(await page.waitForSelector('input[aria-label="Աթոռներ"]', { visible: true }), '12')
    await wait(1300)
    await r.resizeBy(await r.tableOnSheet('Սեղան 8'), 36, 0)
    await wait(1100)
    await r.dragToPage(await r.tableOnSheet('Սեղան 8'), HEAD.x, HEAD.y)
    await wait(1200)
    await page.keyboard.press('Escape')
    await wait(400)
    await r.snap('5-adjusted')

    // 6. Guests in the panel: one added at the new table, one moved there on the plan, one
    // deleted.
    await r.caption('6. Ավելացրեք, նստեցրեք և հեռացրեք հյուրերին')
    await r.clickOn(await r.step('Հյուրեր'))
    await wait(900)
    await r.typeInto(await page.waitForSelector('input[aria-label="Ավելացնել հյուր՝ Սեղան 7"]', { visible: true }), 'Սոֆի Մարտիրոսյան')
    await page.keyboard.press('Enter')
    await wait(1200)
    await r.dragTo(await r.nameOnSheet('Գագիկ Սարգսյան'), await r.tableOnSheet('Սեղան 7'))
    await wait(1400)
    await r.clickOn(await guestRow('Մարիամ Հակոբյան'), 300)
    await wait(500)
    await r.clickOn(await removeButton('Մարիամ Հակոբյան'), 300)
    await wait(1400)
    await r.snap('6-seated')

    // 7. The same guests as a spreadsheet, a column per table: the new table renamed, two guests
    // typed under it, a name changed, a cell emptied to remove its guest, then saved.
    await r.caption('7. Խմբագրեք աղյուսակով')
    await r.clickOn(await r.byText('button', 'Խմբագրել աղյուսակով'))
    await wait(1400)
    const col = await page.evaluate(
      () => [...document.querySelectorAll('.ant-modal input[data-cell^="-1:"]')].find((input) => input.value === 'Սեղան 7')?.dataset.cell.split(':')[1]
    )
    if (col === undefined) throw new Error('spreadsheet: no column for Սեղան 7')
    await cellEdit(`-1:${col}`, 'Ընկերներ')
    const free = await page.evaluate(
      (c) => [...document.querySelectorAll(`.ant-modal input[data-cell$=":${c}"]`)].find((input) => !input.dataset.cell.startsWith('-1') && !input.value)?.dataset.cell,
      col
    )
    await cellEdit(free, 'Արամ Գևորգյան')
    await wait(300)
    await page.keyboard.type('Նարե Գևորգյան', { delay: 95 })
    await page.keyboard.press('Enter')
    await wait(800)
    await cellEdit(await cellOf('Լիլիթ Սարգսյան'), 'Լիլիթ Մանուկյան')
    await wait(500)
    await cellEdit(await cellOf('Վահե Հակոբյան'), '')
    await wait(900)
    await r.snap('7-spreadsheet')
    await r.clickOn(await r.byText('.ant-modal button', 'Պահպանել'), 400)
    await wait(2200)
    await r.snap('7-saved')

    // 8. Paper: a large custom size, as a hall's print shop takes it (the editor zooms out to
    // show it whole), then the text fitted to it.
    await r.caption('8. Ընտրեք թղթի չափը')
    await r.clickOn(await r.step('Թուղթ'))
    await wait(800)
    await r.clickOn(await r.choice('Այլ'))
    await wait(900)
    await r.typeValue(await r.fieldByLabel('Լայնություն'), String(PAPER.width))
    await wait(900)
    await r.typeValue(await r.fieldByLabel('Բարձրություն'), String(PAPER.height))
    // The editor fits the new page on the canvas by itself, whole and centred.
    await wait(1800)
    await r.clickOn(await r.byLabel('Տեղավորել էջում'), 400)
    await wait(2400)
    await r.snap('8-paper')

    // 9. Download.
    await r.caption('9. Ներբեռնեք PDF')
    await r.clickOn(await r.cornerButton('Ներբեռնել PDF'), 600)
    await wait(2400 * SPEED)
    await r.snap('9-download')
  },
}
