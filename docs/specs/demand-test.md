# Feature: Public demand test

## What it does

CityCut gets ready for a 7-day public demand test at citycut.kelvinchai.com (moved from citycut.kchaisor.com on 29 Dec 2026). Visitors see a small "Feedback · by kchaisor" line, page views and export/import counts are measured with cookie-free Umami (only on the live domains), shared links get a proper title and preview, and the old GitHub Pages address forwards to the new one (on by default; off-switch CITYCUT_PAGES_REDIRECT=0).

## What it looks like

Screens this touches:

- Landing map corner: the map credit strip gets "Feedback · by kchaisor" after the map credits.
- Export panel foot: the same line under the export tiles.
- Page metadata: browser tab title, search description, share preview tags.

Sketch or screenshot:

<!-- screenshots to follow on the PR -->

## How we'll know it works

Observable checks (tick these on the real desktop view, not implementation details):

- [ ] The map credit strip shows "Feedback · by kchaisor" on both basemaps and stays on one line at 1280 and 1440 wide.
- [ ] The Export panel ends with the same line; Feedback opens an email to feedback@kchaisor.com, "by kchaisor" opens kelvinchai.com in a new tab.
- [ ] The analytics script loads once, only on citycut.kelvinchai.com, the old citycut.kchaisor.com and citycut-kchai.vercel.app in a production build (never in tests, local dev or previews); each export/import is counted by format only.
- [ ] Every download goes through one tracked function (a test fails if a new one bypasses it).
- [ ] The Pages redirect forwards kchaisor.github.io/citycut/ to citycut.kelvinchai.com unless the repo variable CITYCUT_PAGES_REDIRECT is 0 (changed 17 Dec 2026: on by default).

## Out of scope

- Auth, payments, new analysis, new npm dependencies.
- Attaching citycut.kelvinchai.com in Vercel and adding public/og.png (both happen after merge).

## Estimated runs

- 1
