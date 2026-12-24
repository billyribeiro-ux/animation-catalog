# Wave 3 raw reviewer reports (text + transition)

## text rows 201-300
All 100 reviewed; no defects.
100 rows looked right out of 100

## text rows 401-500
Defects:
- text.kinetic-stagger-skew-glide — the staggered glide pushes the lines "into the wind" and "where it should" past the right viewport edge, leaving "win"/"shoul" clipped in both motion frames and the settled end state — frame 2 — broken
Notes: text.number-scramble-price-reveal last frame shows "$4,287313" because the scramble locks over 2.3 s and the capture lands at 1.39 s (resolves to "$4,280.00") — passed, not flagged.
99 rows looked right out of 100

## transition rows 301-400
Defects (all nine are the same class: the pass has not finished by the gate's last frame, about 1.4 s after the click; the whole pass should end by about 1.2 s):
- transition.page-pixelate-dissolve — destination page still a pixel mosaic at the end, headline unreadable gray blocks — frame 2 — broken
- transition.page-glitch-rgb-split — RGB split never settles, end-state headline "Spectral Look" and button remain doubled and ghosted — frame 2 — broken
- transition.mask-brush-stroke-wipe — new page still mostly covered by dark brush masks at the end, headline sliced horizontally unreadable — frame 2 — broken
- transition.mask-noise-grain-dissolve — final frame almost fully covered in grain noise, headline barely visible through the static — frame 2 — broken
- transition.page-iris-aperture-shut — iris never reopens fully, destination stays clipped in a circle with black corners and footer text cut mid-word — frame 2 — broken
- transition.page-radial-clock-sweep — dark sweep wedge still covers the headline and spec column at the end, sweep incomplete — frame 2 — broken
- transition.page-checkerboard-dissolve — final frame is a full-viewport lime/black checkerboard with zero destination content visible — frame 2 — broken
- transition.page-split-doors-horizontal — doors still mid-part at the end, old page panels overlap and clip the new headline — frame 2 — broken
- transition.page-liquid-wave-curtain — teal curtain covers the viewport and holds, middle and final frames identical solid teal, destination never shown — frame 2 — broken
91 rows looked right out of 100

## text rows 301-400
Defects:
- text.mask-ink-splash-expand — the expanding circle mask still cuts the headline mid-glyph in the final frame ("bold" half-masked, a line clipped below "spill"), so the fully revealed headline never appears in any of the three frames — frame 2 — broken
- text.mask-halftone-dissolve — the halftone screen is only 45% clear at the last capture and the headline "INK PAPER & PIXELS" is still half-dissolved and unreadable in all three frames — frame 2 — broken
- text.counter-percentage-bar-fill — the third stat row "Less carbon per parcel than 2024" is clipped by the bottom viewport edge in every frame, its value half-cut, since the time-driven layout overflows the fixed capture height — frame 2 — broken
97 rows looked right out of 100

## text rows 101-200
Defects:
- text.rotating-cube-word-roller — all three frames show the word pill perfectly flat with no 3D prism rotation or plane shading visible, so the pattern reads as a plain word swap in stills — frame 1 — weak
99 rows looked right out of 100

## text rows 1-100
Note: text.line-slide had no sheet row; judged from its previews: fine.
Defects:
- text.word-rotator — a stray blue glyph fragment of the outgoing word floats over the "WE MAKE" line, leftover from the word swap (frames 0-1 are clean) — frame 2 — broken
- text.highlighter — at scroll 100% the centered headline "Read with a pencil. The…" is cut in half by the top viewport edge, highlight box and all — frame 2 — broken
- text.slice-slide — at 70% scroll the sliced headline is a garbled pile of doubled, overlapping slice copies clipped past both viewport edges, unreadable — frame 2 — weak
- text.slide-behind-mask — "Selected work" rows never finish sliding out of their masks: row 02 reads "y Court Library" and row 03 only "e" in the final frame — frame 2 — broken
96 rows looked right out of 100

## transition rows 401-500
Defects (most are again passes that have not finished by the last frame):
- transition.modal-fullscreen-takeover — end state is not a fullscreen takeover: the source page still sticks out along the right edge, the footer row peeks out below the panel, and the submit pill is clipped to "Se" at the panel's corner — frame 2 — broken
- transition.list-filter-flip-reflow — after filtering to Small edition the grid never settles: cards remain stuck mid-flight overlapping each other, with a caption buried ("Do…") and "Stripe field" hidden under the Mosaic rooms card — frame 2 — broken
- transition.list-sort-order-flip — A–Z re-order freezes mid-FLIP: rows overlap with doubled text ("Anaïs Roux" over a ghost row), Kofi Adjei's rank badge and score are clipped, and two of the seven rows are missing from the card — frame 2 — broken
- transition.list-grid-to-rows-morph — the rows view ends as a diagonal cascade of overlapping cards instead of clean rows, burying the "Trawler at dawn" and "The last ferry" captions under neighbouring cards — frame 2 — broken
- transition.preloader-split-shutter-open — the split-shutter payoff never appears: all three frames show only the counter (001/028/085) on the closed dark cover, and it never reaches the open/reveal phase — frame 2 — broken
- transition.preloader-blocks-stagger-exit — the block exit is incomplete in the final frame: two leftover dark blocks cover the nav links ("Studio/Systems/Contact") and overlap the hero dots artwork — frame 2 — broken
- transition.webgl-pixel-grid-morph — in the settled end state the hero title is unreadable pixel mush (garbled blocks for "Signal Storage"), unlike the legible pixel title in frame 0 — frame 2 — broken
- transition.view-transition-theme-circle — the circular theme reveal does not complete: a wedge of the old light theme remains visible in the bottom-left corner of the final frame, with the circle edge frozen mid-expansion — frame 2 — broken
- transition.view-transition-reorder-grid — the shuffled grid never settles: plates stay frozen mid-flight overlapping (Plate 08 sits on top of Plate 01, covering its caption) instead of landing in clean slots — frame 2 — broken
91 rows looked right out of 100

## transition rows 1-100
Defects:
- transition.curtain — final frame still shows the stepped orange/black curtain covering half the destination page, headline clipped mid-word ("read…") and the "See selected work" pill half-hidden by a block — frame 2 — broken
- transition.preloader-counter — last capture catches the preloader exit mid-way, so the hero headline "Ten days of light made by hand" is cropped by mask bands and unreadable — frame 2 — broken
- transition.columns — end frame is almost entirely blank green column blocks with only "STRATA" and a striped tile visible; the destination text never appears — frame 2 — broken
- transition.curve-wipe — end frame is a solid orange/cream curve field with no destination content anywhere — frame 2 — broken
- transition.svg-circle — end frame is solid black; the page behind the circle is never revealed in any captured frame — frame 2 — broken
- transition.tilted-cover — end frame is a solid red field, destination page never shown — frame 2 — broken
- transition.image-mask-out — end frame is fully black with the subject completely gone — frame 2 — broken
- transition.lines-cover — end frame is bare gray-blue horizontal bands with no page content — frame 2 — broken
- transition.polygon-wipe — settled headline reads "Clay, fire and  hands" with a whole word missing, and the eyebrow/stat labels are nearly invisible against the orange — frame 2 — broken
- transition.split-reveal — hero headline literally reads "TWELVE CASES, FILLER", placeholder copy shipped in the design — frame 2 — broken
- transition.split-reveal — mid frame is identical to the settled end frame, no split motion visible in the stills — frame 1 — weak
- transition.flip-cross-page — mid frame already looks like the settled detail page, so no flip or rotation reads across the three near-identical frames — frame 1 — weak
- transition.mask-circle-contract — the mask is reduced to a tiny dot in the mid frame, leaving the circle-contract effect indiscernible from stills — frame 1 — weak
88 rows looked right out of 100

## transition rows 101-200
Defects (again mostly passes unfinished at the last frame):
- transition.comic-panel — end state has the comic panels overlapping the page headline, leaving "THE GUTTER CLEARS" half-hidden and clipped by the yellow panel — frame 2 — broken
- transition.venetian-slat-crossfade — last frame is still mid-swap: "Winter SIGNALS" heading doubled and garbled, layout a mismatched half-old/half-new band mix — frame 2 — broken
- transition.pixelate-dissolve-swap — the dissolve never resolves: title and body copy are still unreadable pixel-block mush in the final frame — frame 2 — broken
- transition.hex-honeycomb-wipe — wipe stalls (4.9% change between frames 1 and 2): end frame still half-covered by hex tiles with "MERIDIAN Courtyard" and copy obscured — frame 2 — broken
- transition.checker-dissolve-wave — end frame is still fully covered by the checkerboard with "Aube Kiln" only a faint ghost behind the tiles — frame 2 — broken
- transition.vertical-curtain-ribbons — ribbons still cover most of the viewport at the end, cutting the headline to "Velvet Pro…" — frame 2 — broken
- transition.glitch-slice-cut — the slice never snaps back: "LATTICE" is left half-cut with its top displaced and a body line offset in the final frame — frame 2 — broken
- transition.liquid-wave-curtain — the wave band still covers the heading at the end (only a fragment "it" visible) and overlaps the body copy — frame 2 — broken
- transition.aperture-blade-iris — iris barely opens (10.7% change 1→2): end frame keeps dark blade corners clipping the eyebrow, heading edge and footer — frame 2 — broken
- transition.split-vertical-gates — gates stay fully shut in both post-click frames (0.64% change); the payoff page is never revealed — frame 2 — broken
- transition.grid-cells-radial-wave — barely progresses (10%/18%): end frame has dark cells scattered over the page, heading cut to "Mosaic Tactile…" and copy obscured — frame 2 — broken
- transition.horizontal-bars-interlace — navy bars still cover chunks of the end frame, clipping "PHASE" in the heading, hiding the copy start and part of the image — frame 2 — broken
- transition.staircase-vertical-drop — staircase columns still cover the page at the end, heading truncated to "EC / No" and copy to fragments — frame 2 — broken
- transition.ink-splatter-canvas-mask — final frame is a near-black ink cover with a small blot outline; the new folio is never revealed (2% painted) — frame 2 — broken
- transition.chevron-double-slice — chevrons never exit: end frame keeps both dark panels over the page edges with "COBALT WING Winds" clipped mid-letter — frame 2 — broken
- transition.bar-equalizer-wipe — bars rise and never fall: final frame is a solid navy equalizer field with no page content at all — frame 2 — broken
- transition.glitch-scanline-tear-swap — tears never resolve by the last frame: "Raster 02" smeared, a copy line displaced, and the image torn into bands despite copy promising a clean lock — frame 2 — broken
- transition.aperture-hex-iris-close — hex iris stalls nearly closed (4% change 1→2): the revealed page is a small center hexagon with the heading clipped to "DA…/STO…/Cont…" — frame 2 — broken
- transition.ribbon-spiral-unwind — spiral arcs still dominate the end frame, hiding the first heading word ("…e & Spiral") and the copy's left edge — frame 2 — broken
- transition.staggered-pill-bars-wipe — an orange pill remains over the body copy in the end frame (first words hidden) with a navy pill lodged at the bottom edge — frame 2 — broken
- transition.circular-iris-offset — a residual dark wedge with an orange arc line stays in the top-left corner of the final frame — frame 2 — weak
- transition.split-vertical-zipper — stray white zipper tiles remain at the left/right/bottom edges at the end, one overlapping the "INDEX 01 / 02" footer — frame 2 — weak
- transition.diamond-grid-flip-swap — leftover amber diamonds and dark lozenges clutter the end frame, covering much of the plate image and crowding the copy — frame 2 — weak
- transition.liquid-blob-svg-wash — a residual teal blob sliver still rises from the bottom edge in the final frame — frame 2 — weak
- transition.radial-wedge-pinwheel — end page copy is nearly invisible: "VOLT festival", eyebrow and button are dark-on-dark against the black halftone — frame 2 — weak
- transition.split-horizontal-curtain-part — curtain remnants with clipped "Gallery" letters and striped strips remain along the top and bottom edges of the final frame — frame 2 — weak
- transition.circular-ring-ripple-wipe — orange ripple-ring arcs remain visible in all four corners of the end frame instead of clearing — frame 2 — weak
73 rows looked right out of 100

## transition rows 201-300
31 defects, all in wave3-defects.md (30 broken, 1 weak; all passes unfinished at the last frame). Lines: block-cascade-top-left, vertical-ribbons-stagger-up, venetian-horizontal-close, pixel-column-drop-wipe, radial-ring-band-expand, staircase-bars-diagonal, tile-rotate-3d-cascade, curtain-triple-band-wipe, split-vertical-zipper-fast, aperture-octagon-iris, glitch-block-mosaic-cut, liquid-curtain-drop-wave, hex-iris-expand-center, bar-grid-stagger-reveal, paper-page-slide-peel, venetian-slat-opacity-wipe, mosaic-diagonal-flip-grid, radial-burst-rays-wipe, pixel-dissolve-grid-fade, dossier-tab-slide-left, split-horizontal-zipper-alt, venetian-diagonal-close-open, film-gate-horizontal-whip, louver-diagonal-tilt-swap, page-curtain-drop-lift, page-curtain-multi-layer, page-wipe-columns-stagger, page-strips-vertical-alternating, page-strips-horizontal-stagger, page-blocks-masonry-cover, split-diagonal-zipper (weak).
69 rows looked right out of 100

## Wave 3 totals: 903 of 1,000 looked right; 97 flagged (88 broken, 9 weak). Text 491/500 right (9 flagged); transition 412/500 right (88 flagged: 81 broken, 7 weak), the dominant class being passes that have not finished by the gate's last frame.
