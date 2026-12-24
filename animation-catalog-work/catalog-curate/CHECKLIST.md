# Curation: "best of your best" (user request 2026-12-05, about 13:55 UTC)

The user asked to bump every category to 600 and "make sure it's literally the best of your best patterns". Every category has been at 600 since 04:27 UTC, so the count part is done; this is the quality part.

Working files: /tmp/catalog-curate/ (lost on reboot). dupes.mjs (text similarity within a category), prep.mjs (summaries-<cat>.txt, newest-<cat>.txt = backlog wave 7, pairs-<cat>.txt, pairs-ids-<cat>.txt), agree.mjs (joins both pair verdicts: `node agree.mjs gl canvas ...`), validate.mjs (names file), UPGRADE-PROMPT.md, NAME-PROMPT.md, PAIR-PROMPT.md, PAIR2-PROMPT.md, JUDGE-PROMPT.md.

Findings so far (text scan at similarity 0.30): 362 of 4,800 patterns sit in at least one close pair, 157 of them in transition; the newest 100 of each category are textually distinct from each other and from the older 500 (one close pair in pointer).

## Stage 1: judges (read-only, findings appended to files as they go; launched 14:00 UTC)
- [x] strength judge transition agent_cdbe2fe1: 13 best, 78 good, 9 filler, 0 duplicate
- [x] newest 800 in all: 195 best, 579 good, 22 filler, 4 duplicate (strengths-newest-summary.txt; full lines in strength-<cat>.txt)
- [x] strength judges gl, image, pointer, text, canvas, scroll, ui: all in
- [x] first pair verdicts: gl 9 same/0 distinct; canvas 16/5; scroll 4/5; ui 6/2; pointer 9/7; image 9/15; text 12/11. Files pairs-verdict-<cat>.txt
- [x] second opinions: gl 7 same, 2 distinct; canvas 9/7; scroll 4 same; ui 6 same; text 11 same; pointer 6/3; image 5/4. Files pairs-verdict2-<cat>.txt
- [x] transition pair judge agent_d1f5b7ac: alive (progress message at 18:25 UTC: 119 of 123 pairs judged, writing pairs-verdict-transition.txt). Its second opinion is launched when the file lands, split in parts
- [x] second opinion on the four newest duplicates agent_34dbdae2 (pairs-verdict2-newest-duplicates.txt): image.slideshow-vertical-swipe-reel, scroll.cipher-rotor-decode and ui.dock-arc-fan-toggle are distinct from their twins and stay. The checkbox pair is the same idea with the opposite winner, so I looked: the dark checklist shows the cascade far more clearly (green circles popping, a mid-state, twice the frame change). KEEP ui.checkbox-select-all-cascade, retire ui.checkbox-svg-stroke-draw
- [x] transition first pair verdict in: 50 same, 73 distinct out of 123 (pairs-verdict-transition.txt; 41 distinct losers named, list in transition-round1-losers.txt). Second opinion split in four parts: agent_e50e406a (pairs-verdict2-transition-1.txt), agent_3267007f (-2), agent_bdf2fe3a (-3), agent_ad5c70d1 (-4); concatenate into pairs-verdict2-transition.txt, then `node agree.mjs transition`
- [x] transition namer launched early with N = 40 and 55 ideas (agent_2464beea): the count is an estimate until the second opinions land

### My rulings on the nine contested pairs (both judges said same, opposite winner; I read the sheets and full-size frames)
- canvas.fractal-mandelbrot-zoom <> canvas.mandelbrot-zoom: same dive, same layout. The multicolour one is crisp, the copper one soft and murky. KEEP canvas.fractal-mandelbrot-zoom, retire canvas.mandelbrot-zoom
- canvas.newton-cradle-balls <> canvas.physics-newton-cradle: same cradle. The cream one has the nicer typography, the dark one has the render craft (velocity blur, reflections, drag). KEEP canvas.physics-newton-cradle, retire canvas.newton-cradle-balls
- canvas.fractal-sierpinski-chaos <> canvas.sierpinski-chaos-game: same page, same copy. The neon one shows the mechanism (jump lines, glowing vertices) and moves between frames. KEEP canvas.sierpinski-chaos-game, retire canvas.fractal-sierpinski-chaos
- canvas.confetti-cannon <> canvas.confetti-cannon-burst: same show. The burst one has the bigger confetti, a visible cannon and a clear burst. KEEP canvas.confetti-cannon-burst, retire canvas.confetti-cannon
- ui.lightbox <> ui.overlay-image-zoom-lightbox: same FLIP lightbox. The gallery one travels further and ends centred on a clean scrim; the other ends overlapping its own headline. KEEP ui.overlay-image-zoom-lightbox, retire ui.lightbox
- pointer.tilt-hologram-badge <> pointer.tilt-hologram-sheet-shift: same foil under tilt. The sheet shows the tilt and the spectrum far more openly. KEEP pointer.tilt-hologram-sheet-shift, retire pointer.tilt-hologram-badge
- image.3d-book-spread-turn <> image.fold-book-page-turn: same 3D page turn. The dark one has the book's thickness and a more physical turn. KEEP image.fold-book-page-turn, retire image.3d-book-spread-turn
- image.analog-film-frame-jitter <> image.film-grain-light-leak: same contact-sheet dressing on the same print. The leak sweeps visibly; the jitter is a still page. KEEP image.film-grain-light-leak, retire image.analog-film-frame-jitter
- image.accordion-book-fold-plate <> image.accordion-vertical-pleats: same print on vertical hinges. The four-hinge fold is deep and unmistakable. KEEP image.accordion-book-fold-plate, retire image.accordion-vertical-pleats
- Renames at swap time, so the canonical ids stay in the catalog (re-gate each after the move): canvas.fractal-mandelbrot-zoom -> canvas.mandelbrot-zoom; canvas.confetti-cannon-burst -> canvas.confetti-cannon; ui.overlay-image-zoom-lightbox -> ui.lightbox

### My rulings on transition's contested pairs (19:55 UTC; pairs-verdict2-transition-2, -3, -4 are complete, -1 is at 6 of 13; more may follow from part 1)
- venetian-blinds <> venetian-horizontal-close: same blinds. KEEP transition.venetian-blinds (cleaner closed cover), retire transition.venetian-horizontal-close
- page-curl-corner-turn <> page-turn-corner: same corner peel. KEEP transition.page-turn-corner (crisper fold, both pages legible mid-turn), retire transition.page-curl-corner-turn
- split-horizontal-zipper-alt <> split-vertical-zipper: same strip interlock. KEEP transition.split-vertical-zipper (its mid frame shows the strips in flight), retire transition.split-horizontal-zipper-alt
- perspective-card-flip-full <> rotate-y-flip: same Y flip. KEEP transition.perspective-card-flip-full, retire transition.rotate-y-flip
- circular-clock-counter-wipe <> radial-clock-sweep: same clock-hand sweep. KEEP transition.radial-clock-sweep (the family head; also beats page-radial-clock-sweep twice), retire transition.circular-clock-counter-wipe
- circular-ring-ripple-wipe <> radial-ring-band-expand: same ring mask. KEEP transition.radial-ring-band-expand (its mid frame shows the rings; the other is over before the first capture), retire transition.circular-ring-ripple-wipe
- cube-rotate-left <> cube-rotate-right-spin: a mirrored pair. Both rounds call them the same, and both rounds call cube-rotate-left the same as page-rotate-3d-cube, so both go: retire transition.cube-rotate-left and transition.cube-rotate-right-spin; page-rotate-3d-cube stays
- cross-document <> view-transition-list-detail: same look, but cross-document is the multi-page (real navigation) form of the API and the only example of it. KEEP both; transition.cross-document goes on the polish list for its ghostly mid frame
- page-shared-element-card-expand <> page-shared-element-hero-morph: decided with the whole shared-element family (12 patterns: blur-zoom-through-hero, card-to-page, cross-document, hero-morph-to-header, image-carry, page-shared-element-card-expand, page-shared-element-hero-morph, page-shared-element-image-zoom, shared-element-route-hero, zoom-card-morph-fullscreen, zoom-card-recede-swap, zoom-through-card) once part 1 is in

### Retire list so far (57), one line per category; text.line-mask-reveal is EXEMPT (reference pattern quoted in REFERENCE.md, README, AUTHOR-PROMPT.md)
- gl (7): gl.shader-holographic-foil-card gl.three-points-galaxy-spiral gl.shader-curl-noise-silk gl.material-procedural-wood gl.shader-julia-morph-orbit gl.galaxy-particles gl.particles-leaves
- canvas (9): canvas.rain-window-drops canvas.nature-lightning-fork-bolt canvas.maze-recursive-carve canvas.ecg-heartbeat-monitor-trace canvas.wave-standing-harmonics canvas.mandelbrot-zoom canvas.newton-cradle-balls canvas.fractal-sierpinski-chaos canvas.confetti-cannon
- scroll (4): scroll.compass-needle-waypoints scroll.scrub-cards-overlap-restack scroll.image-sequence-scrub scroll.progress-section-dots-rail
- ui (7): ui.nav-dock-magnify-icons ui.stepper-line ui.icon-toggle-eye ui.stepper-dots-progress ui.input-stepper-number-roll ui.lightbox ui.checkbox-svg-stroke-draw
- text (11): text.reveal-char-drop-bounce text.diagonal-ribbon-cross-type text.mirror-reflection-ripple text.marquee-pause-hover text.vertical-slot-odometer text.split-by-word-blur text.number-odometer-roll text.gravity-drop-char-bounce text.rotator-vertical-slot text.stroked-fill-wave-sweep text.accordion-letter-expand
- pointer (6): pointer.cursor-blend-difference-invert pointer.hover-underline-origin-sweep pointer.tilt-portrait-depth-shift pointer.cursor-spotlight-mask-reveal pointer.sticky-corner-brackets pointer.tilt-hologram-badge
- image (5): image.accordion-book-spread-turn image.vintage-slide-projector image.3d-book-spread-turn image.analog-film-frame-jitter image.accordion-vertical-pleats
- too small to keep, replaced (8): ui.scroll-edge-fade-mask text.fill-noise-grain-drift transition.long-press-ring-release transition.pricing-features-matrix-crossfade transition.search-highlighter-marker-sweep transition.search-typeahead-blur-stagger transition.filter-range-histogram-snap transition.filter-clear-ripple-refill
- newest duplicates that stay (second opinion: distinct): image.slideshow-vertical-swipe-reel, scroll.cipher-rotor-decode, ui.dock-arc-fan-toggle
- pending: transition's pairs; patterns an upgrader rules "replace"
- replacement counts now: gl 7, canvas 10 at most, scroll 7 at most, ui 8, text 12 or 13, pointer 6, image 7 at most, transition about 40

### Upgrades in place (UPGRADE-PROMPT.md; the agent decides upgrade or replace from the frames)
- [ ] gl x4 agent_1c299cc6: gl.gpgpu-traffic-jam-waves gl.post-anamorphic-streak-flare gl.raymarch-cave-flight-torch gl.scroll-elevator-shaft-ascend
- [x] image x2 agent_d9c130fd: both upgraded and read by me (20:00 UTC). dodge-burn: the print is depth-color.jpg now, ringed brushes visibly darken then lift the hills; good. luma-window: stripes open in the sky and clip at the dune ridge; the idea reads, the drift between frames is quiet; good. Image replacements stay at 5
- [ ] canvas + text agent_e392fada: canvas.seashell-ca-stripes-spiral text.canvas-moire-interference-reveal
- [ ] scroll x3 agent_dabfdac4: scroll.canvas-cellular-generation-steps scroll.physics-confetti-enter-burst scroll.skeleton-resolve-enter
- [ ] transition x3 agent_1a0d5b64: transition.cover-escalator-steps-carry-down transition.genie-smoke-pour-form transition.goal-net-bulge-ripple
- After each report: read the new row myself, then include the upgraded pattern in the curation commit

## Stage 2: name and build the replacements
- Watchers started about 18:47 UTC (background, one per category pair): canvas,gl exec_77b7c796; scroll,text exec_ed126d01; transition,ui exec_c0a42c89; image,pointer exec_f9ce0d10. Logs watch-<pair>.log here
- Dispatched (also in dispatched.txt): gl-1 (7 patterns) agent_6abbcfa1, launched about 18:48 UTC; text-1 (6) agent_fe47fa85 and text-2 (6) agent_348a037a, launched about 18:57 UTC; canvas-1 (5) agent_9d084754, canvas-2 (4) agent_757b8fb8, pointer-1 (6) agent_715dfeec, ui-1 (8) agent_4cbc19db, scroll-1 (4) agent_fcc74234, launched about 19:03 UTC; image-1 (5) agent_f73c00aa, launched about 19:14 UTC
- queue.mjs <category>=<size,...> claims files; merge.mjs <category>=<take>,... 8 merges names; progress.mjs shows every dispatched file
- [x] namer gl agent_a11eb6e4: 22 ideas, validates clean; first 7 merged as wave 8 (shadow-art-magic-angle, wind-tunnel-streamline-test, bubble-chamber-magnetic-tracks, glowworm-grotto-lure-threads, star-trails-polar-clock, facade-projection-light-show, gong-strike-modal-ripple)
- [x] namer text agent_ba079c3c: 27 ideas, validates clean. Two dropped for repeating gl ideas (text.facade-projection-title = gl.facade-projection-light-show; text.pneumatic-tube-capsules = gl.pneumatic-tube-capsule-dispatch). First 12 merged as wave 8: hot-metal-type-cast, concrete-poem-shape, semaphore-flag-spell, alphabet-soup-stir, hydraulic-press-cycle, etch-a-sketch-draw, banknote-guilloche-engraving, kintsugi-gold-repair, road-marking-striping, pasteup-poster-smooth, braille-emboss-line, laser-cut-toolpath
- [x] namers scroll agent_2e2f0224 (23), canvas agent_7cf22128 (25), pointer agent_4f8b634b (21), ui agent_dbc17a56 (24): all validate. Cross-category check (overlap.mjs, cross.mjs, keyword search of all summaries; prune.mjs rewrote the files, reasons in rejected-names.md): the namers converged on one pool of mechanisms, so 33 ideas were rejected as the same idea in two categories or as already in the catalog (Calder mobile = pointer.physics-hanging-mobile-sway; Etch A Sketch = pointer.draw-etch-sketch-shake; juggling = canvas.juggling-clubs-cascade; double slit; skywriting = canvas.skywriter-plane-smoke-letters). text.etch-a-sketch-draw had been merged: swapped in place to text.snowfall-accumulate-word before it was written (swap.mjs)
- [x] merged as wave 8: canvas 9 (camera-obscura-inverted-room, pneumatic-tube-mail-network, canal-lock-water-cycle, archimedes-screw-water-lift, observatory-dome-star-slew, rotary-phone-dial-pulse, geneva-drive-index-dwell, matryoshka-nesting-reveal, lockpick-pins-set-turn); pointer 6 (polarizer-cross-extinction, crate-pry-lid-nails, steady-wire-loop-buzz, plate-spin-wobble-smash, foosball-rod-row-block, boomerang-return-catch); ui 8 (gacha-capsule-twist-pop, magic-eight-ball-answer, foldable-hinge-bend-swap, coin-jar-physics-goal, umbrella-rib-bloom, cash-counter-riffle-total, seatmap-best-available-sweep, egg-hatch-creature-pop); scroll 4 for now (letter-burn-ember-line, pottery-wheel-throw-vessel, tablecloth-pull-trick, strandbeest-linkage-stride); more scroll, canvas and text rows when the upgraders report
- [ ] namers running: image agent_04ebff84 (8), transition agent_2464beea (40). Check each against rejected-names.md, all summaries and the other new names before merging (overlap.mjs, cross.mjs, keyword search)
- [ ] namer for transition once its pairs are settled
- [ ] validate.mjs on every names file; fix near-copies by hand; check the surplus against the final counts
- [ ] merge the first N per category into backlog.json as a new wave (merge.mjs <cat>[,<cat>] [take] [wave]); apply the same change to every list (one was missed last round)
- [ ] four watchers (node tools/watch.mjs 30 20 <cat1>,<cat2>); authors via AUTHOR-PROMPT.md with `node tools/backlog.mjs assign <category> <count> --all-waves`; about 18 at a time, replaced from a queue
- [ ] I read every new row; a strength pass on the new rows (they must be best or good, not filler)
- [ ] patterns an author cannot make pass: take the next reserve idea instead

## Curation close
- [ ] swap: remove each retired folder and its report; drop its backlog row (keep 600 per category); the three renames with a re-gate; check docs for retired ids (README, TODO, AUTHOR-PROMPT, REFERENCE, CATEGORY-NOTES, AUTHORING-BRIEF)
- [ ] node tools/build.mjs --strict (expect 4,800 verified); node tools/health.mjs; gallery answers on 4174
- [ ] README Status; commit (nothing pushed); memory; final report to the user

## Stage 3 (only if the user wants it): the same strength review on the older 500 of every category (40 judges of 100 rows)

## State at 21:30 UTC
- Upgraders all reported: image 2, scroll 3, transition 3, canvas+text 2, gl 4; no replace verdicts; all 14 upgraded rows read good (last: elevator 21:25).
- Wave 8: 93 rows, 92 pass the gate. Open: gl.shadow-art-magic-angle (gl author), transition.fly-tower-sandbag-hoist and transition.popup-book-vfold-scene (t-2), transition.boom-over-wall-reveal (t-2, click timeout).
- transition.cross-document polished by me (same headline measure on both pages, square picture carried, headline never dissolves, recede -3%); tools/verify.mjs now patches the GSAP clock only for patterns whose scripts import gsap (the untouched original failed 3 of 4 gate runs with "Transition was aborted because of invalid state" under request interception; 3 of 3 pass without).
- retire-final.txt (93) and rename.txt (3) written; `node retire.mjs` dry run passes.
- Scripts added this segment: seq.mjs (time sequence of one pattern, --pre=route,shots,hit replays the gate's run-up), volatile.mjs (thumb against preview), captimes.mjs, wait.mjs.
- Notes written: CATEGORY-NOTES.md transition (stays on B; carry on view 0.6-1.2 s; mechanism out of the copy column); AUTHORING-BRIEF.md (click target must stand still and stay on top).
- Still to do: read the last rows as they pass; retire.mjs --apply; re-gate the renamed three; strict build (4,800); health; gallery on 4174; README Status; stop the four watchers; commit (nothing pushed); memory; final report.

## State at 21:32 UTC (post-build neighbour check)
- `node neighbours.mjs 8` (summary similarity of each wave-8 row against all patterns) found two new rows repeating an existing idea:
  - canvas.rotary-phone-dial-pulse = twin of transition.rotary-dial-wind-return. Folder and report removed; its backlog row (wave 8) is now canvas.rice-terraces-flood-mirror (first unused canvas reserve by my pick); assignment file assign/canvas-3.txt; author agent_5b12df35-6652-463f-ad2a-f66fc6e0a1fa dispatched about 21:30 UTC.
  - transition.gramophone-horn-bloom = same choreography as transition.flower-petals-unfold-bloom. Folder and report removed; its backlog row waits for swap.mjs with the first top-up idea.
  - the older transition.kintsugi-gold-crack-heal is retired in favour of the new text.kintsugi-gold-repair (added to retire-final.txt: 94 ids); one more transition row to merge for its slot.
  - kept as distinct after reading both: image.evidence-board-string-connect vs pointer.click-pinboard-string-art, kirigami vs diamond mask, tangram vs jigsaw, seismograph triple, pin-screen pair, letter burn vs burn-away, photogram vs darkroom print, guilloche vs engraving.
- Transition top-up namer: agent_f81fc069-b7e7-400b-8841-a6d803c5eb96 (prompt NAME-TOPUP-PROMPT.md, writes names-transition-topup.json).
- Then: validate the top-up (append to names-transition.json for validate.mjs; cross.mjs / overlap.mjs / keyword check), `node swap.mjs transition.gramophone-horn-bloom=<first>`, `node merge.mjs transition=1 8`, write assign/transition-7.txt (2 rows), dispatch one transition author.
- Final shape: canvas 9 new (rotary swapped), transition 43 new for 43 retired, others as before: 94 replacements for 94 retired.
- 21:42 UTC: every row of the first build now reads good (shadow art approved on its eighth read: rod casters draw LUX). canvas.rice-terraces-flood-mirror built and read good. Open: the two transition top-up slots only (namer agent_f81fc069 still running at 21:42).

## State at 21:54 UTC
- Namer agent_f81fc069 delivered 10 transition ideas at 21:50 UTC (names-transition-topup.json). Checks: validate / cross / overlap clean; keyword and mechanism check by hand: 2 picked, 3 rejected, 5 reserves with relatives noted (rejected-names.md). names-transition.json = 42 merged (gramophone removed) + 7.
- Backlog: 4,894 rows (94 more than 4,800). transition wave 8 = 43: transition.pit-stop-wheel-change (in gramophone's slot, swap.mjs) and transition.lint-roller-fuzz-lift (appended for the retired transition.kintsugi-gold-crack-heal). Slip caught: merge.mjs first re-added gramophone because it was "unused" again; replaced by hand and removed from the names file.
- Author for assign/transition-7.txt (2 patterns): agent_dad684d2-feb8-4972-b08d-d455f1301d1e, dispatched 21:54 UTC.
- Every other row is approved: newrows.md 109 rows read, good 101 / best 8.
- Then the close: retire.mjs (dry run, then --apply), re-gate canvas.mandelbrot-zoom canvas.confetti-cannon ui.lightbox after the renames and read them, build --strict (4,800), health, gallery 4174, README Status, TaskStop the four watchers, commit, memory, report.
- 22:10 UTC: the first transition-7 author (agent_dad684d2) made no model request for 16 minutes and wrote nothing; stopped and replaced by agent_98e7a006-7db4-4375-be29-d9529606886a with the same two rows (assign/transition-7.txt). If this one stalls the same way, write the two patterns myself.
- retire.mjs now checks the end state before touching disk (600 rows per category and a folder for every row that stays); dry run reports only the two unwritten transition rows.

## Closed 23:18 UTC on 2026-12-05
- transition.lint-roller-fuzz-lift written by me after the author's rounds (author stopped 22:54 UTC); final frames 1992/2670 ms read good; its way back restarted on its own (GSAP reverse = negative time scale) and is fixed
- all 94 wave-8 rows read good with a pass newer than their files; four watchers stopped 23:10 UTC
- retire.mjs --apply: 94 retired, 3 renamed (canvas.mandelbrot-zoom, canvas.confetti-cannon, ui.lightbox), re-gated and read good; no orphan folders or reports
- README Status paragraph corrected (only the newest 100 per category were read for strength) and inserted at 23:16 UTC; strict build 4,800 verified; health clean; gallery answers on 4174; retired ids 404
- commit 35e620a1 on main (2,025 files), working tree clean, nothing pushed; memory updated
- not done, offered only: strength review of the older 500 of every category (stage 3), if the user says all
