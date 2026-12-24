# Wave 3: the lead's read at full size (2026-12-12)

✓ pass. ✗ fail (the flaw, then who fixes it). A row is good only when an independent reviewer and the lead both pass it.

## canvas-2 (3): author done 09:16 UTC (1.26M for three, 49 tool uses); all three reports fresh

- hot-spring-travertine-terraces ✗ from frame 1 on the pools grow under the paragraph and their rims cross the words (frame 2: "builds the step below", "orange skirt") → canvas fixer (keep the terraces out of the copy column: fade or mask the canvas under the copy panel; the last frame stays full)
- mushroom-fruiting-spore-release ✗ the smallest mushroom's stem runs through the status chip in frames 1 and 2 ("GILLS OP|EN", "TA|KES") → canvas fixer (move the chip or lift the mushrooms so the stems end above it). The spore cloud in the last frame is faint but visible at full size: left as is.
- amber-sap-encase-inclusion ✗ minor: in the last frame the fly still straddles the drop's left edge, half outside the amber, so the inclusion does not read as sealed → canvas fixer (the fly ends wholly inside the drop)

Pairs (`rule/pairs5-canvas-1.jpg`), both distinct: travertine against the kept `canvas.ice-cube-melt-pool` (stacked terrace pools with microbial bands against an ice cube melting on a table); mushroom against amber.

## pointer-2 (3): author done 09:18 UTC (1.32M for three, 47 tool uses); all three reports fresh

- jenga-pull-topple ✓ (intact tower, the loose block half out with the courses above leaning, timber in the air over the stump; nothing over the copy)
- lever-frame-route-interlock ✗ the headline "THE ROAD IS SET" runs under the panel in every frame: the last S of "IS" is hidden behind the panel's left edge (the copy column is 29rem wide and reaches x≈485; the panel starts at x≈472) → pointer fixer (end the headline before the panel: a narrower column or smaller type, wrapped as "THE ROAD / IS SET by hand")
- ebru-comb-feather-marble ✗ minor: the eyebrow and the paragraph start on the tray's frame, so their first letters sit on the dark border (x≈77 against the inner edge at ≈82), and the grey eyebrow is faint on the tray's bevel → pointer fixer (inset the copy from the frame, darken the eyebrow). The combing itself reads well: round drops, a mid-pass, long chevrons.

Pairs (`rule/pairs5-pointer-1.jpg`), distinct: jenga against the kept `pointer.drag-slot-reel-snap` (a tower of blocks pulled apart against a slot machine's lever).

## scroll-2 (3): author done 09:21 UTC (1.66M for three, 52 tool uses); all three reports fresh; no look-alike pairs

- periscope-surface-sweep ✗ minor: the HUD collides with its own furniture in every frame. The readout at the right edge ("MAG 6× · CAM 01 · SEA 3…") is cut by a dark box; in frame 0 the elevation chip straddles the copy card's edge, the header box covers a compass label, and the card hides the left arm of the crosshair → scroll fixer (place each HUD label clear of the others and of the card; keep the readouts whole)
- ames-room-forced-scale ✗ lines cross the headline in frames 0 and 2 (the room's top corner through "scale", the ceiling edge through "FORCED"); the caption panel sits over the room's left corner and hides the "right run" annotation (frame 0); in frame 2 two labels lie on the giant figure → scroll fixer (keep the drawing clear of the headline and the copy, or give the copy its own column; labels beside the figure, not on it)
- coaster-lifthill-pov ✗ minor: the headline wraps with "IN" alone on its line ("ALL QUIET / IN / the station."); the first half of the eyebrow chip ("VULTURE · STEEL COASTER") is light grey on grey and barely readable; a building edge behind the translucent HUD strikes the speed unit → scroll fixer (wrap as "ALL QUIET IN / the station.", darken the eyebrow, make the HUD panel opaque enough). Left as is: the station canopy underside is near-black against the sky and reads as a silhouette.

## What the reviewers said (first read)

- canvas-2: 1 of 3 right. travertine and mushroom fail on frame 0, which shows almost nothing (one small pool; one small mushroom in the dark); amber passes. Fixers launched 09:22 UTC: travertine and mushroom together, amber alone.
- pointer-2: 2 of 3 right. ebru is off-brief for the reviewer: the combed drops are blocky trails of squares, with no chevron or curl. The lever row passes for the reviewer and fails for me (the headline's last S under the panel). Fixer launched 09:26 UTC with lever and ebru.

## image-2 (3): author done 09:25 UTC (1.50M for three, 35 tool uses); all three reports fresh

- sstv-spectrogram-decode ✓ (minor, left as is: in frame 0 the waterfall's caption crosses the bright sync burst)
- wheatpaste-poster-dry-opaque ✗ the middle stop shows no drying: the two sides of the bright front look the same (0.29% between stops 1 and 2, the gate warns). The author's own diagnosis: `art.cloneNode(true)` copies the wet art's inline `opacity: 0.3`, so the dry twin never reaches full strength → image fixer
- wx-satellite-apt-strip ✗ minor: the top labels sit on the copy panel's border ("NOAA-19 · 137.62 MHZ · DIRECT READOUT" is struck by its top edge, "A · VISIBLE 0.65µM" is crossed by the green accent line) → image fixer

Pairs (`rule/pairs5-image-1.jpg`): wheatpaste against the kept `image.reveal-ink-wash-mask`, see the ruling below.

## Second reads (after the fixers)

- canvas.amber-sap-encase-inclusion ✓ (09:37 UTC): the fly rests wholly inside the drop in frames 1 and 2 (one line: the walk distance `R * 2.38` → `R * 2.75`). Reviewer passed the first version. **Good.**

- canvas.hot-spring-travertine-terraces ✓ (09:40 UTC): the first frame now shows the vent pool and two terraces (`firstMs` 2800); a soft haze the colour of the copy panel keeps the pools off the paragraph and reads as steam; the last frame is the full apron.
- canvas.mushroom-fruiting-spore-release ✓ (09:40 UTC): the first frame shows three young caps with their veils closed (firstMs 2600); the smallest mushroom stands further back, clear of the chip; the spore cloud drifts off the big cap in the last frame.
- Both still owe an independent second read (batched with the other fixed rows).
- pointer.jenga-pull-topple ✓ by both first reads. **Good.**
- pointer.lever-frame-route-interlock ✓ (09:50 UTC): the headline is hand-wrapped as "THE ROAD / IS SET by hand" in smaller type and clears the panel by about 35 px in every frame. Owes the batched independent second read.
- pointer.ebru-comb-feather-marble ✗ still (09:50 UTC): the copy is inset and the eyebrow dark; the comb now draws fine strokes and the long green feather reads as ebru; but the swept drops bunch into a striped clump of five colours at the pin tips in frames 1 and 2. A fresh single-row fixer launched 09:50 UTC.

- image-2: 3 of 3 right for the reviewer (it reads a drying gradient in the wheatpaste middle stop; the gate measures 0.29% there and the author's own note says the dry twin stays at the wet opacity). Fixer launched 09:42 UTC with wheatpaste and wx-satellite.
- scroll-2: 2 of 3 right. The Ames room fails for the reviewer too (the "right run" annotation under the headline). Fixers launched 09:37 UTC: the Ames room alone, periscope and coaster together.

## ui-2 (3): author done 09:39 UTC (1.50M for three, 45 tool uses); two reports fresh, one failing

- parking-meter-expired-flag ✓ (coin dropping, the needle up at 25 MIN, the VIOLATION flag over the display at 00 MIN; the changes are small but plain at full size)
- gas-hob-click-ignite ✓ (knob off, the blue ring with spark ticks, the flame crown under the pot with steam)
- launch-clock-hold-freeze ✗ fails the gate: the last frame is black. The author proved the cause: the root gets the state class `go`, and the GO pill's bare `.go { visibility: hidden }` rule then matches the root. Also frame 1: the HOLD banner is drawn over the clock digits ("T−0HOLD0:08"). → ui fixer (launched 09:45 UTC)

No look-alike pairs.

## text-2 (3): author done 09:40 UTC (1.17M for three, 36 tool uses); all three reports fresh

- stenotype-transcript-translate ✓ (a chord pressed, "of" on the tape, "human" landing in orange; clean)
- gobo-projection-haze-sweep ✓ (the lamp, the cone with motes, MOONLIGHT then REQUIEM at iris 79%; the faint floor smear is left as is)
- glassblow-inflate-gather ✗ minor: in the last frame the ember burst hides the start of the kicker ("HOT SHOP"), and in the middle frame it sits on the B of the headline → text fixer

Pairs (`rule/pairs5-text-1.jpg`): stenotype against the kept `text.stroke-drip-paint-run` is distinct. glassblow-inflate-gather against `text.glassblow-molten-letter-mold` (wave 2) is ruled distinct on its mechanism: a sentence revealed inside an inflating bubble against a glyph cast in a mould that opens. They share the hot-shop palette and eyebrow style; noted, not changed.

## Second opinions on the fillers without a twin (findings `confirm3-<cat>-1.txt`)

- canvas (21): 4 best, 16 good, 1 filler: pipe-organ-standing-waves (too small)
- image (15): 5 best, 9 good, 1 filler: hover-zoom-pan (too small)
- gl (11 of 12 judged): 3 best, 5 good, 3 filler: mars-dust-devil-particles, post-lens-dirt, shader-reaction-diffusion-spots (all too small or nearly empty). gl.scroll-fov-breath was not judged: no frames, see below.
- text (8): 1 best, 6 good, 1 filler: vertical-column-rain-glyphs (too small)
- text-2 reviewer: 1 of 3 right (glassblow: frame 0 near-empty; gobo: frames 0 and 1 read as one, clipped reflection at the bottom edge). Fixer launched 09:55 UTC with glassblow and gobo.
- **Good by both first reads:** text.stenotype-transcript-translate, image.sstv-spectrogram-decode.
- **Good by both first reads:** ui.parking-meter-expired-flag, ui.gas-hob-click-ignite (the ui reviewer: 2 of 3; launch-clock also fails on a near-empty frame 0, sent to its fixer).

## pointer-3 (3): author done 09:49 UTC (1.42M for three, 45 tool uses); all three reports fresh; no look-alike pairs

- chess-knight-capture ✓ (quiet midgame with the accent ring on the bishop, the knight airborne over it, landed with the bishop toppled and the impact ring)
- planchette-spirit-glide ✗ minor: the sub-line under the headline touches the board's top edge, which cuts its lower part, and it is too faint → pointer fixer (launched 10:00 UTC)
- labyrinth-tilt-steer ✗ the headline, the paragraph and the readout chip sit on the toy and its brass rings (the ring shows through the chip); the base plate is cut by the bottom edge → the same fixer

## Second reads, scroll-2 (after the fixer, 10:03 UTC)

- scroll.periscope-surface-sweep ✓: every instrument label is whole and clear of the others and of the card (the right readout sits in its plate, the elevation chip is above the card, the compass labels are below the header box, the crosshair's two arms are visible).
- scroll.coaster-lifthill-pov ✓: "ALL QUIET IN / the station." on two lines, the eyebrow's first half readable, the HUD panel opaque and its figures clean. The black canopy underside stays as it was.
- Both owe the batched independent second read. Fixed rows waiting for it: amber, travertine, mushroom, lever, periscope, coaster.

## scroll-3 (3): author done 10:02 UTC (1.16M for three, 35 tool uses); all three reports fresh

- nolli-figure-ground-invert ✓ (minor, left as it is: pale blocks show faintly through the copy panel; the labels rely on their halos). The map is an abstract scatter of blocks rather than a real Nolli plate; the inversion and the plazas opening read.
- aerial-tramway-mid-pass ✓ (the blue cabin leaving, both cabins stacked at mid-span, the cabins swapped; the changes are about 1% and plain at full size)
- oculus-light-disc-travel ✗ the copy panel is narrower than its text: the paragraph's line ends run past it, and in the middle stop the bright disc passes behind "the", "coffered" and "it" → scroll fixer (launched 10:08 UTC)

Pairs (`rule/pairs5-scroll-1.jpg`): nolli against the kept `scroll.parallax-isometric-city-layers`, distinct.

## Second read, ui-2 (after the fixer, 10:14 UTC)

- ui.launch-clock-hold-freeze ✓: the pill's class is renamed and the console stays visible at GO; HOLD is its own opaque plate below the clock; the console has a bezel, a lamp deck and two side panels, so the first frame reads as mission control (painted 45%, 50%, 46%). Frames: the count running on amber, frozen under HOLD, green at zero with GO FOR LAUNCH.
- Fixed rows waiting for the batched independent second read: amber, travertine, mushroom, lever, periscope, coaster, launch-clock (reader launched 10:15 UTC, id file `review5/review-ids-w3-second-a.txt`).
- pointer-3 reviewer: 2 of 3 right (chess and planchette pass; labyrinth is off-brief for it too: no teeter at a well, no finish, FALLS 0). **Good by both first reads: pointer.chess-knight-capture.** The labyrinth note went to its running fixer at 10:17 UTC.

## Second read, ebru (after the second fixer, 10:20 UTC)

- pointer.ebru-comb-feather-marble ✓ (minor): each swept drop is now its own tapered streak of fine parallel lanes behind the comb, with curled leading ends and no blocky squares; the copy is inset. Left as it is: the lanes are straight (a rake pattern) where the copy promises chevrons, and the drops caught last show as short ink bars on the teeth. Goes to the batched independent second read with that note.
- scroll-3 reviewer: 3 of 3 right. **Good by both first reads: scroll.nolli-figure-ground-invert, scroll.aerial-tramway-mid-pass.** (oculus stays with its fixer on my finding.)

## Second reader, batch a (10:27 UTC): 7 of 7 right

**Good by both reads:** canvas.amber-sap-encase-inclusion, canvas.hot-spring-travertine-terraces, canvas.mushroom-fruiting-spore-release, pointer.lever-frame-route-interlock, scroll.periscope-surface-sweep, scroll.coaster-lifthill-pov, ui.launch-clock-hold-freeze.

## text-3 (3): author done 10:13 UTC (1.80M for three, 45 tool uses); all three reports fresh

- foil-block-stamping ✓ (bare cover, the die down with its sweeping sheen, the crisp gilt blocking)
- watermark-papermaking-light ✓ (pulp on the mesh, the couched sheet with the faint watermark, the backlit FOLIO glowing)
- cardstunt-crowd-seat-spell ✗ minor: in frame 0 the headline and paragraph sit straight on the multicoloured cards with no scrim, and the eyebrow is faint on them → text fixer

## Second read, ames (after the fixer, 10:28 UTC)

- scroll.ames-room-forced-scale ✗ still, first stop only: stops 2 and 3 are clean (the headline clear of the drawing, labels beside the giant on chips with leaders, the eyebrow darker). In stop 1 the plan was pulled so far back that the gate warns (10% painted) and the right third of the frame is empty, and the "back wall · not parallel" chip hides the right figure's head and body. A fresh single-row fixer launched 10:29 UTC (move the plan right and enlarge it; move that chip).

Pairs (`rule/pairs5-text-1.jpg`, text-3): foil-block-stamping against the kept `text.canvas-scratch-foil-reveal`, distinct (a heated die stamping gilt type against a silver coating scratched off).

## transition-7 (3): author done 10:34 UTC (1.62M for three, 52 tool uses); all three reports fresh

- model-box-scale-push-in ✓ (the maquette on the shop table, the push in, the settled full-size page)
- zigzag-illusion-box-slide ✓ (the intact page, the three bands offset along their slanted seams with the stage showing black, the new page in register)
- projected-set-mapping-swap ✗ minor: the dune block runs off the right viewport edge in every frame (the author's own note) → transition fixer (launched 10:37 UTC)

Pairs (`rule/pairs5-transition-1.jpg`), all distinct: zigzag against the kept `transition.slices` (three slanted offset bands against vertical slices); model-box against `transition.page-clip-rounded-box` (a wooden model box pushed into against clip-path boxes); projected-set against `transition.ghost-light-set-change` (projection mapping onto flats against a set change under a ghost light).
- text-3 reviewer: 3 of 3 right. **Good by both first reads: text.foil-block-stamping, text.watermark-papermaking-light.** The card stunt goes to a fixer on my finding (launched 10:41 UTC).

## Second reads, image-2 and scroll-3 (after the fixers, 10:40 UTC)

- image.wheatpaste-poster-dry-opaque ✓: the clone is made before the wet art gets its inline opacity; the middle stop now shows a crisp dry left half and a milky wet right half at the bright front (3.15% between the middle and last stop; the gate's warning is gone).
- image.wx-satellite-apt-strip ✓: the copy panel is narrower and the channel labels sit in a header band of their own, clear of the panel and its accent line.
- scroll.oculus-light-disc-travel ✓: the copy panel is wide enough for its text; in the middle stop the disc passes behind the panel and every line end sits on solid backing.
- All three go to the batched independent second read.

## gl-7 (3): author done 10:36 UTC (1.38M for three, 48 tool uses); all three reports fresh

- hamon-quench-oil-smoke ✓ (the plunge with its smoke, the flare with sparks over the gold-lit trough, the polished blade with its hamon; the copy blocks sit clear of the blade)
- bucket-wheel-strip-mine ✗ minor: the header lines and the HUD labels are too faint to read in every stop (grey on the coal face, dim brown on the ground); in the first stop the crawlers run off the bottom edge → gl fixer (launched 10:45 UTC)
- great-red-spot-churn ✗ middle stop: the copy panel sits over the Spot → the same fixer

Pairs (`rule/pairs5-gl-1.jpg`), both distinct: hamon against the kept `gl.bandsaw-bookmatch-open` (a blade quenched in oil against a walnut block opened on a bandsaw) and against `gl.hydrofoil-takeoff-roostertail`.

## Second reads, text-2 (after the fixer, 10:27 UTC)

- text.glassblow-inflate-gather ✓: the bubble is already inflated with its first letters glowing in frame 0 (`firstMs` 1410); the sentence appears inside the bubble, then settles in full. The ember column now rises left of the kicker and the headline, both legible in every frame. Left as it is: the letters are sliced at the bubble's clip edge in frames 0 and 1, which is the reveal in progress.
- text.gobo-projection-haze-sweep ✓: three distinct states (the lamp striking with MOONLIGHT faint and the iris at 36%, the word fully lit with motes, REQUIEM through the iris at 79%); the floor reflection fades out inside the floor band, with no clipped letterform at the edge.
- Both go to the batched independent second read (batch b, launched 10:27 UTC: ebru, wheatpaste, wx-satellite, oculus, glassblow, gobo).

## Transition reviewer (10:30 UTC): 3 of 3 right

- transition.model-box-scale-push-in and transition.zigzag-illusion-box-slide: passed by the reviewer and by me → good3.txt (114 ids).
- transition.projected-set-mapping-swap: the reviewer passes it (the right flat bleeding off-frame read as staging); a fixer is changing it, so it still gets my second read and an independent second read.

## Upgrader, transition 1 (reported 10:28 UTC; my read 10:31 UTC): 3 upgraded, 3 pass

- transition.aperture-blade-iris ✓: frame 1 is the mid-reopen (warm machined blades, a hexagonal window onto the next page with its picture and the sliced start of a headline); the two end pages are whole. `stepMs` 1000, painted 18/65/18.
- transition.circular-iris-offset ✓: frame 1 is the glowing ring mid-expansion over the dark reticle backdrop with the next page's picture inside it; the trigger stays reachable. `stepMs` 1000, changed 95/15/97.
- transition.polygon-wipe ✓: frame 1 is the rust chevron in full sweep, old page above it and new page below, the incoming headline and paragraph legible. `stepMs` 800, changed 26/27/14.
- All three go to an independent read (`review5/review-ids-up-transition-1.txt`, launched 10:31 UTC).

## Second reader, batch b (10:33 UTC): 5 of 6 right

- Right: image.wheatpaste-poster-dry-opaque, image.wx-satellite-apt-strip, scroll.oculus-light-disc-travel, text.glassblow-inflate-gather, text.gobo-projection-haze-sweep → good3.txt.
- pointer.ebru-comb-feather-marble: off-brief. The copy promises chevrons and curls; frames 1 and 2 show straight parallel stripes only (I had passed it on the trails alone). Third fixer launched 10:34 UTC: bend the last pass, one gate run.

## Gl reviewer (10:33 UTC): 2 of 3 right

- gl.hamon-quench-oil-smoke: passed by the reviewer and by me → good3.txt.
- gl.bucket-wheel-strip-mine: the small-caps line above the kicker is near-black on dark in every frame; sent to the running gl fixer (10:34 UTC).
- gl.great-red-spot-churn: the reviewer passes it; the fixer is moving the copy panel, so it still gets a second read.

## Upgraders, transition (reported 10:28 and 10:33 UTC)

- Three rows upgraded: aperture-blade-iris, circular-iris-offset, polygon-wipe (all pass my read 10:31 UTC; independent read launched 10:31 UTC).
- transition.preloader-progress-line-expand upgraded (two rounds). transition.state-copy-code-confirm: replace (a copied-state chip is too small an idea for a slot); goes to the transition retire list and needs one reserve idea.

## Independent read of the first three upgrades (10:35 UTC): 2 of 3

- transition.aperture-blade-iris and transition.polygon-wipe: passed by the reader and by me → stay, changed (commit with the upgrades).
- transition.circular-iris-offset: the reader fails frame 1 (three quarters near-black void, a featureless gradient inside a small corner circle). I had passed it with a doubt. Fresh single-row fixer launched 10:35 UTC: a large ring crossing most of the frame with the incoming headline legible inside it.

## Second reads (10:35 UTC)

- text.cardstunt-crowd-seat-spell ✓ after the scrim fix: eyebrow crisp white over the top cards in all three stops; headline and paragraph on a dark ground; "RISE" spelled by the wave at 50% with cards still flipping at the ends, whole at 100%; WAVE 000/050/100%. → batch d.
- transition.projected-set-mapping-swap ✓ and transition.preloader-progress-line-expand ✓ (read 10:33 UTC; both to the independent read, batch c launched 10:34 UTC).

## Tooling (10:34 UTC)

- `sheet.mjs --wait` now prints "waiting for the gate to verify <id> (at most N s longer)" at once and every half minute, and a line when it gives up (`98b66f0c`). Run on a temporary probe pattern through a real wait and a forced timeout; the probe is gone. A script that does not parse never waits: such rows are left out of the wait and print their error at once (read in the code, lines 98 to 102 before the change).

## Independent read, batch c (10:38 UTC): 2 of 2

- transition.projected-set-mapping-swap: pass after the fix (the cut notes read as the sweep in motion) → good3.txt (121 ids).
- transition.preloader-progress-line-expand: the upgrade passes both reads → stays, changed.

## Upgrade read, image and ui (10:38 UTC): 2 pass

- image.hover-zoom-pan ✓: rest at 1.00×, leaned in and shifted at 1.50×, pushed on at 1.67×, with a scale readout on the print. The mosaic print is shared art, acceptable as a shop page's print.
- ui.badge-shimmer-new-pill ✓: the pill at rest, lit from the left, lit from the right, on a composed changelog page. The gate's change shares are 0.71% and 1.33% (one small mover on a still page), so the sheet keeps its note.
- Both to an independent read (batch e, launched 10:38 UTC).

## Brief (10:38 UTC)

- "What the curator rejects" gained three reasons (a first frame that shows almost nothing, copy wider than its panel or a scrim that stops short, sliced letters at an edge); "Bugs the gate keeps catching" gained four (a canvas translate given NaN, a bare component class matching a state class on the page root, hairline seams between clip-path bands, a duplicate data hook). The unverified `maxSettleMs` suggestion was left out.

## Independent second read, batch d (10:42 UTC): 2 of 2

- text.cardstunt-crowd-seat-spell and scroll.ames-room-forced-scale: pass after their fixes → good3.txt (123 ids). Wave 3: 28 of 33 good by both reads; five with fixers (ebru, planchette, labyrinth, bucket-wheel, great-red-spot).

## Independent read, batch e (10:42 UTC): 2 of 2

- image.hover-zoom-pan and ui.badge-shimmer-new-pill: the upgrades pass both reads → stay, changed.

## Second reads after the planchette+labyrinth and gl fixers (10:41 UTC)

- pointer.planchette-spirit-glide ✓: the sub-line is bright parchment with a gap above the board in all three frames; the planchette travels and the graphite trace grows from letter to letter, the touched letters lit. Changes 3.9% a stop, plain to see.
- gl.great-red-spot-churn ✓: the Spot is whole and clear of the copy panel in every stop (calm, churn, shear), HUD and headers legible.
- gl.bucket-wheel-strip-mine ✓ with a question: header and HUD legible on dark chips in every stop, the whole machine inside the first frame. In the third stop the FACE PROGRESS chip touches the copy panel's lower-left corner; the reader is asked whether that is a collision.
- pointer.labyrinth-tilt-steer ✗ new flaw: the copy is on dark ground and the whole toy is inside the frame, frame 1 has the marble at the lip of the first well and frame 2 reads FALLS 1 with the marble gone, but frame 0 shows no marble anywhere on the board. Small single-row fixer launched 10:44 UTC (at most 10 messages).
- Batch f (planchette, bucket-wheel, great-red-spot) launched 10:44 UTC.
- Cost note: the planchette+labyrinth fixer spent 3.0M (55 tool calls, a physics replica in a scratch folder), about the authoring share of six new patterns. From here a fix is one small round for layout, timing or colour; a row whose mechanic is broken is dropped and a reserve idea is authored instead.

## Spend (10:39 UTC, model_usage table)

- This week so far 630M of about 1.33B: agents 390M (4,238 requests), this session 240M (872). Since 08:21 UTC: agents 56M, this session 41M. About 700M remains until Thursday about 19:36 UTC.

## Upgrade read, gl (reported 10:42 UTC, upgrader 2.44M for three rows): 2 of 3 pass

- gl.post-lens-dirt ✓: amber lamp domes full of dirt (specks, whorls, scratches) that only surface in the light, three plainly different compositions (changed 27/52/60%), copy on its scrim.
- gl.shader-reaction-diffusion-spots ✓: a colony of cells on grained archival paper in different states from stop to stop (solid young cells, dark-rimmed rings, pale fading ones), headline and readouts legible. A pale cell sits behind the end of "Turing" in one stop; minor.
- gl.mars-dust-devil-particles ✗ (my read): the columns read as sprays of pale dots, not as rotating vortices; the three stops are the same picture with the dots moved (about 6% a stop); the small line at the top-left is faint. The upgrader's two rounds are spent. If the independent reader does not rescue it with something I missed, it goes to the gl retire list and a reserve idea is authored instead.
- Reader batch g launched 10:42 UTC (the three gl rows).

## Independent second read, batch f (10:43 UTC): 3 of 3

- pointer.planchette-spirit-glide, gl.bucket-wheel-strip-mine (the chip under the panel reads as one stacked unit), gl.great-red-spot-churn → good3.txt (126 ids). Wave 3: 31 of 33 good by both reads; labyrinth and ebru remain with fixers.

## Upgrade read, pointer and mixed (reported 10:42 UTC): 0 of 4 pass my read

- pointer.cursor-blur-idle ✗: the paragraph under the headline is cut by the bottom edge in all three frames ("stillness lets the" is the last line on screen); the copy column is so narrow that the headline sets in six lines. The reticle itself is good (a bloom at rest in frame 0, a crisp ring mid-glide in frames 1 and 2). Small fixer (widen the column; keep the type sizes).
- pointer.gesture-double-click-burst ✗: the copy promises "a burst of rings and stars"; the rings and spokes are there and no star is visible in frames 1 or 2. The spokes and rings run through the headline, the two lines under it and the bottom label in frame 1. The counter bump 128 → 129 and the composed poster are good. Small fixer.
- canvas.pipe-organ-standing-waves ✗: frames 1 and 2 are the same picture on this run (E4 speaking in both, 0.45% between them); the wave is a thin bright line on a dark page (32 to 35% painted). The upgrader's two rounds are spent.
- text.vertical-column-rain-glyphs ✗: one picture three times (the same field with other glyphs, 4.4% a stop), 9 to 10% painted, so the gate's "nearly empty frame" note stands for good.
- Fixers for the two pointer rows and a reader for the two others launched 10:43 UTC. A row I fail is not kept whatever the reader says; the reader's view decides between one more fix and a replacement.

## Second read, ebru (after the third fixer, 10:44 UTC): pass

- pointer.ebru-comb-feather-marble ✓: frame 1 the comb mid-pass with straight lanes behind it and the first streak drawn out; frame 2 the bent part: the green streak ends in a curled feather, the purple lanes bend into a chevroned bundle, and a fan of coloured lines curls round the pins. No clumps at the pins. The copy's promise (chevrons and curls) is now in frame 2. An empty dashed dock stays where the comb started; it reads as the comb's resting place. Changes 3.3% a stop (hint only, light page). → independent second read, batch second-g, launched 10:44 UTC.
- transition.state-copy-code-confirm appended to the transition retire list (82 to replace there): its replacement is one reserve idea.

## Independent read, batch g (10:45 UTC): 1 of 3

- gl.shader-reaction-diffusion-spots: both reads pass → stays, changed.
- gl.post-lens-dirt: the reader fails one defect I had missed: in frame 0 a bright flare disc bleeds over the scrim's top edge and washes the eyebrow out after "GRIME STU". Small fixer launched 10:45 UTC.
- gl.mars-dust-devil-particles: both reads fail it (the reader finds the plumes read as columns but the kicker is an unreadable smudge and the readout sits on the dust with no scrim; I find no vortex and one composition three times). Two rounds are spent → replace: appended to the gl retire list (64 there); one reserve idea.

## Independent read, mixed-1 (10:45 UTC): 1 of 2

- canvas.pipe-organ-standing-waves: the reader passes it (three different pictures to its eye, the wave recognised, showreel grade). I fail frames 1 and 2 as one note twice (E4 in both, 0.45% apart). Cause worth one small round: a melody step of 0.85 s is longer than the 0.65 s between the second and third captures, so those two always fall in one step. Fixer launched 10:45 UTC: a step of 0.65 s (or stepMs equal to the melody step) so three captures land on three pipes.
- text.vertical-column-rain-glyphs: both reads fail it (under-inked, about one painted pixel in ten, one picture three times) → replace: appended to the text retire list (134 there); one reserve idea. Its enlarged state is committed as it stands on disk, queued for replacement.
- Replacements queued so far: transition.state-copy-code-confirm, gl.mars-dust-devil-particles, text.vertical-column-rain-glyphs.

## Ebru, second reader (10:47 UTC): fails again on the same promise

- pointer.ebru-comb-feather-marble ✗: the dragged ink is combed and feathered, not clumped, and the three stops differ; but the purple lanes only undulate and the green mass tapers into whiskers: nothing in the last frame can be named a chevron or a curl. I had passed it too leniently.
- Three fix rounds are spent on the art. A bend big enough to read means letting lanes leave their bands, which is the mechanics the first two rounds repaired. Decision: make the page honest. A small agent changes the sentence (and the summary and tags where they promise chevrons or curls) to say what the art does; nothing in main.js. Then my read of the first frame and an independent read.
- Correction: the times in the notes from about 10:35 on had run ahead of the clock; they are set right from the date output above.

## Second read, labyrinth (after the small fixer, 10:48 UTC): pass

- pointer.labyrinth-tilt-steer ✓: frame 0 the steel marble waits at its start beside the top rim (TILT 5.6°, FALLS 0); frame 1 it is on the lip of the first well (TILT 1.6°); frame 2 it is gone and the chip reads FALLS 1, FELL — RESTART. The whole toy is inside the frame and the copy sits on dark ground. The fixer's note that the earlier frames had shown a marble in frame 0 is wrong: the frames I read at 10:41 UTC (verified 10:36) had none; the cause was the mesh being created at the group's origin, inside the board. → independent second read with ebru.

## Second read, cursor-blur-idle (after the small fixer, 10:48 UTC): pass

- pointer.cursor-blur-idle ✓: the headline sets in two lines and the paragraph is whole above a HUD row in all three frames; frame 0 IDLE with a blurred halo at the plate's corner, frame 1 SOFTENING 11.5 px, frame 2 SHARP 0.0 px with the crisp ring. The reticle crosses the end of the paragraph in frame 2, as a cursor does; the letters stay on top. Small plate captions at its lower corners are tiny; left as they are. → independent read.
- Independent read, batch h (10:49 UTC): labyrinth and cursor-blur-idle.

## Second read, pipe organ (after the small fixer, 10:49 UTC): pass

- canvas.pipe-organ-standing-waves ✓: one line changed (the melody step 0.85 → 0.65 s, equal to the gate's capture step). Frame 0 C4 speaking, frame 1 E4, frame 2 G4, each with a bright standing wave, a glowing mouth with ripples and its label lit; the pipes are about 58% of the viewport height. The sheet keeps its "stops barely differ" note (1.8% a stop: one pipe's glow on a dark page). → independent read with the next rows.

## Second read, lens dirt (after the small fixer, 10:50 UTC): pass

- gl.post-lens-dirt ✓: the scrim's top is now opaque, so the eyebrow "OPTICS — GRIME STUDY" reads whole in all three frames while the flare disc behind it shows only as a dim circle. The dirt (specks, whorls, scratches) surfaces in the light as before; three plainly different compositions. → independent read with the next rows.

## Independent read, batch h (10:51 UTC): 2 of 2

- pointer.labyrinth-tilt-steer → good3.txt (127 ids). Wave 3: 32 of 33 good by both reads; only ebru remains, with the agent that is making its sentence honest.
- pointer.cursor-blur-idle: the upgrade passes both reads → stays, changed.
- Reader batch i launched: pipe organ and lens dirt after their fixes.

## Independent read, batch i (10:52 UTC): 2 of 2

- canvas.pipe-organ-standing-waves and gl.post-lens-dirt: both reads pass after their fixes → stay, changed.
- Fillers: 9 of 14 kept after an upgrade (aperture-blade-iris, polygon-wipe, preloader-progress-line-expand, hover-zoom-pan, badge-shimmer-new-pill, shader-reaction-diffusion-spots, cursor-blur-idle, pipe-organ-standing-waves, post-lens-dirt), 3 to replace (state-copy-code-confirm, mars-dust-devil-particles, vertical-column-rain-glyphs), 2 still with fixers (circular-iris-offset, gesture-double-click-burst).

## Ebru after the sentence change (10:52 UTC): my read pass

- pointer.ebru-comb-feather-marble ✓: the paragraph now reads "Ink floats on thickened size; a brass-pin rake combs each drop it crosses into fine parallel strands that feather at their ends. Click to lift the finished print whole." (four lines, clear of the drop row); the published summary says the same; the art is unchanged (rest, comb mid-pass with strands drawn, the green drop combed into a feathered streak). → final independent read, batch j launched 10:52 UTC.
- The agent used 17 tool calls and 9 messages against a budget of 12 and 8: my example sentence wrapped to a fifth line that ran behind a drop, so it shortened the sentence and ran the gate a second time. A coordinator's example is a starting point; this one was too long.

## Second read, offset iris (after the second fixer, 10:53 UTC): pass with a doubt

- transition.circular-iris-offset: frame 1 now shows the incoming page whole inside the ring (headline, copy, picture, trigger legible), with the glowing arc leaving through the left edge and a dark crescent outside it: the iris at about 87% of its travel at the 1.08 s capture. The pass is in the still, but late; frames 1 and 2 differ by the arc and the crescent only (0.17% by the gate). The sheet's note ("the pass is over before the second capture... hold it longer") gives the right advice for once. → independent read with the question put squarely (launched 10:53 UTC); two rounds are spent, so a fail means replace.

## Wave 3 closed (10:54 UTC): 33 of 33 good by both reads

- pointer.ebru-comb-feather-marble: the final independent read passes it (the sentence describes the frames; the ink is combed and feathered; three plainly different pictures) → good3.txt. 128 good over waves 1 to 3; 95 swapped so far.
- Swap rehearsal follows: per category, good minus already retired.

## Independent read, offset iris (10:54 UTC): pass

- transition.circular-iris-offset: the reader passes it (a late-in-motion frame with a plainly visible sweep; keep) → both reads pass → stays, changed.
- Swap rehearsal, first try: my count of retired rows was wrong (retired3.txt holds one timestamped line a swap, with ids like gl:name), so the tool was asked to retire every good row; its guard refused ("603 patterns on disk; retiring 9 would take it below 600"). Nothing changed. Second try with the count read from the ids after the timestamp.

## Two upgraded rows are repeats (10:56 UTC)

- The rehearsal showed gl.shader-reaction-diffusion-spots next on the gl retire list: it is one of the 14 fillers I sent to an upgrader and kept. transition.aperture-blade-iris is on the transition list too. The verdict files say why: both are family repeats (the third Gray-Scott colonies row; the same six-blade shut-and-reopen as a kept iris), not weak executions. An upgrade does not cure a repeat, so neither is exempt: both are retired in their turn and replaced by new ideas. The upgrades spent on them (about 0.8M and 0.5M) were wasted: the fillers pass did not exclude rows already on the retire lists.
- Rule from here: before a filler goes to an upgrader, check it against the retire lists and the family verdicts.

## Wave 3 swapped and committed (10:56 UTC)

- retire3 took 3, 3, 3, 6, 6, 6, 3, 3 (canvas, gl, image, pointer, scroll, text, transition, ui): every category is at 600 on disk. Build --strict: 4,800 patterns, 4,800 verified; 565 cards play at full size, 96 more while their card is phone-sized. Health: gallery up on 4174, watcher running, every category 600 of 600.
- Stage 3: 128 good, 128 swapped and retired of 762 (+3 queued by the fillers pass).

## Second read, kudos burst (after the small fixer, 11:01 UTC): pass

- pointer.gesture-double-click-burst ✓: four-point stars in ink, coral and gold are visible among the rings and beyond them in both captured frames (they were integrated per animation frame and had stayed behind the badge under the gate's sparse frames; now a function of elapsed time). The counter goes 128 → 129; the burst's rings and spokes break around the headline, the lede, the kicker and the bottom label (paper-coloured halos). The stars are modest crossed ticks rather than bold shapes; the independent reader is asked about them. → independent read, batch l launched 11:01 UTC.

## Gallery probes on the rebuilt catalog (11:03 UTC)

- Phone (e2e3phone, 390×844 at density 2): every check passed (one column of cards, search, pager, a card-size pattern playing in its card, a listed pattern opening the viewer at 1280×720 inside, Open, no error).
- Play (galleryplay3, 8 cards a category): 106 cards run, 0 failed, 10 at full size.
- Desktop (e2e3): 2 of 46 checks failed, both from rules older than the gallery: (1) the header reads "4,800 of 5,433 verified" because the progress line counts the backlog's unbuilt ideas, which is expected while 637 ideas are queued; (2) "every visible card is complete" required every Play button to read "Play live", but canvas.ant-tunnel-burrow-network is one of the 565 patterns that play at full size and its button rightly reads "Play full size" (found with cardcomplete3.mjs, written for this: it lists the cards on a page that are not complete). Both rules are corrected in the probe (the first still requires all 4,800 to be verified); the gallery is unchanged. Rerun in progress, then the phone-size card probe on the 128 new rows (cardsmoke3.mjs now takes an id file after "@").

## Kudos burst, independent read (11:03 UTC): fails

- pointer.gesture-double-click-burst ✗: the reader finds the burst's hairline spokes still crossing the kicker, the sub-copy and the caption in frame 1, and in frame 2 a ring arc and two stars on the kicker and a spoke through "A second,"; many of the smaller stars read as stray ticks. I had passed it on the halos around the letters; the reader is right that the small grey kicker is the weak spot. The row has had its upgrader's round and one fix round → replace: appended to the pointer retire list, one more pointer idea merged into the backlog.
- Fillers, final count: 8 kept after an upgrade; 6 to replace (state-copy-code-confirm, mars-dust-devil-particles, vertical-column-rain-glyphs, gesture-double-click-burst; and, as family repeats, shader-reaction-diffusion-spots, retired, and aperture-blade-iris, still listed).

## Loom row, second small fix (11:18 UTC): my read pass

- gl.loom-shuttle-weft-race ✓: the readout is a dark chip at the bottom right with "WEAVING" over "PICK 01/12 · OPENING SHED" on separate lines in every stop, legible over the warp; the third stop's caption is light text on a dark panel, clear of the cloth roll. Three plainly different views. The clamp on the camera path parameter is untouched; both card-size probes ok. → independent read (launched 11:18 UTC). The two flaws had passed both reads in wave 1.
- Wave 4 is claimed (12 files, 36 patterns: ui-3, image-3, canvas-3, pointer-4, scroll-4, text-4, pointer-5, scroll-5, text-5, text-6, transition-8, gl-8) and launches when this row has passed both reads.
