# Wave 2: the lead's read at full size (2026-12-12)

✓ pass. ✗ fail (the flaw, then who fixes it). A row is good only when an independent reviewer and the lead both pass it.

## image-1 (6): reviewer passed 6/6

- waveform-monitor-luma-trace ✓
- wet-plate-collodion-pour-develop ✓
- developer-tray-rock-emerge ✓
- letterpress-impression-bite ✓ (borderline: first and last differ only by the deboss depth; the reviewer found it plainly visible)
- vectorscope-graticule-register ✓ after the fix (08:20 UTC: the drifting cloud is clipped at the tube's edge). Its source plate is still the shared overlapping-circles art, noted, not fixed.
- thermochromic-palm-warm-clear ✗ same picture as the kept image.click-pinhole-long-exposure (hills through a hole) and blurry → fixed with its own herbarium drawing, but the headline now reads "remembersheat" → image fixer, resumed

Pairs, all distinct: developer-tray and wet-plate against photogram-silhouette-exposure; waveform against vectorscope.

## pointer-1 (6): reviewer passed 4 of 6

- sextant-star-sight ✓ (reviewer ✓)
- darkroom-enlarger-dodge ✓ (reviewer ✓; the developed print reuses the dune-hills motif, the copy card overlaps the sheet's left edge)
- yoyo-sleeper-recall ✓ (reviewer ✓)
- pinball-flipper-save ✗ the copy card sits over the top bumper → pointer fixer (the reviewer passed it)
- composing-stick-movable-type ✗ the headline reads "right-readingproofs" → pointer fixer. The reviewer's flag (the stick's sorts read right-reading) is overruled: at full size the stick's E, B and L are mirrored and the proof right-reading.
- lock-pick-pin-set ✗ the copy card lies over the lock body → pointer fixer; and the reviewer is right that the shackle never pops open at the captured stops → added to the same fixer

Pairs, all distinct (`rule/pairs5-pointer-1.jpg`, `-2.jpg`): composing-stick against text-sweep-type-cascade; pinball against physics-pong-paddle-rally; lock-pick against spring-coil-tether; yoyo against drag-tether-anchored-panel.

## canvas-1 (6): reviewer passed 6/6

- basalt-columns-cooling-crack ✓
- salt-evaporation-ponds-blush ✓
- bismuth-hopper-crystals ✗ the crystals grow right up to the paragraph in the last frame → canvas fixer (layout)
- continental-rift-pangaea-drift ✗ the card covers part of Pangaea (frame 0); Laurasia is cut off at the corner (frame 2); the ridge runs through TETHYS → canvas fixer (layout)
- turbidity-current-canyon-fan ✗ the shelf line crosses the "go" of the headline; the plain's line strikes through "−3,900 m" → canvas fixer (layout)
- playa-mud-crack-polygons ✗ the same effect as basalt (a front wiping down over a polygon mesh, same copy placement and readout) → canvas fixer (rework: cracks grow from many nuclei at once, no front)

Pairs (`rule/pairs5-canvas-1.jpg`): bismuth against bubble-soap-raft, distinct; playa against basalt, repeat.

## text-1 (6): author done 08:15 UTC (7.1M for six); reviewer passed 6/6

- sentence-diagram-parse ✓ (the finished Reed-Kellogg diagram is correct for its sentence)
- spectrogram-voice-spell ✓ (minor, left as is: the paragraph sits over the spectrogram's bands in the first frame, still legible)
- branding-iron-scorch-word ✗ minor: the note's eyebrow wraps as "PINE / LOT 4" → text fixer
- palimpsest-underghost-reveal ✗ minor: the edge of the scraped patch shows as a faint rectangle in the last frame → text fixer
- channel-letters-crane-align ✓ (minor, left as is: a hoist cable crosses the paragraph, still legible)
- glassblow-molten-letter-mold ✗ the copy card lies over the mould in every frame; the cooled glyph reads as flat grey, not clear glass → text fixer

Pairs (`rule/pairs5-text-1.jpg`): glassblow against the kept text.hot-metal-type-cast is a relative (both cast a letter in a mould), ruled distinct on 2026-12-12: the kept one pours small sorts onto a proof line, the new one opens a mould on one large glass glyph. Glassblow against branding-iron distinct; channel-letters against svg-neon-tube-flicker distinct.

## transition-6 (6): author done 08:17 UTC (9.6M for six, three gate rounds); all six reports fresh; reviewer passed 4 of 6

- costume-rack-crossing-swap ✓ (reviewer ✓; the rack frame is plain but clear)
- spiral-coil-thread-bind ✗ I passed it on a lenient read; the reviewer is right that the mid frame reads as the first frame at rest (a 10 px shift, a few rings, a sliver of the incoming page) → transition fixer (re-time)
- quick-change-cloak-whirl ✓ (reviewer ✓)
- watermark-backlit-reveal ✓ (reviewer ✓; borderline: the mid frame is a blur with the watermark, the idea is in it)
- costume-steamer-vapor-smooth ✗ on the second page "N° 14" sits beside the eyebrow instead of in the right corner; the mid frame shows a stepped boundary that reads like a glitch → transition fixer
- gyro-precession-gimbal-swing ✗ the second page's headline and paragraph sit on the gimbal, the grey paragraph on the light rotor disc → transition fixer

Pairs (`rule/pairs5-transition-1.jpg`), all distinct: steamer against spotlight-bar-sweep-up; costume-rack against columns and against page-wipe-columns-stagger. The picture cards use the catalog's shared card art, as the kept patterns do: page furniture, left as is.

## Pointer after the fixer (second round read 08:28 UTC)

- composing-stick-movable-type ✓ (headline has its gap; the stick's sorts are mirrored, the proof right-reading)
- pinball-flipper-save ✓ after two rounds: the card is clear of the bumpers; the "SCORE" label sat astride the box border because a canvas font shorthand carried a CSS variable, which canvas ignores (it fell back to the digits' 26 px monospace)
- lock-pick-pin-set ✓ after two rounds: the lock is clear of the copy, the wrench's tip ends above the PINS readout, and the shackle springs open at the last stop

## Repairs from the warnings sweep (08:31 UTC, commit d64d8612 on main)

- ui.chart-scatter-points-drop: three GSAP sets with empty target lists on load; nothing was dead; the sets are skipped when the list is empty.
- pointer.drag-balance-scale-tips: at card size the layout gave a negative rect height and width; pedestal top and shelf start clamped, no change at full size.
- Both verified by the diffs, fresh passing reports with no warnings, and the fixer's console checks; their frames were not re-read by me (the fixer reports them identical or the same cascade).

## Author costs and the next wave (08:30 UTC)

The text author's 7.1M for six patterns was mostly its own accumulated context: about 12k tokens of written code a pattern, carried in every later message (an average of about 157k a message). Authors with three patterns a file should cost about 0.45M a pattern instead of 1.2M. AUTHOR-PROMPT.md now caps a file at 25 messages and says the "stops barely differ" note is only a hint; the false "under 5% is one frame" rule is gone from AUTHORING-BRIEF.md and CATEGORY-NOTES.md.

## scroll-1 (6): author done 08:23 UTC (10.9M for six); all six reports fresh; reviewer passed 5 of 6 (penrose only)

- paternoster-loop-ride ✓ (reviewer ✓; an engineering drawing of the lift, the boarded cabin highlighted)
- stepwell-symmetric-descent ✓ (reviewer ✓)
- dollhouse-room-lantern ✓ (reviewer ✓; minor, with the scroll fixer: in the last frame the house's glow washes over the end of the headline and the paragraph)
- penrose-stair-impossible-loop ✗ both readers: paragraph over a platform, the ring across "ascent", label "III" in the paragraph, readout crossed and covered → scroll fixer
- balloon-burner-ascent ✗ mine: in the last frame the paragraph sits on light patchwork fields and is hard to read (the reviewer passed it) → scroll fixer
- tunnel-boring-advance ✗ mine: the copy card lies over the machine, the headline across the cutter wheel (the reviewer passed it) → scroll fixer

Pairs (`rule/pairs5-scroll-1.jpg`), both distinct: penrose against isometric-stair-climb; stepwell against 3d-tilted-grid-flyover.

## ui-1 (6): author done 08:24 UTC (12.8M for six); all six reports fresh; reviewer passed 3 of 6

- cash-register-flag-pop ✓ (reviewer ✓; minor, left as is: the decimal point of the total sits low in the last frame)
- switchboard-cord-patch-jack ✓ (reviewer ✓; the gate's "stops barely differ" is a pixel count: the plug moves and five lamps light)
- lighthouse-fresnel-characteristic-flash ✓ (reviewer ✓)
- washer-drum-tumble-cycle ✗ the reviewer is right: the brief ends on the wind-down, but the stills read 120, 720, 1140 RPM, so the last frame shows peak speed → ui fixer
- auction-paddle-bid-war ✗ mine: the gavel's head is cut by the right edge; paddle 41's number is upside down. Reviewer: the SOLD stamp crosses the digits → ui fixer
- receipt-printer-tear ✗ both readers: in the last frame the torn receipt falls across the new strip and their lines interleave → ui fixer

Pairs (`rule/pairs5-ui-1.jpg`): receipt-printer against checkout-success-check-draw, distinct.

## Second read due (after the fixers)

vectorscope, thermochromic, playa, composing-stick, pinball, lock-pick; then every row the canvas, text, transition, scroll and ui fixers change.
