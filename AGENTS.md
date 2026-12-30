# CityCut — notes for coding agents

CityCut cuts a square out of a city and exports a 3D model and a 2D site plan. Behaviour: README.md. Tokens: THEME.md. UI rules: DESIGN-SYSTEM.md. Specs: docs/specs/.

## Checks

Run on every PR: `npm run typecheck`, `npm test`, `npm run build`, `npm run lint`. For UI changes also `npm run verify:ui` (desktop 1440x900). A visual change needs one desktop screenshot; docs-only PRs need none.

Before a bigger change (new data source, multi-file feature), run pstack blast-radius.

## House rules (no check catches these)

- On a failed external endpoint, abort or fall back. Never invent data.
- Keep the attribution when you add a data source.
- CityCut is personal and non-commercial only, so non-commercial height and terrain datasets are allowed (keep attribution).
- Every study (plan shadows, ground sun hours, viewshed, wind, sky angle, wall sun) must use the shared stepped building-parts helper (`src/lib/buildingParts.ts`), never full-footprint `building.height`.
- No code comments beyond an external data, API or browser quirk; `src/lib/commentBudget.test.ts` stops growth.
- UI values come from tokens only; `src/lib/designRules.test.ts` and `src/lib/colours.test.ts` enforce it.
- Desktop first. Phones (640 px wide or less) get their own layout in `src/phone.css`; keep phone rules there. Laser cutting and physical model export are out of scope.
- Never merge without Kelvin's explicit go.
- Never print, log or commit secrets or tokens.
- One agent per branch at a time: do not commit, push or switch branches in a checkout another agent is using.

## Working rules

Approved by Kelvin on 15 Nov 2026 to cut usage.

1. One draft per feature. No alternative versions unless Kelvin asks.
2. At most 2–3 polish rounds, then send Kelvin one screenshot and stop for his call (good enough, or named fixes).
3. Anything bigger than a small fix: send Kelvin a one-line plan plus an estimated number of runs, and wait for his yes.
4. One desktop-size visual check per draft. Multi-width checks only right before merge. No checker-then-recode loops.

5. Before starting any new draft, check which screens and features it will touch against every open draft. If nothing overlaps, go ahead. If something overlaps, stop and send Kelvin one plain-English line naming the clashing screen or feature and the draft (e.g. "This touches the same sun panel as #231. Finish #231 first, or go anyway?"), suggest which to do first, and wait for his call. Use no file names.

6. All UI work follows DESIGN-SYSTEM.md: tokens only, and list deviations in the PR body under "Design-system deviations:".
7. Spec before code: every new feature starts with a short spec from docs/specs/TEMPLATE.md; stop and get Kelvin's OK on the spec before writing any code.
