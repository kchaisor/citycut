# Feature: Live sun and shadows in the Auto search playback

## What it does

While Auto's search plays, each layout it tries shows why it scores the way it does. The open ground of the lot glows by its winter sun hours, and the blocks cast their 21 June shadows, which sweep from 9 am to 3 pm as the search runs. When the search settles on the winner, the glow and shadows stay for a moment and then fade out.

## What it looks like

Screen this touches: the 3D view during the search playback, plus the status pill.

- Sun glow: a grid of small ground tiles over the lot's open space, about 3 m apart. Each is coloured by its hours of direct sun on 21 June, using the existing Direct Sun Hours colour scale (blue for 0 h up to yellow at the top). The colours blend from one try to the next with the blocks.
- Shadows: the shadow of each try's blocks drawn flat on the ground in soft dark grey. The sun moves through the day across the run, so shadows swing east to west while the blocks shift.
- Pill: "Testing 4 of 51 · split, rising to the south · sun 62%". The sun figure counts up and down with the glow.
- The numbers are the ones Auto already calculates for each try. Nothing is invented for the show.

## How we'll know it works

- [ ] During the playback the lot shows coloured sun tiles that change with each try, and the colours match the sun % in the pill.
- [ ] Block shadows show on the ground and swing from morning to afternoon over the run.
- [ ] On the winner, the glow and shadows hold for about a second and then fade, leaving the normal view.
- [ ] Esc or a click still stops it at once, and "Show the search" off still skips it.
- [ ] No slowdown: the view stays smooth while it plays, and planning a lot takes no longer than today.

## Out of scope

- Shadows from neighbouring buildings during the playback. Their effect is in the score, but only the blocks' shadows are drawn.
- Floor-by-floor build-up, ghost tries and camera moves (the other three ideas).

## Estimated runs

- About 2.

## Status

Built on 26 Dec 2026 on PR 335. Each sampled try keeps its sun hours on a 3 m grid, which are the same numbers that feed its score.
