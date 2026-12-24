# Wave 4 raw reviewer reports (ui + image)

## ui rows 401-500 (agent_d91748dd): 99 rows looked right out of 100 (1 weak)
- ui.card-spotlight-border-glow — spotlight/border glow is barely perceptible in the stills: only a faint teal sheen on the hovered card's bottom edge and a faint interior bloom distinguish frames 0/1/2 (0.05-0.087% of pixels changed) — frame 1 — weak

## ui rows 1-100 (agent_ef978ec2): 99 rows looked right out of 100 (1 weak)
- ui.alert-pulse — the pulse glow is imperceptible in stills: frames 0 and 1 are pixel-identical (gate measured 0.000% change 0→1, 0.19% 1→2), so the pulsing effect the pattern exists for cannot be read from the three frames — frame 1 — weak

## ui rows 101-200 (agent_c5baee52): 99 rows looked right out of 100 (1 weak)
- ui.loader-progress-steps — the steps indicator under the caption is nearly invisible (two faint gray dashes on the dark splash), so only the text cycle carries the effect — frame 1 — weak

## image rows 201-300 (agent_202e13df): 96 rows looked right out of 100 (2 flagged: 1 broken, 1 weak)
- image.kaleidoscope-hex-mirror — the six-fold kaleidoscope subject is absent: all three frames show only a faint hexagon outline on an empty dark-blue gradient with a soft glow, no photograph or wedges, and the frames are nearly identical (gate changed 0.2%) — frame 1 — broken
- image.blur-motion-streak — frame 1 is pixel-identical to frame 0 about 1.9s after the click (changed 0.283%), and the last frame is still mid-streak so the settled next slide never appears in the captures — frame 2 — weak

## image rows 1-100 (agent_352af7b2): 96 rows looked right out of 100 (4 flagged: 2 broken, 2 weak)
- image.velocity-stretch — no pictures are drawn at all; frames 1-2 are near-black screens with only floating captions ("01 · Tideline", "02 · Orbit"), so the stretch effect has no subject — frame 1 — broken
- image.diamond-grid-reveal — at full reveal the 144 diamond tiles render over the hero headline, leaving "CUT ON THE diagonal" garbled and unreadable behind the mosaic — frame 2 — broken
- image.mirror-reflect — time-driven ripple is invisible in stills; the three frames are indistinguishable (0.16% change), reading as a static reflection — frame 2 — weak
- image.hover-zoom-pan — hover zoom is imperceptible between before/after frames (0.34% change); the "Gradient No. 1" print looks identical in all three stills — frame 1 — weak

## image rows 301-400 (agent_e550ffe3): 97 rows looked right out of 100 (3 flagged: 2 broken, 1 weak)
- image.canvas-halftone-raster-scroll — the eyebrow "RISO SERIES 12" is truncated by the plate's black border and the body paragraph runs across the halftone plate's vermilion dots, leaving the copy colliding with the artwork — frame 2 — broken
- image.grid-3d-cube-facets — at scroll 100% three cubes remain stuck edge-on as narrow striped ribbon slivers standing on the dunes plate, so the facet exchange never fully settles (code rotates all cubes to 180° by timeline end, so the final frame should be flat) — frame 2 — broken
- image.reveal-blur-scale-settle — in the final frame the body paragraph sits at very low contrast over the dense orange/white stripe field and is barely readable — frame 2 — weak

## ui rows 301-400 (agent_dacc1351): 96 rows looked right out of 100 (4 flagged: 2 broken, 2 weak)
- ui.button-like-heart-confetti — confetti burst absent: no particles visible at 731ms or 1379ms after click (gate delta 0.06%), only the heart fill and count 1438→1,249 change — frame 1 — broken
- ui.toggle-eye-password-reveal — in the end state the eye icon has vanished from the password field and the "VISIBLE" label still reads orange while the text is masked to dots — frame 2 — broken
- ui.skeleton-shimmer-card — shimmer sweep is invisible in the stills: skeleton frames 0 and 1 are indistinguishable (0.03% delta), only the frame-2 content reveal differs — frame 1 — weak
- ui.pagination-load-more-morph — final frame catches the last loaded card "Glaze Mosaic" still mid fade-in, its title washed out at reduced opacity versus the other five cards — frame 2 — weak

## ui rows 201-300 (agent_3da74565): 98 rows looked right out of 100 (2 flagged: 1 broken, 1 weak)
- ui.feedback-pulse-live-badge — the pulse ring on the LIVE dot is imperceptible; all three stills are identical apart from the match clock ticking 67:12 to 67:13 — frame 1 — weak
- ui.overlay-spotlight-tour-ring — in the settled frame the orange spotlight ring rests visibly offset (about 40px high) from the "Workspace name" input it names, and the dimmed tooltip overlaps the target's text — frame 2 — broken

## image rows 101-200 (agent_47123cab, 22.1M tokens, 90 minutes): reviewed rows 101-200 (one defect) and then went on to re-review rows 209-484 (five more lines); 94 rows looked right out of 100 by its own count
- image.perspective-corridor-frames (row 199) — corridor perspective never appears in stills: all three frames are identically-sized flat centered plates (plain slide swap), only a tiny low-contrast depth counter differs — frames 0-2 — weak
- second pass, new: image.analog-film-frame-jitter — three stills indistinguishable: the ±3px gate-weave jitter cannot be seen, only static grain/dust texture reads — frames 0-2 — weak
- second pass, new: image.clip-polygon-diagonal-wipe — end frame fills viewport with dense diagonal stripes and the body copy sits on top of them, nearly illegible — frame 2 — weak
- second pass, new: image.blend-screen-light-leak — the "wandering" screen-blend leak drifts so little that the three stills look the same (gate measured 0.000% frame-to-frame) — frames 0-2 — weak
- second pass, already flagged and fixed by another fixer (seen from stale frames): image.kaleidoscope-hex-mirror (broken), image.filter-chromatic-bloom-glow (weak)
