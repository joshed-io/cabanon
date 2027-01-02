# A world you can read

Open [the tour](worlds/tour.html) directly. Walk the same page with
`pnpm kernel walk kernel/worlds/tour.html` from the checkout. The bridge,
map and lookout each have one name and one place in the file.

```html
<!doctype html>
<meta charset="utf-8">
<title>River</title>
<w-world><h1>River</h1>
  <w-floor n="1">
    <w-room id="hall" kind="hall"><h2>Bridge</h2>
      <w-piece id="guide" kind="sign" wall="left">
        <h3>Welcome</h3><p>Look upstream.</p>
      </w-piece>
    </w-room>
  </w-floor>
</w-world>
```

UTF-8 HTML. Optional html (lang), head and body wrappers, charset and tab title as above. Close custom tags explicitly. Comments and indentation are fine. Only these elements and attributes are allowed. No CSS, scripts or events. Escape & and < as HTML. Names are plain text in the first heading of each world, room and piece. A piece can omit h3 and use its kind. Use unique, stable ids made of letters, digits, dot, underscore and hyphen. Keep them through renames.

## Building

- One w-world. For the sky outside, include a yard and set time to auto (default, clock), day, dusk or night. Optional pixels is smooth (default), sharp, retro or chunky.
- w-floor n="1" through 10 in sequence. Put one hall first on each floor. Furnish it like any room. It can be the only room. Travel by map (M) or add stairs as indoor door links, e.g. `<w-piece id="up" kind="door" wall="back"><h3>Stairs</h3><a href="#landing">Upstairs</a></w-piece>`. Give the upper hall id="landing" and add a separate door linking back.
- After the hall, add an optional yard on Floor 1 and other rooms in reading order. The walk alternates sides by choosing the shorter corridor side first.
- w-room requires id. kind is room by default, study, gallery, hall or yard. width and depth are even whole metres (4–40, default 8, hall depth up to 1000). Height is usable metres, 2.6–8, default 3. A p after h2 gives an optional room note.
- Yard width and depth size the furnishing area. Stand on the porch facing away from the house. The front edge is nearest you, the back is towards the gate. Follow the central 2 m path back through the porch into the hall. The entrance occupies the leftmost 2 m as you enter. Keep the path clear. Yard wall pieces stand on supports. Doors go indoors only.
- Room look defaults to cabin. Override its finishes individually, e.g. `look="salon" wall="dado" wall-colour="#829597" floor="marble" ceiling="cornice" trim="#806b50" light="warm" plate="enamel"`. floor-colour and ceiling-colour also take #rrggbb. Yard uses outdoor styling. volume is 0–1 (1). sound defaults to piano in halls, birds outside and keys elsewhere. Use none for silence.
- w-piece requires id and kind. Include wall for wall pieces (front, left, right or back). Floor pieces omit wall. at="4,1.6" is the centre in metres, right then up facing a wall, right then away from the entrance on a floor. Count from the left facing each wall from inside, including halls. Optional width in metres sets the unturned footprint width (pictures include trim but exclude clearance). Height follows proportionally. Omit for catalogue size or choose ¼ to 6 times that width. Floor turn counts clockwise quarter turns (0–3, default 0). At zero a piece faces front (towards the house in a yard). A backless bench (1.6 × 0.8 m) runs parallel to that edge. Use bare `flag` for a map highlight.
- Piece look defaults to wood for frame, painting, gallery and video, auto for door, paper for note and label for sign. Optional colour="#336699" for sign, note or door. Door colour shows only on painted leaves (including auto in stone and parlour rooms). Slate is chalk. text-size on sign (medium), note, slate and card (small) sets letter height independently of width.

Run `pnpm kernel check file.html`. Explicit centres reserve space first. In document order each missing centre takes the nearest legal spot to the floor centre or the middle of its wall at 1.5 m, using the shared footprint and doorway rules. Doors sit on the ground. A book comes with its own small table. Floor footprints cannot overlap, even on rugs. Use `check --fix file.html` to insert only those at attributes before adding pieces. Centres are rounded to centimetres where they fit. The converter alone uses canonical write. A future `<w-row wall="back" gap="0.5">` could feed ordered paintings to hangWall and pin the results in one pass.

## Plan

Use `pnpm kernel plan file.html` for the checked plan. On a planned floor give every indoor room at="x,z" in metres at the top left of its bounding box. Local back faces north before turn="0" (default, 0–3 clockwise). Depth here means the whole rectangle. Use multiples of 2 m for room sizes, positions, opening offsets and widths. The first hall must face west (turn="1") at the westernmost edge. Leave a 2 m cell for a partition. Touching edges are open. Both faces reserve the whole wall bay, even above a low cut. Leave the first metre of floor inside each cut clear on both sides. A shared edge needs no floor clearance. Different floors are independent. Omit all room positions, turns and cuts together for a corridor. Its depth expands to fit both rows of rooms, starting 8 m in.

Write a cut once inside its owning room, e.g. `<w-opening id="west" wall="left" at="4" width="2" height="2.3"></w-opening>`. Required at is the start in metres from the left facing that wall, on a cell boundary. Width is metres (default 2). Height runs from 2.3 m (default) to the lower ceiling. One room must face the whole cut across one solid cell. A door piece is a link independent of this geometry.

## Reading

Each row below gives the content after h3. Decorations need none. Paths start beside the document, e.g. media/pond.jpg, or use HTTPS. Use simple filenames without parent steps. Give every img a meaningful alt. Optional width and height together give intrinsic pixels (pictures default 4:3, video 16:9). Media belongs where it appears, without a manifest.

| Shape | HTML example |
| --- | --- |
| words | `<p>First line<br>Next line</p><img src="lake.jpg" alt="Lake"><a href="https://example.org">Source</a>` · paragraphs with optional line breaks, one optional illustration and source. Within p use em, strong, a with HTTPS href and br. Between paragraphs use ul or ol with li, without attributes. Only the list and board kinds have interactive ul entries with ids. Markdown punctuation is literal. |
| list | `<ul><li id="bag" data-done>Pack<small>By nine</small></li></ul>` · optional detail and initial tick. Board entries without data-done are notices unless data-task is present. |
| pictures | Repeat `<figure><img src="lake.jpg" alt="Blue water"><p>Study</p><figcaption>June</figcaption></figure>` with optional caption and reading text (put caption last when using both). |
| pages | Repeat `<article id="may"><h4>May</h4><p>The first swifts.</p></article>` with optional title. |
| question | Repeat `<details id="q"><summary>Lake?</summary><p>Lac.</p></details>` for cards whose answers can also be revealed on the plain page. |
| door | `<a href="#hall">Bridge</a>` or omit for shut. A local room or piece is an arrival point. other.html#hall names another world, HTTPS a web destination. Only local doors travel in the walk today. |
| duration | `<time datetime="PT5M">Five minutes</time>` · whole minutes 1–120, default 5 if omitted. |
| video | `<video controls loop src="sun.webm"></video><p>Sunset</p>` · optional loop instead of play on demand, optional caption. |

Append #id to the walk URL to arrive at a room or face a piece. Press I to inspect and copy. A visitor’s position, ticks, page, card and timer length belong to browser storage at that address, keyed by stable ids. Running time is transient. Clear reading data starts over. A later opt-in action could put a destination on a form for a tick or guestbook submission. No forms, submissions, player copies or edits today.

## Why these choices

The floor number already identifies a floor. A room, piece, opening, list item, page or card gets its own id because an agent can move or revise it independently. Shared ids across the whole file keep fragments unambiguous. The converter prefixes snapshot entry ids with the piece id because several books use page zero. The heading hierarchy leaves h4 for page titles. Figures pair captions with their pictures even without a renderer. The title element names a browser tab only.

The checker inherits a 50-room limit and the metre clearances of the corridor scene. A planned floor uses all explicit indoor positions so an unplaced neighbour cannot silently change the meaning of a cut. Coordinates can be negative, within ±20,000 m and a total span of 500 cells per axis. The first plan reserves the entire bay on each face even above a low cut.

Width replaces scale so the same ruler measures the piece and its wall. In plan output # is solid, + is a cut and the legend identifies each rectangle.

## Vocabulary

- words on wall — sign, note, slate, card
- words on floor — easel
- list on wall — list, board
- pictures on wall — painting, gallery
- pictures on floor — frame, photobook
- pages on floor — book
- question on floor — flashcards
- decoration on wall — clock, window, bookshelf
- duration on floor — timer
- decoration on floor — lamp, plant, tree, rock, flowers, lamppost, table, bench, hedge, rug
- door on wall — door
- video on wall — video
- room look — cabin, gallery, study, stone, workshop, parlour, salon, modern, library
- wall — logs, brick, stone, plaster, wallpaper, panels, paint, dado, damask, fabric, wainscot, ashlar
- floor — boards, parquet, flagstones, checker, concrete, carpet, herringbone, wide, marble, terrazzo
- plate — brass, board, enamel, card
- ceiling — beams, flat, cornice, coffers, laylight
- light — warm, cool, bright, dim
- sound — keys, piano, birds, harp, bells, marimba, strings, flute, none
- frame look — wood, gilt, black, white, oak, none
- sign look — label, paper, framed, lettering, banner, chalk, neon
- door look — auto, walnut, painted, glazed, double, steel
- text-size — small, medium, large
