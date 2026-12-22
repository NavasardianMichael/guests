/**
 * "How to make a guest list": the templates gallery (opened from the landing page's first
 * screen) scrolled through and redrawn in a few shapes (ending on the arch), a template's page
 * and each thing it prints, then the editor — a guest added and seated at another table, tables
 * swapped, the texts and table style, the paper, "fit to the page" and back to the template's
 * sizes, the PDF. Shown in the guide `inchpes-kazmel-hyureri-tsutsak`.
 */

/** The template the video is made in, and its name in the gallery. */
const TEMPLATE = 'midnight'
const TEMPLATE_NAME = 'Կեսգիշեր'
/** The shapes clicked in the gallery; the last one is the video's. */
const SHAPES = ['Օվալ', 'Ալիքավոր', 'Վեցանկյուն', 'Կամար']

export const scenario = {
  name: 'inchpes-kazmel-hyureri-tsutsak',
  opening: {
    title: 'Ինչպես կազմել հյուրերի ցուցակ',
    detail: 'Նստատեղերի ցուցանակ՝ մի քանի րոպեում',
  },
  /** The caption whose last moment is the poster: the sheet restyled and its texts typed. */
  posterCue: '6.',
  /** Opened before recording, so no page compiles mid-take. The gallery is scrolled to its end. */
  warm: ['/', '/templates', `/templates/${TEMPLATE}`, `/editor/new?template=${TEMPLATE}&shape=arch`],
  warmScroll: ['/templates'],

  run: async (r) => {
    const { page, wait, VIEW, SPEED } = r

    // 1. The gallery, from the landing page's first screen ("see the templates", no scrolling
    // there): scrolled down through the variety, then back up.
    await r.caption('1. Ընտրեք ձևանմուշը')
    await r.clickOn(await r.byText('main a', 'Դիտել ձևանմուշները'))
    await page.waitForFunction(() => location.pathname === '/templates')
    await wait(1400)
    await page.mouse.move(VIEW.width * 0.5, VIEW.height * 0.62, { steps: 18 })
    await r.scrollBy(1300, 2600)
    await wait(1000)
    await r.scrollBy(1300, 2600)
    await wait(1200)
    await r.snap('1-gallery')

    // 2. The shape: a few, every template redrawn in each, ending on the arch; then the template
    // (which keeps the shape).
    await r.caption('2. Ընտրեք թերթի ձևը')
    for (const shape of SHAPES) {
      await r.clickOn(await r.choice(shape), 300)
      await wait(1900)
    }
    await r.snap('2-shapes')
    await r.clickOn(await r.byText('main h2, main h3', TEMPLATE_NAME))
    await page.waitForFunction((id) => location.pathname === `/templates/${id}`, {}, TEMPLATE)
    await wait(1600)

    // 3. What it prints: each kind on the template's page, ending on the seating board, which
    // "use this template" then starts the list with.
    await r.caption('3. Ընտրեք՝ ինչ տպել')
    for (const kind of ['Հյուրերի ցուցակ', 'Սրահի հատակագիծ', 'Անվանաքարտեր', 'Նստատեղերի ցուցանակ']) {
      await r.clickOn(await r.choice(kind), 300)
      await wait(2000)
    }
    await r.snap('3-kinds')
    await r.openEditor()

    // 4. Guests: one added at a table, one moved to another table.
    await r.caption('4. Ավելացրեք հյուրերին և նստեցրեք')
    await r.clickOn(await r.step('Հյուրեր'))
    await wait(900)
    // The arch's curve pushes the tables down: zoomed out so the three dragged below show above
    // the caption.
    await r.zoomToShow(async () => {
      const box = await (await r.tableOnSheet('Սեղան 3')).boundingBox()
      return box ? box.y + box.height : 0
    })
    await r.typeInto(await page.waitForSelector('input[aria-label="Ավելացնել հյուր՝ Սեղան 1"]', { visible: true }), 'Սոֆի Մարտիրոսյան')
    await page.keyboard.press('Enter')
    await wait(1200)
    await r.dragTo(await r.nameOnSheet('Գագիկ Սարգսյան'), await r.tableOnSheet('Սեղան 3'))
    await wait(1600)
    await r.snap('4-guests')

    // 5. Tables: two swapped by dragging one by its heading onto the other.
    await r.caption('5. Դասավորեք սեղանները')
    await r.clickOn(await r.cornerButton('Հաջորդը՝ Դասավորություն'), 600)
    await wait(1200)
    await r.dragTo(await r.tableOnSheet('Սեղան 1', '.sh-table-head'), await r.tableOnSheet('Սեղան 3'))
    await wait(1600)
    await r.dragTo(await r.tableOnSheet('Սեղան 2', '.sh-table-head'), await r.tableOnSheet('Սեղան 1'))
    await wait(1600)
    // Nothing left selected: its toolbar would sit under the page's corner buttons later.
    await page.keyboard.press('Escape')
    await r.snap('5-tables')

    // 6. The texts and the table style (one that keeps the names on the dark ground).
    await r.caption('6. Փոխեք տեքստերը և սեղանների ոճը')
    await r.clickOn(await r.step('Դիզայն'))
    await wait(800)
    await r.typeInto(await page.waitForSelector('input[placeholder="Վերնագիր"]', { visible: true }), 'Դավիթ և Մարիամ')
    await wait(900)
    await r.typeInto(await page.waitForSelector('input[placeholder="Ենթավերնագիր (ամսաթիվ, անուններ)"]', { visible: true }), '20 հունիսի 2027 · Երևան', 70)
    await wait(900)
    await r.clickOn(await r.choice('Ընդգծված'))
    await wait(1600)
    await r.snap('6-look')

    // 7. Paper: a bigger sheet.
    await r.caption('7. Ընտրեք թղթի չափը')
    await r.clickOn(await r.step('Թուղթ'))
    await wait(800)
    await r.clickOn(await r.choice('A3'))
    await wait(1200)
    // The whole page in view, so fitting it and going back read as changes to the page.
    await r.zoomToShow(r.pageBottom)

    // 8. The buttons at the page's top-right corner: fit to the page, then back to the
    // template's sizes. The cursor rests on each until its hint shows.
    await r.caption('8. Տեղավորեք էջում կամ վերականգնեք չափերը')
    await r.clickOn(await r.byLabel('Տեղավորել էջում'), 1500)
    await wait(2200)
    await r.snap('8-fit')
    await r.clickOn(await r.byLabel('Ձևանմուշի չափերը'), 1500)
    await wait(2200)
    await r.snap('8-reset')

    // 9. Download.
    await r.caption('9. Ներբեռնեք PDF')
    await r.clickOn(await r.cornerButton('Ներբեռնել PDF'), 600)
    await wait(2400 * SPEED)
    await r.snap('9-download')
  },
}
