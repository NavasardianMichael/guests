# Instagram account

Instagram is where couples and wedding vendors (halls, decorators, planners, print shops) look
for ideas, so printed seating boards suit it well.

For SEO, Google and Bing have indexed public posts from **professional** accounts since July
2025. A post's caption can therefore show up in search results, so the first lines of each
caption carry the words people search for. Links on Instagram are nofollow, and the only
clickable one is in the bio.

**Free.** About 20 minutes. Create the **Facebook Page first** (FACEBOOK.md): this account
connects to it.

**Files** (all in `docs/promo/assets/`):

| File | Used for |
|---|---|
| `logo-round-1024.png` | profile picture (drawn for the round crop; `logo-512.png` loses its corners) |
| `social/slides/01…05.jpg` | post 1, a 5-picture carousel in the order `04`, `05`, `03`, `01`, `02` (4:5, Instagram's tallest format) |
| `../../public/content/video/inchpes-kazmel-hyureri-tsutsak.mp4` | post 2, the seating board Reel |
| `../../public/content/video/inchpes-kazmel-hyureri-tsutsak.jpg` | post 2 cover |
| `../../public/content/video/srahi-hatakagits.mp4` | post 3, the hall plan Reel |
| `../../public/content/video/srahi-hatakagits.jpg` | post 3 cover |

Copy the files to your phone first (Google Drive, Telegram "Saved Messages" or a cable).
Posting from the phone app is the most reliable.

**Rules:**
- Same name, link and description as the site, Facebook and LinkedIn.
- **At most 5 hashtags** per post: Instagram's limit since December 2025. Each post below has
  exactly 5.
- The account must be **professional** (Business), or Google will not index it.

Instagram renames menus often. If a name below differs, use the search box in Settings.

---

## 1. Create the account

1. In the Instagram app, open your profile → tap your username at the top → **Add Instagram
   account** → **Create new account**. Sign up with the product's email, not your personal
   one:
   ```text
   guests-seating-board@eapps.site
   ```
2. **Username**:
   ```text
   imhyurery
   ```
   Use the same one as the Facebook Page. If it is taken: `im.hyurery`, then `imhyurery.am`.
3. Finish signing up. Skip "find friends" and "follow people" for now.

## 2. Switch to a professional account

**Settings and activity** → **Account type and tools** → **Switch to professional account**:
- **Category**: `Website`. If it is not offered, use `Software`. Leave **Display on profile**
  off: the bio already says what the account is.
- Account type: **Business**.
- **Contact options**: email `guests-seating-board@eapps.site`. Phone is optional; use the one
  on the site's contact page if you add one.

## 3. Profile (Edit profile)

**Profile picture**: `logo-round-1024.png`.

**Name** (29 of 30 characters). Instagram search reads this field, so it carries the main
search phrase next to the brand:
```text
Իմ հյուրերը | հյուրերի ցուցակ
```

**Bio** (132 of 150 characters):
```text
Հյուրերի ցուցակ և նստատեղերի ցուցանակ՝ հարսանիքի, կնունքի, տարեդարձի համար
46 ձևանմուշ · 40 հայերեն տառատեսակ · PDF
Առանց գրանցման 👇
```

**Links** → **Add external link** (up to 5; the first one is shown on the profile):

| URL | Title |
|---|---|
| `https://guests-seating-board.eapps.site` | `Կազմել ցուցակը` |
| `https://guests-seating-board.eapps.site/guides/nstategheri-tsutsanak` | `Նստատեղերի ցուցանակ` |
| `https://guests-seating-board.eapps.site/guides/srahi-hatakagits` | `Սրահի հատակագիծ` |
| `https://guests-seating-board.eapps.site/guides/inchpes-kazmel-hyureri-tsutsak` | `Ուղեցույց` |

**Page** → **Connect** → choose the Facebook Page **Իմ հյուրերը – Im Hyurery**.

## 4. Two settings

1. **Search engine indexing**: in Settings, search `search engine` and turn **on** "Allow
   public photos and videos to appear in search engine results". It is normally on for
   professional accounts. Check that it is.
2. **Account privacy**: **Public**. A private account is not indexed.

**Send Claude the profile's address** (`instagram.com/imhyurery`): it goes into the site's
`sameAs` data and its icon into the footer. On Facebook, add it under the Page's **About →
Websites and social links**. **Done:** https://www.instagram.com/imhyurery is in
`SOCIAL_PROFILES` (`src/constants/app.ts`).

## 5. Post 1: what it prints (carousel)

**When:** the same day as the Facebook post 1, or the day after. Evening, 19:00–21:00 Yerevan.

1. **+** → **Post** → tap the multi-select icon → choose them **in this order**: `04`, `05`,
   `03`, `01`, `02`. Keep them **4:5** (do not crop to a square).
2. Paste the caption:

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

🔗 Հղումը՝ պրոֆիլում
🌐 guests-seating-board.eapps.site

#հյուրերիցուցակ #հարսանիք #armenianwedding #harsanik #seatingchart
```

3. **Add location**: `Yerevan, Armenia`.
4. **Advanced settings** → **Accessibility** → **Write alt text**. Instagram search and screen
   readers both use alt text:

| Picture | Alt text |
|---|---|
| 04 | `Անվանաքարտերի օրինակ՝ հյուրի անունը և սեղանի համարը` |
| 05 | `Իմ հյուրերը՝ հյուրերի ցուցակը տպելու պատրաստ, առանց գրանցման` |
| 03 | `Հյուրերի ցուցակի օրինակ՝ կորպորատիվ ամանորյա երեկույթի համար` |
| 01 | `Նստատեղերի ցուցանակի օրինակ՝ հարսանիքի հյուրերը իրենց սեղանների տակ` |
| 02 | `Սրահի հատակագծի օրինակ՝ կլոր սեղաններ հյուրերի անուններով, բեմ, պարահրապարակ և մուտք` |

5. Turn **off** "Share to Facebook". The Facebook post has its own text with a clickable link.
6. **Share**. Then on the post, **⋯** → **Pin to your profile**.

## 6. Posts 2 and 3: the two video tutorials (Reels)

On Facebook these posts share the YouTube links. Instagram cannot: a link in a caption is not
clickable. So here the videos are uploaded as Reels, and the caption sends people to the guide
in the profile's links. Use the site's copies in `public/content/video/`: YouTube's copies say
"the link is in the comment", which is not true here.

Both videos are landscape (16:9). Leave them as they are, because cropping to vertical cuts off
the editor.

### Post 2: the seating board (video 1)

**When:** 3–4 days after post 1.

1. **+** → **Reel** → choose `inchpes-kazmel-hyureri-tsutsak.mp4`.
2. **Edit cover** → **Add from camera roll** → `inchpes-kazmel-hyureri-tsutsak.jpg`.
3. Paste the caption:

```text
Նստատեղերի ցուցանակ՝ 1 րոպեում 🎬

Ինչպես կազմել հարսանիքի նստատեղերի ցուցանակը՝ հյուրերը իրենց սեղաններին, և տպել այն մուտքի մոտ դնելու համար։

1. Ընտրեք ձևանմուշը և թերթի ձևը՝ ուղղանկյուն, կամար, օվալ, ալիքավոր և այլն
2. Ընտրեք «Նստատեղերի ցուցանակ»
3. Ավելացրեք հյուրերին և նստեցրեք սեղաններին՝ քաշելով
4. Դասավորեք սեղանները և փոխեք տեքստերը
5. Ընտրեք թղթի չափը, սեղմեք «Տեղավորել էջում» և ներբեռնեք PDF

Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար։

🔗 Ինչ գրել ցուցանակին և ինչ չափով տպել՝ պրոֆիլի հղումներում
🌐 guests-seating-board.eapps.site

#նստատեղերիցուցանակ #հարսանիք #հյուրերիցուցակ #armenianwedding #seatingchart
```

4. **Add location**: `Yerevan, Armenia`. Turn **off** "Share to Facebook": the Facebook post
   shares the YouTube link with its own text.
5. **Share**.

### Post 3: the hall plan (video 2)

**When:** 3–4 days after post 2.

1. **+** → **Reel** → choose `srahi-hatakagits.mp4`.
2. **Edit cover** → **Add from camera roll** → `srahi-hatakagits.jpg`.
3. Paste the caption:

```text
Սրահի հատակագիծ՝ մի քանի րոպեում 🎬

Ինչպես դասավորել սեղանները և հյուրերին սրահում և տպել հատակագիծը ռեստորանի համար՝ ցանկացած չափի թղթի վրա։

1. Ավելացրեք կլոր և երկար սեղաններ, բեմ, պարահրապարակ և մուտք
2. Ընտրեք պատրաստի դասավորություն՝ պայտաձև, երկար սեղաններ, պարահրապարակի շուրջ և այլն
3. Տեղաշարժեք սեղանները ձեռքով, փոխեք դրանց ձևը, չափը և աթոռների թիվը
4. Նստեցրեք հյուրերին՝ ցուցակում կամ աղյուսակով
5. Ընտրեք թղթի չափը՝ A5-ից մինչև 3 մետր, սեղմեք «Տեղավորել էջում» և ներբեռնեք PDF

Առանց գրանցման․ «Դասական» ձևանմուշով՝ անվճար։

🔗 Քայլ առ քայլ ուղեցույցը՝ պրոֆիլի հղումներում
🌐 guests-seating-board.eapps.site

#սրահիհատակագիծ #հարսանիք #սեղաններ #armenianwedding #weddingplanning
```

4. **Add location**: `Yerevan, Armenia`. Turn **off** "Share to Facebook".
5. **Share**.

## 7. Afterwards

- **Tag and follow** Armenian wedding halls, planners and print shops. When a partner from the
  strategy (§5.11) agrees, ask them to repost or tag the account. On Instagram that is the
  equivalent of a link.
- Post once a week: an example sheet as a 4:5 picture, or a short screen recording of a guest
  being dragged to a table.
- Answer comments and DMs within a day.
- Every month, check GA4 → Acquisition → Traffic acquisition for `instagram.com` /
  `l.instagram.com`.
