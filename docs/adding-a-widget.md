# Adding a kind

1. Choose a shape. Register the name, surfaces and footprint at size one in [shared/kinds.mjs](../shared/kinds.mjs). Both doors and the guide read that definition. A new shape also needs validation in server/world/schema.mjs and corresponding client types.
2. Add a look under src/widgets/NAME/look.tsx. The registry in src/game/widgets.tsx finds it automatically. Use Interactable around the visible pieces. Box bakes solid geometry and Face carries a texture. Include all displayed fields in texture dependencies. Handle missing content and empty collections. Decor uses src/game/decor.tsx.
3. Project content in src/world/schema.ts. Keep the centre at the origin and the front toward positive z. Interactable applies position, rotation and size. Check the unit footprint against nearby objects. The server alone chooses a free spot.
4. Use the shared panel for the shape in src/ui/panels.tsx. Write through source.write with the same operation and arguments a token uses. Keep Markdown inside the sanitized renderer.
5. Give new shapes sample content in src/world/samples.ts. Place the kind in a row in `libraryWorld`. Open `/?library`, jump with M and cycle examples with T, then run the checks in the README. Test with both writers and check the stress budget for changes to drawing.

For a words face, use `letter` in src/game/lettering.ts and draw inside the placement's derived footprint. See [written faces](world-format.md#written-faces). Leave the header and Edit to the shared piece dialog. A fixed instrument, book cover or cell can still use fitText for its label. Give `drawnTexture` the face's width in metres as its last argument when the piece hangs on a wall: Smooth then paints it finer than 4×, up to 600 canvas pixels a metre within 2 million pixels a face, so the words stay sharp from a step away.

Use `title` in src/game/lettering.ts for a literal, measured title. Supply the available rectangle, maximum and minimum type size. Reserve the remaining space for content and give an empty or unreadable collection its own message. A table edge or frame can carry a plate in src/game/parts.tsx. Keep blank, typical and crowded examples in src/world/samples.ts. Run `node scripts/library-check.mjs` on a build and inspect the three states with `pnpm play library exhibit:checklist:empty shot exhibit:checklist:typical shot exhibit:checklist:full shot`, substituting the new kind.

Use the shape panel by default. Choose a kind-specific reading panel in src/ui/panels.tsx. Declare additional required item fields in shared/kinds.mjs and enforce them in validated in server/world/operations.mjs. Share the reader with projection and the dialog as in shared/dates.mjs. Exercise both writers, including changes of kind.

## Edit fields

Every kind gets the header, P shortcut, title, compatible looks, movement help and confirmed deletion from `src/ui/PieceDialog.tsx`. Keep actions that use the piece in its reading panel. Register extra settings in `src/ui/editFields.tsx`. The kind entry wins over the shape entry. Omit both for title and appearance alone.

Provide a controlled `Fields` component that takes `widget`, `content` and `change(nextContent)`. Handle empty content, label fields and use type button for non-submit buttons. Preserve unrelated properties, including picture ids, on every change. Provide a pure `write(content)` returning the operation name and arguments without the id. Use `replace` for full content or follow the door example for extra arguments. Never write from a field. The dialog owns drafts, busy state, errors and shortcuts. It saves a changed title with update_thing before a separate content operation. If that second write fails, the draft remains available for retry.

Test P, Escape, resume, Cancel and Save in the Library and a saved world. Use `inspect` and `events` to check the stored value and actor.
