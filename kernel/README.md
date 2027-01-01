# Cabanon reader

From the repository root with Node 22.15+ and pnpm, run `pnpm install`. The workspace shares the app’s renderer and toolchain. This directory is a first boundary inside this checkout, still dependent on its sibling src, public and shared directories.

```sh
pnpm kernel check kernel/worlds/museum.html
pnpm kernel plan kernel/worlds/tour.html
pnpm kernel walk kernel/worlds/tour.html
pnpm kernel build kernel/worlds/tour.html ../river
pnpm --dir kernel test
```

Open the loopback address printed by walk (PORT defaults to 4173). Save a change to the HTML in your editor. The page checks for updates every 800 ms and keeps the last good world during an invalid edit. Reload for replaced media. Set PORT differently to walk two worlds at once. Serve the new output directory over HTTP on any static host. No API or Node process is needed there. Local media copies keep their paths under document/. The source travels as world.txt to keep it inert. Only publish documents and media intended for that host’s audience. HTTPS media hosts must allow cross-origin reads.

WASD moves, Shift runs, Q toggles mouse capture, E opens or uses, I inspects and copies, M opens the map, V controls volume and F toggles full screen. Escape closes a panel. Try #lake or #bank after the walk address. Browser choices are private to the address. Clear reading data resets them. There is no edit mode.

See [FORMAT.md](FORMAT.md) to write a document. Only `pnpm kernel check --fix path.html` inserts missing centres. The pure entry points are parse and fix in parse.mjs, geometry in plan.mjs, write and convert in write.mjs. parse returns the model or an array with the first diagnostic. Use convert on local snapshots with public media, supplying a URL resolver for stored ids. The checked-in examples use symlinks to the existing public assets, including [museum credits](worlds/media/credits.md). Regenerate both conversions with `pnpm exec tsx kernel/examples.mjs`. Library selects the typical exhibit for each kind and links its one door directly to the second landing.

To replay the museum, run walk on museum.html and use the repository README’s museum commands with `node kernel/play.mjs` in place of `pnpm play` for the three read-only routes. Set PLAYWRIGHT_MODULE to the path to Playwright as in the repository README. Use `GAME_URL=http://127.0.0.1:4173 node scripts/draw-calls.mjs --demo --budget` for the same cost check. The scene adapter in bundle.mjs checks the emitted module list and service URLs on every build. Its source substitutions deliberately fail if the hosted implementation changes. Move these boundaries to explicit renderer parameters when extracting the scene.

Run `node kernel/walk-check.mjs` from the root with PLAYWRIGHT_MODULE set for a browser regression check. It edits a disposable copy of the tour, opens Library and writes local evidence under shots/. The test uses two temporary loopback ports and closes them on completion.
