# Wave 4: the lead's reads (first five authors launched 11:20 UTC)

36 patterns in 12 files of three. Launched first: ui-3, image-3, canvas-3, pointer-4, scroll-4. To launch as those finish: text-4, pointer-5, scroll-5, text-5, text-6, transition-8, gl-8.
Per file: sheet.mjs --status, my read of the three frames at full size, an independent reviewer (REVIEW5-PROMPT.md), pair sheets one assign file at a time, at most one small fix round, my second read and a batched independent second reader.

## Loom row closed
- gl.loom-shuttle-weft-race: both reads pass after the readout and caption fix (11:20 UTC).

## Authors of wave 4 (agent ids for SendMessage)
- ui-3: agent_0bad2d59-03a6-4482-954b-d52b1fb0f914
- image-3: agent_e6e39480-4e5a-453b-9591-daaf3aab60d1
- canvas-3: agent_17ace234-d43e-4ad1-835d-916655657f65
- pointer-4: agent_8e009eef-57ae-4175-a722-9e01168ebcb6
- scroll-4: agent_4cdb34c5-33b4-472a-81bb-72da59ffac66
All five launched 11:20 UTC. Next in the queue, one launched as each author finishes: text-4, pointer-5, scroll-5, text-5, text-6, transition-8, gl-8.

## image-3 (author reported 11:37 UTC; 1.32M, 40 tool calls, one fix round)
- Author: ✓ image.mezzotint-burnish-velvet-black, ✓ image.fax-thermal-roll-feed, ✓ image.carbon-transfer-gelatin-peel. Its fix round: the fax page printed header at the slot instead of first-out; rail labels colliding with the copy panel (mezzotint, fax); the carbon "GELATIN RELIEF" caption striking the lede.
- Reviewer launched 11:38 UTC (review5/review-ids-w4image-3-1.txt). Next author launched: text-4.
- Stall notice for the canvas author at about 11:37 UTC (no progress for 15 minutes): the service queue, as before; left alone.

### My read, image-3 (11:38 UTC)
- image.mezzotint-burnish-velvet-black ✓ on composition and states (burr ground solid ink; half-burnished with broad strokes lifting around the figure and the tool; the burnished proof in copper light). One flaw: the readout label "BURNISH" at the bottom left is too faint to read in all three stops (light grey on beige); the plate caption on the frame's lower edge is tiny.
- image.fax-thermal-roll-feed: strong states (the sheet's header at the slot in handshake; half out with the photograph in transmission; whole with END OF MESSAGE when confirmed; the display and the lamps change with them) but ✗ minor: the paragraph's last words ("the", "the", "handshake,") and the TX STATUS panel run under the fax machine's left edge (about 40 px), and the bottom-left readout label is too faint to read.
- image.carbon-transfer-gelatin-peel ✓: the relief whole, half cleared behind the roller with the print started, and cleared with the deep print seated; three ticks for three passes; labels and readout legible.
- Decision after the reviewer reports: one small fixer for the faint labels and the fax copy column.

### 11:42 UTC
- image.mezzotint-burnish-velvet-black and image.carbon-transfer-gelatin-peel pass both reads (reviewer 3/3; my second look at full size: the mezzotint readout label is light but legible, like the page's other small labels) → good3.txt.
- image.fax-thermal-roll-feed: reviewer passed it; I fail it on two defects seen in the full frames: (1) the paragraph's last words and the TX STATUS panel run under the machine's left edge (.copy max-width 24rem reaches x≈461 at 1280; the machine starts at x≈403); (2) the bottom-left readout sits on the dark desk band, where its label and number nearly vanish. One single-row fixer.
- pointer-4 author done (11:42): iron-steam-wrinkle-press, fruit-slice-swipe, swan-waterline-split (one fix round).

### My read, pointer-4 (11:43 UTC)
- pointer.iron-steam-wrinkle-press ✗: (1) in the last frame the iron is mostly under the copy card (card x 64–528, y 58–478; iron at x 285–500, y 478–575), in the first frame its handle end touches the card's edge; (2) the steam the sentence promises ("Steam rises where you press") is a few pale blobs, hard to see on the plaid; (3) the "knife-edge crease" the sentence promises is in no frame (the author says so); (4) the pocket is an empty dashed rectangle that reads as a placeholder; the readout chip never changes.
- pointer.fruit-slice-swipe ✓: fruit mid-lob; a swipe with droplets and a cut melon; watermelon wedges with seeds and two melon halves tumbling with orange and pink stains. Notes: the blade is a thin pale streak on cream (visible, not strong); fruit entering at the left and bottom edges suits flying fruit.
- pointer.swan-waterline-split ✗ minor: (1) the shoreline runs through the last word of the paragraph ("turning.", x 64–122, y 374–388) in all three frames; (2) the first frame's foot is a pink zig-zag with arrowheads at both ends, reading as a double-headed arrow, not a foot; (3) the sentence says "feet" and one foot shows. States differ by readout (012 / 025 / 049) and bubbles.
- pointer-5 author launched (11:43); reviewer launched for pointer-4.

### My read, ui-3 (11:45 UTC)
- ui.ledger-ink-entries ✗ minor: in the first frame the pen (x 390–468, y 0–80) covers the last word of the masthead ("BOOKKEEPING OFFICE"); otherwise clean (blank ruled spread, four rows in italic with ink bleed, balance and double-ruled totals). The balance is computed in the code (DR_TOTAL - CR_OPEN), so the figures are right; the pen covers a digit of the balance while writing it, which is natural.
- ui.paid-rubber-stamp ✗ minor: (1) "AMOUNT DUE" touches "£24.00" with no gap (x about 652, y 512–530) in all three frames; (2) the first line's amount "£14.50" is clipped at the sheet's right edge (the author reported it); (3) the cream headline on the wood is soft; (4) the stamp's handle is cut by the top edge in every frame. The slam with the imprint and the sheet in flight read well.
- ui.ball-drop-flagpole-descent ✗: the first frame is captured about halfway through the descent (ALT 4.93 M, countdown 07), so the ball's travel across the three frames is about 70 px; the title's "comes down" barely reads although the code moves it 6.64 units (TOP_Y 8.3 → SEAT_Y 1.66). Fix: hold the ball at the top of the pole before the descent starts, so frame 0 shows it high (countdown near 10), frame 1 mid-descent, frame 2 seated with the sparkle.
- scroll-5 author launched; reviewer launched for ui-3.

### 11:46 UTC
- pointer-4 reviewer: fruit pass; iron fail (wrinkles identical along the iron's path in all three frames; no crease; the sentence's beats not kept); swan fail (waterline through "turning."). It did not flag the iron under the copy card or the arrow-like first foot; I did, so both are in the fixers' lists.
- pointer.fruit-slice-swipe passes both reads → good3.txt.
- Fixers launched: iron (five defects), swan (three defects).
- Pair rulings: pointer.fruit-slice-swipe | pointer.drag-tinder-swipe-stack (0.21): a swipe that slices fruit against a drag that dismisses cards; not look-alikes, both stay. ui.paid-rubber-stamp | ui.cash-counter-riffle-total (0.19): a stamping tray on wood against a pay button and riffled notes on dark green; both use a PAID stamp, the mechanics differ; both stay. image-3: no pair above 0.15.

### 11:54 UTC
- image.fax-thermal-roll-feed, my second read after the fixer (0.20M): ✓ paragraph wraps to six lines ending at x≈385, status panel ends at x≈388, machine starts at x≈403; the FEED readout sits on the light page above the desk and reads (000 / 050 / 100 with its fill). Waits for the batched second reader.
- ui-3 reviewer: ledger fail (pen on the masthead in frame 0; pen barrel over the balance's digits and tip on the credit total in frame 2), stamp pass, ball-drop pass. I fail stamp (label touching the amount, first amount clipped, soft headline, handle cut) and ball-drop (descent over before the first frame), so all three go to fixers: one for ledger + stamp (five small defects), one for ball-drop (timing).
- scroll-4 author done (11:54): dendro-ring-chronology, plan-morph-era-redraw, butterfly-metamorphosis-stages (the author ran the gate a third time after its own regression; 2.09M).
- My read, scroll-4:
  - scroll.dendro-ring-chronology ✗ minor: a strong row (pith year with guide rings, amber heartwood to 1933, full honey disc to the bark; year, ring count, timeline bar and pointer all follow), but (1) in frames 1 and 2 the plate caption at the bottom right ("Plate VII — section through the trunk, felled winter 2026", x 898–1242, y 678–687) is tangled with the disc's dark outer rings; (2) the charred wedge runs from the pith, though the fire is 1871 and the copy says it marks every ring after it.
  - scroll.plan-morph-era-redraw ✗ minor: three unmistakable eras (crofts along lanes, a Georgian square with a garden, a modern superblock with roads and ghost linework), but (1) the perimeter road's top-left corner runs through the panel label "BLOCK VII · EAST PARISH" in frames 1 and 2 (about x 505–525, y 100–115); (2) an unexplained translucent grey slab (x 528–808, y 312–423) sits in the modern plan's courtyard and reads as a leftover.
  - scroll.butterfly-metamorphosis-stages ✗ minor: the three stages are right and lovely in style (larva on the leaf, jade chrysalis with the orange wing showing, imago in flight past the husk), but (1) the chew marks are large flat white discs that read as polka dots, not the notches the sentence promises; (2) the page is very sparse and unbalanced (painted 9 to 10%: the stalk sits in the middle third, the right half holds only a small legend, the stages themselves are small).
- text-5 author launched; fixers launched for ledger + stamp and for ball-drop; reviewer launched for scroll-4.

### 12:09 UTC (queue flowed again from 12:00)
- scroll-4 reviewer: 3/3 pass. It says the plan-morph perimeter passes near the header without crossing it and the dendro caption sits clear; my 4x and 3x crops show a thick grey stroke through "BLOCK" and the caption's first words tangled in the dark outer rings, so my fail stands for dendro and plan-morph; butterfly I fail on the white-disc chew marks and the sparse, unbalanced page.
- Pair rulings, scroll-4: butterfly | scroll.day-night-cycle, dendro | scroll.svg-spiral-timeline-wind, plan-morph | scroll.horizontal-era-drag-timeline: three different subjects and mechanics (a botanical plate, a wood disc against a thin spiral timeline, a plan that morphs against a dragged timeline); all stay.
- pointer.swan-waterline-split, my second read (fixer 0.30M): the copy clears the shoreline by about 24 px ✓, the first frame's foot is a webbed foot ✓, the sentence now says "the foot never stops turning" ✓; but with the second leg removed the middle frame (glide, 025) shows only two pink stubs under the hull, so the paddling nearly vanishes in that stop ✗ → one more single-row fixer: restore the second leg half a stroke out of phase, behind the first, with the new webbed foot.
- canvas-3 author done (1.31M): fossil-ammonite-strata-burial, impact-crater-ejecta-curtain, soil-liquefaction-sand-boils.
- My read, canvas-3:
  - canvas.fossil-ammonite-strata-burial ✓: the shell whole on the seabed, half sunk with calcite seams glowing at its base, then the saw-cut face in a stripped slab; three plainly different stops. Note: the chip's label wraps with an orphan word ("STRATUM I · SETTLING / SILT"); legible.
  - canvas.impact-crater-ejecta-curtain ✗ minor: the story is right (target rings; crater with shock rings and a curtain of ejecta; cooled crater with its peak, readout t+1.5s / t+3.0s), but in the middle frame the ejecta streaks fly across the headline and every line of the paragraph; the first mesa also sits behind the word "velocity".
  - canvas.soil-liquefaction-sand-boils ✗ minor: good states (standing facades with the first spout; leaning facades on a wavy ground with cracks and more boils; more tilt, pools), but "LOT 7 · LIVE GAUGE" is too faint to read on the off-white sky in all three frames; the kicker wraps with "GROUND" alone.
- Launched: text-6 author, canvas-3 reviewer, dendro fixer.

### 12:22 UTC
- Reports in: scroll-5 author (1.45M: urban-street-section-live, geologic-core-deep-time, tunnel-bore-breakthrough), text-4 author (2.20M: fore-edge-fan-reveal, guillotine-trim-reveal, lacquer-lathe-cut-spell), canvas-3 reviewer (fossil pass; crater fail: streaks through the copy and no flash in any frame; liquefaction pass), iron fixer (0.68M; the crease in the last frame was reasoned, not seen, when it reported; the gate re-ran at 12:17 with its final constants), dendro fixer (0.18M), ledger + stamp fixer (0.65M).
- My second reads:
  - ui.ball-drop-flagpole-descent ✓: countdown 10 with the ball at the top of the pole (ALT 6.64 M), then the beacon far above the ball mid-descent (05, ALT 3.21 M), then seated with HAPPY NEW YEAR 2027 and the sparkle. The camera follows the ball, so it keeps near the centre while the beacon, the skyline and the socket move; the descent reads through them. → second-reader list (second3.txt).
  - scroll.dendro-ring-chronology ✓: the wedge now begins at the 1871 ring (about 55 px from the centre) and the pith and earlier rings are whole; the caption sits on a paper chip and reads. → second3.txt.
  - ui.paid-rubber-stamp ✓: label left and amount right with a wide gap; £14.50 whole inside the sheet; white copy legible on the wood; the knob inside the frame in frames 0 and 2; the slam frame as before. → second3.txt.
  - pointer.iron-steam-wrinkle-press ✓ on its five defects: the iron is whole and clear of the card (card moved to the top right), steam puffs plainly visible in frames 1 and 2, a crisp 300 px crease behind the iron in frame 2, the swept corridor cleaner. Note: the pocket is still a bright white dashed rectangle (now with plaid inside) and still looks a little like a selection marquee.
  - ui.ledger-ink-entries ✗ (the fix traded flaws): frame 0 has the pen's barrel across "PARTICULARS", frame 1 has it across "charges", and frame 2 shows a lone red "E" at about (992, 607). One last precise round (the fixer had worked out a deterministic park); if that fails, the row is replaced.
- My first read, scroll-5:
  - scroll.urban-street-section-live ✓: night street with lit flats and shopfronts, then the fibre ducts and the tube, then the brick sewer with the lamp cone and the rat in its light; descent 000 / 017 / 034 m.
  - scroll.geologic-core-deep-time ✓: the core climbs through the clamp jaws while labels type in beside passed bands (Q · TI…, J · SHALE, WAVY UNCONFO…, CR…) and the counters climb 40 m / 20 ka → 952 m / 242 Ma → 1,864 m / 520 Ma; tillite, breccia, siltstone, quartzite all distinct.
  - scroll.tunnel-bore-breakthrough ✓: the machine at the dark face, advanced with rubble at the belt, then through the far side with valley light (sun, hills) past the shield; advance 0 / 1,155 / 2,310 m. Notes: the headline wraps as "Through / the / mountain" (an orphan "the"); a straight vertical edge where the mountain begins at x≈667, which reads as its cut face.
- Launched: authors transition-8 and gl-8 (all twelve files of the wave are now dispatched), reviewers for scroll-5 and text-4, fixers for crater, swan (hidden foot), liquefaction label, ledger (third round).

### 12:23 UTC
- The iron row's pocket at 4x: a bright white dashed rectangle with thick dashes; still a dashed box ✗ (one element). A fresh single-row fixer is making it a sewn-on patch pocket or removing it.
- My first read, text-4:
  - text.guillotine-trim-reveal ✓: the ragged, misregistered sheet with its ghosted headline under the raised clamp; the clamp down and the steel coming through with motion streaks; the flush block with the headline crisp, chip SET · BLADE UP → BLADE FALLING → TRUE EDGE, lamp orange then green, BLADE 000 → 056 → 100.
  - text.fore-edge-fan-reveal ✓ on the story (the shut gilt block; the pages fanned under the thumb with ARCANA in vermilion; shut again with the thumb resting) but ✗ minor: in the middle frame the readout "FORE-EDGE 100" (x 1022–1202, y 633–653) sits on the fan's striped tip and its label is hard to read.
  - text.lacquer-lathe-cut-spell: good states (blank black master; grooves cut and ANALOG being engraved; playback with ANALOG whole in gold, the label turned at each stop, STYLUS 000 → 054 → 100) but ✗ minor: the spindle hole sits on the label's word "MASTER" at about (813–826, 396–409) in every frame.

### 12:29 UTC
- text-4 reviewer: 3/3 pass. text.guillotine-trim-reveal passes both reads → good3.txt (132). Fore-edge and lacquer go to one small fixer each on my read (crops at 3x and 4x: the fan's tip sits on the "F" of the readout FORE-EDGE; the spindle hole covers the "T" of MASTER).
- Pair rulings: scroll.tunnel-bore-breakthrough | scroll.tunnel-boring-advance (0.37): the same idea (a tunnel boring machine in side cutaway advancing under scroll); the kept row is not on the retire list, so the new row is a repeat and is dropped: folder moved to catalog-curate3/dropped/, report and claim removed, a line in dropped3.txt, and one reserve scroll idea taken in its place (scroll.canal-lock-cycle, backlog wave 60). text.lacquer-lathe-cut-spell | text.banknote-guilloche-engraving (0.18): a lacquer disc against a banknote; different subjects; both stay. canvas-3: no pair above 0.15.

### 12:33 UTC
- scroll.plan-morph-era-redraw, my second read (fixer 0.29M): ✓ "BLOCK VII · EAST PARISH" is whole in frames 1 and 2 (the ring road's top stroke now begins about 45 px right of the label and its left stroke ends about 24 px below it, so the ring is open at that corner); the translucent slab was an unexplained fillRect in drawPlaza() and is gone, leaving the dashed ghosts. → second3.txt (now five rows: dendro, ball-drop, stamp, fax, plan-morph).

### 12:37 UTC
- canvas.soil-liquefaction-sand-boils, my second read (fixer 0.17M): ✓ "LOT 7 · LIVE GAUGE" now in dark ink and readable; the kicker on one line; facades, boils, cracks, state words and tilt values as before.
- pointer.iron-steam-wrinkle-press, my second read (pocket fixer 0.21M): ✓ the pocket is a sewn-on patch (plaid inside, a touch darker, a soft shadow, a thin seam, a dipped top edge); the iron, steam, crease and card unchanged (gate fresh 12:27).
- Batched independent second reader launched for seven rows (review5/review-ids-w4-second-a.txt): fax, dendro, plan-morph, ball-drop, stamp, liquefaction, iron.

### 12:40 UTC
- scroll-5 reviewer: urban-street-section pass; geologic-core fail (the band label beside the clamp is cut: "WAVY UNCONFO" in frame 1, and in frame 2 only "CM"/"CR" shows because the label runs behind the left jaw; I had taken the first for a label still typing); tunnel-bore-breakthrough reported missing (dropped at 12:29 as a repeat).
- scroll.urban-street-section-live passes both reads → good3.txt (133).
- scroll.geologic-core-deep-time: one small fixer owed when the queue allows (band labels must fit beside the clamp: end short of the jaw or sit on a chip above it).
- Service queue slowed again after 12:35 (three subagent requests in five minutes, none since 12:35, with thirteen agents running); adding nothing until it flows.

### 12:47 UTC
- Second reader, batch A: 7/7 pass with fresh eyes (liquefaction, fax, iron, dendro, plan-morph, ball-drop, stamp) → good3.txt (140).
- My second reads: pointer.swan-waterline-split ✓ (two legs half a stroke apart; a webbed foot well below the hull in every frame; the sentence says "feet" again); ui.ledger-ink-entries ✓ (third round: pen parked on blank paper in frames 0 and 2, nib beside the finished £18.50 with the barrel in empty paper in frame 1, no stray letter); text.lacquer-lathe-cut-spell ✓ (label lines whole on either side of the hole); scroll.butterfly-metamorphosis-stages ✓ (bitten notches and irregular holes, no white discs; plant a quarter larger and centred; stage list larger); text.fore-edge-fan-reveal ✓ (readout on a small paper chip clear of the fan).
- canvas.impact-crater-ejecta-curtain ✗ after its fix: the copy reads cleanly and the white-hot glow shows in the first frame after the click, but a dark vertical band stands in the sky and over the plain at x≈548–655 in all three frames, before any click too, right where the new blurred scrim's edge falls; neither reader saw it in the frames before the fix. One more small fixer: trade the blurred pseudo-element for a plain scrim and confirm the band is gone.
- pointer-5 author done (2.12M; ran the gate three times): calipers-vernier-measure, shell-game-reveal, magic-carpet-flutter. Reviewer launched. Pair rulings: calipers | pointer.magnetic-slider-ticks (0.19): parts bracketed by calipers on vellum against a slider on a tick bar; different; both stay. magic-carpet | pointer.cursor-text-trail-letters (0.15): a flying carpet against letters trailing the cursor; different; both stay.
- Second reader, batch B launched: swan, ledger, lacquer, butterfly, fore-edge.
- transition-8 author quiet since 12:31 (the 12:35 queue episode); left alone.

### 12:48 UTC
- My first read, pointer-5:
  - pointer.calipers-vernier-measure ✓: the calipers bracket the shim (38.30 mm), then the flange plate (55.30 mm, its red dimension line mid-etch), then the gusset bracket (49.07 mm, chip rolling); every earlier measure stays inked in red; the reading chip sits above the beam and clear of every part and label.
  - pointer.shell-game-reveal ✓: three cups parked on the felt; the middle cup lifting with the pea revealed; the cup held high with the callout "As called — one pea."
  - pointer.magic-carpet-flutter ✓: flat hover over the dusk rooftops; a ripple rolling through the weave; a steep bank; tassels at both ends; the carpet stays below the copy in every frame.

### 12:49 UTC
- pointer-5 reviewer: 3/3 pass; with my read all three pass → good3.txt (143).

### 12:55 UTC
- Second reader, batch B: 5/5 pass (swan, ledger, lacquer, butterfly, fore-edge) → good3.txt.
- text-5 author done (2.26M; all twelve authors of the wave have reported except text-6, transition-8 and gl-8). Reviewer: arabic pass, cyanotype fail (the same two defects as mine), rime pass. text.arabic-letter-join and text.rime-frost-crystallise-word pass both reads → good3.txt (150). text-5 pairs: none above 0.15.
- text.cyanotype-sun-exposure ✗: the paragraph's tail words ("yellow-green", "across the", "blue up at", x 481–562, y 570–640) run over the sheet's lower-left corner and fade into the Prussian blue in frames 1 and 2; the step badge reads 01 · COAT, 02 · EXPOSURE, 04 · DRYING across the stills. One small fixer.
- My second reads: canvas.impact-crater-ejecta-curtain ✓ (the blurred pseudo-element is gone; the copy sits on a plain rounded scrim; no band in the sky or over the plain; the white-hot glow shows in the first frame after the click). scroll.geologic-core-deep-time ✓ (labels beside the clamp whole: Q · TILLITE, WAVY UNCONFORMITY, CM · QUARTZITE, each ending short of the jaw). Both wait in second3.txt for the cyanotype row, then one small second-reader batch.
12:55: canvas.fossil-ammonite-strata-burial had passed both first reads (my read and the canvas-3 reviewer) but had not been written to good3.txt; added now (151).

### 12:59 UTC
- transition-8 author done (1.02M, no fix round): rubylith-film-peel-reveal, volvelle-dial-window-swap, keyboard-rise-input-dock. My first read: all three ✓ (masked red plate → a curling strip carrying the mask away → the plate in full colour; the window riding from dunes across the seam to ellipses; the keyboard rising with the field docked and a glyph popping in → Code accepted). Notes: the rubylith copy is soft on the amber page in the first frame; the keyboard row's first and last frames are airy (24% and 39% painted).
- Pair rulings, transition-8: keyboard-rise | transition.wizard-step-condense-into-chip (0.19): a keyboard that rises and types the code against wizard steps collapsing into a chip; different mechanics; both stay. volvelle | transition.safe-dial-crack-open (0.18): a paper volvelle against a safe dial; both stay. rubylith | transition.spotlight-bar-sweep-up (0.15): the kept row (not on the retire list) shows a shared mosaic photograph revealed by a light sweep; the new row draws its own tiles on a canvas and reveals them by peeling a mask; same kind of picture, different mechanic and its own art; both stay.
- text-5 author done (3.33M; two extra repair rounds for crashes it introduced): glass-gild-leaf-settle, chisel-inscription-lapidary, sparkler-light-trace-script.

### 13:00 UTC
- My first read, text-5:
  - text.glass-gild-leaf-settle ✓: dull mottled leaf in the wet size → leaf settling with flakes drifting → burnished mirror-gold AURUM. Notes: no headline (kicker and paragraph only); the three stage chips never change.
  - text.chisel-inscription-lapidary ✗ minor: the carving is handsome (PRO · MEMORIA / ROMAE · AETERNAE / MMXXVI cut over the red guide rules, then the rules washed away; LITTERAE 00 → 14 → 25 / 25), but the first frame shows only the rules and the chisel: no letter is cut yet, so the first still of a type pattern has no type in it. Fix by capture timing (a later first frame with the first capitals already cut, the finished inscription still in the third).
  - text.sparkler-light-trace-script ✓: the script as a fading ghost (FADING) → the wand mid-stroke with the trace bright behind it (EXPOSURE 0.80 S) → the whole script held bright (HELD BRIGHT). Notes: no headline; the cursive word reads loosely.
- text-5 pairs: none above 0.15.

### 13:01 UTC
- text.cyanotype-sun-exposure, my second read (fixer 0.22M): ✓ the paragraph wraps to five lines and ends about 40 px short of the sheet on the wall; badge 01 · COAT / 02 · EXPOSURE / 03 · RINSE & DRY.
- gl-8 author done (2.19M; one fix round): electroform-copper-dendrites, cme-plasma-bubble-launch, slip-cast-plaster-shell. All twelve authors of the wave have reported.
- Second reader, batch C launched: crater, geologic-core, cyanotype.

## 13:05 UTC — gl-8 first read (electroform, cme, slip-cast) and the gl pair sheet
gl.electroform-copper-dendrites ✓ (mine): bare wire 000.0 g → first nodules 002.4 g → heavy coral 086.0 g; readouts on dark chips, legible. Notes: the coral reads pale lilac rather than rose-copper and is modest inside a large static tank; the copy card's right edge (x 483–545, y 212–308) overlaps the tank's upper-left corner behind its translucent scrim.
gl.cme-plasma-bubble-launch ✗ (mine): loops → blister → cloud is a clear story, but in frames 1 and 2 the particle swarm crosses the headline and the paragraph (frame 1: dots over "pulls free of the field." near x 580–740, y 207; frame 2: dots over "RACING THE camera" near x 700–900, y 95–160 and over the paragraph); the only scrim is the dark pill behind the kicker chip (x 320–960, y 43–90).
gl.slip-cast-plaster-shell ✓ (mine): pour → drain with the trickle down the right face → halves split with the greenware standing free; readouts on dark chips. Notes: the reservoir cup floats above the right half in the split frame (near x 885–1080, y 170–250); the trickle is a thick pale noodle (x 955–1010, y 205–640); the copy card overlaps the mould's top-left corner in the pour frame (white on white).
Pair gl.cme-plasma-bubble-launch | gl.solar-flare-loop-prominence 0.23 (rule/pairs5-gl-1.jpg): both stay. The kept row is not on the gl retire list; it shows a whole granulated sun disc with small prominence loops, the new row a coronagraph occulting-disc view that goes on to a bubble and a cloud racing at the camera. Only the first frame shares the subject.
gl-8 reviewer launched 13:05.

## 13:05 UTC — text-5 reviewer report
text.glass-gild-leaf-settle: reviewer pass, my pass → good3.
text.chisel-inscription-lapidary: reviewer pass (frame 0 read as a composed "before" still), my fail (no letter cut in the first frame) → one small fixer: a later first frame with the first capitals already cut, the finished inscription still in the third.
text.sparkler-light-trace-script: my pass, reviewer fail: the traced line is an unreadable zigzag flourish, no legible word in any frame (held-bright end state near x 430–1050, y 190–530 in preview-2.jpg; mid-write at preview-1.jpg near the sparkler head at about x 900, y 390), while the copy promises "the word written in a single stroke" → one fixer: the stroke must spell a readable word.

## 13:06 UTC — three reports
gl-8 reviewer: electroform pass, slip-cast pass, cme fail (copy set straight over the particle field with no scrim in frames 1 and 2: "pulls free of its field." near x 590–715, y 196–215 in preview-1.jpg; the subtitle near x 425–855, y 174–212 in preview-2.jpg). Both of us agree on all three: electroform and slip-cast → good3; cme → one fixer.
Second-reader batch C: crater, geologic-core, cyanotype all pass with my second reads → good3 (second3.txt emptied).
transition-8 reviewer: rubylith pass (my pass) → good3. volvelle fail: the end frame's headline says the wheel stops on II, but the pointer tip sits on IV (near x 430, y 453 in preview-2.jpg) and the only II sits unmarked at the bottom-left (near x 533, y 635). keyboard-rise fail: the docked field reads "MK4" with a ghost "2" (near x 537–610, y 440–472 in preview-1.jpg), letters in a field the card labels "ONE-TIME CODE" and "6-digit code" (near x 690, y 170). My read had passed both; the reviewer is right that each page contradicts itself → one fixer each.
good3 at 13:06: 158 (30 of wave 4). Five fixers owed: chisel, sparkler, cme, volvelle, keyboard-rise.

## 13:12 UTC — a strobing clock in the text-5 rows (found while briefing the chisel fix)
text.chisel-inscription-lapidary: the three frames do not follow the page's own constants (nothing cut at 0.56 s, 14 of 25 capitals at 2.26 s, both rosettes cut at 3.96 s where T_ROSETTE is 5.5 to 7.0 s). Cause, read in main.js: render(nowMs) takes const t = nowMs % LOOP with LOOP 9.0 and is called as render(now - t0) with the frame timestamp in milliseconds (lines 242–243, 403–407). The page's clock is milliseconds modulo 9, so live it strobes through the whole carving many times a second; every still is a valid-looking moment, which is why the gate and the reviewer passed it.
The same three lines are in text.glass-gild-leaf-settle (main.js 175–176, 333) and text.sparkler-light-trace-script (262–263, 293). The sparkler's own readout confirms it: its middle frame says "EXPOSURE 0.80 s" at a nominal 2.3 s, and the frames run fading, writing, held bright, an order the timeline never plays.
Consequence: the gilded row comes off good3 again (157 left); all three rows get one fixer each that repairs the clock (nowMs / 1000) and sets firstMs and stepMs so the three frames show the beats the summary names. A catalog-wide check for the same shape follows (tools/msclock.mjs).
transition.keyboard-rise-input-dock: fixer changed one line (TYPE_SEQUENCE to six digits 4 2 7 3 9 5; accepted at 1.34 s, before RETRACT_AT 1.38 s); its read of the new frames: before, "4273" in the docked pill with key 3 lit, accepted. My second read owed.

## 13:15 UTC — three fixers report
gl.cme-plasma-bubble-launch: CSS only. The masthead is a grid and its three captions share one grid cell, so the panel is as tall as the tallest caption (about y 43–242); the fixer's read of the frames: no particle or rim crosses a letter. My second read owed.
transition.keyboard-rise-input-dock: one line, TYPE_SEQUENCE now six digits (4 2 7 3 9 5), accepted at 1.34 s; the fixer's read: "4273" in the docked pill with key 3 lit, then accepted. My second read owed.
transition.volvelle-dial-window-swap: one word, the headline now says "The wheel stops on IV", the numeral under the pointer tip in the settled state (the dial starts its ring at the top, so a half turn lands IV there). My second read owed.

## 13:16 UTC — second reads after the first fixers
gl.cme-plasma-bubble-launch ✓ (second read): the panel now spans about x 320–960, y 43–243 and carries the kicker, the headline and the paragraph in all three frames; loops, blister and cloud unchanged. The tallest loop tops and the top of the bubble pass behind the panel's lower edge, dimmed; a few faint dots show through the 0.82 panel in the cloud frame, none on a letter. → second3.
transition.keyboard-rise-input-dock ✓ (second read): before (card, empty field, Continue), mid (deck risen, docked pill "4273", key 3 lit with key 7 fading, card dimmed), accepted (badge, "Code accepted", Start over). → second3.
transition.volvelle-dial-window-swap ✓ (second read): the end headline reads "The wheel stops on IV" and the pointer tip rests on IV; before and mid frames as good as before (the copy column is blank only while the two headlines cross-fade in the mid frame). → second3.

## 13:19 UTC — chisel after the clock fixer; the clock check catalog-wide
text.chisel-inscription-lapidary: the fixer repaired the clock (const t = (nowMs / 1000) % LOOP) and set firstMs 1100, stepMs 3000. Its frames play in order (13 of 25 at 1.27 s; washed inscription with MMXXVI at 4.27 s; rosettes at 7.27 s), but the gate notes "stops barely differ: 3.37%, 0.61%": the last two stills differ only by two small diamonds and the chisel's place. My call: the page's own sentence (capitals struck through the guide rules while the dust flies; a wash that deepens the cut and brushes the rules away) is told by three different moments, so I set firstMs 750, stepMs 1050 myself (about 7 of 25 capitals, then 22 of 25 with the dust, then the washed state with the date being cut at about 2.8 s); the watcher re-gates it. The rosettes (5.5 to 7.0 s in the author's pacing) stay in the live loop and in no still; the page's copy does not name them.
tools/msclock.mjs (work folder): a first rough version listed 358 lines and a second 74, nearly all easing and clamp helpers that take the units of their call site, or calls that divide by 1000 just after the parenthesis. The eight other candidates of the second run all convert to seconds before use. A third run with the call-site division excluded and the definition line no longer counted as a call follows.
Spend at 13:19 UTC: 719.4M of about 1.33B (main 294.1M, agents 425.4M).

## 13:20 UTC — gilded leaf after the clock fixer; the clock check closed
text.glass-gild-leaf-settle: the fixer repaired the clock and set firstMs 2300, stepMs 1800: the word in wet size (01 SIZE lit), flakes raining (02 LEAF), the matte laid leaf (02 LEAF). In order now, but the page's own sentence promises "Backed in white, the word reads as solid gold from the street" and no still shows it: 03 BURNISH never lights, the burnish opens at 6.2 s. I set firstMs 2600, stepMs 2600 myself (about 2.5 s, 5.1 s, 7.7 s: size, flakes, the blazing word in its hold); the watcher re-gates it.
Clock check, third run: the six further candidates (observatory dome, split-flap board, neon flicker, camera-shake orbit, slinky cascade, stairstep headline) all convert to seconds before use. The strobing clock is confined to the three rows of the text-5 assign file.

## 13:22 UTC — chisel after my capture times (watcher re-gate 13:20:23)
text.chisel-inscription-lapidary ✓ (second read): 07 of 25 at about 0.75 s ("PRO · ME" cut, the chisel on the M, guide rules up), 23 of 25 at about 1.8 s (both lines nearly cut, the chisel on the last R, rules up), 25 of 25 at about 2.85 s (washed, darker, rules brushed away to ghosts, MMXXVI being cut). Three different pictures; the page's sentence is covered; changes 2.50%, 1.87%, 3.99%. → second3.

## 13:22 UTC — gilded leaf after my capture times (watcher re-gate 13:21:34)
text.glass-gild-leaf-settle ✓ (second read): the word in wet size with the first flakes arriving over the A (01 SIZE lit) at about 2.6 s; the matte laid leaf with loose flakes drifting off at the right (02 LEAF lit) at about 5.2 s; the blazing white-backed word (03 BURNISH lit) at about 7.8 s. The page's sentence, "Backed in white, the word reads as solid gold from the street", is now in a frame. Changes 1.20%, 11.47%, 11.88%. → second3.
Second-reader batch D launched on the five rows in review5/review-ids-w4-second-d.txt (chisel, gilded, plasma, keyboard dock, volvelle); the sparkler follows alone when its fixer reports.

## 13:29 UTC — sparkler after its fixer
text.sparkler-light-trace-script: the clock is repaired (main.js line 264, now (nowMs / 1000) % LOOP; the three text rows read alike). The fixer redrew the tail of the skeleton and set firstMs 2900, stepMs 1300: frames at about 3.05 s (the sparkler mid-write over the ghost, chip "EXPOSURE 0.63 s"), 4.34 s (held bright), 5.65 s (fading), an order the loop really plays (the redraw pass, then the wrap to the hold). The e is now a small round loop. In the held-bright frame the middle is still five near-identical arches with pointed bottoms (peaks near x 557, 630, 705, 795, 895; valleys near 595, 662, 740, 840, 945): to my eye a zigzag, not plainly "lume". Enlarging the crop before I rule.

## 13:31 UTC — sparkler ruled; second-reader batch D
text.sparkler-light-trace-script ✗ (second read): enlarged crop (crops/spark-held-crop.jpg) shows a tall loop, five arches with sharp valleys and a loop: a zigzag, not plainly "lume". The fixer read the word because it already knew it. One more small round, with a word whose letters have different silhouettes.
Second-reader batch D: glass-gild pass, plasma pass, keyboard dock pass (with my second reads) → good3 (160). chisel fail: the end still stops on a half-cut date ("MM" under the chisel) while the counter already reads 25 of 25; an unfinished end frame (my capture times did that). volvelle fail: in the mid frame the whole copy column has faded out and its replacement is not yet in (my second read had let that by). Both get one more small round.

## 13:35 UTC — second reads after the second small round
text.chisel-inscription-lapidary ✓ (second read, round 2): the fixer moved T_ROSETTE to [3.6, 4.6] and made the drifting-dust gate follow it (main.js line 370); firstMs 1000, stepMs 1950. Frames: 12 of 25 at about 1.18 s (the first line cut, its last A mid-reveal, rules up, the chisel moving to the second line); washed at about 3.13 s (rules brushed away, the date "MMX" being cut, counter 25 of 25, which counts the capitals of the two lines); finished at about 5.10 s (MMXXVI complete, both rosettes, the chisel at rest). The gate notes 0.67% between the last two; they are different stages and the end is settled. → second3.
transition.volvelle-dial-window-swap ✓ (second read, round 2): the copy swap now tracks the wheel (first copy out from 1.55 s, second in from 1.64 s). Mid frame at 1.185 s: the first copy fully there, the needle turned up to IV, the window at the bottom across the seam. End frame: pointer on IV under "The wheel stops on IV", the ellipses in the window. → second3.

## 13:37 UTC — sparkler after the second small round
text.sparkler-light-trace-script ✓ (second read, round 2): the stroke now writes "love" (the starting skeleton from my brief, pasted as given; layout divisor 496; summary and header comment name the word). Held-bright frame reads "love" at a glance: tall loop, closed oval with a small bump where the entry crosses, a sharp V at about (770, 515), then a crest curling into a loop with a tail. Mid-write frame: l and o bright with the sparkler head at the bottom of the o, v and e the dim ghost of the last pass, chip "EXPOSURE 0.63 s". Fading frame: l and o dim, v and e bright, chip "FADING". → second3. Single-row second reader launched with the word withheld.

## 13:38 UTC — sparkler second reader; the swap rehearsed
text.sparkler-light-trace-script: the single-row second reader, asked to read the word before opening anything else, read "love" from the held-bright frame ("legible on first sight") and passed the row on the whole flaw list. With my second read → good3 (161).
Rehearsal of the swap: retire3.mjs "text=9,scroll=5,pointer=6,canvas=3,image=3,ui=3,transition=3,gl=3" --dry takes each category to exactly 600 (on disk: text 609, scroll 605, pointer 606, the others 603). The 35 ids it would take are in w4-retire-dry.txt; each is on its category's retire list and none is exempt, upgraded, already retired or in good3 (35 checked, 0 flagged; a first loop ran once because the shell passed the list as one word). Both gallery servers answer 200.

## 13:52 UTC — wave 4 swapped; card size
Swap (13:45 UTC): retire3.mjs "text=9,scroll=5,pointer=6,canvas=3,image=3,ui=3,transition=3,gl=3" took the 35 rehearsed ids; build 4,800 patterns, 4,800 verified; every category 600 of 600; health clean. good3: 163 (35 of wave 4).
Card size, 35 rows: 33 pass at 391×220 and at 358×201. Two fail at both: transition.rubylith-film-peel-reveal (the probe's click cannot land in the tiny frame, the usual case) and pointer.calipers-vernier-measure ("interaction did not visibly change the frame", 0.000%).
The calipers row driven by hand (tools/cardshot.mjs: the card check's own framed page, twelve pointer positions): at 391×220 nothing changes at any position and no page error; the card shows only the copy, laid out for a wide frame and running off the bottom, with the drawing out of view. At 390×780 the page reacts to the pointer but the copy is cut by the right edge and the calipers sit off-screen. So it is the page's fixed layout, not the probe.
Why both stay as they are: the gallery's viewer gives a pattern a 1280×720 frame and scales it (index.html line 73), so the portrait layout cannot be reached through the gallery; 4,254 of the 4,800 patterns have no responsive rule, 32 of this wave's 35 among them. A row that fails the card-size check plays at full size by design. Open observation for the user, not acted on: pattern pages opened at their own address on a phone are an unverified surface catalog-wide.

## 13:56 UTC — wave 4 closed
galleryplay3 4174 8 3: 145 cards run, 0 failed (14 at full size); log galleryplay3-w4.log. e2e3 and e2e3phone passed. Build 4,800 patterns, 4,800 verified; health clean. card-size.json: 571 full-size players, 95 phone-only.
Committed on main at 13:55 UTC: a0681642 "stage 3, wave 4: 35 new patterns swapped in for 35 retired; every category at 600". Nothing pushed. Working tree clean.
Wave 4 in short: 36 rows written by twelve authors, one dropped as a repeat of a kept row and replaced from the reserves; 35 good on both reads; 21 of them through fixers, several through a second or third small round; three rows carried a clock in the wrong unit.
Remaining on the retire lists: text 113, pointer 101, scroll 100, canvas 72, image 71, ui 71, transition 47, gl 28 (603). Spend at 13:45: 729.1M of about 1.33B.
