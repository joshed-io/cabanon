# Cabanon

A first-person place to think, read and write. Walk into a room, tick a task on a board or write in a book. An agent can furnish the same world through [MCP](docs/mcp.md). Both use the same operations and database.

## Run on Node and SQLite

From a fresh checkout, use Node 22.13+ in the 22 series and pnpm 12.26.0 (the version pinned in package.json). If needed, install pnpm with `npm install -g pnpm@12.26.0`. In the repository root run

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Open `http://127.0.0.1:8787`. Try the Impressionism museum at `/?demo` or the Kind library at `/?library` without signing in. Create an account to keep your own hall, study, yard and welcome sign. SQLite creates and migrates `.data/game.db` on startup. Stop with Ctrl+C. Restart with `pnpm start` from the same checkout. Keep the entire data directory private and backed up while the server is stopped. Set `DATA_DIR` to an absolute path for persistent storage across releases.

`HOST` and `PORT` override the listen address. Keep the default loopback binding for local use. For remote use terminate HTTPS at a reverse proxy, preserve the original Host and set `SECURE_COOKIES=1`. Signups are open. Restrict access at the proxy for a private installation. Protect outbound networking too if enabling webhooks in a private network.

## Run on Cloudflare Workers and D1

Use the same checkout and dependencies. Choose a unique Worker name in `wrangler.jsonc`. Keep the bindings `DB` and `FILES`. Create a private R2 bucket for this installation and set its bucket_name in wrangler.jsonc. Node stores uploads beside SQLite under files/. Back up both together. A five-minute job removes objects after cascading deletes and retries interrupted uploads’ cleanup. It also moves legacy pictures in batches of four, clearing each database blob only after byte-for-byte read-back. The original URLs work throughout. For a new installation sign in to your own Cloudflare account and create an empty database once.

```sh
pnpm exec wrangler login
pnpm exec wrangler d1 create cabanon
```

Check the single DB entry under `d1_databases`. Set `database_name` to the name you created and add `database_id` with the returned UUID if Wrangler didn't fill it in. Keep `migrations_dir` set to `migrations`. Keep these changes local. Back up existing installations before upgrading. Never point migrations at an unrelated database.

```sh
pnpm build
pnpm test
pnpm exec wrangler d1 migrations apply DB --remote
pnpm exec wrangler deploy
```

Open the HTTPS address Wrangler prints and create an account. For subsequent releases repeat the build, tests, migration and deploy. For local D1 testing, use `--local` in place of `--remote` and run `pnpm preview:cloudflare` instead of deploying.

For automatic deployment from a fork, create the database first, set the Actions variable `D1_NAME` to its exact name and set the Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` for Workers deployment and D1 access. The workflow looks up that database in your account, fills its id in the runner, applies migrations and deploys on main. The fallback name is for the original installation only. Without the token, pushes just run checks.

## Connect an agent

Open **Tokens** for the intended world. Issue a named token per client and save it once in the client's secret store. Under **Connect a client**, use the displayed Streamable HTTP address ending in `/mcp` and the connection snippet. Loopback works only for clients on the same host. Give the agent [SKILL.md](skills/cabanon/SKILL.md) and ask it to read the guide and describe your study before writing. Revoke unused tokens. For a repeatable SDK check see [MCP](docs/mcp.md).

For pictures up to 25,000,000 bytes, `start_upload` returns a private, single-use address. The agent can PUT the image within 15 minutes while the world token stays in the MCP client. Exclude picture paths from proxy logs. Reads still require a world token or owner session.

Optional **Settings → Doorbell** sends signed hints about player edits to your own HTTPS receiver. Saving an existing receiver replaces its signing key immediately. Update the receiver with the new key. Read [verification and delivery](docs/mcp.md#doorbell) before enabling it.

## Controls

The bottom bar keeps movement and Q in place. Gold keys follow the centre square. E shows the current action, including Play or Pause for a film and the destination for a linked door. While carrying, the strip above the keys explains blocked spots.

| | |
| --- | --- |
| `W` `A` `S` `D`, arrows | Move. Left and right arrows turn. `Shift` runs. |
| Mouse | Look, after clicking the view or pressing `Q`. `Q` or `Esc` frees the mouse; `Q` again takes it back, where the browser allows it (otherwise click the view). |
| `E`, `Enter`, click | Use what the centre square is on: it must be on the thing itself (or within 5 cm of it), with nothing in front, and within 3.6 m measured along the floor for wall pieces and from the eye for other pieces. `E` again closes it. Tab moves into its text field, where letters are text. |
| `P` | Edit the targeted piece, including door pairing. E or click travels through it, even while carrying. |
| `F` | Full screen on and off (or the Full screen button at the top). `Esc` also leaves it. |
| `M` | The map. Choose any floor’s landing or room by button, or click the current floor plan. Choose a flagged piece below the plan to stand in front of it. |
| `B` | Browse the catalogue by content shape and pick something to carry. |
| `G` | Lift the piece under the gold square. Press G again to set it down. The 10 cm grid slides up to 30 cm to clear an edge. A red footprint means the spot is blocked. |
| `+` / `−`, `R` | Hold to resize from 25% to 600% by 10 percentage points or turn a floor piece clockwise by 90°. |
| `Esc` | Cancel a carry or close the open panel. When the mouse is free, hands empty and full screen off, save your place and leave. |

Choose **Edit** beside Close, or press **P** while facing a piece or reading its panel outside a field. Change the title on any piece, text and link on words, each photo’s caption and Markdown description, video playback and caption, or the door at the other end. Save with the button or Ctrl or Command + Enter. Save stays in Edit and keeps the caret in the field when you save with the keyboard. Back or Escape returns to the reading and keeps drafts until close. Cancel discards unsaved fields. Frame and sign finishes and **Show as** save immediately. Delete names the whole piece and asks first. Line breaks, headings, bold, italics and lists carry through to written faces. Signs grow where there is room. Read the full text with E. Looks keep the content and must fit the current surface. You can walk or use the map while carrying. The original stays in place until you drop it. The whole hall takes pieces, including the passage and far wall. Leave doorways clear. A red preview explains the refusal and shows Esc to cancel. The yard plot still has fixed boundaries.

Inside a dialog, Tab cycles through its controls. Use Space to tick, Enter to choose and Ctrl or ⌘ with Enter to submit text. In the catalogue, type to filter, press Down to reach the pieces, then use the arrows and Enter to take one. Close with the button, a click outside, Escape or the same letter (E, M or B) outside a field. In full screen, use the letter or button to stay full screen if your browser reserves Escape.

Smooth is the default picture. For a lighter walk use Retro. A panel frees the mouse. Closing it returns to walking. The game saves your location on leaving and periodically while moving.

## Development

Run `pnpm dev` for the development server. Never commit local data.
Read [pages and dialogs](docs/ui.md) for shared controls and keyboard behavior. With the built server running, check focus and pointer return with `node scripts/dialog-check.mjs`.
- The account pages in src/App.tsx load src/Walk.tsx and three.js only on entry. The scene uses React Three Fiber, generated textures, baked boxes and doorway visibility. Read [the world format](docs/world-format.md) and [adding a kind](docs/adding-a-widget.md).
- Node and the Worker share server/api.mjs and server/world. SQLite and D1 use the same numbered migrations. Migration 0005 drops the retired games, saved state and memory tables. Existing accounts keep their original password derivation and independent worlds.
- Run `pnpm build` and `pnpm test`. With Playwright and Chromium available, run `node scripts/reload-check.mjs` after building. It starts an isolated server, checks sign-up and token issuance, edits a running world over MCP, reads back a tick and verifies the player's position and resume. It also checks player building actions through MCP. Set PLAYWRIGHT_MODULE to the path of Playwright's index.mjs if installed separately.
- With the built server running, `node scripts/draw-calls.mjs --budget` checks both floors of `?stressFloors` (30 rooms and 300 things below, 10 rooms and 100 things above, or use `--single` for the original `?stress`) at spawn, eight hall stops, outside and in every room. Add `--carry` to take a piece through every stop. It also checks that the fog and background looking down the hall at spawn stay dark, even within the daylight transition by the front door. It samples both sides of the sill and the middle of the doorway facing in and out to catch sudden fog changes. Limits are 100 draw calls and 800 objects walked per frame.
- The ship workflow checks pushes. On main it applies migrations and deploys the cabanon Worker with the existing D1 binding. Its separate budget job measures the stress world.
- [kernel/](kernel/README.md) is a separate read-only reader: a world written as one HTML document ([the format](kernel/FORMAT.md)), a checker and a walk with no account, database or API. It borrows this scene at build time and changes nothing in the hosted app. The ship workflow's kernel job runs its tests and browser walk without holding a deploy back. When it goes red after a change to src/world/schema.ts, src/game/audio.ts or src/game/Overlay.tsx, update the matching substitution in kernel/bundle.mjs.

## Playtest a change locally

Install Playwright and its Chromium browser, or set PLAYWRIGHT_MODULE to an existing Playwright index.mjs. Run `pnpm build` after edits. Each playtest launches the built game on a private loopback port with fresh SQLite storage. It closes the browser and removes the database on completion. No external account or key is needed.

```sh
pnpm play
pnpm play demo q face:welcome e shot e
pnpm play saved q m click:Study b type:note ArrowDown Enter g events approach:w e shot
pnpm play library -
```

The first checks movement, turning and pointer release and return around the map. The second stages a view and uses E to interact. The third signs up, issues an in-memory token, enters the study via the map, places a note, reads the latest events over MCP, walks up to it and presses E. The last accepts one command per line until `quit` or EOF. Keep this session open to inspect a frame and choose the next action. Use `demo`, `library`, `stress` or `saved`.

- Press a Playwright key like `q`, `b`, `Escape` or `Control+Enter`. Use `type:hello` in a field or `click:Study` for an exact button name.
- `walk:w:1` holds W until displacement reaches at least one metre. `turn:ArrowLeft:0.5` uses radians. `approach:w` holds W until something comes into reach under the crosshair. These use real keyboard input and fail after eight seconds if blocked. Expect overshoot on slow machines.
- `list` prints room and widget IDs. `goto:salon` and `face:welcome` reposition the player directly. Use these for setup, never as evidence a route is walkable.
- `stand:x:z:yaw:pitch` sets up an exact test view in world metres and radians. In saved mode, `places` prints stored placements after checking every id reached the scene, `extend` adds a seven-cell room over MCP and `refuse` simulates a conflict on the next player create. Try `pnpm play saved q door:study b type:note ArrowDown Enter shot stand:26:24:0:0 g places extend reload places shot`.
- `width:400` changes the viewport width in CSS pixels. Each step prints the visible key labels. Check the caps in order with `pnpm play demo keys:WASD,Shift,Q,Esc q see:up keys:WASD,Shift,Q,E,G,P width:1280 shot width:400 shot m keys:`. An empty `keys:` checks that the bar is hidden.
- In saved mode, `pnpm play saved q notice:short shot notice:room shot notice:long shot notice:near shot notice:edge shot` writes to one local Study sign over MCP. The first three keep the same viewpoint. The last two test a nearby clock and a wall edge. Each waits for the text, position and footprint via `window.__wc.writing(id)`. Open with E, then use `edit fill:Text:Welcome Enter type:everyone Control+Enter shot Escape Escape shot`.
- `shot` saves a PNG under ignored `shots/`. `reload` refreshes the page. `events` reads recent edits in saved mode. In saved mode, `leave` presses Escape and waits for the menu, and `resume` re-enters the world in Retro. Use `edit` in a piece dialog or `p` from the room. The state includes `editing` and the save result. Use `fill:Title:Moonlight` or `"fill:Caption 1:Sunrise"` for a labelled field. In saved mode `editors` places a note, gallery, bench and door (ref `link`) in Study. Use `pair` with the full destination label and `inspect` to read the open piece over MCP. Each step reports the pose (x, z, yaw, pitch), target, crosshair, carry status and placement reason, pointer lock and panel state. Check these alongside the picture. Retro with fixed resolution is for functional checks. Judge Smooth on real hardware.
In saved mode, `painting` uploads a yellow sun on blue over MCP, hangs it in the study and faces it after the live update.

### Edit a piece

```sh
pnpm play demo see:Oly1 e edit shot click:oak click:black fill:Title:Moonlight click:Save shot Escape shot Escape shot p width:400 shot
pnpm play saved foyer editors see:note e edit fill:Title:Plan fill:Text:Tomorrow click:Save inspect events Escape Escape see:gallery p 'fill:Caption 1:Fruit' 'fill:Caption 2:Nuts' click:Save inspect events Escape Escape see:link p 'pair:Floor 1 · Hall · Shortcut' click:Save inspect events Escape Escape through see:door through
```

## Room finishes

Press V in a saved room or the Library and expand Room finishes. Choose a preset first, then adjust surfaces, colours, plates and light. Apply finishes updates the room. Close V to see it. Reset to preset clears the draft overrides, then Apply saves the reset. Library changes last for this visit in the current example set. The yard has no indoor finishes.

The original six looks remain. Salon combines wine-red fabric, herringbone and a laylight. Modern has pale paint and wide boards under glass. Library uses warm wainscot and coffers. The [world format](docs/world-format.md#room-finishes) lists the parts. The museum uses these same settings, from the ashlar halls to the reading room.

Choose **Plate** in the room it names. Walk into the hall and turn back to see the plate and matching sconce. Brass, painted board, enamel and card also dress the clock, desk frame, flashcards, photobook and Library labels. Picture captions stay brass. For a repeatable view, `plate:roomId:metres` faces a doorway on the current floor from the given horizontal distance.

```sh
pnpm play saved q plate:study:4 shot m click:Study v dress:ui shot Escape plate:study:1.5 shot reload plate:study:1.5 shot m click:Study dress:check dress:mcp plate:study:1.5 shot
pnpm play demo q shot plate:salon:4 shot plate:salon:1.5 shot see:up through plate:renoir:4 shot plate:renoir:1.5 shot see:to-pond through plate:lilies:4 shot plate:lilies:1.5 shot
pnpm play library q shot t shot t shot exhibit:clock:typical shot exhibit:frame shot exhibit:flashcards shot exhibit:photobook shot e shot
```

Replay the walks below after building. `oldroom` runs migration 0012 over a disposable legacy hall and compares its resolved style. `dress:ui` applies a scheme with V, `dress:check` verifies it, and `dress:mcp` replaces it through a world token. `surfaces` counts the cached indoor maps and base RGBA bytes before mipmaps. `pondbench` looks at the back panel from the left bench.

```sh
pnpm play saved shot oldroom shot m click:Study v dress:ui shot Escape shot reload m click:Study dress:check shot dress:mcp shot reload m click:Study shot
pnpm play library shot v dress:ui Escape shot
pnpm play demo shot door:salon walk:w:3 loaded:20 pitch:0.23 shot pitch:1.04 shot door:refused walk:w:3.5 loaded:28 shot door:opening walk:w:3.5 loaded:36 shot surfaces see:up through shot door:monet walk:w:3.5 loaded:6 shot door:renoir walk:w:3.5 loaded:13 shot door:degas walk:w:3.5 loaded:19 shot door:rivers walk:w:3.5 loaded:25 shot door:gaze walk:w:3.5 loaded:32 shot door:caillebotte walk:w:3.5 loaded:38 shot surfaces see:to-pond through loaded:3 shot pondbench shot door:lilies walk:w:3.5 shot door:series walk:w:3.5 loaded:10 shot door:after walk:w:3.5 loaded:15 shot door:reading walk:w:3.5 shot surfaces m "click:Light and after" shot
```

## Hall size

Stand in a saved hall or landing and press V. Choose **Hall width** (4–40 m), **Minimum length** (Automatic or 2–200 m, in 2 m steps), and **Wall height** (2.6–8 m). The current length includes any extra space needed for the rooms. Each floor remembers its settings. Move any pieces named in a refusal before trying again. Tokens use [update_room](docs/mcp.md#hall-size). The museum has 8 m wide halls with 4.6 m walls. The upstairs stress hall tests 40 × 200 m with 8 m walls.

In the open panel, `hallwidth` and `length` take cell counts. `hallcheck` checks both values, height and actual bounds. `narrow` places Edge on the far wall and checks the refusal to shrink onto it.

```sh
PLAY_SOFTWARE=1 pnpm play saved q v wall:4.6 Escape walk:w:1 v hallwidth:6 Escape walk:w:1 v length:18 Escape walk:w:1 reload q v hallcheck:6:18:4.6 shot narrow shot Escape upstairs m 'click:Floor 2' v hallwidth:3 length:14 wall:5 hallcheck:3:14:5 Escape walk:w:1 shot m click:Hall v hallcheck:6:18:4.6 Escape door:study walk:w:3.5 shot
pnpm play demo q shot m 'click:The painters' shot m 'click:Light and after' shot
```

## Wall height

In a saved world, press V and choose **Wall height**. The hall and its passage share a height. Each landing and ordinary room can have its own. Hover over a map destination to check it. Walls take pieces up to 2.6–8 m in steps of 0.1 m, with 3 m as the default. Move high pieces before lowering a ceiling. See [the world format](docs/world-format.md) for metres and cells.

`heights` adds low and tall rooms beside the Study and sets the hall to 2.6 m. Use `door:low` or `door:tall`, then `pitch:radians` to look up. `resize:7.8` edits the tall room via MCP and `wall:8` uses the open V panel. Both check that the player stayed put. After placing a sign at 7 m, `lower` checks the refusal and `high` aims back up at it from the same line. `upstairs:8` gives the new landing an 8 m wall. The two-floor stress walk includes an 8 m room upstairs.

```sh
pnpm play saved heights door:low shot walk:w:3.3 shot pitch:0.45 shot door:study shot walk:w:3.3 shot pitch:0.45 shot door:tall shot walk:w:3.3 shot pitch:0.65 shot resize:7.8 v wall:8 shot Escape stand:39:13:0:1.064 b type:sign ArrowDown Enter shot g places lower walk:s:2 shot walk:w:2 high e shot Escape g shot Escape goto:outside walk:s:4 pitch:0.47 shot upstairs:8 finddoor:hall through shot
pnpm play saved heights stand:29:24:3.142:0.14 shot stand:29:24:0:0.14 shot stand:39:24:0:0.14 shot v wall:8 Escape stand:29:24:3.142:0.35 shot walk:w:6 shot stand:29:33:0:0.15 shot
```

## Floors

Opening a new floor adds a pair of doors by the foyer entrances. In an existing world, use B → Door and G to place one on each wall you want to connect. Aim at one, press P, choose the other by floor and room and Save. Deleting one leaves its partner shut.

Walk straight at a linked door with empty hands to travel. After arriving, step away from it before walking back through. E or click works immediately, including with a piece in hand. Press P for Edit (or E → Edit on a shut door). Choose Auto to follow the room, or pick walnut, painted, glazed, double or steel. Painted offers five colours. All save immediately. Compare the five beside each other on the Library entrance wall.

The play step `walkin` holds W through the fade, releases it and checks for a single crossing. The play step `through` presses E and waits for the step and fade. `through:click` clicks with the pointer captured. In saved mode `foyer` adds a door and card in the hall and `finddoor:study` faces the first door in Study.

```sh
pnpm play saved q upstairs stand:17:24:0:0 approach:w shot through shot stand:3:15:0:0 shot through:click shot stand:20:23:0:0 e shot Escape g stand:17:23:0:0 through g events reload shot
pnpm play saved q foyer see:card e shot Escape g Escape m click:Study b type:door ArrowDown Enter g events finddoor:study p shot "pair:Floor 1 · Hall · Shortcut" click:Save Escape Escape shot through see:door through finddoor:study p "click:Delete this door…" "click:Confirm delete this door" see:door e shot
pnpm play demo see:up shot walkin shot walk:w:0.4 turn:ArrowLeft:2.95 walkin shot
pnpm play library see:leaf-walnut shot see:leaf-painted shot see:leaf-glazed shot see:leaf-double shot see:leaf-steel shot
pnpm play saved q foyer see:door e edit click:painted click:Clay shot Escape Escape reload finish:door:painted see:door shot
pnpm play library q exhibit:door:empty shot exhibit:door:typical shot through exhibit:door:full shot through:click
```

Press M to travel between floors, including with a piece in hand. The yard is on Floor 1. Only the current floor is drawn. Resume remembers the floor and spot. See [Floors in MCP](docs/mcp.md#floors) to add a landing.

The saved playtest step `upstairs` creates Loft over MCP and sets its landing sound. The printed state includes `floor`. This walk uses the map, hangs a note on the landing, opens it, reloads upstairs and moves the note downstairs. The demo walk crosses the front door both ways.
To climb in the museum use `pnpm play demo see:up through door:monet walk:w:3.5 loaded:6 shot see:monet-life e shot`. The painters’ lives and sources are on the entrance wall.

```sh
pnpm play saved q upstairs m shot "click:Floor 2" listen:harp shot m click:Loft listen:bells shot m "click:Floor 2" b type:note ArrowDown Enter g events stand:15:16:-1.571:0 approach:w e shot Escape reload shot q g m click:Study g events shot m click:Hall shot
pnpm play demo q shot door:salon walk:w:3 shot door:yard walk:w:4 shot walk:s:5 shot
```

## Photo cards

[Card](docs/world-format.md#photo-cards) hangs a title over a picture. Open with E for the photo, Markdown and link. In local saved play, `cards` hangs two cards, a sign and a painting via MCP. One JPEG goes through the upload endpoint. Playwright serves the other at a simulated public HTTPS address. `see:upload`, `see:url`, `see:sign` and `see:art` face these fixtures. `editcard` checks focus and saves text and link on the open card, then verifies all three fields through MCP.

```sh
pnpm play library q exhibit:card:empty shot exhibit:card:typical shot e shot Escape exhibit:card:full shot
pnpm play saved q cards door:study walk:w:2 shot approach:w shot e shot editcard shot Escape see:url shot e editcard Escape see:sign shot e shot Escape see:art shot e Escape
```

Library photos (CC0) from Wikimedia Commons — [Pancakes with Berries by Herson Rodriguez](https://commons.wikimedia.org/wiki/File:Pancakes_with_Berries_%28Unsplash%29.jpg) and [Honey on pancakes with walnuts by Mae Mu](https://commons.wikimedia.org/wiki/File:Foodiesfeed.com_pouring-honey-on-pancakes-with-walnuts.jpg).

## Sound

Click or press a key inside the walk to start ambience. Open Sound with V. Music changes the current room, hall or yard for everyone in a saved world, or just this visit in a sample. The defaults are keys in rooms, piano in the hall and birds in the yard. Choose a [built-in loop](public/sounds/README.md) or none for silence. Volume and mute are personal. They follow a signed-in account across worlds. Sample walks keep them for that visit. Lifting a piece (including taking one from the catalogue) and successfully setting it down play different short sounds. Both load on entry and follow volume and mute. Panels soften only the ambience, and a hidden tab suspends it. Each door crossfades over 1.5 seconds. The mixer retains recently heard loops for twelve seconds and prefetches up to two adjacent tracks. See [the CC0 recordings](public/sounds/README.md) and [MP3 upload contract](docs/mcp.md).

The playtest prints the number of decoded effects, their gain, the last effect and counts for each, the audio context, selected sound, master gain and each track's start, elapsed time and gain. `door` sets up at a doorway on the hall side. Walk through with keys. `listen` waits for an audible track and the previous one to fade out. Add `:resume` to check the start time stayed the same. Use `resolved:keys` to check the mixer, one MP3 request since launch and the visible selector when open. Use `prefetch` after the first listen to check at most three built-in loops loaded. In saved mode `music:roomId:name` sets a track over MCP. `bad-music:rain` checks the refusal and choices. With Sound open, `choose-music:name` selects a track and checks the player event and stored value in saved mode. In saved mode `mp3` uploads a short extract over MCP and assigns it to the study. `volume` sets the open slider and `master` checks the resulting gain.

```sh
pnpm play saved q listen:piano prefetch v resolved:piano shot Escape music:study:keys music:hall:room listen:keys door:study walk:w:3.5 listen:keys:resume v resolved:keys shot choose-music:birds listen:birds shot Escape bad-music:rain
pnpm play saved q listen:piano prefetch music:study:harp door:study walk:w:3.5 listen:harp v shot choose-music:bells listen:bells shot Escape door:yard listen:piano bad-music:rain music:hall:strings listen:strings music:yard:flute door:yard walk:w:4 listen:flute
pnpm play demo q listen:piano door:salon walk:w:3 listen:keys walk:s:3.5 listen:piano:resume door:yard walk:w:4 listen:birds shot
pnpm play saved q mp3 door:study walk:w:3.5 listen:upload painting shot v volume:37 click:Mute master:0 shot Escape reload q v click:Unmute Escape master:0.37
```

## Compare materials

Open `/?library`, press M, choose **bench**, then press L or click **Real materials**. L toggles the comparison during this Library visit. Refresh for the painted default. Other rooms and saved worlds keep their usual look.

Replay with `pnpm play library q m click:bench shot l materials shot l shot m click:table shot`. The `materials` step waits for the model, maps and light. The printed `showroom` field reports off, loading, ready or failed. With the built server running, `node scripts/draw-calls.mjs --showroom --budget` checks twelve directions at the showroom entrance and centre. See [assets and costs](docs/assets.md) and [CC0 credits](src/game/showroom/CREDITS.md).

## Lists, boards and books

Use **list** for plain lines and **board** for a mix of notices and tasks. A task has an explicit `done` value. Open a **book** to read in order and leave a message. Add page appends the text, with no title or date required.

Open `/?library` at the entrance of one 18 × 16 m showroom. Walk the centre aisle, or press **M** and choose a kind under **Go to an exhibit**. **T** cycles Typical → Full → Empty in place. Each set keeps its edits until refresh. The three videos, six frame finishes and linked doors stay available throughout. The shut and upward doors are beside the entrance. Go upstairs for the return door.

`pnpm play library q shot t shot t shot` compares the entrance views. Use `exhibit:bench` to jump in the current state or `exhibit:list:full` to select one. The state suffix also selects missing, loop or film for video and shut, up or down for doors. Run `node scripts/draw-calls.mjs --library --budget` with the server running for all three states at the entrance and centre.

Run `node scripts/library-check.mjs` to check contrast and painted titles. In saved mode `tasks` creates a board and `tick` checks the first box and verifies it over MCP. `sign:repeat` and `sign:apart` hang a sign whose words do or do not begin with its title.

```sh
pnpm play library q m click:list shot exhibit:list:full shot exhibit:slate:empty shot exhibit:board:typical shot
pnpm play saved q m click:Study tasks e tick Escape
pnpm play saved q m click:Study sign:repeat shot sign:apart shot
```

## Guestbook and study

Choose Sign or Note in B. E → Edit saves the finish and text size immediately. The Library has label, paper, framed, lettering, banner, chalk and neon. Only neon scales its type with the piece. On signs, notes, slates and cards, choose small, medium or large. Plus and minus change the amount of room for writing. E reads the whole piece. See [the MCP examples](docs/mcp.md#signs-and-study).

`notice:short` also registers `notice` for `see` and `finish`. The latter also compares the displayed text size with the saved value. Use `view:id:metres` to face a piece beyond opening range. Keep `see` for targeting. Compare the type before and after holding plus, then edit and reload.

```sh
pnpm play saved q notice:short see:notice:2 shot g resize:5 g see:notice:2 shot p shot click:small click:framed shot Escape reload see:notice:1.2 shot finish:notice:framed e shot
pnpm play demo shot view:welcome:6 shot see:welcome:3 shot see:welcome:1.2 shot view:visit:6 shot see:visit:3 shot see:visit:1.2 shot
```

In saved play, `migrate` replays migration 0013 on all 17 retired kinds beside a sign, board and older book. In B, `catalogue` checks the count and two retired searches. `places:book` selects the last matching piece as `placed` for `see`. In an open book, `signbook:text` checks one appended page and one player event. E opens a deck, Space turns the card and the arrows change cards. `revise` turns every card and `card-keys` checks keyboard control. Use `set` and `verify` to check a timer duration.

```sh
pnpm play saved migrate q m click:Study see:book:0.86 shot e inspect shot Escape see:board e tick Escape see:sign e
pnpm play saved q m click:Study pitch:-0.8 b catalogue type:pages Enter g places:book see:placed:0.86 e signbook:Welcome signbook:Merci events Escape reload see:guest:0.86 shot e inspect shot
pnpm play saved q m click:Study piece:flashcards e card-keys revise Escape piece:timer e set:12 verify:minutes:12
pnpm play demo q see:history:3 shot e shot
pnpm play library q shot t shot t shot exhibit:book:typical shot
pnpm play library q shot m click:sign shot see:sign-banner shot see:sign-chalk shot see:sign-neon shot exhibit:slate shot b type:poster shot
```

## Looking at photos

Open a painting, gallery, desk frame, photobook or illustrated text with **E**. Click a photo to enlarge it, or use **Maximize (Z)** for the first picture. Left and Right cycle through fitted pictures. If the original is larger than the viewing area, click the magnifying cursor to inspect it at one image pixel per screen pixel. Scroll, drag, swipe or use arrows to pan. Click again to fit. Move the mouse or press Tab for the × in the top right. Touch users always see it. **Esc** returns to the panel, then **Esc** again returns to the room. **F** while walking still toggles browser full screen.

Use **Edit** for a caption (500 characters) and an optional Markdown description (960) per image. Keep the whole piece under 48 KiB. At 800 CSS pixels and up, a single described picture or illustrated text opens beside its reading. On narrower screens the words follow the image. Albums keep their grid. The wall keeps its one-line label.

In local play, `studies:large` checks the player and MCP upload paths with a 6000 × 3000 print padded to 25,000,000 bytes, including readback and rejection one byte over. Run `pnpm play saved q studies:large see:print loaded:2 shot e shot z shot detail shot pan shot detail Escape Escape`.

`studies` stages a 4000 × 3000 one-pixel stripe print and a small plain painting. `detail` clicks near the visible top left, `pan` scrolls in two directions and `describe` saves the first Description in Edit and checks it over MCP. The state shows cursor, natural width, displayed device pixels and scroll offsets. `maximize` clicks the header button and waits for the image. `album` adds a saved gallery with three uploads. `width:400` sets a narrow window.

```sh
pnpm play demo q see:Oly1 e maximize shot Escape shot Escape shot see:The_F1 e z shot Escape Escape see:up through see:to-pond through see:Wat160 e maximize shot
pnpm play saved q studies see:print e shot z shot detail shot pan shot detail shot Escape shot Escape shot see:plain e shot z detail shot Escape Escape width:400 see:print e shot z shot detail shot pan shot detail shot Escape shot Escape shot see:plain e shot Escape width:900 see:print e edit shot describe reload q see:print e shot
pnpm play saved q album see:album e shot maximize shot ArrowRight shot ArrowLeft shot Escape Escape
pnpm play library q width:400 exhibit:frame:typical e shot maximize shot Escape Escape exhibit:card:typical e z shot
```

## Hanging photos

Wood has a dark walnut rail and a fine brass inner line. Gilt has an old gold ridge and a shadowed cove. Oak is bevelled with a dark inner edge. Soft black and warm white share a linen-coloured mount. None leaves just the dark board. The [mouldings](src/widgets/painting/moulding.ts) follow the same trim as placement, with vertex colours baked into the room.

In the Library look on the right wall next to the videos for six finishes on the same print. Use **E → Edit** for the swatches. With a painting, gallery or desk frame in hand, press **C** to cycle, **G** to place or **Esc** to cancel. The catalogue starts with wood and remembers the last chosen frame for this visit. See [measurements and MCP](docs/mcp.md#hanging-photos).

`frames:row:6` views the comparison from six metres. `frames:oak` faces one sample. In saved play, `finish:ref:look` verifies the saved finish over MCP.

```sh
pnpm play library q frames:row:6 shot frames:row:3.8 shot frames:wood shot frames:gilt shot frames:black shot frames:white shot frames:oak shot frames:none shot
pnpm play saved q photos door:study walk:w:2 see:square g c c c c c hang:3.8:1.5 shot g finish:square:none shot e edit shot click:gilt Escape Escape finish:square:gilt shot see:desk shot e edit click:black Escape Escape finish:desk:black see:desk shot see:label e edit click:neon Escape Escape finish:label:neon see:label shot b type:painting ArrowDown Enter shot Escape
```

[Painting and gallery](docs/world-format.md#hanging-photos) take their shape from the first picture. The preview shows the width and height in metres. Pictures, sounds and videos share 300 slots. A 60-photo room uses 60 of the 400 thing slots.

`photos` uploads three PNGs and stages a sign and desk frame in a disposable Study. `see:ref` faces one. `hang:x:y` and `ground:x:y` aim at the back wall or floor in study metres. With a piece in hand, `resize:n` sends n repeated plus presses (negative for minus); with empty hands it is the room-height step above. `swap` replaces the portrait and waits for the narrower fit. In stressGallery, `loaded` waits for all 60 faces. Replay with

```sh
pnpm play saved q photos door:study walk:w:2 goto:study shot see:wide g shot hang:6.5:1.5 resize:10 shot g see:portrait g shot Escape e shot Escape see:square g shot hang:3:1.5 shot hang:3.9:1.5 shot g places swap shot see:square g resize:-7 hang:3:1.8 shot g places see:label g hang:2.1:1.5 shot g see:desk g ground:0.4:4 shot g places
pnpm play stressGallery q goto:salon loaded shot
node scripts/draw-calls.mjs --gallery --budget
```

With a built server running, the last command measures `?stressGallery`, one 6 × 4 cell room with 60 distinct generated studies. It estimates unique scene canvas texture memory as RGBA8 plus mipmaps after all 60 load. It excludes CPU copies and driver overhead.

## Impressionism museum

Open [Looking at light](https://cabanon.joshed.workers.dev/?demo) without signing in. Old `?gallery` links open the same museum. The rooms move forward in time as you climb. E opens a work or uses a door. M jumps to any room. Changes last until reload.

- **The break** starts in a six-metre Salon. Compare the dense old gold wall with the row in Boulevard des Capucines. Visit the refused works and the garden.
- **The painters** has six rooms. Look back at each entrance for the portrait, biography and source. Monet and Renoir share pale oak frames. Monet’s extra door leads directly to Water Lilies.
- **Light and after** pairs repeated views in walnut frames, opens onto the bare Water Lilies panels, then follows the painters who took the brushstroke in new directions. Test your memory in the reading room.

Edit [texts and selections](src/world/exhibition.ts) and [catalogue](src/world/art.json) separately from [placement](src/world/museum.ts). The [credits](public/museum/credits.md) cover 104 local images including portraits and studies. The [wall planner](shared/hang.mjs) also drives [hang_wall](docs/mcp.md#hang-a-wall). The museum requests catalogue order on airy walls. The large lily panels have individual sizes. Plates appear within 3.6 m horizontally, including high rows. Paintings, galleries and wall videos have a single brass line below the frame, up to 42 × 4.2 cm. Long titles end in an ellipsis. Empty picture displays lead with “No pictures yet”. In gaps under 16 cm, a bottom rail at least 6 cm deep carries the plate. Otherwise it fits the available wall space, shrinking in very small gaps. Placement and picking ignore the plaque.

`loaded:N` waits for at least N wall pictures across rooms visited on this floor. `see:id` waits until the sample piece is targeted. In saved play the same step takes a fixture ref. `tick` checks the first box. In a disposable account `salon:dense` uploads eight museum JPEGs and arranges them around a sign. `salon:airy` reuses them in one row. Set `salon:dense:12` to use twelve instead. With one in hand, `above` aims just above the sign.

```sh
pnpm play demo see:welcome shot door:salon walk:w:3 loaded:20 pitch:0.45 shot door:refused walk:w:3.5 loaded:28 shot door:opening walk:w:3.5 loaded:36 shot see:Imp1 e shot
pnpm play demo see:up through shot door:monet walk:w:3.5 loaded:6 shot door:renoir walk:w:3.5 loaded:13 shot door:degas walk:w:3.5 loaded:19 shot door:rivers walk:w:3.5 loaded:25 shot door:gaze walk:w:3.5 loaded:32 shot door:caillebotte walk:w:3.5 loaded:38 shot see:monet-life shot e shot
pnpm play gallery see:up through door:monet walk:w:3.5 loaded:6 see:to-pond through loaded:3 shot door:lilies walk:w:3.5 shot door:series walk:w:3.5 loaded:10 shot walk:w:11 shot see:bridge e shot Escape door:after walk:w:3.5 loaded:15 shot door:reading walk:w:3.5 shot see:questions:1 e shot Escape m shot click:Garden shot
pnpm play demo m "click:The reading room" see:visit-list e shot Escape see:memory e edit fill:Text:Sunrise click:Save shot Escape Escape see:memory g shot Escape reload m "click:The reading room" see:memory e shot Escape see:visit-list e shot
pnpm play saved salon:dense loaded:8 shot salon:airy loaded:8 shot see:art0 g above shot g places goto:study shot
node scripts/draw-calls.mjs --salon --budget
node scripts/draw-calls.mjs --demo --budget
```

With a built server running, `--salon` measures the doorway and perimeter including both back corners looking up. The default stress budget runs this too. `--demo` adds every room entrance and centre, the garden, both landings and passage stops. Salon timings cover the blank shell, first picture and all 20. The canvas estimate counts RGBA8 and mipmaps, excluding driver overhead and CPU copies.

## Video on the wall

Choose **video** on the Library map. The middle sunset loops silently. On the right, E or click plays and pauses the film. On the left, E opens the missing file's panel. P opens Edit for playback and caption. Back shows the large player. Upload files through MCP. See [video on the wall](docs/mcp.md#video-on-the-wall) for file limits, aspect ratios and FFmpeg commands.

The local fixture is an eight-second 320×180 VP9/Opus WebM generated with FFmpeg using a moving sun, waves and a quiet 440 Hz test tone. The Library prefers this WebM when `canPlayType` reports VP9 and Opus support. Otherwise it uses the H.264/AAC copy if supported. Rebuild that copy with:

```sh
ffmpeg -i public/demo/sunset.webm -c:v libx264 -pix_fmt yuv420p -profile:v baseline -crf 24 -c:a aac -b:a 48k -movflags +faststart public/demo/sunset.mp4
```

Only the two sunset assets use `server/sunset.mjs`. Keep both paths in `assets.run_worker_first`. After building, run `pnpm start` and `pnpm exec wrangler dev --local --port 8788` in separate terminals. Run `node scripts/sunset-check.mjs` to compare full and partial responses against both files and check 416 on both servers. Pass a deployed origin as an argument to check it instead.

In saved play, `videos` uploads two copies and a neighbouring painting. `mode:ref:play` replaces content over MCP. `screen:ref:loop|playing|paused|poster` waits for the corresponding playback and mixer state. `screen:all:away` checks teardown. `six` hangs seven loops and counts WebGL draws. `screen:all:six` requires all seven in view, six muted and moving and one still at zero. Inspect `__wc.videos()` and `__wc.audio().film`.

```sh
# Optional for slow software renderers. Keep the viewport, reduce pixel density and use software compositing.
export PLAY_SOFTWARE=1
pnpm play saved q videos door:study walk:w:3 see:loop screen:loop:loop shot see:film screen:film:poster e screen:film:playing e screen:film:paused e screen:film:poster goto:study walk:s:4 screen:all:away walk:w:4 see:loop screen:loop:loop screen:film:poster mode:loop:play p 'click:Silent loop' click:Save Escape Escape screen:loop:loop see:still e shot Escape
pnpm play saved q six goto:study screen:all:six shot
pnpm play library q exhibit:video:empty shot e shot Escape exhibit:video:full p shot Escape Escape exhibit:video:typical shot
```
