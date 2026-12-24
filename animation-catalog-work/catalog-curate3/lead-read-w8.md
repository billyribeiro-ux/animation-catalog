# Wave 8 — lead's record (39 rows in thirteen files of three)

Started being built 2026-12-12 22:27 UTC, before wave 7 closed; nothing dispatched until wave 7 is closed and verified.

## Files
- text-16: concrete-stamp-wet-imprint, tiler-grout-float-wipe, glitter-pour-excess-tip
- text-17: teleprompter-glass-scroll, papercut-lightbox-depth, reverse-glass-backpaint-layers
- pointer-12: freight-elevator-counterweight, rov-umbilical-dive, corkscrew-worm-extract-pop
- pointer-13: sailboat-heel-wake, penny-farthing-courier, fire-hose-recoil
- scroll-12: medieval-t-o-map-illuminate, dymaxion-net-unfold, maglev-levitation-gap
- scroll-13: semaphore-arm-aspect-drop, nautical-chart-position-fix, level-crossing-boom-cycle
- canvas-7: tide-pool-surge-cycle, mangrove-propagule-islands, radiolaria-haeckel-plate
- image-7: gum-bichromate-brush-coats, waist-level-ground-glass-flip, view-camera-bellows-tilt-swing
- ui-8: lotto-ball-tumble, deadbolt-thumbturn-throw, breaker-panel-lever-trip
- transition-14: marionette-bar-string-lift, gilt-frame-drop-hang, corset-lace-cinch-swap
- transition-15: masquerade-mask-lift-off, tape-splice-block-join, vacuum-feeder-sheet-lift
- gl-15: tidal-disruption-star-stream, pantograph-catenary-spark-run, silver-mirror-tollens-bloom
- gl-16: hovercraft-skirt-cushion-hover, reentry-plasma-sheath, candle-dip-wax-layers
- ids in `w8-ids.txt`; built with `queue.mjs` (sizes positional: text 17 files, pointer 13, scroll 13, canvas 7, image 7, ui 8, transition 15, gl 16).

## Vetting before dispatch
- `briefpairs.mjs assign/<file>.txt 0.15 5` on every file, read through the neighbours' briefs on disk (`catalog-curate3/briefpairs-w8.txt`, `briefpairs-pick-w8.txt`, `briefpairs-w8-new.txt`).
- 9 of the 39 stock rows dropped as repeats (drop3): pounce-dust-cartoon-transfer, magnetic-poetry-fridge, enamel-one-shot-brush-fill, hot-wire-foam-melt-kerf, spinning-top-precession, bronze-foundry-pour-cool, breakaway-sugar-glass-shatter, wirephoto-transmission-print, vaudeville-hook-yank-off.
- Of 27 never-used ideas picked to replace them, 20 repeated rows on disk too; dropped for good with the new `tools/dropidea3.mjs` (list in `dropped-ideas3.txt`). **pick3 flags an idea only while it is in the backlog, so a dropped row came back as clean on the next pick**: the earlier cleanup also removed every `dropped3.txt` id from the names and lens files (backup `backup-names-1797114231148`).
- Kept though a near row exists, for the reviewers' eye: freight-elevator-counterweight (four elevator rows), papercut-lightbox-depth (scroll.layered-paper-cutout), view-camera-bellows-tilt-swing (two tilt-shift focus rows), deadbolt-thumbturn-throw (the bolt throw of ui.pin-tumbler-key-cutaway), marionette-bar-string-lift (pointer.drag-marionette-limbs), gum-bichromate-brush-coats (text.cyanotype-sun-exposure), tape-splice-block-join (image.rewind-tape-jitter-scrub), vacuum-feeder-sheet-lift (scroll.paper-stack).

## The next wave's candidates, pre-checked 22:31 UTC (nothing claimed)
- `w9-preview.txt`: the next 39 unclaimed stock rows (text, pointer, scroll, transition, gl 6; canvas, image, ui 3), checked with briefpairs (`briefpairs-w9-preview.txt`).
- 14 dropped as repeats (drop3): soap-film-interference-type, sign-tungsten-bulb-chase, ghostsign-restoration-layers, heliograph-glint-signal, optical-telegraph-relay-towers, baggage-belt-suitcases, switch-points-throw, escalator-comb-plate, blacksmith-forging-draw-taper, diatom-frustule-slide, teletext-sixtel-decode, overhead-transparency-roll, film-develop-tank-agitate, rug-pull-inertia-slip.
- 25 kept in `w9-kept.txt`. Still to find: text 3, pointer 3, scroll 3, canvas 1, image 1, transition 3. A vetting agent walks the stock under `VET3-PROMPT.md`.
- **The older stock repeats rows on disk about a third of the time** (9 of 39 in wave 8, 14 of 39 here): vet every wave before dispatch.
- `tools/desc3.mjs <ids>` prints a pattern's description from pattern.json or catalog.json (older rows keep it only in the second).

## The next wave's rows are complete 22:40 UTC
- Vetting agent (1.24M, 42 tool calls, report `vet/w9-report.txt`): 14 found for 14 needed; 26 more stock rows ruled repeats and dropped with drop3; `scroll.star-fort-bastion-plan` left in stock as doubtful. No category ran dry.
- `w9-kept.txt` now holds the next wave's 39 rows: text 6, pointer 6, scroll 6, transition 6, gl 6, canvas 3, image 3, ui 3. Build its assign files by hand from this list when the wave starts, then set claims.
- Name to fix before dispatch: `text.busblind-crank-destination-roll` reads as a typo (bus-blind).

## Dispatch 23:19 UTC on 2026-12-12
- Wave 7 closed and committed (`de09480c`) at 23:18 UTC with 291M of the week's allowance left. First five authors: text-16, pointer-12, scroll-12, transition-14, gl-15. The other eight files follow as these finish.
- Rows kept with a near row on disk, for the first readers' eye: freight-elevator-counterweight, papercut-lightbox-depth, view-camera-bellows-tilt-swing, deadbolt-thumbturn-throw, marionette-bar-string-lift, gum-bichromate-brush-coats, tape-splice-block-join, vacuum-feeder-sheet-lift.

## 23:38 UTC — pointer-12 (author: two gate runs; all three fresh; clock check clean)
- Pair rule: the ROV beside pointer.field-constellation-web-link 0.23 and pointer.drag-tether-anchored-panel 0.21: a tether's sag is the shared mechanic, the scene is its own. No repeat.
- pointer.rov-umbilical-dive: pass on my read. Surface, dive in progress with a catenary sag and a bubble trail, then hovering over the wreck on a taut line; readouts agree. The brief's second still ("deep on a taut line") arrives with the wreck in the last frame rather than in the middle one.
- pointer.freight-elevator-counterweight: fail on two small defects. (1) Middle stop: the "CALL" tag beside the call ring (about x 662 to 688, y 336 to 350) is dark red on the dark shaft, unreadable at full size. (2) The plate at the shaft head (about x 1015 to 1138, y 65 to 110) holds two blank grey bars. The cage, counterweight and cables in opposition, the open gate at the call and the gate parting at the last stop are right.
- pointer.corkscrew-worm-extract-pop: fail on one defect. The readout block at the lower left (x 70 to 360, y 580 to 670) straddles the table's edge and its three labels (SERVICE, CORK, SERVE AT) are nearly invisible at full size; the values are legible. The poised worm, the dust at the pull and the pop with its ring and the wine down the shoulder are right.
- First reader launched on the three rows; fixers follow with the union of lists.

## 23:41 UTC — scroll-12 (author: two gate runs on two rows; all three fresh; clock check clean; pair rule: no pairs)
- scroll.medieval-t-o-map-illuminate: pass on my read, one crop pending (a hairline vertical seam at about x 822 through the folio at the last stop). Bare parchment circle, half-lit map with the T under gold, then the fully lit orbis: gold T, Jerusalem with its halo, eight winds on the rim, three continents named, a griffin and a whale in the margin, drop caps gone gold.
- scroll.maglev-levitation-gap: pass on my read. On its wheels with the coils idle; risen into the glowing gap with the coils lit and eddy arcs, chip 042 mm; a streak with ghost copies passing the lit platform, 501 km/h.
- scroll.dymaxion-net-unfold: **dropped** (drop3). The globe is a serrated block, the middle stop a burst of overlapping shards, the flat end scattered patches of synthetic land with stray ink lines across it: not "one great continent outlined in ink". The author had named the stray lines and a fix for them; the rest is the row's hinge, so a reserve idea replaces it rather than a rebuild.
- First reader launched on the two kept rows (`review5/w8-scroll-12.txt`). canvas-7 author launched.

## 23:42 UTC — pointer-12 after the first reader
- First reader (0.24M): 3 of 3 looked right. My two fails stand (a reader passing is not a pass): elevator (CALL tag unreadable, blank plate) and corkscrew (readout labels invisible) go to one two-row fixer with my list.
- pointer.rov-umbilical-dive: good on both reads, added to `good3.txt`.

## 23:43 UTC — text-16 (author: two gate runs; all three fresh; clock check clean)
- Pair rule: the concrete stamp beside text.road-marking-striping 0.17 and text.canvas-sand-pour-settle 0.16: a shared surface, not a shared action. No repeat.
- text.concrete-stamp-wet-imprint: pass on my read. Fresh pour with the screed and the stamp rack, E and L tamped with bleed water and the M stamp mid-press, ELM ST crisp in the cured slab.
- text.tiler-grout-float-wipe: pass on my read. GLAZE set in tiles on dark mastic, the field hazed white behind a stepped wet edge with the float riding it, the word again on white grout with the tools parked.
- text.glitter-pour-excess-tip: fail on one defect. Middle stop: the falling glitter (x about 370 to 800, from the top edge) passes over the last words of the headline and over the lede. Also at the last stop the tipped card's top-left corner (about (207, 172)) sits within a few pixels of the lede's baseline. The glue word, the pour and the tipped card with only the crystalline word left are right.
- First reader launched on the three rows; the glitter row goes to a fixer with the union of lists.

## T-O map crop
- scroll.medieval-t-o-map-illuminate: a faint hairline runs the full height of the folio at about x 822 (the edge of the raking light): a small defect by the seam rule. The griffin and the whale read as marginal doodles in the manner. Waiting for the reader's list before one fixer.

## 23:43 UTC — scroll-12 after the first reader
- First reader (0.16M): 2 of 2 looked right. scroll.maglev-levitation-gap: good on both reads, added to `good3.txt`. scroll.medieval-t-o-map-illuminate: my seam finding stands (the crop shows a straight hairline at about x 822 the full height of the folio); one-row fixer launched.

## 23:44 UTC — scroll reserve
- scroll.sourdough-proof-oven-spring takes the Dymaxion place: a stock row, fresh against the catalog (no bread or oven row on disk); the other candidates repeated rows (seaplane beside the hydrofoil's rooster tail, a fourth descent scroll, star fort beside the cadastral plan). Ruled out of the candidates and left in stock: wine-vintage-crush-to-cask, scale-figures-site-populate, parking-spiral-descent, seaplane-hull-takeoff, star-fort-bastion-plan.
- Every id in `dropped3.txt` and `dropped-ideas3.txt` removed again from the names and lens files (81 rows; ideas dropped after the first cleanup were being offered as clean).

## 23:49 UTC — text-16 after the first reader
- First reader (0.2M): 2 of 3. text.concrete-stamp-wet-imprint: good on both reads, added to `good3.txt`. text.tiler-grout-float-wipe: the reader found a stray dark dot at the white field's bottom-right inner corner at the end stop (the author's 4 px sliver), which I had let by: a defect by the reader's crop, so the row goes to the fixer with the glitter row.

## 00:06 UTC — second reads of three repaired rows (all fresh)
- scroll.medieval-t-o-map-illuminate (fixer: one gate run, 0.3M): the crisp 1.5 px bar of the raking light is now a soft band; no seam at any stop. Pass.
- pointer.freight-elevator-counterweight (fixer: one gate run for both rows, 0.62M): the CALL tag is gone (the ring and its number remain), the plate reads NO. 7 / 1800 KG. Pass.
- pointer.corkscrew-worm-extract-pop: the readout block sits on an opaque cream card with SERVICE / CORK / SERVE AT as plain as the values. Pass.
- Waiting for the tiler and glitter rows, then one second reader for the five.

## 00:10 UTC — scroll.sourdough-proof-oven-spring (reserve for dymaxion; author 0.80M, two gate runs of its own)
- Gate fresh 00:06:54, ok; clock check clean over all wave-8 ids; pair rule: no pairs.
- Frame 0: jar, three labelled rubber bands, dough under Mark 1, 00:00 BULK PROOF. Frame 1: boule filling the oven mouth, five scores, steam, 09:35 OVEN SPRING. Frame 2: mahogany loaf, crumb face with alveoli, tilted slice on the counter, 14:00 THE CUT. Copy untouched in all three. Pass on my read.
- Its first reader is batched with scroll-13's three rows (one reader for four scroll rows).
- text.tiler-grout-float-wipe and text.glitter-pour-excess-tip after the fixer's gate (00:08): the stray dot is gone, the float has left the field; the pour stays off the headline and lede, the tipped card clears the lede by about 25 px, the excess spills off the lower-right corner. Both pass my read; the second reader for the five repaired rows waits for the fixer's report.

## 00:13 UTC — canvas-7 first read (author 1.58M, two polish rounds of its own)
- All three gates ok and fresh; clock check clean. Pair sheet: tide-pool against canvas.hot-spring-travertine-terraces (0.18) is another scene and another action (terraces filling in sequence against one pool's tide cycle): not a repeat. tide-pool against mangrove: nothing shared.
- canvas.tide-pool-surge-cycle: overflow (foam at the rim, three spill streams, 111%), feeding bloom (four open anemones, 85%), exposed (dark basin, central puddle, shut striped domes, 21%). The brown blades in the drained basin are the same weed that shows green in the full pool (crop). Pass.
- canvas.mangrove-propagule-islands: eleven seeds afloat root-down (ADRIFT 11), nine upright sprouts on a mud mound (ROOTED 9, SILT 32%), the islet with nine saplings, bow wave and wake (SILT 100%). Pass.
- canvas.radiolaria-haeckel-plate: the six-figure plate, Fig. 4 enlarged upright with brackets and a × 2.4 bar over the dimmed plate, the grid reseated in new poses. The enlarged figure crosses two dimmed captions by design; the lower-right corner (bracket, scale bar, dimmed caption) does not touch (crop). Pass.
- canvas first reader launched; scroll.sourdough's first read is batched with scroll-13.

## 00:14 UTC — transition-14 and image-7 first reads
- transition-14 (author 1.50M): gates ok and fresh; clock check clean. Pair sheet: marionette against gilt-frame (0.18) share only lines from above; one carries the old page away, the other frames the new one: not twins. gilt-frame against hero-to-grid, marionette against peppers-ghost: nothing shared.
  - transition.marionette-bar-string-lift: Pass on the whole; my list for the fixer: frame 1, the three strings end on nothing (one above the eyebrow, one in the gap between headline and lede) and no hook is drawn: weak.
  - transition.gilt-frame-drop-hang: dashed outline and hook; the frame swinging on two wires; level with the canvas, plaque and label. Pass.
  - transition.corset-lace-cinch-swap: my list: frame 2, the page says "the eyelets stay on the seam for the next fitting" (index.html) but shows no eyelets and no seam: off-brief (the brief's third still is "released", its text "the laces slacken onto the new page"); frame 1, the cinch is a uniform scale-down of the page with no waist and no folds: weak.
- image-7 (author 2.03M): gates ok and fresh; clock check clean. Pair sheet: gum-bichromate against image.mezzotint-burnish-velvet-black (0.19) has the same layout but is another craft with the opposite hinge (coats added, light to dark, against light scraped out of black): kept, the reader looks too. gum-bichromate against webgl-paint-roller-wipe: nothing shared.
  - image.gum-bichromate-brush-coats: pale veil, streaky second coat, sepia print; list and footer track each coat. Pass.
  - image.waist-level-ground-glass-flip: hood closed; dim reversed sail on the glass; magnifier down, sail righted and bright. Pass.
  - image.view-camera-bellows-tilt-swing: bottle alone; standard tilted, plane line climbing; all five sharp. My list: frame 1, the readout names the cup as sharp while it still looks soft: weak.

## 00:27 UTC — second reader on the five repaired rows (0.16M): 4 of 5
- Pass: scroll.medieval-t-o-map-illuminate, pointer.freight-elevator-counterweight, text.tiler-grout-float-wipe, text.glitter-pour-excess-tip (both reads pass; added to good3.txt).
- pointer.corkscrew-worm-extract-pop — reader: first and middle stops near-identical (a few dust specks, a slightly raised lever), frame 1, weak. A new defect, not the one that was fixed: one targeted remedy.

## 00:27 UTC — ui-8 first read (author 2.01M)
- Gates ok and fresh; clock check clean. Pair sheet: deadbolt against ui.volume-knob-rotary-dial (0.21) and ui.animated-toggle-switch-pack (0.17): another scene and another hinge (the bolt travelling and seating). Not a repeat.
- ui.breaker-panel-lever-trip: nine levers up under the lit tube; garage lever down with red window, glow and label; room black with the panel legible, load 3.8 A. Pass.
- ui.deadbolt-thumbturn-throw: my list: frame 1, the knob has already turned but no bolt is visible at all (crops of the three frames: the mortice window is empty at 0 and 1, the racked bar only at 2): the brief's middle still (bolt part-way out) has no still. Off-brief.
- ui.lotto-ball-tumble: churning globe; ball 7 stamped while 19 settles and 3 enters the chute; six nested and stamped. My list: the globe carries the numbers 2 and 11 twice (crop of frame 0): weak.

## 00:28 UTC — canvas-7 first reader (0.11M): 2 of 3
- Pass on both reads: canvas.tide-pool-surge-cycle, canvas.radiolaria-haeckel-plate (added to good3.txt).
- canvas.mangrove-propagule-islands — reader: subject too small (cluster about a quarter of the frame width, lower two-thirds bare), frame 0, weak; stops barely differ, frames 1 and 2 read as one, frame 1, weak. I had seen the smallness at first read and let it by: the reader is right. One fixer (camera closer; silt and the mud key visibly building between the stops).
- corkscrew: one targeted fixer for the middle still (worm sunk into the cork, dust, the cork part-way out, the lever plainly raised; the last frame unchanged).

## 00:32 UTC — gl-15 first read (author 1.80M)
- Gates ok and fresh; clock check clean.
- gl.tidal-disruption-star-stream — DROPPED as a repeat of gl.roche-limit-shred-ring (pair rule 0.17): a body drifts too close to a more massive one, stretches under the tide and unspools into an arc around it; two of three stills could be swapped. The pre-dispatch vetting missed it: the briefs share almost no words. Idea also removed from the names and lens files.
- gl.pantograph-catenary-spark-run: raised; arc flash at the shoe with the wire kicked (2.60 kA); clean wire (300 m). Pass.
- gl.silver-mirror-tollens-bloom: frames 0 and 1 good (clear flask, stand and burette; milky film with its rise line). Frame 2 reads as a white glazed flask with one dark smear: the copy promises the bench, the window and the lamp in its coating. The author said so itself. My list also: the footer label is faint on the bench; the italic "chrome" is dim on the wall. One fixer.
- Reserve for the dropped row, vetted by hand (briefpairs over seven unused gl ideas): bronze pour (the type-casting row's craft) and helicopter (the downwash row) are repeats; excavator is the bucket-wheel miner again. gl.rolling-mill-hot-scale is clean: no steel, rolling or forging row on disk or in waves 8 and 9.
- image-7 first reader (0.15M): 3 of 3. My one note (view camera frame 1: the cup named sharp while soft) stands for a few-line remedy of mine.

## Wave 9 files built at 00:29 UTC
- text.busblind-crank-destination-roll renamed to text.bus-blind-crank-destination-roll in the backlog, the names and lens files and the wave 9 lists (backup catalog-curate3/backup-names-*).
- Thirteen files from w9-kept.txt: text-18/19, pointer-14/15, scroll-14/15, canvas-8, image-8, ui-9, transition-16/17, gl-17/18; ids in w9-ids.txt (39).

## 00:33 UTC — transition-14 first reader (0.19M): 2 of 3
- Pass on both reads: transition.gilt-frame-drop-hang.
- transition.corset-lace-cinch-swap — reader and I agree: frame 2 has no laces, eyelets or seam against the page's own copy (off-brief). The reader found the gathered page fine; my note (a straight-sided column, no waist) goes in the union. One fixer.
- transition.marionette-bar-string-lift — reader: nothing wrong. My note (strings ending on nothing) goes to a zoomed crop before I decide whether it stands.

## 00:35 UTC — marionette ruled; view camera remedy of mine
- transition.marionette-bar-string-lift: zoomed crops of frame 1 show the three strings ending on the page's parts (the eyebrow, the top of the lede's first line, the plate's edge). My note was wrong on the facts and is withdrawn; the reader's pass stands. Good on both reads (added to good3.txt), with transition.gilt-frame-drop-hang.
- image.view-camera-bellows-tilt-swing: the readout named a subject sharp up to 0.099 from its depth, where the row's own blur table gives 4.5 px (the pear at the first stop, the cup at the second). Threshold lowered from ERR_RANGE * 0.45 to ERR_RANGE * 0.3 (at most 2.2 px; all five still named at the last stop by arithmetic). Backup fix/view-camera-lead/main.before-lead.js. One gate run, then my read of the frames.

## 00:41 UTC — view camera after my one-line remedy (gate 00:35:44, no warnings)
- Frame 0: SHARP: BOTTLE, the pear visibly soft. Frame 1: BOTTLE → PEAR, the cup still soft. Frame 2: ALL FIVE. Nothing else moved. Pass on my read; goes to the batched second reader.
- image.gum-bichromate-brush-coats and image.waist-level-ground-glass-flip passed my read and the reader's: good (added to good3.txt).

## 00 UTC — wave 9 vetted a second time, after wave 8's rows reached the disk
- Pair rule at 0.15 over all thirteen files: nothing. A name-word sweep for each idea (the check that would have caught the star stream) raised five, all kept after reading both sides: cadastral against planimeter (the same ground, another action: the sheet filling against one boundary traced by an instrument); ultrasound against the sonar scopes and the bathymetry waterfall (a clinical wedge of speckle built by a rocking probe); the tally wall against the chalk-drawing row and the KPI counter; the fissure eruption in phases against the lava-flow crust rows and the geyser; the bus blind against the split-flap boards (the vetting agent's ruling).
- Lesson: a repeat can sit under two briefs that share no words. For every wave from now on: the pair rule, then a name-word sweep by keyword per idea, then the descriptions of anything that names the same thing.

## 00:50 UTC — ui-8 first reader (0.21M): 3 of 3
- Pass on both reads: ui.breaker-panel-lever-trip (added to good3.txt).
- ui.deadbolt-thumbturn-throw — the reader calls the middle stop "bolt not yet emerged, legitimate mid-motion"; I read a knob that has finished its turn with no brass in sight, so the brief's middle beat has no still. My note stands, in the union. ui.lotto-ball-tumble — my note (the numbers 2 and 11 each on two balls) stands. One fixer for the two rows.

## 00:52 UTC — transition-15 first read (author 1.90M)
- Gates ok and fresh; clock check clean. Pair sheet: masquerade against page-svg-mask-torn-paper (0.26), spotlight-twin-circle-merge (0.20) and page-overlay-slide-away (0.18) are all a cover removed by another mechanic (a torn sheet sweeping down, a spotlight merge, an overlay sliding away); the mask lifting on its ribbon with a carried slice is its own. vacuum-feeder against page-card-deck-slide-over (0.17): a sheet lifted by suction and slapped down against a card sliding up. tape-splice against finish-tape-snap-break (0.16): a race tape against a film splice. No repeat.
- transition.masquerade-mask-lift-off: mask on; the mask lifted high with a torn slice of the old page below it and the ribbon's tip at the top edge; the new page bare. Pass on the whole. My note: frame 1, the carried slice floats about 35 px below the mask's chin with nothing joining them (crop), so "carrying" is not legible in a still.
- transition.tape-splice-block-join: my list: frames 0 and 1, the tape strip crosses its own job ticket and cuts its plate and the lower part of the MAKE THE CUT button (crop); frame 1 shows the butt joint only, while the page's copy names "one strip of splicing tape", which no frame shows. Frame 2 (the oxide page with the seam running through it, PLAY 00:03:47) is good.
- transition.vacuum-feeder-sheet-lift: pass on the whole. My notes: frame 0, the proof sheet's footer "150 gsm" runs into its plate; frame 1, the page's "gripped at full speed" has no still (the gripper bar stands where it did in frame 0).
- First reader launched; one fixer for the file after its list.

## 00:56 UTC — pointer-13 first read (author 1.52M)
- Gates ok and fresh; clock check clean. Pair sheet: fire-hose against pointer.iron-steam-wrinkle-press (0.21) and pointer.field-fountain-plume-hold (0.16): another scene and another hinge (droplets arcing up and raining back against recoil and dousing a facade). Not a repeat.
- pointer.penny-farthing-courier: standing start; leaning at 10 mph with the rim blurred and the bell ringing; arrived, crisp, at 0 mph. Pass.
- pointer.sailboat-heel-wake: my list: TRIM reads LUFFING in all three stills, also in the two where she is heeled and driving with 2 and 6 kn of wind, against the page's own copy; no still shows the sail filled ("heeled hard, rail down"), and the heel grows from 13 to 19 degrees toward the last still instead of easing into "luffing to a stop".
- pointer.fire-hose-recoil: my list: the nozzle, the firefighter and the arc are identical in the two flowing stills, so the recoil the copy promises has no still; a steam puff at the target sill in frame 0, before any water (the author's own note). Frame 2's doused window is good.
- First reader launched; one fixer for the file after its list.

## 01:01 UTC — transition-15 first reader (0.22M): 3 of 3
- The reader passed all three and saw none of my notes. Crops hold two of them (the feeder's footer ends against its plate's border; its gripper bar is in the same place in frames 0 and 1) and my first crops hold the other three (the ticket under the tape; the splicing tape absent; the mask's slice unattached). The fixer goes out on my list alone: five defects over the three rows.

## 01:01 UTC — pointer-13 first reader (0.17M): 2 of 3
- Pass on both reads: pointer.penny-farthing-courier (added to good3.txt).
- pointer.sailboat-heel-wake — reader and I agree: frame 1 is not "heeled hard, rail down" (13 degrees); frame 2 is not "luffing to a stop" (6 kn, 19 degrees, sails filled). My note on the trim readout (LUFFING while the sails are full) joins the union. pointer.fire-hose-recoil — the reader passed it; my two notes stand (no recoil still; steam before water). One fixer for the two rows.

## 01:05 UTC — gl.silver-mirror-tollens-bloom after its fixer (0.62M, two gate runs; fresh 01:00:01)
- Frame 2 now has sharp vertical bands: a light wall reflection, a near-black doorway band, bright window panes, a grey lamp band, the dark mat across the base with a bright rim. It reads as chrome, not a white flask. Frames 0 and 1 keep their look (clear glass; milky film with its rise line) on the new dark bench mat. The footer label sits on a chip; "chrome" is bright amber. Pass on my read. Residual the fixer disclosed: the lamp's shade is a grey band, not a recognizable shape. To the batched second reader.

## 01:07 UTC — mangrove and corset after their fixers (1.16M; 0.75M; one gate run each; fresh 01:00)
- canvas.mangrove-propagule-islands: large seeds in a school; nine upright pods on mud hummocks with sprouts; a broad mud key with nine saplings, bow wave, wake and browner water. Three stills that cannot be mistaken for each other; copy and chip untouched. Pass on my read.
- transition.corset-lace-cinch-swap: frame 1 is an hourglass (fabric full width above and below, pulled to a waist at mid-height, the copy and plate gathered inside it, the lacing tight); frame 2 carries the eyelet row with the cord slack. Pass on my read.
- Clock check: one line in pointer.corkscrew-worm-extract-pop (line 471, drawBurst(t - POP_AT), "constant seconds") while its fixer is editing: to be judged when the fixer reports.

## 01:07 UTC — scroll-13 first read (author 2.25M)
- Gates ok and fresh. Pair sheet: semaphore against level-crossing (0.22, in the file) are another picture (a signal post against a road with booms); against the viaduct and the rack railway (0.18, 0.15) another action. nautical-chart against progress-radial-compass-dial (0.15): a corner dial against bearings crossing on a chart. No repeat.
- scroll.level-crossing-boom-cycle: booms up with the queue; booms down and the freight strobing through; booms lifted and the queue spread and moving. Pass.
- scroll.semaphore-arm-aspect-drop: arm at danger with the red lamp; the arm dropped and the lamp green; the express through. Pass on the whole. My note (crop): the headline's second line "for the road ahead" is pale amber on the amber sky and reads as a ghost, in all three frames.
- scroll.nautical-chart-position-fix: three red swinging bearings; two inked and one sweeping; the fix with the flag and the soundings. Pass on the whole. My note (crop): at the fix, the tiny red "cocked hat" label is crossed by an inked bearing line and cannot be read, and "FIX 10:42" sits on the red triangle with the steep line through its first letter.
- One reader for the four scroll rows (sourdough with this file).

## 01:11 UTC — scroll reader (4 rows, 0.12M): 3 of 4
- Pass on both reads: scroll.sourdough-proof-oven-spring, scroll.level-crossing-boom-cycle (added to good3.txt).
- scroll.nautical-chart-position-fix — reader: the three stops read as one chart (hairline bearings turning a few degrees, faint soundings); frame 0 already shows all three bearings while its caption lays the first. Both fair; they join my note on the labels at the fix. One fixer with the semaphore (my note: the ghosted second headline line).

## 01 UTC — text-17 first read (author 1.72M)
- Pair sheet: reverse-glass against text.glass-gild-leaf-settle (0.25): text.reverse-glass-backpaint-layers DROPPED as a repeat. One craft: lettering laid in reverse on glass; the page's own eyebrow reads VERRE EGLOMISE; the first stills of the two look alike (gold line work on a dark glass panel). The pre-dispatch brief check had passed it: a craft shared under two different procedures is another thing the brief check does not see.
- text.teleprompter-glass-scroll: script low, mid-scroll, closing paragraph, the monitor mirrored. Pass on the whole. My note: the gold reading line strikes through the letters of the current line in frames 0 and 2 (it should sit beside it, not through it).
- text.papercut-lightbox-depth: dark cut-outs; the aligned amber glow; the scattered pale fragments. Pass.
- Reader launched for the two rows. Reserve for the dropped row, vetted by hand over seven unused text ideas: cocoa stencil (the stencil rows again, 0.41), soroban (the abacus row again) out; moss (a creeping front beside the frost and patina rows) and the mown field (beside the card stunt) doubtful. text.florist-wired-blossom-word is the first clean idea in order.

## 01:11 UTC — corkscrew after its targeted fixer (1.49M; one gate run; fresh 01:05:46)
- Frame 1 now shows the worm sunk into the cork with the hole in its top, the cork climbed, dust on the neck and the lever plainly raised; frame 2 keeps the pop, the ring and the bead of wine. Pass on my read. The clock check's line (471, drawBurst(t - POP_AT)) is benign: t is (now - t0) / 1000 and POP_AT is in seconds. The fixer set stepMs 1000 in pattern.json so the gate plans captures at 1.0 and 2.0 s.

## 01:11 UTC — gl.rolling-mill-hot-scale first read (reserve; author 1.63M)
- Gate ok and fresh. Pair rule: against gl.tig-weld-bead-travel (0.17), another thing. My list: frames 0 and 1, the headline and lede sit over the machine with no scrim (the italic "spark," and "STRETCH" over the run-out table's rollers); frame 2, the copy promises the strip "cooling from cherry to steel gray as it goes" but the visible strip is all gray, its hot end hidden behind the housing post. One fixer, then the batched second reader.

## 01:14 UTC — text reader (2 rows, 0.11M): both right
- text.papercut-lightbox-depth: pass on both reads (added to good3.txt).
- text.teleprompter-glass-scroll: the reader passed it; my note held after a 2x crop and the source. Cause: the reading rule was fixed to the glass at readingLocal + 6u while the script passed through it, so for about a third of each line's cycle the rule struck through the letters of the line being read (frames 0 and 2). Remedy by me (three lines in main.js: the rule is seated 10u under the baseline of the line nearest the reading position and follows it; backup in fix/teleprompter-lead/). First gate run wasted: I had applied one of the three edits and ran the gate on the old behaviour; applied the other two, gated again 01:23:29 (ok, warnings: stops barely differ 3.94%/3.74%). Frames: the rule sits under the bright line in all three, clear of the letters and of the next line. Pass on my read. Lesson: apply every edit of a remedy before its gate run.

## 01:14 UTC — transition-15 fixer (masquerade, tape splice, vacuum feeder; 1.71M; one gate run): pass on my second read
- Tape: the ticket sits clear above the tape band (about 17 px of bench between them); frame 1 shows the splicing tape pressed across the join, labelled "splice 001 · 45°", the butted leader under it. The lower 270 px are an empty dark bench: the block is the bench; left as it is.
- Masquerade: frame 1 shows the torn slice hanging from five threads at the chin tip; frames 0 and 2 as before.
- Feeder: the plate clear of the footer; frame 1 shows the gripper out of the mouth under the lifted sheet's edge with streak lines behind it. In frame 1 the flying sheet's corner passes over the small FEED and VACUUM labels: natural occlusion mid-flight, not sent back.

## 01:16 UTC — ui fixer (deadbolt, lotto; 1.72M; two gate runs): pass on my second read
- Deadbolt: at the middle stop the bolt stands 31 of its 91 px into the dark window (4x crop against frame 0, where only a nub shows at the rose) and the knob is turned about 40 degrees. The brief's "bolt part-way" is kept; the bolt could travel further by the capture, but the still reads.
- Lotto: each of 1–26 exists once; the "3" and "2" I saw in the last frame's globe are 13 and 2 with a digit hidden behind neighbours (6x crop). Five balls overlap at the first capture: inherent to twenty-six in one globe.

## 01:18 UTC — gl first reader (pantograph, hovercraft, reentry, candle dip, rolling mill; 0.14M): 3 of 5 right
- gl.pantograph-catenary-spark-run: pass on both reads (added to good3.txt).
- gl.reentry-plasma-sheath — reader: the capsule too small in frames 0 and 2 (painted 22–23%) beside the full mid-burn frame.
- gl.candle-dip-wax-layers — reader: frames 1 and 2 near-identical hanging tapers (1.54%); the dripping pass not distinct.
- My list for the three gl-16 rows: hovercraft — the spray is a small puff in the bottom-right corner, not the fan the lede and chip promise; the description's "slides down the slip" is in no frame; the craft is named Kestrel like the reentry capsule. Reentry — the lede is struck through by the horizon band (worst in frame 1); the sheath's brown streaks read as wood grain. Candle dip — the frame's left post and the wicks stand over the headline and lede; no drip in any frame though the description names drips; the chip says "DIP PASS 2 OF 3 · PASS 2/3". One fixer for the file with the union (launched 01:18).
- gl.rolling-mill-hot-scale: the reader passed it; my list stands (confirmed on a second read and a 3x crop of the bite): the copy over the machine with no scrim (frame 1 "spark," and "STRETCH" across the run-out rollers; frame 2 "AND" over the housing post); the strip in frame 2 one flat pale gray with its hot end behind the post; no spark burst at the nip though the headline's word is "spark". One fixer (01:21).

## 01:20 UTC — pointer-13 fixer (sailboat, fire hose; 3.75M; two gate runs)
- pointer.fire-hose-recoil: frame 0 standby with no steam; frame 1 the nozzle kicked back and up, the arc whipped, the window it hits gone dark under steam (SOAK 39%); frame 2 the settled sag with steam over the drenched windows (77%). Pass on my second read.
- pointer.sailboat-heel-wake: the listed defects are fixed (calm; heeled 29 degrees with the rail at the water; luffing at 4 degrees). New defect, named at this read: she sails stern-first. Her hull centre moves x 645, 610, 520 while she faces right with the wake opening left. Source: the wake is always drawn left of the stern and the boat chases pointer.x by a spring with a fixed facing. One targeted fixer (01:21): tack to face the way she travels, wake behind her, heel to leeward by where the wind comes from; the old bow spray must not float where her bow used to be.

## 01:23 UTC — text reserve author (florist; 0.50M; gate passed first run)
- text.florist-wired-blossom-word: bare foam word MUMS on a dark bench with two piles of wired stems; half-planted at 122/240 with the readout agreeing; the dense tribute at 240/240 with the stems used up and loose petals on the bench. Copy clear of the word. Pass on my first read; reader launched (review5/w8-text-1.txt).

## 01:24 UTC — second reader batch one: 12 repaired rows (review5/w8-second-12.txt)
- view camera, corkscrew, mangrove, corset, silver mirror, masquerade, tape splice, vacuum feeder, deadbolt, lotto, fire hose, teleprompter.
- Budget at 01:20 UTC: 1,117.1M used, 212.9M left; wave 8 at 75.5M; the last hour 46.6M. Wave 9 needs 130M: about 83M of room for the rest of wave 8.

## 01:26 UTC — florist first reader (0.06M): pass
- text.florist-wired-blossom-word: good on both reads (added to good3.txt). Wave 8: 20 of 39 good.

## 01:31 UTC — second reader, batch one (12 repaired rows, 0.14M): 12 of 12 right
- Good on both reads, added to good3.txt: image.view-camera-bellows-tilt-swing, pointer.corkscrew-worm-extract-pop, canvas.mangrove-propagule-islands, transition.corset-lace-cinch-swap, gl.silver-mirror-tollens-bloom, transition.masquerade-mask-lift-off, transition.tape-splice-block-join, transition.vacuum-feeder-sheet-lift, ui.deadbolt-thumbturn-throw, ui.lotto-ball-tumble, pointer.fire-hose-recoil, text.teleprompter-glass-scroll. Wave 8: 32 of 39 good.
- Left: scroll.nautical-chart-position-fix and scroll.semaphore-arm-aspect-drop (fixer in, my second read due); gl.rolling-mill-hot-scale, pointer.sailboat-heel-wake, gl.hovercraft-skirt-cushion-hover, gl.reentry-plasma-sheath, gl.candle-dip-wax-layers (fixers running).

## 01:31 UTC — scroll fixer (nautical chart, semaphore; 4.35M; two gate runs): pass on my second read
- scroll.nautical-chart-position-fix: frame 0 one red bearing swinging off St. Alder light (101 degrees, caption "Take the bearing"); frame 1 that one settled in ink, a second swinging off Kestrel Point and a third starting off Gannet Island; frame 2 three ink lines, the cocked hat filled red with a flag on it, "cocked hat" and "FIX 10:42" on open water (4x crop: both clear of every line). The hat is about 80 px across: small by nature, and the one red thing on the chart.
- scroll.semaphore-arm-aspect-drop: the second headline line now dark plum on the amber band and legible in all three; the express passes clear of the copy.
- Both go to the second reader with the five rows still with fixers.

## 01:32 UTC — good3.txt repaired
- My command that added the twelve rows misfired: its sed pattern did not match, and the loop appended the briefs' words instead of ids (296 to 623 lines). Checked that lines 297 on held no id, kept the first 296 and appended the twelve with cut -d'`' -f2: 308 rows, all unique, each with a pattern folder. Lesson: take ids out of assign lines with cut on the backticks, and look at a list file's line count before and after any loop that appends to it.

## 01:33 UTC — phone probe of pattern pages (the gap told to the user)
- New read-only tool: animation-catalog-work/tools/phoneprobe.mjs. It opens a pattern page at its own address in a 390x844 window at density 2, touch only, and records load errors, sideways scroll, the control's size and place, and whether a finger (tap, touch drag, scroll) visibly changes the frame, with the gate's own bar.
- Test on six rows, one per interaction: all clean. Sample of 240 random rows (seed 2026) running on port 4199: catalog-curate3/phoneprobe-240.jsonl and .log.

## 01:36 UTC — sailboat after its second fixer and my remedy: pass on my second read
- pointer.sailboat-heel-wake, second fixer (0.74M, one gate run): a heading that tacks with her motion, the hull and rig mirrored to face the way she travels, the wake and spray placed by heading, spray that fades with the drive. Last frame: facing left, wake opening right behind her, 1 kn, luffing, no debris. The listed defects are fixed.
- Off against the instruction: the heel side. I had asked for leeward "set by where the wind comes from (the pointer's travel)"; the fixer read the wind as coming from where the pointer rests, so the hero still had her mast swept back over her wake as if braked, with full sails and way on. My wording allowed both readings.
- Remedy by me (four lines; backup in fix/sailboat-lead/): the gust's travel sets the wind's side in the pointermove handler; the side is followed, not recomputed from the pointer's position; the sails' belly is tied to the wind being astern of her run (belly = -heelSide * dir), and the side starts at -1 so the idle boat keeps the art's full-sail look. Gate 01:35:44 ok (stops barely differ 1.67%/4.18%).
- Frames: calm and upright; heeled 29 degrees with the mast tipped into her run, bow low, sails full, wake astern (20 kn, HARD HEEL); tacked to face left, 4 degrees, 1 kn, LUFFING, wake opening right behind her. Pass on my read. To the second reader with the rest.
- Lesson: when an instruction can be read two ways, name the reading in the words of the picture ("the mast tips toward her bow when she is driven"), not only in the model's terms.

## 01:44 UTC — the last three fixers, my second reads
- gl-16 fixer (1.14M; two gate runs on two rows): hovercraft — the spray is a wide white fan from the bow over the water, the craft has moved about 115 px down the slip with the hull lifted, the craft is named Curlew. Pass on my read.
- gl.reentry-plasma-sheath: the fixer moved the limb band below the lede, brought the camera in for the cold stages and recoloured the sheath; the capsule in the descent still still ran about 10 px under the bottom edge (6x crop; the fixer reported both whole). Remedies by me: the camera 4.5 in the cold stages (01:42), then a measured aim 0.12 under the capsule and the camera at 4.7 (01:47): 447 px wide in the cold still with 95 px under it, whole in the descent still with 25 px under it, the band 30 px clear of the lede. Pass on my read. Backups in fix/reentry-plasma-sheath-lead/.
- gl.candle-dip-wax-layers: the fixer moved the rig clear of the copy, made the stops differ and rewrote the chip; it reported droplets in the middle still, but the captured frames (its own final run) had none there and a chain of them under "TAPERS SET". Cause: droplets of a pass show from 1.3 s into it until 4.0 s; the gate's middle capture landed at 1.3–1.5 s and its last in the final pass's drip tail. Remedy by me: firstMs 1600 and stepMs 6000 (pattern.json), LOOP 17.8 and FADE_START 16.7 (a longer set phase), RIG_X 0.65 (the post 17 px clear of the lede). Gate 01:43:49. Frames: bare wicks; thin translucent tapers with golden drips under every tip ("DIPPING · PASS 2/3"); fat opaque tapers, dry ("TAPERS SET · PASS 3/3"). Pass on my read. Backups in fix/candle-dip-wax-layers-lead/.
- gl.rolling-mill-hot-scale fixer (0.93M; one gate run; its first request sat parked 15 minutes and then went through): the copy on a veil, a fan of sparks with trails from the bite, and the camera swung to the exit side so the last still shows the strip cherry, then dull orange, then steel gray. Pass on my read.
- All seven go to one second reader (review5/w8-second-7.txt).

## 01:46 UTC — craft sweep of wave 9 (0.32M): 10 drops, 11 doubtful, 18 clean
- Drops (a row on disk does the same thing): text.channel-surf-treatments, scroll.volcano-fissure-eruption-phases, image.led-video-wall-pitch-map, image.lens-elements-unstack-refocus, image.ultrasound-sector-speckle, ui.swing-tag-string-swing, transition.grand-piano-lid-swing-cover, transition.gramophone-crank-horn-swap, gl.moulin-meltwater-drain, gl.towing-tank-hull-wavemaker.
- Doubtful: text.signshop-vinyl-weed-transfer, text.bus-blind-crank-destination-roll, pointer.missile-command-flak, pointer.engine-order-telegraph-throw, scroll.midnight-line-date-roll, scroll.planimeter-parcel-trace, transition.inflatable-set-inflate-displace, transition.mission-control-windows-grid, transition.key-cutting-trace-open, gl.brine-pool-underwater-lake, gl.hydrothermal-vent-black-smokers.
- None of these was written. The pair rule and the keyword sweep had passed all of them: a repeat that shares no word with its row is invisible to both. Rulings and the replacements to be named come after wave 8 closes.

## 01:50 UTC — second reader, batch two (7 repaired rows, 0.11M): 6 of 7 right
- Good on both reads, added to good3.txt: scroll.nautical-chart-position-fix, scroll.semaphore-arm-aspect-drop, gl.hovercraft-skirt-cushion-hover, gl.reentry-plasma-sheath, gl.candle-dip-wax-layers, gl.rolling-mill-hot-scale. Wave 8: 38 of 39 good.
- pointer.sailboat-heel-wake — reader: the "luffing to a stop" still is not shown; frame 2's sails are full triangles like frame 0 (changed 2.82 to 3.41% between them). Fair: luffing was only a word on the readout (the art shrank the belly and wagged the clew; in a still that is a full sail). Remedy by me (three lines in the sail drawing): in a lull the leech caves in by 26u and the jib's luff by 34u, and the pennant hangs instead of streaming. Gate 01:52:03 ok.

## 01:50 UTC — phone probe of 240 random pattern pages (tools/phoneprobe.mjs; port 4199; 390x844, touch only)
- 221 of 240 (92%) clean on every check. No page scrolls sideways.
- 19 fail: a control wider than the window, partly or wholly off a 390 px screen: 11; the interaction does not visibly change the frame under a finger: 8; a load error: 2 (canvas.lava-lamp, transition.card-expand-inline-bento); a control smaller than 24 px: 2. Nine controls lay below the fold and were scrolled to first (counted, not failed).
- By interaction: scroll 67 of 67, time 70 of 72, click 44 of 51, hover 29 of 37, drag 11 of 12, type 0 of 1. By category: scroll 38 of 38, text 28 of 28, gl 33 of 33, image 26 of 29, transition 28 of 30, canvas 24 of 26, pointer 27 of 32, ui 17 of 24.
- Files: phoneprobe-240.jsonl and .log; the 19 ids in phoneprobe-failed-ids.txt, re-run with screenshots in phoneprobe-shots/.

## 01:55 UTC — sailboat dropped
- Second reader on pointer.sailboat-heel-wake (0.11M): 0 of 1. "The sails in frame 2 render as full, smooth, powered curves identical to frame 0 (sails also stay full at 0 kn), so the luff exists only as the TRIM LUFFING label." Fair again: my slack-sail remedy caved the edges in but the sails still read as full cloth. A luff still needs the sail drawn as collapsed, folded cloth: a new drawing, not a camber term.
- By the rule set after earlier rows (a defect that survives a fixer round means a reserve idea): the row is dropped (drop3, then dropidea3) and leaves w8-ids.txt. Wave 8 closes with 38 rows; pointer retires five; the reserve rides with wave 9's pointer rows.
- This row had three rounds: trim and stills (fixer, 3.75M), heading and wake (fixer, 0.74M), heel side and slack sails (my remedies). Lesson: when a state is only a readout word at the first read ("TRIM LUFFING" on full sails), name the drawing that must show it, or drop the row then.

## 02:07 UTC on 2026-12-13 — wave 8 closed
- Retire list compared dry with the old one (38 ids), real run, close-w8.sh: cardsmoke desktop and phone pass, cardmerge, build and health pass. e2e3 failed once on the header ("4,798 of 5,173 verified") while health said 4,800. Cause: the header's count comes from tools/progress.mjs survey(), which walks the rows of backlog.json, and the two reserve rows taken from unused ideas (gl.rolling-mill-hot-scale, text.florist-wired-blossom-word) were on disk without a backlog row. Rows added, rebuilt: header 4,800 of 5,163, e2e3 passes. **Every pattern on disk needs its backlog row, reserves from unused ideas included.**
- Card size: two rows need the viewer at every card size (vacuum feeder, tape splice: the copy block hides the button); none only on a phone-sized card. Gallery: 4800 cards, 577 play at full size, 93 more on a phone-sized card.
- Commit `7b89705e` on main: 38 rows swapped in (text 6, pointer 5, scroll 6, canvas 3, image 3, ui 3, transition 6, gl 6 retired); 314 replaced in all. Working tree clean.
- Budget at 01:53 UTC: 1,137.6M used, 192.4M left; wave 8 cost 96.0M.

## 02:15 UTC — wave 9 rebuilt after the craft sweep
- Replacement stock (34 ideas, `vet/w9-replace.txt`) swept by a fresh agent at about 01:58 UTC (0.3M): 19 clean, 9 repeats, 6 doubtful. Its list of which was which did not survive the context compaction: the 21 unchosen ideas stay in stock and are to be swept again before any is used.
- Taken from the clean ones: text.sestina-endword-migrate (text-19), scroll.wine-vintage-crush-to-cask (scroll-15), image.ela-error-heatmap-bloom and image.bit-plane-lsb-decode (image-8), transition.vanishing-birdcage-collapse, transition.spike-mark-landing-clunk, transition.hanamichi-runway-pass-through (transition-16), transition.snake-shed-slough-ghost (transition-17), gl.steam-bend-slat-form (gl-17), gl.cloisonne-wire-enamel-pack and gl.wool-felt-matting-agitate (gl-18).
- ui, from the unused ideas of `picked-ui.txt`, by my ruling: ui.radiator-bleed-key-hiss (no radiator row on disk; nearest craft ui.outside-tap-wheel-jet, a tap opened to a jet, where the radiator shows air hissing first and then one bead). Out: beacon-chain-hill-relay (17 fire rows on disk, among them canvas.torch-flame-wind-flicker and ui.gas-hob-click-ignite), chalkboard-menu-prices (five chalk rows), ledger-copperplate-post-total (ui.ledger-ink-entries), mailbox-flag-raise-drop (flag rows). ui.red-pencil-correction-circle stays in stock, unchecked.
- image, third row: image.latte-microfoam-pour-rosetta dropped as the third coffee row (transition.espresso-lever-extract-swap, ui.loader-coffee-steam). Six fresh picks (`pick3.mjs image=6`) all repeat rows on disk: squeegee-screen-ink-pull (transition.screenprint-squeegee-snap 0.37, canvas.risograph-misregistration-print), soap-film-iris-pop (gl.iridescent-soap-bubble, gl.foam-lace-thin-film-bubbles), flat-file-drawer-plate-pull (the drawer rows). Also out: photoelastic-stress-birefringence (pointer.polarizer-cross-extinction), vacuum-degas-bubble-clear (gl.epoxy-river-pour-table 0.26), scratchboard-scratch-stroke-reveal (image.webgl-engraving-line-etching, gl.shader-crosshatch), scissor-silhouette-cut-profile (the silhouette and cutout rows).
- Taken: image.spot-varnish-gloss-rake. No varnish, UV or raking-light row on disk; the nearest rows share a word only (image.frame-matte-gallery-zoom 0.20). Its neighbours for the eye are the sheen rows (scroll.card-sheen-light-pass, pointer.tilt-holographic-foil-shine): there a glare crosses a card, here the picture itself is the gloss. The brief gained a sentence that says so.
- ui.radiator-bleed-key-hiss gained its stills sentence.
- Dropped for good: the 13 craft drops out of the names and lens files (dropidea3 after drop3); latte, photoelastic, vacuum-degas, scratchboard, scissor, chalkboard (drop3, then dropidea3); squeegee, soap-film, flat-file, ledger-copperplate, beacon, mailbox (dropidea3).
- **The image stock is thin:** six picks by the picker's thresholds, none standing the rule.
- `catalog-curate3/w9-rebuild.mjs` appended the lines, rewrote `w9-ids.txt` (40 rows: text 6, pointer 7, scroll 6, canvas 3, image 3, ui 3, transition 6, gl 6), found the batting-cage backlog row without its wave (set to 60), added the radiator's backlog row, put the new spot-varnish brief into the backlog, set 40 claims. The old id list is kept as `backup-w9-ids-before-rebuild.txt`.
- Budget at 02:15 UTC: 1,153.6M used, 176.4M left; the last hour 39.3M.
