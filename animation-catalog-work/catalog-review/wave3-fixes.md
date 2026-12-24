# Wave 3 fixer reports (text + transition)

## transition J (agent_da7a9caa, 79 minutes): 5 fixed, all gate-pass, none left
- transition.staircase-bars-diagonal (broken): SWEEP_IN 0.34, SWEEP_OUT 0.36, STAGGER 0.035, hold 0.02
- transition.tile-rotate-3d-cascade (broken): TILE_DURATION 0.72, ROW_STAGGER 0.12, COL_STAGGER 0.025
- transition.curtain-triple-band-wipe (broken): real bug (the trap the brief already lists): a CSS transform translateX(-100%) on the bands is read by GSAP as x: -1280px and stacked with xPercent: -100, so the bands started at -200%, the cover never reached the viewport and the clear tween swept them ON screen; CSS transform removed, scene swap restored, COVER 0.22, CLEAR 0.24, STAGGER 0.04
- transition.split-vertical-zipper-fast (broken): DURATION 0.6, STAGGER 0.03 (ends about 0.87 s)
- transition.aperture-octagon-iris (broken): CLOSE 0.45, OPEN 0.48, hold 0.03 (ends about 0.96 s)

## Wave 3 total: 97 of 97 flagged patterns fixed by fixers; all fixed rows read by me; one follow-up of mine (split-reveal's outline and copy restored).

## text A (agent_4ca9faff, 76 minutes): 5 fixed, all gate-pass, none left
- text.mask-ink-splash-expand (broken): real layout bug: `.stack { max-width: 23ch }` resolved against the 16px body font, squeezing the 87px headline into a 231px-wide tower that overflowed the viewport and stalled the mask; stack width 520px; HEAD_SIZE 340% -> 280%, REVEAL_AT 0.45 -> 0.3, REVEAL_TIME 2.2 -> 1.1, STAIN_SIZE 132% -> 54%
- text.mask-halftone-dissolve (broken): HOLD 0.4 -> 0.3, DISSOLVE 2.6 -> 0.85 (plate gone by about 1.15 s)
- text.counter-percentage-bar-fill (broken): vertical rhythm tightened so all three stat rows and the footer fit the 720px viewport (two rounds)
- text.rotating-cube-word-roller (weak): constant TILT 14 deg lean (new knob) so neighbour faces always show as shaded bands; overflow hidden on the window; stronger face shading; DWELL 0.24 -> 0.14; perspective 960 -> 780
- text.word-rotator (broken): real bug: EXIT -112% left the italic ink tips of the outgoing word inside the clip window's padding band; ENTER/EXIT 112 -> 145%

## text B (agent_59bf9208): 4 fixed, all gate-pass, none left
- text.highlighter (broken): .pull bottom margin 15vh -> 9vh, .outro padding 9vh/10vh -> 7vh/8vh (index.html; the quote was cut by the top edge at scroll 100%)
- text.slice-slide (weak): SLIDE_TOP -34 -> -3, SLIDE_BOTTOM 26 -> 2.5 (three rounds; percent of each line's width)
- text.slide-behind-mask (broken): real bug: ScrollTrigger END 'top 48%' was unreachable at full scroll, so rows froze at progress 0.92/0.60/0.29; START 'top 90%' -> 'top 96%', END 'top 48%' -> 'top 82%'
- text.kinetic-stagger-skew-glide (broken): GLIDE [110,140,90,130] -> [80,80,78,76] so right-aligned lines stay inside the 7vw padding

## transition F (agent_7a46b3cd): 5 fixed, all gate-pass, none left (all broken: passes unfinished; all shortened to about 1.15 s with every stage kept)
- transition.ink-splatter-canvas-mask: DURATION 2.75 -> 1.15
- transition.chevron-double-slice: CLOSE 0.95 -> 0.5, HOLD 0.14 -> 0.1, OPEN 1.05 -> 0.55
- transition.bar-equalizer-wipe: RISE/DROP 0.82 -> 0.32, MAX_STAGGER 0.62 -> 0.24, HOLD_BEAT 0.08 -> 0.03
- transition.glitch-scanline-tear-swap: DURATION 2.05 -> 1.15
- transition.aperture-hex-iris-close: CLOSE 1.05 -> 0.5, HOLD 0.1 -> 0.08, OPEN 1.1 -> 0.55

## transition G (agent_b5b69e42): 5 fixed, all gate-pass, none left (all the same class: the pass outlived the gate's last capture; only main.js touched)
- transition.ribbon-spiral-unwind (broken): DURATION 2.1 -> 1.1
- transition.staggered-pill-bars-wipe (broken): BASE_DURATION 1.65 -> 0.72
- transition.circular-iris-offset (weak): stages 0.96/0.12/1.24 -> 0.48/0.08/0.60
- transition.split-vertical-zipper (weak): STRIP_DURATION 1.15 -> 0.7, STAGGER 0.095 -> 0.05
- transition.diamond-grid-flip-swap (weak): FLIP_IN 0.56 -> 0.32, FLIP_OUT 0.58 -> 0.34, DIAGONAL_STEP 0.055 -> 0.03, HOLD 0.06 -> 0.04

## transition D (agent_8a1bb28f): 5 fixed, all gate-pass, none left (same class: pass outlasted the last capture; only timing constants in main.js)
- transition.hex-honeycomb-wipe (broken): DURATION 2.25 -> 1.15
- transition.checker-dissolve-wave (broken): TILE_FADE 0.34 -> 0.16, DIAG_STEP 0.052 -> 0.023, PARITY_OFFSET 0.07 -> 0.03, HOLD_BEAT 0.08 -> 0.04
- transition.vertical-curtain-ribbons (broken): DROP 0.62 -> 0.3, LIFT 0.66 -> 0.32, STAGGER 0.068 -> 0.032, HOLD 0.1 -> 0.05
- transition.glitch-slice-cut (broken): DURATION 2.85 -> 1.1, STAGGER 0.08 -> 0.03
- transition.liquid-wave-curtain (broken): DURATION 2.25 -> 1.15

## transition Q (agent_005895a6): 4 fixed, all gate-pass, none left (same class; only main.js)
- transition.list-filter-flip-reflow (broken): DURATION 2.1 -> 0.85, STAGGER 0.045 -> 0.035
- transition.list-sort-order-flip (broken): DURATION 2.15 -> 0.85
- transition.list-grid-to-rows-morph (broken): DURATION 2.2 -> 0.75, STAGGER 0.04 -> 0.035
- transition.preloader-split-shutter-open (broken): COUNT 2.5 -> 0.55, HOLD 0.42 -> 0.1, SPLIT 1.15 -> 0.45, copy fade 0.3 -> 0.25, hero stagger/duration 0.09/0.9 -> 0.05/0.45, media fade 1.2 -> 0.55; the first capture drifts to about 0.77 s so it catches the counter at 100

## transition R (agent_0e50cc60): 4 fixed, all gate-pass, none left (same class; one timing change each in main.js)
- transition.preloader-blocks-stagger-exit (broken): COUNT_SECONDS 0.9 -> 0.65, EXIT_STAGGER 0.12 -> 0.08, EXIT_SECONDS 1.0 -> 0.6 (a time-driven loop; last column clears at about 1.7 s after load)
- transition.webgl-pixel-grid-morph (broken): MORPH_SECONDS 2.3 -> 1.2
- transition.view-transition-theme-circle (broken): WIPE_DURATION 2.4 -> 1.2
- transition.view-transition-reorder-grid (broken): MOVE_DURATION 2.2 -> 1.2

## transition E (agent_bf745e9f): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.aperture-blade-iris (broken): CLOSE 1.05 -> 0.45, OPEN 1.1 -> 0.6, swap offset +0.05 -> +0.04, reopen offset +0.12 -> +0.07
- transition.split-vertical-gates (broken): CLOSE 1.15 -> 0.45, OPEN 1.3 -> 0.6, HOLD 0.1 -> 0.08
- transition.grid-cells-radial-wave (broken): TILE_DURATION 0.52 -> 0.28, WAVE_SPREAD 0.52 -> 0.28, HOLD 0.08 -> 0.04
- transition.horizontal-bars-interlace (broken): SLIDE_IN 0.62 -> 0.38, SLIDE_OUT 0.64 -> 0.4, STAGGER 0.028 -> 0.016, HOLD 0.08 -> 0.05
- transition.staircase-vertical-drop (broken): PHASE_DURATION 0.62 -> 0.3, STAGGER 0.085 -> 0.04, copy tween 0.75 s @ +0.14 -> 0.5 s @ +0.08

## transition P (agent_cbdbea7c): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.page-radial-clock-sweep (broken): SWEEP_SECONDS 2.4 -> 1.0
- transition.page-checkerboard-dissolve (broken): FOLD 0.45 -> 0.28, BEAT_GAP 0.5 -> 0.22, STAGGER 0.007 -> 0.004, SWAP_AT 1.4 -> 0.65, OUT_FIRST_AT 1.75 -> 0.72
- transition.page-split-doors-horizontal (broken): DOOR_SECONDS 1.95 -> 0.85, DOOR_DELAY 0.3 -> 0.2
- transition.page-liquid-wave-curtain (broken): RISE 1.0 -> 0.45, HOLD 0.22 -> 0.12, RECEDE 1.3 -> 0.6
- transition.modal-fullscreen-takeover (broken): DURATION 2.4 -> 1.0

## transition I (agent_8532de42): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.block-cascade-top-left (broken): CELL_DURATION 0.44 -> 0.22, WAVE_SPAN 0.72 -> 0.3, SWAP_HOLD 0.08 -> 0.05, exit base 0.96 -> 0.58, swap 1.04 -> 0.6
- transition.vertical-ribbons-stagger-up (broken): RISE/EXIT 0.62 -> 0.3, STAGGER 0.068 -> 0.035
- transition.venetian-horizontal-close (broken): CLOSE/OPEN 0.56 -> 0.3, STAGGER 0.056 -> 0.03
- transition.pixel-column-drop-wipe (broken): DROP_DURATION 0.94 -> 0.55, MAX_OFFSET 0.88 -> 0.5
- transition.radial-ring-band-expand (broken): DURATION 1.65 -> 0.85, STAGGER 0.24 -> 0.15, EASE power2.inOut -> power2.in (so frame 1 still shows the ring mid-expansion)
- Fixer note: captures jitter under load (planned 650/750 ms, actual up to about 1.05 s for frame 1)

## transition K (agent_a6fd82fd): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.glitch-block-mosaic-cut (broken): BURST_DURATION 1.8 -> 1.2
- transition.liquid-curtain-drop-wave (broken): DROP/LIFT 1.15/1.15 -> 0.65/0.5
- transition.hex-iris-expand-center (broken): DURATION 2.65 -> 1.1
- transition.bar-grid-stagger-reveal (broken): BAR_DURATION 0.5 -> 0.3, STAGGER 0.042 -> 0.025, HOLD 0.04 -> 0.025
- transition.paper-page-slide-peel (broken): DURATION 2.45 -> 1.1
- Fixer note: on several runs the captures landed at 1354/1853 ms instead of 650/1300

## transition H (agent_195739c8): 4 fixed, all gate-pass, none left (same class; only main.js)
- transition.liquid-blob-svg-wash (broken): WASH_IN 1.08 -> 0.6, WASH_OUT 0.7 -> 0.45
- transition.radial-wedge-pinwheel (broken): DURATION 2.25 -> 1.15, ease power1.inOut -> power1.in (so frame 1 still shows the sweep)
- transition.split-horizontal-curtain-part (broken): DURATION 1.9 -> 1.15
- transition.circular-ring-ripple-wipe (broken): DURATION 1.9 -> 0.95, RING_LAG 0.16 -> 0.2

## transition L (agent_32b9ad59): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.venetian-slat-opacity-wipe (broken): SLAT_DURATION 0.95 -> 0.6, STAGGER 0.12 -> 0.05
- transition.mosaic-diagonal-flip-grid (broken): TILE_DURATION -> 0.6, BEAT_STAGGER -> 0.065
- transition.radial-burst-rays-wipe (broken): DURATION 2.1 -> 1.15
- transition.pixel-dissolve-grid-fade (broken): COVER 0.2, DISSOLVE 0.4, WAVE_SPREAD 0.32, WAVE_JITTER 0.06
- transition.dossier-tab-slide-left (broken): DURATION 2.05 -> 1.15

## transition O (agent_7df1034b): 5 fixed, all gate-pass, none left (same class; only main.js)
- transition.page-pixelate-dissolve (broken): DURATION 1.85 -> 1.05
- transition.page-glitch-rgb-split (broken): DURATION 2.0 -> 1.1
- transition.mask-brush-stroke-wipe (broken): PAINT_DURATION 1.0 -> 0.55, WIPE_DURATION 1.1 -> 0.6
- transition.mask-noise-grain-dissolve (broken): DISSOLVE_IN 0.95 -> 0.55, DISSOLVE_OUT 1.05 -> 0.6
- transition.page-iris-aperture-shut (broken): CLOSE_SECONDS 1.15 -> 0.42, OPEN_SECONDS 1.2 -> 0.4, HOLD 0.4 -> 0.3, plus a Math.max(0, ...) clamp on the wordmark-in position that the shorter close pushed negative
- Fixer note: this pattern's captures landed 0.4-0.85 s later than planned

## transition N (agent_aa5375d8): 6 fixed, all gate-pass, none left (same class; only main.js timing values)
- transition.page-curtain-multi-layer (broken): SWEEP_DURATION 0.65 -> 0.4, STAGGER 0.11 -> 0.06
- transition.page-wipe-columns-stagger (broken): COVER 0.55 -> 0.34, REVEAL 0.65 -> 0.4, STAGGER 0.05 -> 0.03
- transition.page-strips-vertical-alternating (broken): COVER/EXIT 0.68 -> 0.38, STAGGER 0.045 -> 0.025, HOLD 0.03 -> 0.02, copy settle 0.75 -> 0.5, image settle 0.9 -> 0.55
- transition.page-strips-horizontal-stagger (broken): COVER/EXIT 0.66/0.68 -> 0.38, STAGGER 0.055 -> 0.028, HOLD 0.03 -> 0.02, copy 0.72 -> 0.45, image 0.85 -> 0.5
- transition.page-blocks-masonry-cover (broken): STACK/UNSTACK 0.52/0.54 -> 0.32, COURSE_STAGGER 0.036 -> 0.018, HOLD 0.03 -> 0.02, copy 0.72 -> 0.4, image 0.85 -> 0.45
- transition.split-diagonal-zipper (weak): DURATION 1.45 -> 0.66, STAGGER 0.08 -> 0.055; fixer caveat: this pattern's first capture lands at about 1.11 s, after the pass, so frame 1 reads as settled

## transition M (agent_d8a71eca): 5 fixed, all gate-pass, none left
- transition.split-horizontal-zipper-alt (broken): DURATION 1.45 -> 0.7, STAGGER 0.08 -> 0.05
- transition.venetian-diagonal-close-open (broken): CLOSE 0.48 -> 0.34, OPEN 0.5 -> 0.3, STAGGER 0.045 -> 0.025
- transition.film-gate-horizontal-whip (broken): DURATION -> 1.15; ASSET SWAP scene B backdrop abstract-06.jpg -> abstract-07.jpg (the settled page read as un-cleared smear)
- transition.louver-diagonal-tilt-swap (broken): BLADE 1.25 -> 0.8, STAGGER 0.16 -> 0.07; ASSET SWAP mode B images abstract-06.jpg -> abstract-01.jpg; captures landed at 1718/2334 ms
- transition.page-curtain-drop-lift (broken): DROP 0.45, HOLD 0.15, LIFT 0.5
- Third and fourth fixers to move a pattern off abstract-06.jpg (it reads as smear bars or an unfinished transition)

## transition C (agent_9fedc73c): 5 fixed, all gate-pass, none left (timing-only)
- transition.flip-cross-page (weak): FLIP_DURATION 0.85, new FLIP_DELAY 0.35 knob (also in pattern.json), ease power1.in; content arrives 0.5-1.1 s
- transition.mask-circle-contract (weak): steady linear contraction from 0.4 to 1.3 s (DURATION 0.9, new START_DELAY 0.4 knob, EASE none); fixer caveat: this pattern's mid capture skews heavily run to run (tween time 0.5-1.3 s across four runs)
- transition.comic-panel (broken): PANEL_IN 0.72 -> 0.5, PANEL_OUT 0.68 -> 0.3, STAGGER 0.085 -> 0.05, HOLD 0.16 -> 0.1
- transition.venetian-slat-crossfade (broken): DURATION 0.95, STAGGER 0.03
- transition.pixelate-dissolve-swap (broken): DURATION 2.25 -> 1.15

## transition A (agent_d7db7b1c): 5 fixed, all gate-pass, none left (timing-only, plus one padding rule in three of them)
- transition.curtain (broken): COVER 0.5 -> 0.3, HOLD 0.5 -> 0.1, REVEAL 0.7 -> 0.38, STAGGER 0.04 -> 0.025, LEAD 0.06 -> 0.05
- transition.preloader-counter (broken; time-driven): COUNT 1.0 -> 0.45, EXIT 0.4 -> 0.18, LIFT 0.95 -> 0.36, STAGGER 0.06 -> 0.024, entrance durations shortened; frames 1 and 2 both the settled page
- transition.columns (broken): COLUMN_DURATION 0.6 -> 0.35, COLUMN_STAGGER 0.1 -> 0.06, HOLD 0.08 -> 0.06, text and image entrances shortened; `.view--b .copy` gets padding-right 56px (its right-aligned copy was clipped at the viewport edge)
- transition.curve-wipe (broken): ENTER 0.7 -> 0.35, SETTLE 0.25 -> 0.15, HOLD 0.1 -> 0.06, LEAVE 0.35 -> 0.2, FINISH 0.55 -> 0.3, LAG 0.1 -> 0.06, text entrances shortened; same padding-right 56px
- transition.svg-circle (broken): EXPAND 1.1 -> 0.45, HOLD 0.1 -> 0.06, ROLL 0.8 -> 0.42, text entrances shortened; same padding-right 56px

## transition B (agent_679500ef, 62 minutes): 5 fixed, all gate-pass, none left
- transition.tilted-cover (broken): ENTER/LEAVE 0.8/0.9 -> 0.45/0.45, HOLD 0.05, LEAD 0.08, text and media entrances shortened; nit: the chapter mark is faint at the mid frame
- transition.image-mask-out (broken): SHRINK 1.4 -> 0.7, ENTER_TEXT 0.95 -> 0.5, TEXT_DURATION 0.85 -> 0.45, STAGGER 0.05, EXIT_TEXT 0.25
- transition.lines-cover (broken): GROW 0.8 -> 0.32, WAVE 0.65 -> 0.22, enter tweens shortened
- transition.polygon-wipe (broken): WIPE 1.7 -> 1.1, enter tweens shortened; `.view` gets an opaque cream background so the incoming page reads wherever the polygon has revealed it
- transition.split-reveal (broken, two lines in the defects file): the outlined em ("no": transparent fill + -webkit-text-stroke) did not render in the gate's frames, so the headline read "TWELVE CASES, FILLER"; ems now solid fills and the copy is "Twelve cases, all keepers"; retimed (SEAM 0.36 -> 0.3, PART 1.0 -> 0.78) so frame 1 differs from frame 2
- Fixer claim checked and FALSE: outline text does render in the gate's browser. The real bug was `-webkit-text-stroke: 2.5px currentColor` on an em whose color was transparent, so the stroke was transparent in every browser
- My follow-up: split-reveal keeps its outline ems (stroke colour now named: sun on the work view, ink on the intro) and its original copy "Twelve cases, no filler"; gated again and read. No other pattern in the catalog uses text-stroke with currentColor. Lesson added to the brief
