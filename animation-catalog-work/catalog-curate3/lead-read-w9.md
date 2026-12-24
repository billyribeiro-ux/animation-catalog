# Wave 9 — lead's record (40 rows in fourteen files)

Started 02:17 UTC on 2026-12-13, after wave 8 closed (`7b89705e`) with 176.4M of the week's allowance left. How the files were rebuilt after the craft sweep: the last two sections of `lead-read-w8.md`.

## Files
- text-18: lipogram-letter-vanish, diacritic-accent-drop, signshop-vinyl-weed-transfer
- text-19: iron-gall-ink-corrode, bus-blind-crank-destination-roll, sestina-endword-migrate
- pointer-14: missile-command-flak, engine-order-telegraph-throw, jump-rope-rhythm
- pointer-15: ratchet-pawl-bolt-drive, claw-hammer-nail-seating, whetstone-hone-bevel
- pointer-16: batting-cage-swing (wave 8's reserve, for the place sailboat-heel-wake left)
- scroll-14: isochrone-reach-rings, cadastral-parcel-survey, planimeter-parcel-trace
- scroll-15: midnight-line-date-roll, drivetrain-cassette-shift, wine-vintage-crush-to-cask
- canvas-8: tardigrade-tun-curl, paramecium-cilia-glide, red-cell-capillary-file
- image-8: ela-error-heatmap-bloom, bit-plane-lsb-decode, spot-varnish-gloss-rake
- ui-9: tally-wall-five-bar-gate, modem-handshake-lamp-negotiation, radiator-bleed-key-hiss
- transition-16: vanishing-birdcage-collapse, spike-mark-landing-clunk, hanamichi-runway-pass-through
- transition-17: cooper-barrel-stave-hoop, key-cutting-trace-open, snake-shed-slough-ghost
- gl-17: paddle-steamer-wheel-beat, brine-pool-underwater-lake, steam-bend-slat-form
- gl-18: flint-knapping-conchoidal-strike, cloisonne-wire-enamel-pack, wool-felt-matting-agitate
- ids in `w9-ids.txt` (40). Retire plan if all are good: text 6, pointer 7, scroll 6, canvas 3, image 3, ui 3, transition 6, gl 6. Close script `close-w9.sh` (run as `bash /tmp/catalog-curate3/close-w9.sh`).

## Vetting before dispatch
- Three passes (pair rule sheet, briefpairs at 0.15, keyword sweep of the names on disk) and a craft sweep by a fresh agent, which dropped 13 of the first 39 ideas (`w9-dropped-by-craft-sweep.txt`).
- Kept though the craft sweep called them doubtful, for the reviewers' eye: signshop-vinyl-weed-transfer, bus-blind-crank-destination-roll, missile-command-flak, engine-order-telegraph-throw, midnight-line-date-roll, planimeter-parcel-trace, key-cutting-trace-open, brine-pool-underwater-lake.
- Neighbours to hold the new rows against: ui.radiator-bleed-key-hiss beside ui.outside-tap-wheel-jet; image.spot-varnish-gloss-rake beside scroll.card-sheen-light-pass and pointer.tilt-holographic-foil-shine; transition.snake-shed-slough-ghost beside the peel rows (image.paper-curl-peel-swap, image.paper-tear-layer-peel, pointer.drag-sticker-peel-gooey); ui.tally-wall-five-bar-gate beside the chalk rows (0.24, 0.21) and text.counter-kpi-tally; ui.modem-handshake-lamp-negotiation beside canvas.data-morse-signal-lamp.

## Dispatch 02:17 UTC on 2026-12-13
- Wave 8 closed and committed (`7b89705e`) at 02:07 UTC with 176.4M of the week left. First five authors: pointer-14, scroll-14, transition-17, gl-17, text-18 (the doubtful rows first, so they get the time). The other nine files follow as these finish: canvas-8, image-8, ui-9, text-19, pointer-15, scroll-15, transition-16, gl-18, pointer-16.
- Five files in dispatched.txt at the launch. The retire list cannot be derived yet (every category sits at exactly 600 on disk; the dry run refuses until the new rows are written).
- Next wave: after this one closes, start another only if 70M or more of the allowance is left (a file of two rows a category costs about 45M with its close-out); otherwise stop at the boundary until Thursday 19:36 UTC. Stock for it is vetted per wave by a vetting agent under `VET3-PROMPT.md` (630 unwritten rows in the backlog: scroll 97, text 106, image 52, gl 56, transition 66, ui 78, pointer 97, canvas 78); the 21 unchosen ideas of the replacement stock are swept again there.

## 02:45 UTC — scroll-14 (author 1.35M, 30 tool calls; one fix round of its own on cadastral; all three fresh; clock check clean)
- Pair rule: scroll.isochrone-reach-rings beside scroll.map-zoom 0.17: a map in both, another action (travel-time rings walking outward against a zoom into a bay). No repeat. Sheet `rule/w9-scroll-14.jpg`.
- scroll.isochrone-reach-rings: pass on my read. Top: the civic centre with one thin ten-minute ring (about 100 px across) and its labels, REACH 00 / 30; middle: two discs, 15 / 30; end: three rings running off the top edge, 30 / 30, the legend's swatches filled. The streets inside the frontier are inked darker than outside (2x crop of the end still).
- scroll.cadastral-parcel-survey: pass on my read. Roads only on the dark sheet, 000 / 047; a fifth of the township tinted from the north-east with a pin in each plot, 020 / 047; all 47 tinted with two date chips (LOT 5 · 1912, LOT 9 · 1906) and the wax seal T.4-N.
- scroll.planimeter-parcel-trace: fail on one defect. The bearing label of the left edge ("N 84° E · 495 FT") prints upside-down and across its edge (x about 505 to 590, y 308 to 325) in all three frames (4x crop `crops/w9/plan-label-f0.png`). The rest is right: the dashed loop and 000,000 sq ft; the loop inked round to the last edge but one at 82 %, 154,297 sq ft; loop closed, 187,840 sq ft, 4.31 AC stamped in red, the instrument set aside pale. The gate's 0.8 % stops are thin lines on ivory: the three frames differ plainly.
- First reader launched on the three rows (`review5/w9-scroll-14.txt`); the planimeter goes to a fixer with the union of lists. canvas-8 author launched.

## 02:47 UTC — scroll-14 first reader (0.13M): 2 of 3
- Good on both reads, added to `good3.txt` (316 rows): scroll.isochrone-reach-rings, scroll.cadastral-parcel-survey.
- scroll.planimeter-parcel-trace: the reader found the same upside-down bearing label. One fixer launched with the one defect.

## 02:50 UTC — transition-17 (author 1.50M, 33 tool calls; one fix round of its own; all three fresh; clock check clean)
- Pair rule: transition.key-cutting-trace-open beside transition.cover-elevator-doors-part-close 0.19: the shared part is the parting door leaves of the lock's answer; the cut is the hinge of this row and in no row on disk. No repeat. Sheet `rule/w9-transition-17-pairs5-transition-1.jpg`.
- transition.cooper-barrel-stave-hoop: fail on two defects. (1) End still: a crescent of the old cream page and of the tan floor stays along the left edge (x 0 to about 60 from the top to y about 548, tan under it): the wipe stops short of the corners (the author's own finding; its remedy: the final radius `hypot(W,H)+240` to about `+320`). (2) First still: the right half holds only a dashed circle; the brief's first beat, sprung staves standing in a ring, is in no frame.
- transition.key-cutting-trace-open: pass on my read. The machine at rest with the original clamped over the brass blank; the cutter four fifths across with the bitting cut into the blank and brass filings in the air; the new page clean, no sliver of the old one.
- transition.snake-shed-slough-ghost: fail on one defect. The middle still shows a flat pale band across the top with a scalloped lower edge: a wipe, not the brief's translucent slough peeling back from the snout and crumpling. The end still is clean. To be held against the peel rows on disk (image.paper-curl-peel-swap, image.paper-tear-layer-peel) before a fixer is sent.
- First reader launched on the three rows (`review5/w9-transition-17.txt`).

## 02:50 UTC — pointer-14 (author 1.59M, 48 tool calls; one fix round of its own on all three; all three fresh; clock check clean)
- Pair rule: pointer.engine-order-telegraph-throw beside pointer.drag-dial-knob 0.19: a dial dragged round is the shared mechanic; a brass bridge order telegraph with detents, a repeater and the wake is its own scene, and the stills could not be swapped. No repeat. Sheet `rule/w9-pointer-14-pairs5-pointer-1.jpg`.
- pointer.missile-command-flak: fail on three defects. (1) First still: two red trails cross the copy, one through the S of SHATTER and the words "Click" and "burst" (x about 83 to 95, from the top edge to y 257), one through "THE" and the lede's "anywhere to" (x 490 to 717). (2) Middle still: a burst ring sits over the "ks" of "streaks" (x about 720 to 845, y 75 to 200; 2x crop) and another over the lede's line end "to" (x about 395 to 520). (3) Last still: the page is nearly empty again (two small grey rings at the centre, rescue rings fading to faint dashes); the brief's third still, one city shielded by a rescue ring, is barely there.
- pointer.engine-order-telegraph-throw: fail on one defect. The lede's line ends ("Full Ahead to", "the repeater", "answers.") run over the brass rim into the red astern sectors in all three frames (x about 320 to 440, y 236 to 305; 4x crop), and the hint chip's right end touches the rim at x about 300. The knob passing over STOP at the middle stop is the instrument's nature and is not listed.
- pointer.jump-rope-rhythm: pass on my read, one small item for the fixer's list: a dashed arrow with its head at x about 710 (from the right turner along y about 570) that no copy explains and that the rope crosses. The three stills keep the brief: the rope sagging at the bottom of its swing, COUNT 03; the jumper mid-air with the rope passing under the sneakers, COUNT 04; the miss, the rope coiled at the ankle, OUT!, COUNT 06.
- First reader launched on the three rows (`review5/w9-pointer-14.txt`). image-8 and pointer-15 authors launched (five authors running: gl-17, text-18, canvas-8, image-8, pointer-15).

## 02:55 UTC — text-18 (author 1.83M, 61 tool calls; one fix round of its own on all three; all three fresh; clock check clean)
- Pair rule: text.diacritic-accent-drop beside text.layout-dual-language-crossfade 0.20: a French page changing language in both; there the headline crossfades whole, here the bare letters stay and the marks arrive as objects. Another action, and the stills could not be swapped (a menu card under a rail of marks against a masthead with columns). No repeat. Sheet `rule/w9-text-18-pairs5-text-1.jpg`.
- text.lipogram-letter-vanish: fail on one defect. The middle still catches the first e lifted about 15 px from its outline (5x crop); nothing is seen departing, and the first two stills are nearly one picture (1.33 %). The first and the last are strong (three orange e's; three outlined vacancies, E REMAINING 0, the rail drained). The brief's "the line re-kerns around the gaps" is in no frame, the outlines holding each vacancy; the page's own copy asks only for the outlines, so it is not listed.
- text.diacritic-accent-drop: fail on three defects. (1) End still: the stamp CARTE FRANÇAISE sits over the price "22 €", its ring crossing the digits (centre about (1150, 440); 3x crop). (2) Middle still: the first mark has landed with a faint pulse ring; no mark is seen dropping (0.09 % between the first two stops), so the brief's "accents mid-drop" is not caught. (3) The third dish reads "Sauce provinçale": the word is "provençale".
- text.signshop-vinyl-weed-transfer: fail on one defect. In the first two stills the word is drawn as hollow outlines the colour of the liner with stray seams (a red square on the P and on the E, a line through the stem of each; 2x crop), and the first still shows four cream squares that read as stickers. Cut letters are solid red on their liner. The end still is right: solid red OPEN on the glass, the liner empty, the squeegee at rest, DONE. No sign-painter row on disk (the "sign" hits are neon signs); nearest the pen plotter rows, another craft.
- First reader launched on the three rows (`review5/w9-text-18.txt`). ui-9 author launched (five authors running: gl-17, canvas-8, image-8, pointer-15, ui-9).
- transition.snake-shed-slough-ghost against the peel rows on disk (image.paper-curl-peel-swap, image.paper-tear-layer-peel: a sheet folding back along a straight or curved diagonal): as built it is a scalloped wipe and keeps nothing of its brief; done to the brief (a translucent skin lifted whole from the snout, rolled lip and creases, the emptied ghost left lying on the new page) it is its own thing. One fixer with that drawing, after the first reader's list.

## 03:05 UTC — two first readers: text-18 (0.17M) 0 of 3, pointer-14 (0.16M) 0 of 3
- text-18: the reader found my seven and one more: the lipogram's lines never re-kern around the vacancies (the brief says they do; the outlines hold the full slots). The unions go to two fixers: lipogram and diacritic together; signshop alone.
- pointer-14: the reader found the bursts over "streaks" and the lede over the dial, and two more: the telegraph's wake band is the same picture in all three stills (the page promises "the wake's churn answers"), and the jump rope's first still is a near-straight line sagging about 20 px (the brief's "rope curling at the bottom of its swing"). The reader compared the telegraph with pointer.drag-dial-knob: not swappable.
- Unions: engine-order and jump-rope to one fixer; missile-command alone (the reader passed its first and last stills; my items stand: a reader passing is not a pass).

## 03:13 UTC — planimeter after its fixer (0.55M, one gate run) and a remedy of mine: pass on my second read
- The fixer found the cause (the chip of a steep edge is turned by the edge's angle and the text by 90° more; the fold that keeps text upright keyed on the bearing's sign) and put the left edge's label upright along its edge. It also named what it had left: the right steep edge's label ("N 69° E · 555 FT") lay across its line, which I had not seen at the first read (the boundary crosses the label).
- Remedy by me (six lines; backup `fix/planimeter-lead/main.before-lead.js`): every steep edge now runs its label along its line outside the parcel, the text angle folded into (-90°, 90°]. Gate 03:12:45 ok (the same 0.8 % warnings). Frames: both steep labels along their edges, the right one about 15 px clear of the boundary; nothing else moved. To the batched second reader.

## 03:13 UTC — transition-17 first reader (0.47M): 1 of 3
- transition.snake-shed-slough-ghost passed by the reader; my fail stands (a reader passing is not a pass).
- transition.key-cutting-trace-open failed by the reader: the brief's "the fresh blank is deburred" and the copy's "brush sweep" are in no captured frame. Fair by the rule that the page's copy is a promise; my pass is withdrawn.
- transition.cooper-barrel-stave-hoop: both found the crescent of the old page; my second item (no staves at rest) stands.
- Fixers: cooper-barrel and key-cutting together; signshop alone. Launched 03:14. To come: missile-command alone; snake-shed alone with the drawing of a slough.

## 03:14 UTC — a long queueing episode
- Five authors (gl-17 since 02:17, canvas-8, image-8, pointer-15, ui-9) and no file from any of them at 03:13; four stall reports since 02:32. Two fixers out since 03:06 (lipogram and diacritic; telegraph and jump rope), two more at 03:14. Nothing restarted.

## 03:17 UTC — gl-17 (author 1.97M, 52 tool calls; one fix round of its own; all three fresh, no warnings; clock check clean)
- Pair rule: gl.brine-pool-underwater-lake beside gl.underwater-volumetric-shafts 0.18 and gl.particles-bubbles 0.16: an underwater scene in all three, a milky pool on the black sea floor against light shafts and rising bubbles. No repeat. Sheet `rule/w9-gl-17-pairs5-gl-1.jpg`.
- gl.paddle-steamer-wheel-beat: fail on two defects. (1) The first two stops call the wheel a side wheel ("The side wheel takes its bite", "AMIDSHIPS — THE GUARDS") on a stern-wheeler whose wheel sits at the back under the guards, as the third stop itself says ("ASTERN — LOOKING FORWARD"). (2) End still: the wake is one pale wedge behind the stern; the copy's "braids itself into two strands that unravel" is not shown (crop `crops/w9/steamer-wake-f2.png`). Not listed: the copy panels lay over the stern, the hull's side and the deck edge at the three stops, text legible on the scrim.
- gl.brine-pool-underwater-lake: fail on two defects. (1) End still: the cascade is a grey arc floating in the dark, its crater wall unlit (the author's own finding, with its remedy: the earlier stop-2 camera or a lit wall). (2) First two stills: the pool runs under the copy block (its left half at the first stop, its right third at the second).
- gl.steam-bend-slat-form: fail on two defects. (1) End still: the set slat is a C-shaped curve floating left of the form with a gap between them (the 186° wrap goes round the back; the author's own finding, with its remedy: a camera behind-high or a wrap of about 130°), and the copy panel lies over the slat. (2) Middle still: the wrinkles the copy names ("the inner face gathers into small wrinkles") are in no frame; the inner face is against the form under the strap.
- First reader launched on the three rows (`review5/w9-gl-17.txt`). text-19 author launched 03:16 (five authors: canvas-8, image-8, pointer-15, ui-9, text-19). Missile-command and snake-shed fixers launched 03:15.

## 03:17 UTC — gl-17 first reader (0.13M): 0 of 3
- The reader found the braided wake missing, the hairline cascade and the slat floating off its form: my three. Two fixers launched 03:36 (brine pool and steam bend together; paddle steamer alone).

## 03:37 UTC — telegraph and jump rope after their fixer (1.33M, one gate run): pass on my second read
- pointer.engine-order-telegraph-throw: the lede is set to a narrow measure and ends about 45 px clear of the bezel in all three frames, the chip inside the same measure; the water differs at every stop (long calm streaks; sparser and shorter; short broken dashes with a heap of white churn at the stern).
- pointer.jump-rope-rhythm: the resting rope has a belly about 67 px deep with a wave and the braid readable; the dashed arrow is gone; the other two stills unchanged.

## 03:37 UTC — pointer-15 (author 2.46M, 58 tool calls; one fix round of its own on all three, one extra gate run on the whetstone; all three fresh; clock check clean)
- Pair rule: pointer.claw-hammer-nail-seating beside pointer.crate-pry-lid-nails 0.18 (a hammer seating nails against a crate's lid pried off: another action) and pointer.whetstone-hone-bevel beside pointer.soldering-iron-fillet-trace 0.17 (a bench tool dragged, nothing else shared). No repeat. Sheet `rule/w9-pointer-15-pairs5-pointer-1.jpg`.
- pointer.ratchet-pawl-bolt-drive: fail on one defect. The last still shows 0.07 turn and five clicks: the brief's end, the bolt spun off, is in no frame.
- pointer.claw-hammer-nail-seating: fail on one defect. The middle still has the hammer back in its rest pose with two nails already seated: no blow is seen landing, and the rings through the board are hairline ellipses (4x crop `crops/w9/hammer-rings-f1.png`).
- pointer.whetstone-hone-bevel: pass on my read. One small item: the wire burr the copy names is a tiny comb at the blade's end (about x 375 to 385, y 380 to 386; 4x crop).

## 03:40 UTC — ui-9, canvas-8 and image-8 (authors 1.28M, 1.75M, 1.54M; one fix round each; all nine fresh; clock check clean)
- Pair rule, ui-9: ui.modem-handshake-lamp-negotiation beside ui.launch-clock-hold-freeze 0.16 (a status panel in both; a modem on a bench against a launch console and its hold clock). No repeat. Sheet `rule/w9-ui-9-pairs5-ui-1.jpg`.
- ui.tally-wall-five-bar-gate: pass on my read. Four slashed groups and three strokes; five groups and two; five groups and four with the next stroke begun. The marks are large.
- ui.modem-handshake-lamp-negotiation: fail on one defect. At CONNECT (last still) TR, RD and AA are dark against the lede's "CONNECT holds every lamp steady" (the author's own note).
- ui.radiator-bleed-key-hiss: pass on my read. The key square on the valve; the key turned with three wisps above it; the bead of water beside the key snug home, the steps following.
- Pair rule, canvas-8: canvas.tardigrade-tun-curl beside canvas.mushroom-fruiting-spore-release 0.20 and canvas.paramecium-cilia-glide beside canvas.brownian-motion-pollen 0.17 (a dark nature scene and a dark-field slide in turn; the subjects and actions are their own). No repeat. Sheet `rule/w9-canvas-8-pairs5-canvas-1.jpg`.
- canvas.tardigrade-tun-curl: fail on two defects. (1) The tun is a ring of lobes with a hole through its middle, a wreath, where the copy says "curls into a barrel-shaped tun". (2) The last still is the first again (1.70 % between them): the brief's "rehydrated stretch" is in no frame.
- canvas.paramecium-cilia-glide: pass on my read. The slipper body with its rim of cilia in the upper lane; tilted against the debris; back in the lower lane with the groove on the other side.
- canvas.red-cell-capillary-file: fail on one defect. The three stills are one picture: the queue, the slipper in the tube and the released discs sit in the same places at every stop, the cells shifted about 30 px (about 2 % changed).
- Pair rule, image-8: image.spot-varnish-gloss-rake beside image.frame-matte-gallery-zoom 0.17 and image.canvas-pointillism-dot-paint 0.17 (a print on a sheet in all three; a coat pass under raking light against a gallery zoom and a dotted painting). No repeat. Sheet `rule/w9-image-8-pairs5-image-1.jpg`.
- image.ela-error-heatmap-bloom: fail on one defect. The "original plate" already shows the doctored square as a mottled patch (x 890 to 1108, y 250 to 444): nothing is left for the pass to catch.
- image.bit-plane-lsb-decode: fail on five defects. (1) Middle still: the caption's lede sits straight on the black-and-white static with no scrim, and the big numeral and its label are lost in it. (2) The caption reads "BIT 03 — THE DISSOLVE" while the numeral and the ladder say 04 (the author's own note). (3) First still: the ladder's labels are white on the white sky, b7 invisible. (4) The topmost plane does not read as the photograph: the central mountain is a scatter of dots. (5) The copy calls it compression noise; a bit plane holds quantisation noise.
- image.spot-varnish-gloss-rake: fail on two defects. (1) Middle still: a white glare streak only; neither the coat pass nor any part of the picture shows (the author's own diagnosis: the display's smoothing lags the scroll). (2) Last still: the picture is drawn in pastel colours like a print, where the page says the picture is gloss alone; it should stand up as sheen, light and shade of reflection, on dead matte paper.
- First readers launched on the four files.

## 04:12 UTC — second reads of the fixers' first reports; pointer-16 and scroll-15

- Readers' lists, in. pointer-15: 3 of 3 (the reader passed the ratchet, the hammer and the whetstone; my two fails and the small burr item stand). ui-9: 1 of 3 (the radiator passed; tally wall: the brief's first still is blank plaster and the frame already shows four slashed groups; modem: TR and RD dark in every frame, four of seven lamps at CONNECT). canvas-8: 1 of 3 (paramecium: the cilia wave field is not caught, a uniform comb; red cell: frames 0 and 2 are one picture; the tardigrade passed by the reader, my two items stand). image-8: 2 of 3 (spot-varnish: the artwork shows as a peach wash in the first still, the coloured ghost beside the glare band in the second, pigment colours in the third; ela and bit-plane passed by the reader, my items stand, confirmed on 2x crops: the "original plate" shows the doctored square as a block of mottled noise with hard edges; the bit-plane caption and numeral sit on the static unreadable, the ladder labels vanish on the white sky).
- ui.radiator-bleed-key-hiss: good on both reads (good3.txt 317).
- Fixers launched 04:09 and 04:10: pointer-15 (three rows), ui-9 (tally wall and modem), canvas-8 (three rows), image.spot-varnish alone, ela and bit-plane together.
- Fixers reported: barrel and key-cutting (1.57M, one gate run); snake-shed (1.43M, two); paddle steamer (0.51M, two).
- text.signshop-vinyl-weed-transfer: second read pass. Solid red sheet with faint score outlines of the word at the cut stop; the liner with solid red OPEN and the weeds lifted at the weed stop; the end unchanged.
- transition.key-cutting-trace-open: second read pass. With stepMs 1400 the middle still catches the cutter parked at the right end, the bitting cut into the brass and the wire brush in the notch; the carriage and the gauge have moved across, so the 1.9 % change is a plainly different frame. The new page is clean.
- transition.cooper-barrel-stave-hoop: both defects fixed (the dark page reaches every corner; the stave ring stands at rest). Open until a 2x crop of the hoop in the middle still is read.
- transition.snake-shed-slough-ghost: the slough is its own thing now (a gathered translucent sheet with a rolled lip and creases, the snout below the lip; the emptied skin at the foot with its head end). One defect left by the fix: in the middle still the sheet lies over the new page's lede, its creases across the lines of text, its edge over the polaroid. One targeted second round sent to the fixer.
- gl.paddle-steamer-wheel-beat: the copy is fixed (stern wheel at the three stops). The wake still fails on a 2x crop: one soft knot like an "8" at the bottom edge, a featureless pale wedge between it and the stern. One targeted second round sent to the fixer (two crossings at least, strands brighter than the water between them).
- pointer-16 (batting-cage-swing, 0.87M): clock clean, no pair. My read: pass. The batter waiting with a pitch already in the air; the bat swung low with the ball on its end under an impact ring (358 ft on a quick pitch, so off the end); the ball high with its tracer. First reader launched.
- scroll-15 author report (1.50M): midnight-line ✓ (warnings 0.45 % and 0.59 %, dark on dark); drivetrain-cassette ✓ after one fix round (the cage label follows the cage); wine-vintage ✓ after one fix round (the stream into the hopper, the cork flush).

## 04:15 UTC — text-19 and scroll-15 read; four more second reads

- pointer.missile-command-flak: second read pass (fixer 2.90M, one gate run). Trails and bursts clear of the copy at every stop; the last still has two lit rings over cities, the wrecked trails' embers, and the counters agreeing (INBOUND 05, SHATTERED 03, CITIES 06).
- transition.cooper-barrel-stave-hoop: second read pass. On a 2x crop the hoop is a straight iron rod across the stave ring with mallet heads at its ends: a stylised hoop mid-drive. Noted, not failed.
- Pair rule: scroll.drivetrain-cassette-shift beside scroll.rack-rail-mountain-climb 0.20. The shared part is the copy card's layout (kicker, headline, readout line) and a toothed band; a drivetrain diagram on cream paper against a sunlit rack railway. No repeat. Sheet `rule/w9-scroll-15-pairs5-scroll-1.jpg`.
- text-19 (1.83M): clock clean. iron-gall: pass on my read (a fresh black line; rust brown with halos; holes with burnt rims over the letters where the pen pressed). bus-blind: fail on one defect: the brief's first still is the hand on the crank, and no hand is readable; in its place a brown ribbed knob of four finger shapes floats 60 to 80 px from the handle and turns about 90 degrees behind the arm (2x crops `crops/w9/bus-f0-crank-2x.jpg`, `bus-f1-crank-2x.jpg`); the author's own soft spot. The roll itself is right: destinations through the mask window, the rubber roller down on the locked name. sestina: fail on two defects: (1) the six end-words are sliced by the plate's right edge in all three stills (the author's finding; its remedy is two CSS lines: `.wordcol, .paths { right: 36px }`, `.bodies { margin-right: 296px }`); (2) the middle still catches no word in flight: the stanza is dimmed, the words already sit in the new order and only hairline curves say they moved, where the brief's still is "words migrating". First reader launched.
- scroll-15 (1.50M): clock clean. midnight-line: pass on my read (the line at 180°E with every city on DEC 12; at 38°E with Tokyo and Delhi lit and turned over; at 176°W with five lamps, all DEC 13 and "one sea, two dates"). drivetrain-cassette: pass (the chain on the 34T with the cage tucked; the cage swung and the chain stepping inward, 34 × 20; the 11T with the cage long). wine-vintage: pass, the plainest of the three (bins tipping into the hopper and the rollers; the tank under its cap of skins with the 19.4°C chip; the corker with three finished bottles). First reader launched.
- Second rounds sent: paddle steamer and snake shed, one targeted remedy each.
- Second reader batch 2 launched on seven rows that passed my second read: planimeter, engine-order-telegraph, jump-rope, missile-command-flak, signshop, key-cutting, cooper-barrel (`review5/w9-batch2.txt`).

## 04:17 UTC — lipogram and diacritic after their fixer

- Fixer reported: lipogram and diacritic together (4.83M, two gate runs).
- text.lipogram-letter-vanish: second read pass. The middle still has the first e in the air above the headline, faded and smaller, its vacancy a thin outline, the second e lifting, the counter at 2 of 3; the last still has every line closed up around its outlined vacancy and the counter at 0.
- text.diacritic-accent-drop: second read pass. The middle still has the circumflex in the air between the rail and the card with two faint echoes, the aigu already on "Purée" under a fading ring; the last still has every mark docked, the rail empty, the stamp clear of the price, and the dish spelled "provençale". The stop-to-stop change is small (0.05 % then 0.38 %) and the gate warns; the in-flight mark is about 22 px wide and reads at full size. Both go to the next batched second reader.

## 04:20 UTC — batting cage after its reader

- pointer-16 reader: 1 of 1 (the batting cage passed; the low change is the still night scene, the three stills tell three beats). pointer.batting-cage-swing: good on both reads (good3.txt 318).

## 04:21 UTC — paddle steamer after its second round

- Second round reported (0.37M, one gate run): strand bands sharpened, a gap term darkening the water between the strands, the stern churn cut back, the braid phase moved so two crossings sit inside the frame.
- gl.paddle-steamer-wheel-beat: third read pass. Without a crop the last still shows two white strands crossing twice (about (635, 585) and (630, 690)) with gold water visible between them and a third pinch at the bottom edge; the wedge between the stern and the first crossing is short. Soft in texture, as the whole scene is, but the braid reads. Frames 0 and 1 unchanged. Goes to the next batched second reader.

## 04:23 UTC — gl-18 read

- gl-18 author report (1.65M): knapping ✓; cloisonné ✓ with a warning (2.83 %, 3.31 %) and the author's note that the kiln gloss washes the pools to rose and pale; felting ✓ after one fix round (a NaN and a drag cap fixed), with the author's note that the rolling pin sits behind the copy panel in the first still and the white fibres read faint. Clock clean.
- Pair rule: gl.cloisonne-wire-enamel-pack beside gl.shou-sugi-ban-char-brush 0.19, gl.verdigris-patina-front-creep 0.16 and gl.type-sand-letters-gust-scatter 0.15. The shared part is a surface changed pass by pass under a copy block at the left, and grains in the third; a gold-wired copper plaque against charred cedar, a copper roof and sand letters. No repeat. Sheet `rule/w9-gl-18-pairs5-gl-1.jpg`.
- gl.flint-knapping-conchoidal-strike: fail on two defects. (1) First still: the nodule overlaps the last letter of the lede ("out of the", 3x crop `crops/w9/kn-f0-text-3x.jpg`). (2) Middle still: the flake flies left into the copy column, its tip about 5 px above the lede's first line, and the dust puff sits under the last letters of the headline (3x crop `kn-f1-flake-3x.jpg`): not across a letter, but crowding the block. The rest reads: the hammer on the core, the scar rings, the flake in the air, the finished point.
- gl.cloisonne-wire-enamel-pack: fail on one defect. Last still: the fired pools are paler than the packed grains of the still before, cobalt off-white lavender and crimson rose, where the brief names cobalt, teal and crimson pools and a fired jewel (the author's own note). Wire skeleton and packed grains are right.
- gl.wool-felt-matting-agitate: fail on two defects. (1) First still: the rolling pin rests behind the copy panel and its scrim hides it (the author's own note). (2) Last still: the firm ivory sheet is a faint translucent patch about 220 by 90 px with no edge (3x crop `felt-f2-sheet-3x.jpg`), not a sheet. The middle still is right (the pin over the cloud, clear of the panel).
- First reader launched on the three rows (`review5/w9-gl-18.txt`).

## 04:28 UTC — scroll-15 after its reader

- scroll-15 reader: 3 of 3 (the terminator sweep with lamps and dates, the chain leaping 34 to 20 to 11, three distinct vintage scenes ending at the corker). scroll.midnight-line-date-roll, scroll.drivetrain-cassette-shift and scroll.wine-vintage-crush-to-cask: good on both reads (good3.txt 321).

## 04:34 UTC — all fourteen files reported; transition-16 read; flak and key-cutting after the second reader

- Second reader, batch 2: 5 of 7. Passed: planimeter, engine-order-telegraph, jump-rope, signshop, cooper-barrel: good on both reads (good3.txt 326). pointer.missile-command-flak: the end still rings two cities where the brief names one city shielded. transition.key-cutting-trace-open: the brief's brass filings are too fine to see in the middle still (specks of 1 to 2 px). Both fair: small defects left by the fix round, one targeted remedy each.
- text-19 reader: 2 of 3. iron-gall passed: good on both reads (good3.txt 327). bus-blind passed by the reader; my fail stands (the hand is a floating knob). sestina failed on the words not migrating (mine) and on the intro's stated rule, "last, first, fourth, second, fifth, third", against the drawing's real sestina order (last, first, fifth, second, fourth, third). Fixer launched with the union for bus-blind and sestina.
- gl-18 reader: 2 of 3. knapping and cloisonné passed by the reader; my fails stand. wool-felt failed on three stills that could be one and the wool too small and faint. Fixer launched with the union for the three rows.
- scroll-15 reader: 3 of 3; rows in good3.txt.
- snake-shed second round (1.00M, one gate run): third read pass. The sheet hangs in the column between the lede and the polaroid, nothing across a letter; frame 2 unchanged.
- pointer.missile-command-flak, my first remedy: the opening salvo aims at the one city of the right cluster farthest from the copy, so one city is ringed. Gate 04:32 ok. In those frames the ring's lower arc ran through the footer readout's letters (4x crop `crops/w9/flak-f2-hud-4x.jpg`), there before my change and missed on my second read. Second remedy: the ring's centre raised and its radius cut so its bottom stays above the footer. Gate to run.
- transition.key-cutting-trace-open: second round sent to its fixer (filings several px long, a dozen or more in the air).
- transition-16 author report (2.24M): three rows ✓. The author spent two gate runs beyond its round, to recover a click-probe failure of its own making and for a polish edit. Clock clean.
- Pair rule: transition.spike-mark-landing-clunk beside transition.revolve-disc-scene-turn 0.20 and transition.tape-splice-block-join 0.19; transition.hanamichi-runway-pass-through beside transition.ghost-light-set-change 0.15. The shared part is the theatre and its palette, cream cards with rust and green; a disc turning between scenes, a film splice and a set-change flip against pieces landing on taped marks and a runway through the audience. No repeat. Sheet `rule/w9-transition-16-pairs5-transition-1.jpg`.
- transition.vanishing-birdcage-collapse: fail on one defect. The new page's copy says "the stage keeps only its pool of light", and the end still shows a faint haze at best on the floor where the cage stood (2x crop `crops/w9/cage-f2-floor-2x.jpg`); the plate picture sits in the cage's place. Cage whole and mid-collapse shimmer are right: the cage snapped flat under a bright ribbon of light with sparks.
- transition.spike-mark-landing-clunk: fail on one defect. The title card sits about 33 px above its taped mark, where the other four pieces' corners meet theirs (2x crop `spike-f2-title-2x.jpg`). The rest is right: the bare deck with its marks, pieces mid-air from two sides with one mark glowing, everything spiked home.
- transition.hanamichi-runway-pass-through: pass on my read. The plank road in one-point perspective with lamps, thrust from the back; the new page's title and picture mid-runway; the page downstage with the runway still through it.
- First reader launched on the three rows (`review5/w9-transition-16.txt`).

## 04:36 UTC — flak after my second remedy

- Gate 04:35 ok (6.76 %, 5.28 %, 2.17 %). pointer.missile-command-flak: third read pass. One dashed ring over one city, about 140 px across, its bottom at about y 665, clear of the footer readout; trails and bursts clear of the copy at every stop; counters agree (INBOUND 05, SHATTERED 03, CITIES 06). Goes to the next batched second reader with key-cutting.

## 04:38 UTC — brine pool and steam bend after their fixer

- Fixer reported (4.23M, two gate runs; the second spent on a page error the fixer's own rewrite left in the steam bend).
- gl.steam-bend-slat-form: second read pass. The slat feeds from the box past the form; wraps the form's side with a scalloped inner edge and the strap on the outer edge (097°); the set curve wrapped 186° around the drum under the strap, wrinkles plain, clear of the copy panel. Goes to the next batched second reader.
- gl.brine-pool-underwater-lake: fail. The first two stills are fixed (the pool right of the copy, then large at the left with its shoreline). The last still still fails: the cascade is a broad pale sheet now, but a band of dark slope 70 to 110 px wide separates its end from the pool's milky surface, so nothing shows the brine falling into the pool and no billow where it lands. The fixer named the cause (the spill curve's tail dips below the raised seafloor before the brine edge) and ran out of gate runs. One targeted second round given to a fresh fixer with that finding.

## 04:39 UTC — transition-16 after its reader

- transition-16 reader: 3 of 3. hanamichi passed by both: good on both reads (good3.txt 328). birdcage and spike-mark passed by the reader; my fails stand (no pool of light where the cage stood; the title card 33 px above its mark). Fixer launched with the two.

## 04:40 UTC — second reader, batch 3

- 4 of 4. text.lipogram-letter-vanish, text.diacritic-accent-drop, gl.paddle-steamer-wheel-beat and transition.snake-shed-slough-ghost: good on both reads (good3.txt 332).

## 04:48 UTC — canvas-8 after its fixer

- Fixer reported (2.44M, two gate runs).
- canvas.tardigrade-tun-curl: second read pass. The tun is a closed lumpy tan barrel with its head notch; the last still is the animal mid-stretch in the rain, its rear still coiled (7 % from the first still). Goes to the next batched second reader.
- canvas.paramecium-cilia-glide: second read pass. On a 2x crop (`crops/w9/par-f1-cell-2x.jpg`) the cilia ripple along the body: long radial bristles alternating with short swept tufts, several wavelengths, a backward sweep at the crests. The tumble still is its own picture (the cell turned on end against the debris). Goes to the same batch.
- canvas.red-cell-capillary-file: the first two stills are fixed (the queue at the mouth, nothing in the tube; the folded slippers filing through). The last still still fails: at the exit the first cells through are a crumpled cluster at the mouth with highlight streaks (3x crop `rc-f2-exit-3x.jpg`), where the brief's still is released discs; and the chip there still reads "8 IN TRANSIT · SINGLE FILE" (a cell past the exit funnel still counts as in transit). One targeted second round sent to the fixer.

## 04:53 UTC — key-cutting after its second round

- Second round reported (2.15M; the fixer's second edit landed while the gate was verifying the first, and the gate re-ran by itself on the final code). transition.key-cutting-trace-open: third read pass. A dozen brass curls and streaks in the air beside the cutter and between the keys (3x crop `crops/w9/key-f1-filings-3x.jpg`), pale gold on cream and small, but readable at full size as a spray; the brush still in the notch, the bitting cut, the new page clean. Goes to the batched second reader.
- Second reader batch 4 launched on five rows that passed my latest read: steam-bend, missile-command-flak, key-cutting, tardigrade, paramecium (`review5/w9-batch4.txt`).

## 04:56 UTC — pointer-15 after its fixer

- Fixer reported (3.98M, one gate run).
- pointer.ratchet-pawl-bolt-drive: second read pass. The bolt starts most of the way wound (0.93 turn, and the copy now says so), backs out over two clicks, and in the last still lies loose beside the head with the socket empty and the chip "BOLT SPUN OFF".
- pointer.claw-hammer-nail-seating: second read pass. The middle still catches the third blow: the face down on the nail, chips and dust at the strike point, three bold rings spreading through the board, the readout at 2 of 3 seated; the last still has three heads flush in their dents.
- pointer.whetstone-hone-bevel: second read pass. The burr is a bright lip about 130 px long along the honed edge, curling at the tip, under the readout's "burr RISEN"; the paper test ends with two halves drifting apart.
- All three go to the next batched second reader.

## 04:56 UTC — tally wall and modem after their fixer

- Fixer reported (4.13M, one gate run).
- ui.tally-wall-five-bar-gate: second read pass. Blank plaster under the copy; four slashed groups and a fifth caught mid-gate, its slash half drawn; two rows of slashed groups with the last arriving. The count now runs about 19 s to the full wall (firstMs 250, stepMs 9250), slow but that is the wall filling.
- ui.modem-handshake-lamp-negotiation: second read pass. Idle with MR alone; the middle still in the storm with TR, RD and CD lit and the case off its rest by about 2 px, "DIALING"; the last still with all seven lamps steady under "CONNECT 57600".
- Both go to the next batched second reader, with the three pointer-15 rows.

## 05:01 UTC — second reader, batch 4; red cells after their second round

- Second reader, batch 4: 3 of 5. gl.steam-bend-slat-form, pointer.missile-command-flak and canvas.tardigrade-tun-curl: good on both reads (good3.txt 335).
- transition.key-cutting-trace-open failed again on the filings (a sparse scatter of tiny specks beside the parked cutter) and on the first two stills looking like one picture. The targeted remedy is spent. One last round given to a fresh fixer with hard criteria (filings 6 to 14 px in a deeper brass, dozens; the middle capture while the cutter is still biting); if it fails again the row waits for a reserve idea after the reset.
- canvas.paramecium-cilia-glide failed again: the middle still is the glide pose shifted right and no wave can be told apart without a crop. I had passed it on a 2x crop; the reader is right that a still is read at full size. One last round given to a fresh fixer (unmistakable bands along the body, a closer camera and a different pose); the same condition.
- canvas.red-cell-capillary-file, second round (0.94M, one gate run): third read pass. Two round discs clear of the exit funnel, one cell unfolding at its mouth, slippers filing through the tube; the chip counts only cells in the capillary (7 in transit) and so agrees with the drawing.
- Second reader batch 5 launched on six rows that passed my latest read: ratchet, claw-hammer, whetstone, tally wall, modem, red-cell (`review5/w9-batch5.txt`).
- Budget 64.9M at 04:59 UTC, 62.7M in the last hour. From here: no second round for a row that fails its first proper round; such rows wait for reserve ideas after Thursday's reset.

## 05:02 UTC — brine pool after its second round

- Second round reported (1.46M, one gate run; three points of the spill curve moved up onto the slope). gl.brine-pool-underwater-lake: third read pass. The last still shows the pale sheet running unbroken from the ledge down into the pool's milky surface, flaring toward the waterline, the panel clear; the middle still keeps its pool and shoreline. Goes to the next batched second reader.

## 05:05 UTC — second reader, batch 5; spot varnish; birdcage and spike-mark reported

- Second reader, batch 5: 6 of 6. pointer.ratchet-pawl-bolt-drive, pointer.claw-hammer-nail-seating, pointer.whetstone-hone-bevel, ui.tally-wall-five-bar-gate, ui.modem-handshake-lamp-negotiation and canvas.red-cell-capillary-file: good on both reads (good3.txt 341). Twenty-seven of the forty.
- Spot-varnish fixer reported (4.76M, one gate run): its causes were a band that travelled along its own direction (so the coat pass never moved), a tint layer that could not show colour, an idle ghost that drew the artwork's colours, and a hold that drew the artwork's ink. image.spot-varnish-gloss-rake: second read pass. A blank matte sheet under the copy; a dark roller crossing the plate with wet gloss behind it; the picture held as silvery gloss, light and shade only, on matte-toothed margins. Goes to the next batched second reader.
- Birdcage and spike-mark fixer reported (1.93M, one gate run): a pool of light with the base ring painted on the floor where the cage stood; the title plaque anchored by its bottom edge on its mark. My second read due.

## 05:06 UTC — birdcage, spike-mark, bus blind and sestina after their fixers

- transition.vanishing-birdcage-collapse: second read pass. The last still now has an evident warm pool of light on the stage floor under the plate, with the cage's base ring drawn in it, so the copy's "pool of light" and "empty ring" are kept.
- transition.spike-mark-landing-clunk: second read pass. The title card's bottom-left corner seats on its mark like the other four pieces (the fixer measured it at 0 px; it had been 88 px above the seat), and in the middle still it is down on its glowing mark while the others fly.
- Bus-blind and sestina fixer reported (3.22M, two gate runs). text.bus-blind-crank-destination-roll: second read pass. A gloved fist closed on the handle's end with a forearm leaving toward the lower right corner, riding the handle through the turn in all three stills; no floating knob. text.sestina-endword-migrate: second read pass. Every end-word whole, 36 px inside the plate; the middle stop (27 %) catches the words off their rows between line-ends with curved trails behind them and the stanza dimmed; the intro now states the real order (last, first, fifth, second, fourth, third) and the footer agrees.
- Second reader batch 6 launched on six rows that passed my latest read: brine-pool, spot-varnish, birdcage, spike-mark, bus-blind, sestina (`review5/w9-batch6.txt`).

## 05:08 UTC — second reader, batch 6

- 6 of 6. gl.brine-pool-underwater-lake, image.spot-varnish-gloss-rake, transition.vanishing-birdcage-collapse, transition.spike-mark-landing-clunk, text.bus-blind-crank-destination-roll and text.sestina-endword-migrate: good on both reads (good3.txt 347). Thirty-three of the forty; the seven left are with fixers: knapping, cloisonné, wool-felt, ela, bit-plane, key-cutting (last round), paramecium (last round).

## 05:09 UTC — gl-18 after its fixer

- Fixer reported (3.06M, two gate runs).
- gl.flint-knapping-conchoidal-strike: second read pass. The core stands right of the lede with a clear margin; the flake and the dust fly on the core's left but a hundred px right of the copy block.
- gl.wool-felt-matting-agitate: second read pass. The pin rests in open water clear of the panel; a visible white fibre cloud; the mat around the pin; a firm ivory sheet with a defined rim. Three different pictures.
- gl.cloisonne-wire-enamel-pack: fail again. The fired pools are still paler than the packed grains: cobalt a pale lavender, the centre rose, the teal mint. The fixer measured the cause: the pools are flat planes whose normals bisect the key light and the camera, so the specular covers each whole pool, and named the fix: move the key light off that half-vector. One tiny targeted remedy given to a fresh fixer; if it fails, the row waits for a reserve idea after the reset.

## 05:10 UTC — paramecium after its last round

- Last round reported (0.24M, one gate run; 3 wide waves with bright long crest bristles and dim short troughs, a highlight riding each crest, and a camera push-in for the middle still). canvas.paramecium-cilia-glide: fourth read pass. The middle still is its own picture now: the cell half as large again, centred and tilted, with three plain bands of long bright bristles along the rim and dim stubs between them; the glide and the tumble stills keep theirs. Goes to the last batched second reader with knapping and wool-felt, then ela, bit-plane, key-cutting and cloisonné as they settle.

## 05:11 UTC — key-cutting after its last round

- Last round reported (0.39M, two gate runs; stepMs 1200 so the middle capture lands at 1.28 s while the cutter bites the last tooth; 140 filings of 7 to 14 px in a deeper brass). transition.key-cutting-trace-open: fourth read pass. A dense spray of brass curls and slivers arcs from the cutter over the original key and through the gap between the keys, unmistakable at full size; the brush wheel sits right behind the cutter in the notch; the new page is clean at 2.5 s. Goes to the last batched second reader.
- Open: ela and bit-plane (fixer running since 04:10), cloisonné (tiny fixer on its key light). Passed my read and waiting for that last batch: knapping, wool-felt, paramecium, key-cutting.

## 05:19 UTC — ela and bit-plane after their fixer

- Fixer reported (9.72M, two gate runs: the dearest fixer of the wave, 96 tool calls in 68 minutes; its tamper is planted in place as chroma quantisation noise, the top two bit planes are built from an ungrained cover).
- image.ela-error-heatmap-bloom: second read pass (first and last stills read; the middle still keeps its scan by the fixer's report and my first read). A clean, unretouched plate where the dune bands run unbroken; the pass ends with the patch flaring inside the evidence box under "COMPLETE · 1 REGION FLAGGED", and the verdict line now names a tampered region, as the drawing shows.
- image.bit-plane-lsb-decode: second read pass. Bit seven is a clean black-and-white photograph; the ladder sits on its scrim with the active rung lit; the caption and numeral are readable on their panels at every stop; kicker, numeral and rung agree (04); "quantisation noise"; the payload landscape with its sun surfaces in bit zero.
- Both go to the last batched second reader with knapping, wool-felt, paramecium and key-cutting once cloisonné settles.

## 05:46 UTC — batch 7 and the cloisonne remedy (lead)

- Batch 7 (second reader, fresh, full-size frames only): 6 of 6 — paramecium, flint knapping, wool felting, key-cutting, ela, bit-plane. good3.txt 353. Reader 0.22M.
- Cloisonne: the tiny fixer (0.55M, 20 tool calls) reported that the key-light move and a clearcoat/env cut changed the pools nothing, so the cause I had prescribed was wrong. Instead of another fixer I read the vendored renderer: `vendor/three/build/three.module.js` line 17341 — `if (material.isMeshStandardMaterial && material.envMap === null && scene.environment !== null) envMapIntensity = scene.environmentIntensity`. A material lit by scene.environment alone never reads its own envMapIntensity. The author's "near-zero fired env" and both fixers' cuts turned a dead knob; the fired pools were lit and mirrored by the whole studio room (a white mirror term of about 0.2 linear over a saturated body, pastel after ACES).
- Remedy, mine, three gate runs, each read at full size: (1) the pool material carries `envMap: scene.environment` so its own intensity applies (fired 0.6) and keeps a fifth of its mirror response — centre, top petal, right ring and lower leaves vivid; (2) mirror response 0 when fired plus a sheen layer per pool (a soft highlight upper left, opacity 0.3 × f, drawn in the pool's own shape) — two left cells still pale; (3) the clearcoat line removed (its mirror was the one term left that depends on where a pool sits) — every pool saturated, cobalt, teal, crimson; first two stills unchanged. Gate ok, no warnings. With the second reader now.
- Rule for every gl author and fixer from here: in this build a material's own environment strength needs the material's own map (`envMap: scene.environment`).

## 05:55 UTC — cloisonne: a second reader failed it, one targeted remedy (lead)

- A fresh second reader (0.18M) failed the row on three points, all real and all missed by my read: (1) frame 0's rail read "Packing grains" with no percentage, the page's hard-coded default, because the readout was written only in ScrollTrigger's onUpdate; (2) the bone petal (half-width 0.045) was narrower than its two wires (radius 0.05), so its fired enamel had nowhere to show and the cell read as a hollow wire; (3) where a leaf crosses a petal the two pools share one depth: z-fighting stripes, invisible while the pools were pastel and plain once they were saturated.
- Remedy (six lines, two gate runs): the rail is written from the first paint and on refresh ("000% · Skeleton set"); the bone petal is 0.2 wide and fires at full room light (ivory, clear of the copper); the two lower petals lie 0.012 above the leaves they cross, petal over leaf so no stray wedge of colour is left. Gate ok, no warnings. My read: pass on all three frames. With a fresh second reader; a fail there parks the row.
- Lesson: read every readout in every frame against that frame's picture, the first frame too, and look at each crossing of two filled shapes once their colours are strong.

## 06:06 UTC — wave 9 closed

- All 40 rows good on both reads (good3.txt 354). Retired at 05:59 UTC: text 6, pointer 7, scroll 6, canvas 3, image 3, ui 3, transition 6, gl 6; every category 600. Close-out (close-w9.sh) ended 06:03 UTC with status 0: card-size drives of the 40 rows, cardmerge, strict build, health, e2e3 4174, e2e3phone 4199 and galleryplay3 all ok.
- Card size: two rows play at full size at every size (vanishing birdcage, hanamichi: the copy block fills a 391x220 card and hides the thing to be clicked; driven by hand with the work folder's tools/cardshot.mjs, neither raises an error) and one more on a phone-sized card only (midnight line: its copy fills the card). Catalog: 575 rows play at full size, 93 more on a phone-sized card.
- README Status edited in three places by `catalog-curate3/readme-w9.mjs`. Committed on main: `fd6418ca`. Nothing pushed.
