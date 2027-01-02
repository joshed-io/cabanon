# Cabanon reader

From the repository root with Node 22.15+ and pnpm, run `pnpm install`. The workspace shares the toolchain and public media. The scene and catalogue live here.

```sh
pnpm kernel check kernel/worlds/museum.html
pnpm kernel plan kernel/worlds/tour.html
pnpm kernel walk kernel/worlds/tour.html
pnpm kernel build kernel/worlds/tour.html ../river
pnpm --dir kernel test
```

Open the loopback address printed by walk (PORT defaults to 4173). Save a change to the HTML in your editor. The page checks for updates every 800 ms and keeps the last good world during an invalid edit. Reload for replaced media. Set PORT differently to walk two worlds at once. Serve the new output directory over HTTP on any static host. No API or Node process is needed there. Local media copies keep their paths under document/. The source travels as world.txt to keep it inert. Only publish documents and media intended for that host’s audience. HTTPS media hosts must allow cross-origin reads.

WASD moves, Shift runs, Q toggles mouse capture, E opens or uses, I inspects and copies, M opens the map, V controls volume and F toggles full screen. Escape closes a panel. Try #lake or #bank after the walk address. Browser choices are private to the address. Clear reading data resets them. There is no edit mode.

See [FORMAT.md](FORMAT.md) to write a document. Only `pnpm kernel check --fix path.html` inserts missing centres. The pure entry points are parse and fix in parse.mjs, geometry in plan.mjs, write and convert in write.mjs. parse returns the model or an array of diagnostics in document order. Use convert on local snapshots with public media, supplying a URL resolver for stored ids. The checked-in examples use symlinks to the existing public assets, including [museum credits](worlds/media/credits.md). Regenerate both conversions with `pnpm exec tsx scripts/kernel-examples.mjs`. Library selects the typical exhibit for each kind and links its one door directly to the second landing.

To replay the museum, run walk on museum.html and use the repository README’s museum commands with `node kernel/play.mjs` in place of `pnpm play` for the three read-only routes. Set PLAYWRIGHT_MODULE to the path to Playwright as in the repository README. Use `GAME_URL=http://127.0.0.1:4173 node scripts/draw-calls.mjs --demo --budget` for the same cost check. The boundary check in bundle.mjs checks the emitted module list and service URLs on every build.

Run `node kernel/walk-check.mjs` from the root with PLAYWRIGHT_MODULE set for a browser regression check. It edits a disposable copy of the tour, opens Library and writes local evidence under shots/. The test uses two temporary loopback ports and closes them on completion.

## Walking the free plan

From the repository root, with PLAYWRIGHT_MODULE set, these walks start and stop their own loopback server.

```sh
node kernel/play.mjs tour
node kernel/stress.mjs > /tmp/arcade.html
node kernel/play.mjs stress-plan /tmp/arcade.html
pnpm exec tsc -p kernel
```

The tour starts at the river path via M. Walk east into the winter garden, back to the wide opening, north through it, east through both galleries and south to the bridge. The replay compares four views with culling on and off, checks map and fragment arrivals, and walks upstairs and back. The stress walk samples twelve directions from twelve spots among 39 bays opening directly onto one long hall. Both count WebGL calls in Retro and check the peak against 100. In the console, use `__wc.plan()`, `__wc.portals()`, `__wc.cull(false)` and `__wc.cullStats()`. Depth counts zones on a traversal path including the current room and any visible yard. Intervals narrow horizontally through both ends of a cut. The frustum tests its height. An active path cannot revisit a room.

The checker and scene both use plan.mjs. Its automatic layout is confined to shared/plan.mjs. Document metres become two-metre cells at the parser boundary for rectangles and cut spans. Piece centres and the scene's directed portals stay in metres. Only the snapshot conversion understands the museum’s former hall coordinates. The reader and its checks own the scene under src/ and shared/ here. Public media, the snapshot conversion script, the parent play harness and toolchain still live in the parent checkout.

## Public collection

[Publish a world](../worlds/README.md) describes the separate static site. From the root, run `node worlds/build.mjs` then `pnpm exec wrangler dev --local -c worlds/wrangler.jsonc`. Open the index, choose A walk by the river, press M and close the map, then visit `/tour/#lake` and press I. Keep that tab visible while changing the welcome sign in kernel/worlds/tour.html and rebuilding. Visit `/tour/#welcome` and press E to read the change. Restore the sign afterwards.

The collection uses explicit internal rewrites for directory indexes so Workers serves world.html at its literal URL with a script-blocking policy. Shared code and sounds live under /_reader/. Documents and referenced local media stay together. Visible walks revalidate with the last successful ETag every five seconds. Local walk and standalone build keep their own relative assets and inert document copies.
