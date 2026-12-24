# Facebook Page

Facebook is the largest social network in Armenia, and couples plan weddings in its groups.
For the brand, the Page puts a second result under the site when someone searches
"Իմ հյուրերը". For answer engines, it is one more source that says the same thing as the site.
Links on Facebook are nofollow, so it adds no ranking strength directly.

**Free.** About 30 minutes. Do this **before Instagram**, which connects to the Page.

**Files** (all in `docs/promo/assets/`):

| File | Used for |
|---|---|
| `logo-round-1024.png` | profile picture (drawn for the round crop; `logo-512.png` loses its corners) |
| `social/facebook-cover-1640x624.png` | cover photo |
| `social/slides/01…05.jpg` | post 1, in the order `04`, `05`, `03`, `01`, `02` |
| https://youtu.be/uWy-naEp6Sk | post 2: the seating board video |
| https://youtu.be/nS5aD1HTubM | post 3: the hall plan video |

**Rules that matter for SEO/GEO:**
- Use the same name, link and description as the site and the other profiles. Answer engines
  compare sources, so a mismatch costs visibility.
- Put the link without `?utm_…` in the profile fields: the bare address is what ties the Page
  to the site.
- Posting the same text on Facebook, Instagram and LinkedIn does not hurt SEO. Google does not
  penalise the same post appearing on several social sites.

Meta renames menus often. If a name below differs, use the search box in Settings.

---

## 1. Create the Page

1. On a computer, sign in to **your personal Facebook account**. A Page needs one. Visitors
   see only the Page; your name is not shown on it.
2. Open https://www.facebook.com/pages/create
3. Fill in:

**Page name**
```text
Իմ հյուրերը – Im Hyurery
```
People search for it in both Armenian and Latin letters. If Facebook rejects the dash, use
`Իմ հյուրերը (Im Hyurery)`.

**Category**: type each one and pick it from the list (up to 3):
```text
Website
```
```text
Wedding Planning Service
```
```text
Software
```
"Wedding Planning Service" puts the Page where couples search. If it is not offered, use
`Event Planner`.

**Bio** (88 characters; the field holds about 100):
```text
Կազմեք հյուրերի ցուցանակ և սրահի հատակագիծ՝ ցանկացած չափով տպելու համար։ Առանց գրանցման։
```

4. Click **Create Page**.

## 2. The setup steps right after

Facebook walks you through these. Fill in what is listed and skip the rest.

**Contact**
- Website:
  ```text
  https://guests-seating-board.eapps.site
  ```
- Email:
  ```text
  guests-seating-board@eapps.site
  ```
- Phone: optional. If you add one, use the one on the site's contact page (`098 75 16 15`), so
  every source agrees.

**Location**: city **Yerevan**. Leave the street empty unless you want it on a map (it is
already on the site's contact page).

**Hours**: **No hours available**.

**Profile picture**: `logo-round-1024.png`. **Cover photo**: `social/facebook-cover-1640x624.png`.
Everything on the cover stays inside the area phones show and clear of the profile picture
(bottom centre on desktop, bottom left on phones).

**Connect WhatsApp**: Skip.

**Invite friends**: invite people you know. The first likes come from them, and a Page with
some followers looks real to visitors.

## 3. After the Page exists

1. **Username** (the Page's address): open the Page → **Settings** → **Page setup** →
   **Username** → `imhyurery`. If it is taken, try `im.hyurery`. The Page's address then
   becomes `facebook.com/imhyurery`; use the same username on Instagram.
2. **Action button**: on the Page, **+ Add action button** → **Learn more** → **Website** →
   ```text
   https://guests-seating-board.eapps.site
   ```
3. **About → Contact and basic info**:
   - **Websites and social links**: add the YouTube channel (copy its address from YouTube →
     Your channel). Add Instagram and LinkedIn once they exist.
   - **Price range**: `$`.
4. **Connect Instagram** (after creating it, see INSTAGRAM.md): Page → **Settings** →
   **Linked accounts** → **Instagram** → **Connect account**.
5. **Send Claude the Page's address.** It goes into the site's `sameAs` data (which tells
   Google and the AI models that the Page belongs to the site), and its icon goes in the
   footer. **Done:** https://www.facebook.com/imhyurery and https://www.instagram.com/imhyurery are in `SOCIAL_PROFILES`
   (`src/constants/app.ts`).

## 4. Post 1: what it prints (5 pictures)

**When:** first, the day the Page is ready. Evening (19:00–21:00 Yerevan) is a good default.

1. On the Page, click **Photo/video** and add the pictures from `social/slides/` in this
   order: `04`, `05`, `03`, `01`, `02`. The first one is the picture people see before they open the post.
2. Paste the text:

```text
Կազմեք հյուրերի ցուցանակ և սրահի հատակագիծ՝ ցանկացած չափով տպելու համար 🖨️

Հարսանիքից, կնունքից կամ տարեդարձից կազմակերպման ժամանակ ամենաերկար գործերից մեկը հյուրերին սեղաններին ճիշտ նստեցնելն է։ «Իմ հյուրերը» կայքում ցուցակը կազմում եք մի քանի րոպեում և տպում պատրաստ ցուցանակը։

Ինչ կարելի է տպել՝
▫️ նստատեղերի ցուցանակ՝ հյուրերը իրենց սեղաններին, մուտքի մոտ դնելու համար
▫️ սրահի հատակագիծ՝ կլոր և երկար սեղաններով, բեմով և պարահրապարակով
▫️ հյուրերի ցուցակ՝ սյունակներով, գրանցման սեղանի համար
▫️ անվանաքարտեր՝ յուրաքանչյուր հյուրի անունով և սեղանի համարով

Հյուրերին ավելացնում եք՝
▫️ գրելով կամ պատճենած ցուցակը տեղադրելով
▫️ Excel-ից կամ CSV-ից
▫️ թղթի վրա գրված ցուցակի լուսանկարից՝ արհեստական բանականությունը կկարդա անունները և սեղանները

46 ձևանմուշ, 40 հայերեն տառատեսակ, ցանկացած չափի թուղթ՝ A5-ից մինչև A2, կամ Ձեր նախընտրած չափումներով։ Պատրաստը ներբեռնում եք PDF ֆորմատով և տպում տանը կամ տպարանում։

Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար։

👉 https://guests-seating-board.eapps.site

#հյուրերիցուցակ #հարսանիք #նստատեղերիցուցանակ
```

3. **Alt text** (read aloud to blind users; it also tells search what a picture shows): hover
   over each photo → **Edit** → **Alternative text** → **Override generated alt text**:

| Picture | Alt text |
|---|---|
| 04 | `Անվանաքարտերի օրինակ՝ հյուրի անունը և սեղանի համարը` |
| 05 | `Իմ հյուրերը՝ հյուրերի ցուցակը տպելու պատրաստ, առանց գրանցման` |
| 03 | `Հյուրերի ցուցակի օրինակ՝ կորպորատիվ ամանորյա երեկույթի համար` |
| 01 | `Նստատեղերի ցուցանակի օրինակ՝ հարսանիքի հյուրերը իրենց սեղանների տակ` |
| 02 | `Սրահի հատակագծի օրինակ՝ կլոր սեղաններ հյուրերի անուններով, բեմ, պարահրապարակ և մուտք` |

4. Click **Post**. Then on the post, **⋯** → **Pin to top of Page**.
5. Answer every comment, especially in the first hour.

### Sharing it in groups (where the customers are)

Search Facebook groups for `հարսանիք`, `հարսանյաց`, `wedding Armenia`, `свадьба Ереван`.
Read each group's rules first. Many forbid ads, and some allow them only on a set day. Post as
yourself, one group a day, with this note above the shared post:

```text
Բարև ձեզ։ Ես եմ ստեղծել այս կայքը՝ հյուրերի ցուցակ և նստատեղերի ցուցանակ հայերեն կազմելու և տպելու համար։ Կուրախանամ, եթե օգտակար լինի, և շնորհակալ կլինեմ կարծիքի համար։
```

Do not paste the same post into many groups in one day. Facebook flags that as spam.

## 5. Posts 2 and 3: the two video tutorials

**YouTube link, not an uploaded file.** For SEO/GEO the YouTube link gives more:
- Google shows YouTube videos in its video results and under "Videos" for a search, and
  answer engines (Google's AI answers, Gemini, Perplexity, ChatGPT) cite YouTube pages. Every
  view, like and comment the post sends there helps the video, and the video links to the site.
- A video uploaded to Facebook stays inside Facebook. Google barely indexes it, and most
  answer engines cannot read Facebook at all.
- Facebook shows a link post to fewer people than an uploaded video, but the YouTube video
  still plays inside the post, so people watch it without leaving Facebook.

Each post also links to the guide that answers the same question: that is the page meant
to rank for the search, so it should get the visits.

### Post 2: the seating board (video 1)

**When:** 3–4 days after post 1.

1. **Create post**, paste the text below and wait until the YouTube preview appears under it.
   It takes the first link, so the YouTube link stays first.
2. Paste the text:

```text
Նստատեղերի ցուցանակ՝ 1 րոպեում 🎬

Ինչպես կազմել հարսանիքի նստատեղերի ցուցանակը՝ հյուրերը իրենց սեղանների տակ, և տպել այն մուտքի մոտ դնելու համար։ Տեսադասը՝
https://youtu.be/uWy-naEp6Sk

1. Ընտրեք ձևանմուշը և թերթի ձևը՝ ուղղանկյուն, կամար, օվալ, ալիքավոր և այլն
2. Ընտրեք «Նստատեղերի ցուցանակ»
3. Ավելացրեք հյուրերին և նստեցրեք սեղաններին՝ քաշելով
4. Դասավորեք սեղանները և փոխեք տեքստերը
5. Ընտրեք թղթի չափը, սեղմեք «Տեղավորել էջում» և ներբեռնեք PDF

Ինչ գրել ցուցանակին, ինչ չափով տպել և որտեղ դնել այն՝
https://guests-seating-board.eapps.site/guides/nstategheri-tsutsanak

Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար։

#նստատեղերիցուցանակ #հարսանիք #հյուրերիցուցակ
```

3. **Post**.

### Post 3: the hall plan (video 2)

**When:** 3–4 days after post 2.

1. As post 2: **Create post**, paste the text, wait for the YouTube preview.
2. Paste the text:

```text
Սրահի հատակագիծ՝ մի քանի րոպեում 🎬

Ինչպես դասավորել սեղանները և հյուրերին սրահում և տպել հատակագիծը ռեստորանի համար՝ ցանկացած չափի թղթի վրա։ Տեսադասը՝
https://youtu.be/nS5aD1HTubM

1. Ավելացրեք կլոր և երկար սեղաններ, բեմ, պարահրապարակ և մուտք
2. Ընտրեք պատրաստի դասավորություն՝ պայտաձև, երկար սեղաններ, պարահրապարակի շուրջ և այլն
3. Տեղաշարժեք սեղանները ձեռքով, փոխեք դրանց ձևը, չափը և աթոռների թիվը
4. Նստեցրեք հյուրերին՝ ցուցակում կամ աղյուսակով
5. Ընտրեք թղթի չափը՝ A5-ից մինչև 3 մետր, սեղմեք «Տեղավորել էջում» և ներբեռնեք PDF

Քայլ առ քայլ ուղեցույցը՝
https://guests-seating-board.eapps.site/guides/srahi-hatakagits

Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար։

#սրահիհատակագիծ #հարսանիք #սեղաններ
```

3. **Post**.

## 6. Afterwards

- Post 1–2 times a week: one example (the pictures in `public/content/examples/`), a tip from a
  guide with its link, or a seating board a real user made (ask them first).
- Every month, check GA4 → Acquisition → Traffic acquisition for visits from `facebook.com`
  and `m.facebook.com`. That shows whether the Page sends people who make a list.
