# Performance

Measured results for the performance requirements (SRS §6, NFR-PERF-\*). Rerun them when a view's rendering changes; P8-07 repeats them before release.

## Tree view benchmark (P4-13, NFR-PERF-03, risk R-04)

**Target:** a 500-person tree renders in under 1 s once its data is loaded, and pan and zoom run at 50 fps or more on a mid-range phone. 2,000 people are supported with viewport culling.

**Method.** `pnpm bench:tree [tree] [phone|desktop] [throttle]` (`scripts/bench-tree.ts`) drives the production build (`pnpm build && pnpm start --port 3100`) against the emulators' demo trees (`pnpm seed`), with Chromium's CPU slowed down 4× to stand in for a mid-range phone, as the plan asks. "Phone" is a Pixel 7 viewport (412 × 915) and "desktop" is 1440 × 900. For each tree it measures:

- **Render:** from clicking *Expand all* (the whole tree laid out and drawn) to the next painted frame, the longest task while fitting it to the screen, and switching the direction (every card moves).
- **Pan and zoom:** frames per second during a 1 s drag and 30 wheel steps in and out, with the longest frame.

The data load times are for the local emulators, which are much slower than Firestore for big trees. They are recorded but say nothing about production (NFR-PERF-02 is measured in P8).

**Results** (2026-10-23, 4 × Intel Xeon 2.1 GHz cloud VM, Chromium 4× throttled):

| | 500 · phone | 2,000 · phone | 500 · desktop | 2,000 · desktop |
| --- | --- | --- | --- | --- |
| Expand all → painted | 112 ms | 245 ms | 194 ms | 401 ms |
| Fit to screen, longest task | 97 ms | 165 ms | 118 ms | 188 ms |
| Cards drawn at fit (10% zoom) | 111 | 121 | 185 | 200 |
| Switch direction → painted | 693 ms | 268 ms | 407 ms | 217 ms |
| Pan at fit | 60 fps | 60 fps | 59 fps | 59 fps |
| Zoom in | 57 fps | 49 fps | 53 fps | 52 fps |
| Pan zoomed in | 60 fps | 60 fps | 60 fps | 60 fps |
| Zoom out | 59 fps | 59 fps | 55 fps | 51 fps |
| Longest frame in a gesture | 50 ms | 183 ms | 150 ms | 133 ms |
| Data loaded (emulator) | 5.0 s | 15.9 s | 4.7 s | 15.8 s |

**Decision: the Canvas2D fallback (R-04) is not needed.** On the 500-person fixture every render finishes well under 1 s and every gesture runs at 53–60 fps. The 2,000-person tree stays usable (49–60 fps). Its slowest moment is a single frame of up to about 180 ms when a gesture ends and the cards that came into view are drawn.

**Changes the benchmark led to:**

- Connector lines are not culled, so they are drawn by a memoized component: re-rendering after a pan no longer compares thousands of paths. This cut the largest script task at the end of a zoom from 196 ms to 126 ms.
- Cards and expand/collapse toggles are memoized, so only the cards that come into view render.
- `formatYear` reuses one `Intl.NumberFormat` per language instead of creating two per card.

**Worth revisiting** (P8-07): switching the direction of a 500-person tree on a phone animates every visible card (about 0.5 s of style work at 4×); animations are already off above 300 cards. The end-of-gesture frame on the biggest trees could be split across frames if real phones show it.

## Circle view (P6-05)

**Method.** A Playwright script against the production build and the demo trees (as above, Chromium 4× throttled): change the depth control between 5 and 8 rings and time it to the next painted frame, then double-tap an arc and count animation frames while it zooms.

**Results** (2026-10-23, same machine):

| | 500 · phone | 500 · desktop | 2,000 · desktop |
| --- | --- | --- | --- |
| Arcs drawn (8 rings) | 379 | 379 | 1,512 |
| One ring more or less → painted | 0.2–0.3 s | 0.2–0.3 s | about 0.8 s |
| Zoom into a person | about 25 fps | about 27 fps | no animation (over 400 arcs) |

**Changes the measurements led to:** while zooming, the arcs are drawn by one light layer of plain paths (no labels, handlers or per-arc hooks); the full, labelled arcs return when the zoom ends. That raised the zoom from about 10 to about 25 frames per second on the throttled 500-person circle. Above 400 arcs re-centring jumps without animating.

**Worth revisiting** (P8-07): changing the ring count re-renders every arc; on the 2,000-person tree at 8 rings that is about 0.8 s at 4× throttle (about 0.2 s unthrottled).

## List and Family card views (P6 exit check)

**Method.** A Playwright script against the production build and the 500-person demo tree, Chromium at 4× CPU throttle: open a child's family four times and time it to the next painted frame; switch to the List view and time it the same way; then scroll the list 80 px per frame for 60 frames and count the frames drawn.

**Results** (2026-10-24):

| | 500 · phone (360×740) | 500 · desktop (1440×900) |
| --- | --- | --- |
| Family card: open a child's family → painted | 0.2–0.4 s | 0.3–0.5 s |
| Switch to the List view → painted | about 0.5 s | about 0.8 s |
| List: 60 scroll steps | 60 frames in 0.97 s (about 60 fps), 72 rows in the page | 60 frames in 0.98 s |

Nothing needed changing. The List draws only the rows on screen above 200 rows (LV-05); with the default three generations open, the 500-person tree has fewer.

## Exports (P7 exit check)

**Method.** The export dialog driven by a Playwright script against the production build (desktop Chromium, 1440×900, no throttling, High quality), timing from *Save* to the downloaded file, on the seeded demo trees.

**Results** (2026-10-24):

| | File | Time |
| --- | --- | --- |
| 150 people, Tree as folded, PNG | 16,384 × 1,031 px (clamped to the canvas side limit), 1.1 MB | 0.6 s |
| 500 people, Tree, every branch open, PDF on one A4 page | 1 page, 75 KB | 0.7 s |
| 500 people, Tree, every branch open, PDF at full size | 98 A4 pages, 20.6 MB | 8.7 s |
| 500 people, List, every branch open, PDF | 20 pages, 12 MB | 9.4 s |
| 150 people, Circle, PNG (Bangla) | 1,608 × 1,884 px | 0.6 s |

**Changes the measurements led to:** the scene's SVG is serialized once instead of per page, and tiled PDFs draw a whole row of tiles in one strip and cut pages from it, instead of decoding the full scene for every page: the 98-page tiling went from 20.8 s to 8.7 s.

**Worth revisiting** (P8-07): the List PDF clones each page with html-to-image (about 0.45 s a page); a print-quality option of 100 dpi halves it.


## Release check (P8-07)

**Method.** The production build against the emulators, Chromium only. Page loads are timed by a Playwright script from navigation to the first tree card on screen, with the browser cache off ("first load") and on ("repeat load"), at 4× CPU throttle. "4G" is 9 Mbit/s with 60 ms latency; "slow 4G" is Lighthouse's mobile profile (1.6 Mbit/s, 150 ms). Byte counts are the compressed script bytes from `/_next/static/`. The landing page was also measured with Lighthouse 12.8 (mobile, DevTools throttling). The emulators answer from the same machine, so real Firestore adds a few hundred milliseconds of round trips to the editor's first load.

**Results** (2026-12-20, 4 × Intel Xeon 2.1 GHz cloud VM):

| | Measured | Target |
| --- | --- | --- |
| Landing: Lighthouse mobile (slow 4G, 4× CPU) | performance 95, accessibility 100, best practices 100; LCP 1.9 s, TBT 180 ms | ≥ 90, LCP < 2.5 s (NFR-PERF-01) ✓ |
| Landing: scripts until loaded | 233 KB, no Firebase | |
| Editor: first load, 4G, 4× CPU | tree drawn in 2.0 s | < 3.5 s (NFR-PERF-02) ✓ |
| Editor: first load, slow 4G, 4× CPU | tree drawn in 5.4 s | |
| Editor: repeat load, 4G or slow 4G, 4× CPU | 1.3 s | < 1.5 s (NFR-PERF-02) ✓ |
| Editor: scripts until the first tree is drawn | about 630–680 KB | ≤ 250 KB (NFR-PERF-05) ✗ |
| Editor: scripts with every view and the details panel | 710 KB | |

Lighthouse's SEO score was 92 only because the canonical link pointed to another port on the test machine; on the live site it points to the page itself.

**Where the editor's bytes go.** Measured by bundling each library on its own (minified and gzipped, only the functions the app uses):

| Part | Size |
| --- | --- |
| Firestore (with the offline cache and listeners) | 175 KB |
| zod (data validation; the full classic API) | up to 93 KB |
| React and Next.js | about 120 KB |
| Firebase Auth | 36 KB |
| App Check and Firebase core | 13 KB |
| Our own code, next-intl, Radix, d3 and the Tree view | the rest |

**Assessment of NFR-PERF-05.** The Firebase SDKs and React alone come to about 345 KB, so 250 KB cannot be met while the editor uses the Firestore SDK with its offline cache, which the product relies on (saving offline, instant repeat loads, live updates). The time targets that the budget stands for are met on 4G. The owner decides whether to raise the SRS budget (for example to 700 KB, what the editor loads now) or to accept the exception; until then the CI budget below guards the current size.

**Changes the measurements led to:**

- Each view (Tree, Family card, Circle, List) is now its own chunk. The editor starts loading the open view at once and the others after the tree is on screen and the browser is idle, so switching views does not wait. The details panel loads the same way; the export dialog already loaded only when opened.
- Pages preload only the Bangla subset of Hind Siliguri (Latin text uses Inter), five font files instead of nine.

**JavaScript budgets in CI.** `e2e/budget.spec.ts` runs with the E2E suite and fails if the landing page's scripts grow over 260 KB or the editor's (with every view loaded) over 760 KB. A full Lighthouse run is not part of CI: its timings vary too much on shared runners to gate commits, so it is repeated by hand before each release with the method above.

**Worth revisiting:** moving the domain schemas to `zod/mini` would save most of zod's bytes; loading Firebase Auth's sign-in methods (popup, redirect, email) only on the account pages would save a little more.
