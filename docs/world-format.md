# A Cabanon world

The database owns the world. The [MCP guide](mcp.md) explains how to change it. Call `get_guide` for current schemas and [shared/kinds.mjs](../shared/kinds.mjs) for the corresponding kind definitions.

## Space

Indoor `height` is usable wall in metres, 2.6–8 in 0.1 m steps. Omitted heights read as 3. Width and depth remain 2–20 cells of 2 m. Try `create_room({"name":"Salon","kind":"gallery","width":6,"depth":4,"height":6})`. Use `update_room` with `id` and `height` for an existing room or hall. Each foyer and its passage share one height. The yard has no height. Automatic wall placement starts at y = 1.5 m. Lowering a wall past a piece fails with its id. The ceiling sits 20 cm above usable wall, and doorways stay 2.3 m high.

Rooms have stable ids, a name, kind, style, note, floor, order, width and depth. One cell measures two metres. The house places ordinary rooms in order on the shorter side of the passage, rotating south rooms by half a turn. Room sizes stay fixed. The hall's stored dimensions define its entrance area, with the passage continuing beyond its back plane. The passage and foyer form one continuous placement area. The yard's rectangle extends from the porch toward the gate. Wall pieces in the garden get stands. Hiding the yard preserves its contents.

Each thing has its own id, optional unique ref, title, flag, kind, content and place. A place specifies a room, surface, centre x and y in metres, size multiplier and turn. From the doorway, floor x runs right and y runs away. A wall's x runs right as you face that wall. Its y is height. Floor turns count clockwise quarter turns. A table object brings a small table of its own. Both writers and automatic placement check the entire scaled footprint against other things on the same surface. The two-metre door bays (including the label above) and the first metre of floor on either side indoors stay clear. The front entrance stays reserved even with the yard hidden. Keep longer walking routes clear yourself.

## Floors

`floor` is an integer from 1 through 10. Old rows read as Floor 1. Each floor has its own passage, order and door clearances. For example, `create_room({"name":"Loft","floor":2})` creates a 4 × 4 landing named Floor 2 when first needed. It has kind `hall` and a new id returned as `landing.id`. Use that id for its places. Only Floor 1 has a yard and a reserved front entrance. The map lists every floor and draws the current one. Saved places include the floor number and room id.

## Wall doors

A `door` stands on any supported indoor wall. Its 1.2 × 2.3 m footprint scales with size. Set y to 1.15 × size, or omit both coordinates for automatic placement. Opening a floor creates a reciprocal pair by the two foyer entrances, trying left, right and front in order. A full foyer or insufficient capacity refuses the whole operation. Existing floors stay as they are.

E or click travels to the door in `content.to`, facing into its room one metre from the face. Obstacles trigger a search in 5 cm rings. With empty hands, walk forward without strafing within 36° of straight on. Travel starts inside the leaf (±0.49 m times size) within 0.55 m of the wall mount. The return door re-arms for walking once you are 15 cm farther from it than where you arrived, or 1.15 m away when furniture moved the arrival aside. E and click bypass that latch and work while carrying. P opens Edit for two-way pairing. A missing destination leaves a shut door with the same panel on E. M still reaches every floor. See [pairing by ref](mcp.md#wall-doors).

Doors default to `auto`. Cabin, study and library use walnut, gallery and modern use glazed, parlour and stone use painted, salon uses double and workshop uses steel. Explicit looks stay with the door when it moves. The optional `doorColour` applies whenever painted is active.

## Hall coordinates

Each hall stores its own width (2–20 cells), foyer depth and optional `minLength` (0–100 cells). A cell is 2 m. Missing or zero means automatic length. The far wall follows the greater of the minimum and the length needed by the foyer and rooms. Adding length leaves the right-wall origin and the doors in place. Widening extends the hall on the right, keeping floor coordinates and the leftmost entrance lane fixed. The front door takes one whole cell, so a one-cell hall would leave no front wall beside it. Upper floors use the same width range. A resize keeps exact places and refuses a change that would strand a piece or overlap a doorway. The error lists the affected pieces.

Use the hall id for that floor all the way down its passage. Left wall x and floor y measure distance from the entrance. Right wall x is twice the hall's stored depth in cells minus that distance, so x becomes negative in the passage. The hall-only `end` surface is the real far wall. Its x runs from the left as you look down the hall. It follows that wall as the hall grows or shrinks. The former `hall/back` plane is open. Old pieces there keep their posts until moved. Old pieces across openings remain visible and can be lifted with G.

For the exact length and openings, use `spaces(get_world.rooms)` in [shared/space.mjs](../shared/space.mjs). Both sides start at the stored foyer depth in cells. In display order, add each ordinary room's width plus one cell to the shorter side, left first on ties. The hall length is the largest of the two totals minus one, foyer depth plus two, and `minLength`. A door occupies cell floor(width / 2) from the start of each room along the passage. A room edit that would strand a valid placement or put it in a doorway is refused with the thing id. Adding, reordering or resizing ordinary rooms preserves the other hall coordinates. Editing the foyer depth itself shifts the right wall origin with it.

## Content

| Shape | What appears in the world | Player action |
| --- | --- | --- |
| words | Text, optional link and one optional picture or url | Edit text and link |
| list | Items with optional ticks, dates, details and links | Add an item or tick a task |
| pages | Guestbook text with optional page titles | Append a page |
| question | Flashcards with front and back | Turn a card or move through the deck |
| door | Optional to, another door id or ref | Travel or pair |
| duration | Whole minutes from 1 to 1440 | Set, start, pause or reset |
| video | MP4 or WebM, optional still and caption | Edit caption and choose silent loop or play on demand |
| pictures | Uploaded picture ids or HTTPS images with captions | View pictures and edit captions and descriptions |

Give public image servers permission to serve cross-origin requests for the 3D texture, or upload the bytes instead. The clock follows local time. Timers default to five minutes. The length persists and a countdown runs only in the current tab. Furniture and decor carry no content.

A flag lights a marker and the room's lantern. Either writer can change the flag independently of the content. Replacing the whole content also replaces any ticks. Read the current thing before doing so.

## Live changes

The walking client reads the world and cursor, then fills content in batches. Every two seconds while visible it pages through events and reads the affected ids. Room and world changes refresh the plan metadata. A cursor reset reloads the snapshot. The player stays at the same spot when possible, falling back to the room entrance or the hall when the room goes away. Saved poses are private account settings.

## Ambience

Each room may set `sound` to a [built-in name](../shared/sounds.mjs) from `get_guide.sounds`, `none` or the id returned by a successful MP3 upload. An omitted sound follows the room kind. Legacy values `room`, `hall` and `yard` resolve to `keys`, `piano` and `birds` respectively. Optional `volume` runs from 0 to 1 and defaults to 1. The player's master volume and mute are private to the account. See [the recordings](../public/sounds/README.md).

## Hanging photos

Each entry in `content.pictures` can include a one-line `caption` (500 characters) and `text` (960 characters of Markdown). For example, `{"pictures":[{"picture":"<uploaded id>","caption":"The harbour","text":"**Dawn** at low tide."}]}`. Only the caption goes on the wall. A full content write replaces all entries. The whole value must fit in 48 KiB of UTF-8 JSON, so allow space for long URLs, escapes and multi-byte characters in large galleries.

Choose a top-level `look` for `painting`, `gallery` or desk `frame` with `create_thing` or `update_thing`. For example, send `{"id":"picture-id","look":"gilt"}` to `update_thing` using the real id. A `move_thing` may include the new frame alongside `place` in one event. The picture keeps its size and the trim grows outward. A wider finish in a tight spot scales down in place. Desk footprints stay fixed. Read `frameLooks` separately from `signLooks` in `get_guide`.

For each wall axis add the following metres before multiplying by size, including 3 cm of clearance per side. Wood (default) adds 0.1888, sculpted old gold (gilt) 0.38, soft black or warm white with a linen-coloured mount 0.46, bevelled oak 0.24 and none (dark-edged board) 0.072. The worked row uses wood.

Painting and gallery use the first picture. Fit it inside 1.3 × 1.15 m at its aspect ratio (default 4:3), multiply by 0.92 as in the original drawing, add 0.1888 m on each axis for wood and 3 cm clearance per side, then multiply by size (0.25–6). A new picture keeps its centre and shrinks if hemmed in. PUT returns measured width and height in pixels. Read photo on get_world things or pictures entries in get_thing content. Give public URLs both width and height or neither.

For a row on the back wall of an empty Study, space centres by half the sum of neighbouring widths. These three boxes are 0.7178, 1.2468 and 1.3848 m wide. Their margins touch and their frames are 6 cm apart. Use real CORS-enabled URLs and the actual room id with `upsert_things`.

```json
{"things":[
  {"ref":"portrait","kind":"painting","place":{"room":"study","surface":"back","x":2,"y":1.5},"content":{"pictures":[{"url":"https://example.org/portrait.jpg","width":400,"height":800}]}},
  {"ref":"square","kind":"painting","place":{"room":"study","surface":"back","x":2.9823,"y":1.5},"content":{"pictures":[{"url":"https://example.org/square.jpg","width":600,"height":600}]}},
  {"ref":"wide","kind":"painting","place":{"room":"study","surface":"back","x":4.2981,"y":1.5},"content":{"pictures":[{"url":"https://example.org/wide.jpg","width":800,"height":400}]}}
]}
```

The game reads orientation and dimensions from upload headers. Server maintenance measures older files. Unknown dimensions reserve the default shape and the image fits inside it. A replacement yields to earlier photos and fixed objects. Writing can still grow around the reserved boxes. A card, desk frame or photobook keeps its own footprint.

While carrying, hold + or − to resize. On the wall or floor the preview starts on the 10 cm grid and slides up to 30 cm to clear a neighbour, doorway or edge. G saves the exact green position. An explicit MCP position must already fit.

## Photo cards

Use `{"kind":"card","title":"Berry pancakes","content":{"text":"**20 minutes**","url":"https://example.org/berries.jpg","link":"https://example.org/recipe"}}` with `create_thing`. For `upsert_things`, add a stable `ref` to each object in `things`. Replace `url` with `picture` for a completed image upload in this world. Public HTTPS images need CORS for the wall. Use at most one image and keep its field in whole content replacements.

Card reserves 1.2 × 1.5 m times size. A short title leaves a square centre crop below it. An untitled photo fills the face. With no available photo the face shows text. E shows the uncropped image, Markdown and optional HTTPS link for any words kind. Only Card puts the photo on the wall. Players can edit text and link. Set images through MCP.

## Written faces

Use top-level `look` on a sign or note. Choose `label`, `paper`, `framed`, `lettering`, `banner`, `chalk` or `neon` from `get_guide.signLooks`. Set `colour` with six hex digits after # for the paper, board, cloth or neon light. For example, `create_thing({"kind":"note","look":"framed","textSize":"small","content":{"text":"A quiet corner"}})`. Change the format with `update_thing` and the real id. Content changes preserve these fields. An existing ref in a batch receives only content.

Signs, notes and slates occupy 1.4 × 1 m and cards 1.2 × 1.5 m, multiplied by `place.size`. For all four use top-level `textSize` from `get_guide.textSizes`. Small suits reading up close, medium suits a poster, large suits a headline. Signs default to label and medium, notes to paper and small, cards and slates to small. Only neon fits its lettering to the piece. Overflow ends in … and E opens the full reading.

A saved piece keeps its centre and scale. Extra space once borrowed by long writing returns to the wall. A legacy plaque appears as a label. No stored values change. Printed text uses 5.5, 12 or 24 cm em sizes independent of the scale. Notes and slates keep a literal title above the body. An easel still grows its canvas upward on its stand.

## Lists, boards and books

A plain list grows from 1.5 × 1.3 to 2.1 × 2.1 m at size one when wall clearance allows. A sign letters its words alone and shows its title only while it has no words. Plain lists have no ticks. On a board, set `done: false` for a new task and omit done for a notice. A slate uses its title as the question and its text as the current answer.

Use `book` for a guestbook. Create it with `{"kind":"book","title":"Visitors","content":{"pages":[]}}`. Append with `update_items({"id":"book-id","items":[{"id":"visit-1","text":"I loved the light in the last room."}]})`. Give each page a fresh id. A title is optional. Reusing an id edits that page in place.

## Video on the wall

Use `start_upload({"type":"video"})`. Check the private URL belongs to this installation. PUT raw bytes once within 15 minutes without credentials, with Content-Length and matching Content-Type `video/mp4` (H.264, AAC) or `video/webm` (VP9, Opus). Maximum 25,000,000 bytes. After HTTP 201 use the returned video id. The server checks signatures, not codecs. Reads need the owner's session or a world token and support a single byte range.

```json
{"kind":"video","look":"oak","content":{"video":"<uploaded id>","mode":"play","width":1280,"height":720,"caption":"Evening","poster":"<uploaded picture id>"}}
```

Supply exactly one source. For a direct public HTTPS file with CORS replace `video` in content with `url`. Omit the optional poster for the first frame. Caption is optional. Give both displayed pixel dimensions (after rotation) or the frame defaults to 16:9. The wall box, spacing, size and six finishes follow paintings. Decode cost follows the file, even in Retro. Prefer 720p or smaller and check the output size.

```sh
ffmpeg -i input.mov -t 8 -vf scale=-2:720 -an -c:v libx264 -pix_fmt yuv420p -movflags +faststart loop.mp4
ffmpeg -i input.mov -vf scale=-2:720 -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart film.mp4
```

Default `loop` is silent. The nearest six loops run in the current room and others show their first frame. With `play`, E or click plays or pauses one film with sound. The room quiets while the film plays. Ending restores the poster and leaving stops playback. P opens Edit for playback and caption. Back shows the large player. Use `set_content` with the full content to change mode remotely. Uploads come through MCP.

## Room finishes

A room's style names cabin, study, gallery, stone, workshop, parlour, salon, modern or library. Migration 0012 adds empty `finishes` to existing indoor room JSON. Unspecified parts inherit the preset. The same [operation](mcp.md#room-finishes) serves both writers.

| Override | Allowed values |
| --- | --- |
| wall | logs, brick, stone, plaster, wallpaper, panels, paint, dado, damask, fabric, wainscot, ashlar |
| floor | boards, parquet, flagstones, checker, concrete, carpet, herringbone, wide, marble, terrazzo |
| ceiling | beams, flat, cornice, coffers, laylight |
| wallColour, floorColour, ceilingColour, trim | Six hex digits prefixed by `#` |
| plate | brass, board, enamel, card |
| light | warm, cool, bright, dim |

A room supplies the plate above its own doorway and the labels on its clock, desk frame, flashcards and photobook. Salon, library and parlour use engraved brass. Cabin and study use a board painted in the trim colour. Modern and workshop use blue enamel. Gallery and stone use a card in a holder. The Library uses the same finish for its exhibit labels and floor strips. Picture captions keep their small brass plaques. The attention light beside the entrance takes its metal and paint from the room.

The new ceilings paint a crown on the wall. A laylight replaces the hanging fixture with luminous glass and raises the light source. Trim colours the rails and mouldings where present. The ground hall still influences exterior cladding. Changing only light or plate leaves the surface cache key unchanged. Only the active floor's surface sets are retained.
