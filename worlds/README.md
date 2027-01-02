# Publish a world

Everything in this repository and on the site is public. Use only material you can publish.

1. From the checkout root with Node 22.15+ and pnpm, run `pnpm install --frozen-lockfile`. Start a branch from current main.
2. Make `worlds/my-place/world.html`. Use lowercase letters, digits and hyphens for the folder. Start with the short example in [FORMAT.md](../kernel/FORMAT.md). Give the world an h1 for the index and keep ids stable for links and reader choices. Put pictures and videos in `worlds/my-place/media/` and reference them as `media/lake.jpg`.
3. Run `pnpm kernel check worlds/my-place/world.html` and `pnpm kernel walk worlds/my-place/world.html`. Open the printed address (`http://127.0.0.1:4173/my-place/` by default). Stop with Ctrl+C. Run `node worlds/build.mjs` to check the whole collection including local media.
4. Run `git add worlds/my-place`, `git commit -m "Add my place"` and `git push -u origin HEAD`. Branches only check. After review and merge to main, the **worlds** workflow publishes the collection together. A failed check leaves the previous site up.
5. Open `https://cabanon-worlds.joshed.workers.dev/my-place/`. Append `#id` to arrive at a room or piece, or `world.html` to read the page. Push edits the same way. Visible walks check for a changed document every five seconds. Reload for replaced media or a new reader.

The three example documents link to originals under `kernel/worlds/`. Edit those originals to preserve the links. For a local preview of the built site run `pnpm exec wrangler dev --local --config worlds/wrangler.jsonc`. Only Actions publishes.

Changes to the reader, collection, shared public media, root package.json, workspace configuration or lockfile trigger the workflow. To rebuild manually, run **worlds** from Actions on main.
