# Wave 4 fixer reports (ui + image)

## ui B (agent_d836ff76): 2 fixed, all gate-pass, none left
- ui.button-like-heart-confetti (broken): real bug: each particle's single tween faded it over the whole 1.15-1.65 s flight, so the dots were invisible by the first capture; dots now fly at full opacity (FLIGHT_MIN 1.6 s + FLIGHT_VAR 0.25 s) and fade only over the last FADE 0.45 s; ripple holds 0.9 opacity for 0.65 s; three new knobs in pattern.json
- ui.toggle-eye-password-reveal (broken): two bugs: the opaque mask panel (inset 0) slid over the 44px eye button and hid the icon (now inset 0 46px 0 0); the hide timeline ran 2.4 s so the last capture caught dots with the tag still "visible" (now settles at about 1.35 s)

## My own follow-ups after reading the fixed frames
- ui.button-like-heart-confetti: the fixer's 14 dots shrank to 0.4 of their size during the flight, so the burst was a few specks; PARTICLES 14 -> 22 and the dots now keep 0.75 of their size (they vanish through the opacity fade); gated again, both frames show the burst

## image E (agent_2c686ff2): 4 fixed, all gate-pass, none left
- image.slideshow-ken-burns-pan-zoom (weak): HOLD 5.2 -> 2.9 s so the captures show a crossfade and the next plate
- image.slideshow-circular-wipe-clock (weak): WIPE_DURATION 2.1 -> 1.35
- image.frame-viewfinder-focus-lock (weak): a spotlight dim of everything outside the focus region on lock (box-shadow tween), brackets 2 -> 3px
- image.frame-ambient-color-halo (weak): BREATHE_TIME 9 -> 3.2, scale range to 1.3, HUE_TIME 14 -> 3, HUE_SWING 18 -> 45, brightness swing 1.12-1.34

## image C (agent_fbb0430e): 5 fixed, all gate-pass, none left (first gate round each)
- image.3d-accordion-fold-panorama (broken): FIT 0.78 scale eased into the tilt transform, scene anchored at 66%, so the open panorama settles right of the copy
- image.frame-matte-gallery-zoom (broken): MATTE_MAX_PX 110 -> 72, artwork centre top 44%, colophon 10vh so the caption is clear at every stop and the frame stays inside the viewport
- image.3d-floating-monolith-drift (weak): the five FREQ_* loop speeds raised to 1.1-2.0 rad/s so each still shows a different pose
- image.filter-chromatic-bloom-glow (weak): opacity now a two-frequency sine mix (a single sine had a phase collision at the first capture), BASE/AMP 0.55/0.28 -> 0.5/0.42, plate min(40vw, 512px) so figure, caption and meter sit inside the viewport
- image.canvas-stipple-dot-density (weak): build clock anchored to the first animation frame (raw rAF time made the build progress depend on load luck), BUILD 4.2 -> 3.2, plus a settled pulse

## ui A (agent_8b31d3f8): 5 fixed, all gate-pass, none left
- ui.alert-pulse (weak): PULSE 1.6 -> 0.9 s, REACH 4.2 -> 5, RING_OPACITY 0.75 -> 1, BEAT 1.35 -> 1.5, GLOW 18 -> 34, ring border 2 -> 3px
- ui.loader-progress-steps (weak): real bug: each segment was both track and fill, so a filled step looked like an empty one; segments now a faint track with an amber fill child
- ui.card-spotlight-border-glow (weak): rim widened to 3px, wash alpha 0.11 -> 0.22
- ui.skeleton-shimmer-card (weak): the sheen now yoyos over xPercent -18 to 18 (SHIMMER_SPEED 0.6 s) so its bright core stays on the blocks at every phase (three rounds)
- ui.pagination-load-more-morph (weak): SPIN_DURATION 1.15 -> 0.7, card fade 0.38 s, stagger 0.06, so the last card settles about 1.6 s after the click

## image B (agent_d0189809): 5 fixed, all gate-pass, none left
- image.kaleidoscope-hex-mirror (broken): not a load failure: the source was abstract-01.jpg, a near-featureless blur whose mirroring shows no wedges; ASSET SWAP IMAGE_SRC -> /assets/depth-color.jpg (0.2% -> 18.5% change)
- image.blur-motion-streak (weak): DURATION 4.2 -> 2.6 s
- image.canvas-halftone-raster-scroll (broken): paper chips behind the kicker and the lede (index.html)
- image.grid-3d-cube-facets (broken): not the timeline (all cubes rest at exactly 180 deg); under CSS perspective with the eye at the grid centre, the right facets of the columns right of centre are seen edge-on as striped slivers; the right facet now carries the resting artwork's slice so it blends into the wall
- image.reveal-blur-scale-settle (weak): vignette bottom band 0.62 -> 0.8, a left-edge gradient, .note brightened

## ui C (agent_b9679c76): 2 fixed, all gate-pass, none left
- ui.overlay-spotlight-tour-ring (broken): two real causes, verified with a live probe: the glide (MOVE 2.0 s) outlasted the last capture, and the card was placed from the spot's live inline style mid-glide (so it always sat about 70px above the cutout's landing spot); placeCard now takes the destination rect measured at click time, MOVE 1.2 s
- ui.feedback-pulse-live-badge (weak): each ping is now a stroked ring (2.5px border) expanding to 44px from opacity 1, plus a glow on the dot; period unchanged

## image A (agent_c5688875): 4 fixed, all gate-pass, none left
- image.velocity-stretch (broken): two real bugs: the plates' manually created THREE.Texture was never marked needsUpdate = true (nothing is uploaded), and the renderer had no alpha: true, so its opaque canvas painted black over the page
- image.diamond-grid-reveal (broken): z-order: the title sat under the lattice; title raised to z-index 5 with an ink radial scrim
- image.mirror-reflect (weak): WAVE 0.0042 -> 0.011, SHIMMER 0.55 -> 0.9, wider glint ridges
- image.hover-zoom-pan (weak): ZOOM 1.07 -> 1.14, PUSH 1.04 -> 1.16 with the push ramp shortened to 0.8 s; pattern.json summary updated

## image D (agent_f972e3ca): 5 fixed, all gate-pass, none left
- image.canvas-scanline-bloom-crt (weak): bloom layer built at quarter resolution (the full-resolution blur(7px) layer was so slow that no new bitmap completed between two captures); flicker rewritten as a slow surge with a fast buzz, period about 1.25 s
- image.canvas-pixel-melt-drip (weak): real bug: the draw sampled the source slice at x*COLUMN twice (3x offset, wrong column); COLUMN 3 -> 7, speeds raised, AMBIENT_COUNT 4 -> 10
- image.canvas-duotone-halftone-dots (weak): real bug: the loupe resample and dot gain were applied even at rest, so the pre-hover frame already held the payoff; now gated on hover, LOUPE_GAIN 1.25 -> 2.4, LOUPE_ZOOM 2.2 -> 3
- image.webgl-curtain-cloth-wave (weak): real bug: the hang weighting was inverted (full amplitude at the pinned rail); hang fixed, AMP 0.085 -> 0.24, SPEED 1.0 -> 1.5
- image.webgl-depth-tilt-parallax (weak): SHIFT 0.095 -> 0.16, SWAY 0.3 -> 0.42, PEAK_ZOOM 0.87 -> 0.8

## image F (agent_05dbf885): FAILED on the plan's 5-hour usage limit at about 09:25 UTC before it could report (limit message said reset 17:48 service time)
- three were already finished and gated when it stopped; I read them at 13:45 UTC: image.perspective-corridor-frames (plates now hang on alternating corridor walls with a swing and linger as ghosts; WALL_X knob), image.analog-film-frame-jitter (2.0-2.8% change between frames), image.clip-polygon-diagonal-wipe (copy on paper chips)
- image.blend-screen-light-leak was left edited but ungated: its CSS keyframes replaced by a timestamp-driven script (WANDER_PERIOD 4.5 s, BREATHE_PERIOD 2.2 s); I gated it (18.2% change, was 0.000%) and read the three frames: the leak visibly wanders and breathes

## Wave 4 total: 36 of 36 flagged patterns fixed; all fixed rows read by me; one follow-up of mine (button-like-heart-confetti).
