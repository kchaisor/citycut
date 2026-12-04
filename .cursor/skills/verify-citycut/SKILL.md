---
name: verify-citycut
description: Run the CityCut desktop UI check before reporting or asking to merge a change.
---
# Verify CityCut

Use before reporting or asking to merge any UI, layout, typography, 3D scene or transition change.

```bash
npm run verify:ui
```

It starts its own Vite server and headless Chrome at 1440x900, writes screenshots under `/workspace/`, and exits non-zero on failure. The invariants it asserts are in `scripts/verify-citycut.mjs`.

Doctor: `/usr/bin/google-chrome` must exist, and `npm run typecheck` and `npm test` must pass first.
