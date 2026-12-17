# Propaganda • Doorway design review

## Decision record

The four local baseline captures in `design/doorway/before` include work that had not been pushed. The production venue and the public Pages preview are separate. The baseline patch and copies of both entries and style sheets are preserved outside the served preview.

| Before | After | Why |
| --- | --- | --- |
| A dated ticket, two logos and a moving headline compete above the fold | One wordmark, full-bleed photograph, stationary directions and a quieter private-party link | Visitors can act at once |
| A pinned stretch lasting 340% of a screen plus independent scroll effects | A single warm, shallow reveal in the first gallery frame | The image opens up as the visitor arrives. Scrolling always belongs to the browser |
| Two sets of controls, ticket labels and language state | Shared navigation, sample notice, native dialog, access and footer | Links, trust cues and keyboard behavior survive the change of route |

Keep the counter on the right of the opening composition, the text on a dark field on the left. On a phone, frame the faces above the copy. An editorial picture strip follows. The first version put a second promotion in that space, which diluted the visit action. In its place, let the actual bar interior introduce the gallery. Ink #100d0c, oxblood #401115, ivory #fff6e9, amber #f6c367. Instrument Serif in roman and italic, DM Sans, Japanese Mincho and Gothic system fallbacks.

## Motion score

| Element | Role | Starts | Duration | Motion | Relationship |
| --- | --- | --- | --- | --- | --- |
| First gallery photograph | Lead | First substantial view, once loaded | 620 ms, cubic-bezier(.22,.68,.26,1) | Scale 1.10 to 1 and opacity .64 to 1 over oxblood | Both resolve together |
| Gallery on touch | Same lead | Same threshold | 480 ms | Smaller 1.04 crop, same opacity | Native vertical pan. Embla owns horizontal drag |
| Click targets | Input | Press | 140 ms ease-out | Scale .98 | Feedback only |
| Navigation and review | Interface | Pointer opens dialog | 200 ms ease-out | Opacity and 6 px rise as one unit | Immediate on keyboard, close or interruption |
| Hero, heading, CTA, footer | Static | Always | None | No auto-advance, no entrance | Keep orientation and reading stable |

No motion is needed to traverse a route. Reduced motion resolves directly to the end state, including instant gallery choices. Without an observer the image is static. Hidden or off-screen content has no recurring work. Check the first lantern and bottle edges halfway through the reveal, and check that a swipe can interrupt it.

## Local review

From the checkout, use the existing npm lockfile. Running the server alone is sufficient for reviewing the current checked-out build. It only listens on the loopback interface.

```powershell
Set-Location D:\propoganda
npm.cmd ci
npm.cmd run build
python -B qa/serve.py
```

Open [Counter](http://127.0.0.1:48188/propaganda-roppongi/?lang=en), [Japanese gallery](http://127.0.0.1:48188/propaganda-roppongi/counter/?lang=ja#gallery), [Studio](http://127.0.0.1:48188/propaganda-roppongi/studio/?lang=en#schedule) or [Japanese sample](http://127.0.0.1:48188/propaganda-roppongi/studio/?lang=ja#party). Open `design/doorway/review.html` from disk for the private comparison, clips and screenshots. The design folder is ignored by git and excluded from Pages.

- The root stub in `.github/pages-index.html` forwards the query and fragment. The ignored legacy local index was backed up and aligned with that stub. The existing workflow copies only preview assets, both built routes and the stub. No workflow, deployment, checkout, domain or hosting changes were made.
- `venue.jsx` contains shared language, navigation, preview notices, dialog, access and contact components. `counter.jsx` and `studio.jsx` are the entries. `preview/assets/doorway.css` supplies shared tokens and focus behavior. The two route folders contain the HTML, CSS and esbuild output. No animation library is imported. The earlier GSAP and Glisse dependencies are retained in the checkout for compatibility with prior work. Neither ships in these bundles. No Motion, remote font, tracker or payment script is loaded.
- Direct links accept `?lang=ja` or `?lang=en`. Links carry the language explicitly. Storage remembers the preferred locale when permitted. Counter keeps `#bar`, `#party`, `#visit` and maps the older schedule, tickets and access names to those sections. Studio keeps `#home`, `#schedule`, `#access`, `#party` and `#tickets`.
- The sample has no dates, personal data fields, issuer or payment service. Prices are illustrative and visible only inside the ticket demonstration. History stores bounded sample quantities, the demo method and the active step. Private enquiries are email and telephone links only. They remain separate from any external organizer.

## Evidence and reproducibility

Run from a second terminal at the project root. The checks use the existing Python Playwright 1.65.3 installation with local Chrome and WebKit. The contrast probe also uses Pillow and NumPy. The only added npm development dependency is axe-core 4.14.1. No Python or browser runtime is bundled with the site.

```powershell
python -B qa/check.py
python -B qa/touch.py http://127.0.0.1:48188/propaganda-roppongi/
python -B qa/contrast.py
python -B qa/screens.py
python -B qa/record.py
python -B qa/lab.py
```

The browser matrix runs at 320×568, 390×844, 768×1024 and 1440×900 in both EN and JA. Chrome and Playwright WebKit each get eight runs. The WebKit binary on this machine is build 2395, version 27.2, launched explicitly because the default revision was absent. Physical iPhone Safari, assistive technology users and real network conditions remain untested.

| Check | Evidence |
| --- | --- |
| Served JS and build | Byte equality against both esbuild files, new UI strings and SHA-256 recorded in `after/checks.json` |
| Links and browser history | Root with query and fragment, 2F address, Maps target caught locally before transmission, contacts, localized menu, sample, reload, Back, Forward, language changed across routes |
| Interaction and accessibility | 56 axe scans across both engines including open dialogs. Keyboard gallery, menu, Escape, focus restoration, quantity preview, no forms or live requests, no horizontal overflow |
| Touch and motion | Chrome CDP at 390 px in both languages and motion modes. Horizontal movement selects image two, vertical drag scrolls the page by 195 px. The native gallery has no autoplay |
| Media faults | Blocked hero, failed replacement, missing gallery and event photos, observer-free static controls, reduced motion. Intentional abort cases run separately |
| Visual checks | EN and JA at all four widths. Keyboard ring and dialog captures at 390 px. Photo contrast is a manual review item in axe. `after/contrast.json` covers 460 text/icon regions over 48 presentation states including every Studio photo and the hero fallback in Chrome. This does not certify WCAG compliance |
| Review files | All paths above are under `design/doorway`. The silent mobile recording is `after/doorway.webm`. The sampled first slide transform and opacity are in `after/transition.json` |

## Local performance observations

Chrome on localhost, no network throttling, DPR 1, median of three cold contexts per cell. FCP and initial LCP are in milliseconds. Counted encoded response bodies through 1.7 seconds after load and font readiness. Machine load varied, so the timing differences are directional. Bundle size changes are deterministic.

| Route | Before bytes | After bytes | Before FCP / LCP | After FCP / LCP |
| --- | ---: | ---: | ---: | ---: |
| Counter 390 | 2,240,649 | 898,887 | 488 / 568 | 364 / 364 |
| Counter 1440 | 2,240,649 | 1,054,875 | 508 / 588 | 400 / 400 |
| Studio 390 | 1,393,972 | 1,275,927 | 264 / 304 | 260 / 260 |
| Studio 1440 | 1,393,972 | 1,275,927 | 160 / 220 | 284 / 304 |

Counter JS fell from 557,874 to 267,804 bytes. Studio JS fell from 412,367 to 243,848 bytes. Initial median CLS stayed under .003. The Studio desktop paint time increased in this small sample even though JS fell. Repeat on deployment-like hardware before making a performance claim. The table above describes the original Doorway iteration. For the subsequent party build see below. The original transparent wordmark is still 412,229 bytes. A venue-approved optimized source would improve the next pass.

## Content, rights and release gates

- Verified the address, directions, 1997 origin, map place ID, email and phone against the [English venue page](https://propaganda6.tokyo/english/) and [Japanese venue page](https://propaganda6.tokyo/). The English page spells the building YUA. The preview pairs Yua Roppongi Building 2F with ユア六本木 2F in Japanese. The [English](https://propaganda6.tokyo/english/menu.html) and [Japanese](https://propaganda6.tokyo/menu.html) menus remain the sources for drinks. No prices or hours are republished. Confirm current hours, pricing, sign wording and party terms with the venue before adding them.
- The hero uses the existing synthetic `song-request.webp` and visibly labels it in both languages. No venue photo was fabricated for this pass. Gallery, access and sample photos are local versions of official `store_photo1/2/4` and `weekly_photo1/2/3` images. Website provenance is not a grant of publication rights. Confirm reuse, recognisable guests, supplied logos and a final genuine hero with the venue. Do not assume all legacy files in preview/assets are cleared for distribution. Audit the directory before any push because the workflow copies it in full.
- Local Instrument Serif and DM Sans carry SIL OFL files in preview/assets. The added regular Instrument Serif Latin WOFF2 came from the audited font file in @fontsource/instrument-serif 5.3.1, with no install scripts. Existing artwork and earlier untracked photos remain in place. No approved Figma source was identified.
- Used Emil Design Engineering for interactive states, Choreograph for the single coordinated reveal, Frontend Design for art direction and Playwright for captures and tests. In the follow-up the original Web Design & Motion ZIP was exported from the user's signed-in ChatGPT Skills screen. The 12 files were checked, installed and verified byte-for-byte in the Codex skills directory. Its venue, commerce, motion and QA patterns guided the party route.
- No publish or booking approval is implied. The separate public demo still shows its earlier mock ticket. It should not be distributed as the revised version. Noindex is a crawler hint only. Use a controlled review channel or a private recording for any future external review.


## Velvet Hours • local party follow-up

Open [the interactive EN event](http://127.0.0.1:48188/propaganda-roppongi/studio/?lang=en#party) or [the JA event](http://127.0.0.1:48188/propaganda-roppongi/studio/?lang=ja#party). The original #tickets entry goes directly to selection. Source lives in party.jsx, imported by studio.jsx with preview/studio/party.css loaded by the Studio entry. Counter's bundle hash remains unchanged. The prebuilt Studio JS grew from 243,848 to 254,386 bytes (+10,538 bytes) without a new dependency.

| Before | After | Why |
| --- | --- | --- |
| A single guest count and a static review | Two fictional admission types, visible example total, editable selection, simulated payment choice, and individually browsable void ticket designs | Review a whole mobile journey without collecting customer or card data |
| Small inset poster on mobile | Full-width venue photo, genre, map link, sample disclosure and an immediately adjacent order summary | The location and the action stay in context |
| Single short dialog | A native sheet on phones and a centered dialog on desktop, with a progress strip and proper browser history | Back, Forward, close and reopening preserve selection |

The two amounts (JPY 2,500 and JPY 3,200), admission with one drink, group limit of eight and demo methods are design examples. None are approved offers. The document stays on localhost. The pass has a void mark, no check-in code, no export, no identifying details and no live order. The venue must approve actual event terms, inventory, fulfillment, payment provider and use of photographs before a separate commerce integration.

The only new reveal is the sample stub opening from a slight tilt for 380 ms after a pointer-initiated simulation. Keyboard and reduced-motion users get the final state immediately. Prices and counters update synchronously. The 140 ms press and 200 ms dialog feedback follow the existing tokens.

Run python -B qa/party.py and python -B qa/record_party.py from the checkout root with the preview running. The private artifacts are in design/doorway/party, including velvet-hours.webm, before captures, four live frames per case and party-checks.json. Chrome and WebKit completed 16 EN/JA cases at 320, 390, 768 and 1440 px, with 64 axe scans across selection, review, payment and pass. The 390 px cases also verified browser history, reload and reduced motion. All 16 broader route tests and 56 existing axe scans passed. A separate Chrome image contrast check covered 484 regions in 48 states. No physical iPhone or real payment network was used.


## Menu, parties and Shot Kings • 11 Dec 2026 (Claude)

Branch `feat/menu-parties-ranking`. Three new routes share one bundle: `house.jsx` → `preview/house/house.js` + `house.css`; `preview/menu|parties|ranking/index.html` pick the page with `<body data-page>`. Data lives in `house-data.js`. `venue.jsx` now takes `useVenue(page)` (the old `true` for Studio still works) and adds shared `Hours` and `Verify`. Counter shows an hours/happy-hour band and links its Drinks, Private parties and new Shot Kings rows to the new pages. Studio's "Private parties" goes to `parties/`. The build script, `qa/serve.py`, `.gitignore` and the Pages workflow copy list include the new folders.

Decision change, approved by Javad: hours, happy hour, ladies' night, drink prices and the party plan are republished from propaganda6.tokyo (EN and JA, read 11 Dec 2026). Every page that shows them carries the `.verify` label until the venue confirms. `qa/check.py` now requires that label wherever ¥ appears instead of forbidding ¥.

Open with the venue: the source prints one price under the first drink of a run, so each run is shown as a price tier (an inference). Kirin Ichiban bottle is ¥900 on the EN page and ¥950 on JA (shown ¥900). The run from Fresh Mojito to the frozen cocktails is shown at ¥1,200. The 10-guest minimum is shown for the whole party plan. Party estimate = men × 3,500 + women × 2,500 + guests × 1,000 per extra hour, capped at 5 hours. Enquiries stay a `mailto:` with prefilled text; the page collects nothing. Shot Kings is typographic; the archive's guest photos were not copied.

Evidence: `python -B qa/house.py` covers 16 runs (Chrome + WebKit, EN/JA, 320/390/768/1440) with search, chips, estimate maths, mailto, language carry-over and axe on every stage; 0 failures. Existing `qa/check.py` (16 runs) and `qa/party.py` (16 runs, 64 axe scans) pass. 390 px captures are in `design/house/`. Not done: physical phone, push or Pages publish.

## Lantern home • 12 Dec 2026 (Claude)

Branch `feat/lantern-home`, merged to main for the Pages preview. The 48 downloaded Codex skills were copied to `~/.claude/skills` (the bundled `.system` ones were left out; the Bash pre-approval line was removed from `extract-design`). Used here: `frontend-design` (one memorable element, no uppercase eyebrows), `web-design-motion` (keep the approved brand, complete static baseline), `choreograph` and `emil-design-eng` (one lighting sequence), `mobile-native` (svh, safe area, gated hover), `ui-ux-pro-max` (checklist only; its generic palette and fonts were rejected). `image-to-code` needs an image generator and was not used. No GSAP or Glisse in the bundles.

| Before | After | Why |
| --- | --- | --- |
| Four-column hours band | `tonight.jsx`: one lantern per opening hour, day picker, offer bars, Tokyo clock | The bar's own lanterns carry the opening hours. Gold = ¥500 for everyone |
| Three text-only rows | Drinks with real prices, the 1,113-shot record as 正 tally marks, private booth photo with plan prices | Each link shows what is behind it |
| Directions paragraph | Three numbered steps and a "Show a taxi driver" card in Japanese (EN only) | Visitors can hand over their phone |
| No directions button mid-page on phones | Quick bar between the hero and the address | Getting there is the main action |
| Blank favicon, no share image, 412 KB wordmark | Bar seal icon, `share.jpg` from the wooden sign, 49 KB wordmark | Shared links look finished and load faster |

Motion: lanterns light left to right once, 340 ms each, waits shrinking to 420 ms; day changes are instant; reduced motion shows them lit. A cross-document view transition was tried and removed because it crashed the WebKit test build.

New facts from propaganda6.tokyo (12 Dec 2026): weekdays calm and Fri/Sat club mood, three minutes on foot from the crossing. "Open now" follows 19:00–5:00 every day because the site names no closing days: the venue must confirm holidays. Cover charge, ID, payment and smoking are not stated there, so the page does not mention them.

Evidence: `qa/clock.py` (7 time boundaries from a New York browser), `qa/house.py`, `qa/check.py`, `qa/party.py`, `qa/contrast.py`, `qa/touch.py`. `qa/home_shots.py` writes captures to `design/house/home/`. Not done: physical phones, a native Japanese copy review.

## Blender lanterns, smooth scroll and liquid glass • 13 Dec 2026 (Claude)

Branch `feat/lantern-3d`. Asked for by Javad: lanterns modelled in Blender that travel in 3D with the scroll, a smooth scroll, liquid glass controls through Glisse, no visible joins between sections, and a hero that lands at once.

| Before | After | Why |
| --- | --- | --- |
| Flat SVG lanterns in one section | 11 round lanterns and one tall プロパガンダ lantern, in WebGL through the whole page | One object carries the visitor from the hero to the address |
| Wine-coloured bands with hard edges | One continuous background of soft glows and grain; photos fade or have rounded corners | The sections no longer look glued together |
| Own buttons, chips and dialogs | Glisse glass: header, buttons, day picker, search, cards, dialogs | One material for every control |
| Browser wheel scrolling | Lenis for mouse users only | Touch, keyboard and reduced motion keep native scrolling |

Lanterns: `blender/paint.py` paints the paper (the characters are drawn strokes, no font), `blender/lantern.py` models and bakes with Cycles, `blender/pack.py` writes `preview/assets/lantern/` (about 1.2 MB). `scene.js` hangs them: hero → ring around the reader → one lantern per opening hour → Shot Kings → gather above the address. The gold lanterns still mean ¥500 for everyone, 19:00–21:00.

Rebuild:

    python blender/paint.py
    blender -b --factory-startup -P blender/lantern.py -- 1500 --still
    python blender/pack.py
    npm run build

Speed: in Chromium the bend of the glass halved the frame rate (40 ms a frame at 1440×900, 2x). `smooth.js` sets `data-glisse-refraction="off"` while the page moves and removes it 180 ms after it stops. Do not bring back a blur across the whole header. `python -B qa/perf.py` after the fix, on a 50 Hz RTX 4060 laptop: median 20 ms and p95 under 21 ms for desktop, desktop 2x and a phone viewport with a 4x slower CPU.

Fallbacks: without WebGL, after a lost context or with data saver on, CSS shows Blender stills (`.no3d`). Reduced motion gets the same lanterns standing still. `scene.js` lowers its resolution when frames run slow.

Tests: Glisse keeps short-lived `[inert]` copies of controls, so selectors use `:not([inert])`. Do not await `animation.finished` on scroll-driven animations: it never settles.

Open: physical phones, especially older Android; a native Japanese copy review; the venue questions above.

Evidence (13 Dec 2026): `qa/check.py` 16 runs, `qa/house.py` 16 runs and `qa/party.py` 16 runs with 64 axe scans, all in Chrome and WebKit with 0 failures; `qa/contrast.py` 484 regions, 0 flagged; `qa/touch.py` and `qa/clock.py` pass. After those runs only the height of the lantern string on short phones changed; contrast was run again on that version.

## Real menu and schedule, photo walk and the flying tally • 13 Dec 2026 (Claude)

Source: seven photos from Javad of the menus now in use (printed menu, shooters, whisky, champagne, VIP bottles, shisha) and the bar's schedule for 14–20 December 2026. They replace the website's menu and its ladies' night, which the bar does not run.

| Before | After | Why |
| --- | --- | --- |
| Ladies' night every Wednesday | Dated events in `house-data.js` → `events`, a marker on each event day and an "On the calendar" list | The site follows the bar's own schedule. A week without entries shows only the happy hour |
| Old website menu | 187 drinks in 7 sections with ingredients where the bar prints them | What is served now |
| Plain photo carousel | `walk3d.js`: seven prints in frames modelled after the bar's studded door, pinned while the reader scrolls past them | The photos belong to the room |
| Printed 正 marks | `tally3d.js`: 1,113 brush strokes, one per shot, fly in and write the marks in counting order | The scroll counts the record |

Models: `blender -b --factory-startup -P blender/props.py -- 64 --still`, then `python blender/pack.py`. The strokes are one mesh per stroke of 正, instanced, and all their motion is in the vertex shader. Both sections are functions of the scroll position, so they also run backwards. On wide screens the whole record is pinned and the number counts up; on phones only the wall is pinned and the number stays at 1,113. Reduced motion, data saver and browsers without WebGL get the old carousel and the printed marks.

The events became weekly, the ¥500 happy hour ended and the menu got its design in the next section.

Ask the venue: the energy drink price, hidden by glare; which price is right for 1800 Reposado, Patrón Silver and 1800 Añejo, which differ between the shooters board (¥1,200, ¥1,500, ¥1,700) and the printed menu (¥1,300, ¥1,600, ¥1,800); the price of Courvoisier XO (shown as ¥2,000 from the tier above it).

Evidence: `qa/check.py` 16 runs, `qa/house.py` 16 runs, `qa/party.py` 16 runs with 64 axe scans, Chrome and WebKit, 0 failures. `qa/contrast.py` 484 regions, 0 flagged. `qa/touch.py` and `qa/clock.py` pass. `qa/perf.py` now scrolls the whole page: median 20 ms and p95 about 20 ms on a 50 Hz display; with a 4x slower CPU 25 of 792 frames took longer than 33 ms. Not done: a physical phone.

## The menu as a bar counter, weekly events • 13 Dec 2026 (Claude)

Decided by Javad: proposal B for the menu, the events repeat every week, the ¥500 happy hour no longer exists. It is gone from every page; sections above that mention it describe earlier versions.

| Before | After | Why |
| --- | --- | --- |
| Dated events and a happy hour | `events` in `house-data.js` is keyed by weekday; the calendar is titled "Every week" | Nothing to update each week. Gold lanterns now mark the hours of that night's event |
| One long page with all sections | Seven glasses on the counter. Choosing one lights it, pours it and opens its list | 187 drinks, one glass at a time |
| Bottles and shisha on no page | "For the table": a second scene with a lamp for the bottles and one for the shisha | Other prices, other occasion: 20% service on bottles, ¥3,000 for a shisha |
| Search within the sections | Search across glasses, bottles and shisha | One field for everything |

How it works: `blender/glasses.py` and `blender/table.py` render every lamp on its own in linear light, the glasses once empty and once full. `blender/pack_menu.py` packs them into `preview/assets/counter/` (0.8 MB) and writes `counter-info.js`. `pour.js` (plain WebGL2, no library) adds the lamps up again, raises the drink inside the silhouette of each glass, and draws the stream, the bubbles, the smoke and the AgX film look. `menu.jsx` is the page.

Rebuild (about 12 minutes on an RTX 4060 laptop):

    blender -b --factory-startup -P blender/glasses.py -- 512 2400
    blender -b --factory-startup -P blender/table.py -- 320 2000
    python -B blender/pack_menu.py
    npm run build

Every glass is a link (`menu/#whisky`, `#table`, `#shisha`), so keyboards, new tabs and links from other pages work. Phones drag the counter; it stops on a glass. Reduced motion: no stream or movement, the drink is simply there. Without WebGL, with data saver or on a machine too slow to draw it (timed before it is shown): the same picture as a still with the chosen glass bright.

Evidence: `qa/check.py` 16 runs, `qa/house.py` 16 runs and `qa/party.py` 16 runs with 64 axe scans, Chrome and WebKit, 0 failures; `qa/contrast.py` now covers the menu, 554 regions, 0 flagged; `qa/touch.py` and `qa/clock.py` pass. Frame times while pouring, on a 50 Hz display: median 20 ms and p95 20 ms on desktop; on a phone viewport with a 4x slower CPU median 20 ms, p95 40 ms. Layout shift 0. Not done: a physical phone, a native Japanese copy review.

## Tables: the bar in 3D • 17 Dec 2026 (Claude)

Asked by Javad: a Blender model of the room, so a guest can see which places are free before asking for one, with an animation worth watching. A new page, `tables/`, in the nav after Menu.

How the room was worked out: Meysam's 20 photos (`design/room/photos/`) went to OpenAI's gpt-6.3-astra in Codex (read-only), which returned a measured floor plan (`design/room/plan.json`, `astra-plan.out.md`). Checked by hand against the VIP, bar and graffiti-wall photos. Sizes and seat counts are estimates until Meysam measures: the page says so.

What the page does: the camera flies in through the window from the street, crosses the room past the bar and rises above it while the free tables light up in one wave from the door. Walls and the ceiling between the camera and the room dissolve. Drag turns the room 1:1 and keeps the spin on release, wheel or pinch dollies, a tap on a lit table flies down to its seats and opens a panel with "Ask for this table": a prefilled email (night, time, guests, table), nothing sent from the page. Bar seats for two or three are picked side by side. A list of every table below the room does the same for keyboards and screen readers.

Availability is a **sample**: the same for everyone on the same night and hour, busier late and at the weekend. The bar has no table booking yet.

| Piece | File |
| --- | --- |
| The room in Blender (about 1,000 objects, invented text on every board, sign and bottle) | `blender/room_tex.py`, `blender/room.py` → `design/room/room.blend` |
| Cycles light baked into three atlases (4096, 256 samples, denoised, AgX), bottle wall as a card | `blender/room_web.py` |
| WebP at 4096 and 2048, the poster | `blender/pack_room.py`, `blender/room_poster.py` |
| The viewer (three.js, unlit baked surfaces, mirror-ball dots and halos in the shader) | `room3d.js` |
| The page | `tables.jsx`, styles at the end of `preview/house/house.css` |

Rebuild (about 15 minutes on the RTX 4060 laptop, longer while another job holds the GPU):

    D:/blender/blender.exe -b --factory-startup -P blender/room.py
    D:/blender/blender.exe -b --factory-startup design/room/room.blend -P blender/room_web.py -- --res 4096 --seatres 2048 --spp 256 --exposure 1.55
    D:/blender/blender.exe -b --factory-startup design/room/room.blend -P blender/room_poster.py
    python blender/pack_room.py
    npm run build

Download: 3.6 MB geometry, 2.3 MB textures on desktop (1.2 MB on phones), 0.5 MB script. Without WebGL or with data saver the page shows the Cycles poster and the list still works. Reduced motion: no flight, no spinning dots, no throw. A slow machine steps its resolution down rather than giving up.

Evidence: `qa/tables.py`, Chrome and WebKit, four sizes, both languages, reduced motion and no WebGL. Not done: a physical phone, real availability, real measurements.

## The bell, Shot of the Day, Shot Kings, sport, Square • 18 Dec 2026 (Claude)

Asked by Javad in one long message with Meysam's requests. Decisions he made (18 Dec):

- **Tables: "Request any table".** No availability is shown any more, sample or otherwise. The guest picks any of the 11 places (or "No preference"), reviews, and sends a prefilled email; the bar's reply confirms it. Three steps on the page: night and guests, table, review and send. A group larger than the table's estimated seats is warned, not refused.
- **Square.** The bar has no ticketing or deposit system, so it made a Square payment link. Javad: use it for now, fix it later. The same link serves event tickets and the table or party deposit, in `preview/assets/data/site.json`; change it there when the bar has its own system. The site never sees a card or a name.
- **Contact.** Email (prefilled), phone, and LINE. The LINE ID is unknown: `contact.line` in `site.json` is `null` and the LINE button is hidden until Javad gets the ID from the bar. Never invent one.
- **Parties.** Prices are gone from the party pages; guests send a prefilled email or call.
- **The bell.** One big bell at the end of the Tonight lantern string.

What was added:

| Piece | Where |
| --- | --- |
| The hand bell: aged brass, mahogany handle, iron clapper, "SHAKE IT!.." in paint marker. Drag swings it 1:1, a tap or Enter rings it; a ring raises a shot under every lantern and flares the 3D lanterns. Sound is off until the guest turns it on | `blender/bell.py`, `bell_paint.py`, `pack_bell.py` → `preview/assets/bell/`; `bell.jsx` |
| Shot of the Day on the home page: a heavy shot glass on the bar, lanterns out of focus behind it. The drink changes daily, so it is not rendered: the page pours it in WebGL from Cycles passes that hold the light (black/white opaque, black/clear spirit, drink height front and back), layer by layer, in any colours. CPU fallback without WebGL | `blender/shot_of_day.py`, `pack_shot.py` → `preview/assets/shot/`; `shot.js`, `special.jsx` |
| Shot Kings: this month, this year, all time with each year's champion | `kings.jsx`, `blender/crown.py` |
| Sport on the big screens (U-NEXT, DAZN) in the Tonight calendar: a mark on days with a match, the matches for the night, and the week ahead | `tonight.jsx`, `preview/assets/data/sports.json` |
| Five new photos from the bar's Telegram group in the gallery (11 photos now) | `preview/assets/night-*.jpg`, `counter.jsx` |
| Room: aquarium texture, 4096 seat atlas, the picked table keeps its ring when the camera pulls back | `blender/aquarium_tex.py`, `room3d.js` |

**Editable without a rebuild.** `preview/assets/data/*.json` are read by the pages at load time (`data.js`), and each file says in its `about` field what goes where: `shot-of-the-day.json` (name, layers top to bottom with colour, share and clarity, price, `date`; `sample: true` shows it every night with a "sample" note, otherwise only on its date), `kings.json`, `sports.json`, `site.json`. An admin screen can write these files later. A Shot of the Day with a broken colour or no layers is not shown at all.

Rebuild the Blender pieces (GPU, a few minutes each):

    D:/blender/blender.exe -b --factory-startup -P blender/shot_of_day.py -- --spp 512 --w 1600
    python -B blender/pack_shot.py
    python blender/bell_paint.py
    D:/blender/blender.exe -b --factory-startup -P blender/bell.py -- --spp 768 --h 1536
    python -B blender/pack_bell.py
    npm run build

The scenes are built at 10× scale: Blender's depth of field takes units as metres, so f/9 is written `.9`.

Tests changed. The ticket checkout rehearsal is gone, so `qa/party.py` and `qa/record_party.py` were removed. `qa/check.py` now checks the Square link (opens in a new tab, intercepted locally, no input fields on the site) and the 11-photo gallery. `qa/tables.py` follows the new request flow. `qa/features.py` is new: the bell (tap and keyboard), Shot of the Day (layers, pour, hidden for another date or broken data), sport, the three Kings boards and the party contact (no prices, no LINE link).

Found and fixed while testing: the bell and the Kings board called `IntersectionObserver` without checking for it, and in a browser without it React took down the whole page (the gate's "observer absent" test caught it). The small genre label on the event photo fell to 3.9:1 contrast once the ticket column got shorter; it has a dark halo now.

Evidence (18 Dec 2026), Chrome and WebKit, EN and JA: `qa/check.py` 16 runs, 0 failures, plus the image-fault and no-observer tests; `qa/tables.py` 18 runs at 320/390/768/1440 plus reduced motion, and the no-WebGL poster, 0 failures; `qa/features.py` 16 runs, 0 failures; `qa/house.py` 16 runs, 0 failures; `qa/contrast.py` 560 regions in 56 states, 0 flagged; `qa/touch.py` and `qa/clock.py` pass. Not done: a physical phone, a native Japanese copy review, real Square checkout (the link is only opened against a local stand-in).

Waiting on the bar: the LINE ID; real table sizes and seat counts; the 2021 Shot King (missing from the board photos); a proper ticket and deposit system to replace the Square link.
