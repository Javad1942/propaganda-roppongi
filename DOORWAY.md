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
