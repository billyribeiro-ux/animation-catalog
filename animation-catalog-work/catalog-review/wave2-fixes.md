# Wave 2 fixer reports (pointer + scroll)

## scroll C (agent_fe568981): 4 fixed, all gate-pass, none left
- scroll.infinite-zoom-recursive-frames: resting plate moved right of the copy (.frame left 66%, width 84vmin)
- scroll.parallax-depth-displacement: plate width min(84vw, 82vh) so masthead, plate, caption and colophon fit apart
- scroll.trigger-line-mask-paragraph: .open padding 30vh/24vh so the first paragraph starts below the trigger line (the reveal fired before frame 0)
- scroll.parallax-multi-layer-horizon: real bug: rise in vh multiplied by innerHeight px (100x); fixed and RISES rebalanced (21.9% change)

## pointer D (agent_5e90a79e): 4 fixed, all gate-pass, none left
- pointer.tilt-record-jacket-slide: unit shifted 44px left; SLIDE 66 -> 40
- pointer.drag-magnifier-lens-move: lens start at 0.52 of sheet width (was 0.72) so the drag crosses the glyphs
- pointer.draw-spray-paint-mist: can radius, spray rates, DOT_MAX 42 -> 90, dot alpha/size raised (0.19% -> 0.9%)
- pointer.physics-fluid-swirl-stir: three rounds; final fix is a hue-preserving tone map (dense ink saturates to its own hue instead of white)

## pointer C (agent_473f3a36): 4 fixed, all gate-pass, none left
- pointer.field-color-heat-map: dark translucent panel behind .lede; text brightened (index.html)
- pointer.field-voronoi-site-drag: dark panels behind .lede and .readout; brighter copy; text shadow on h1 (index.html)
- pointer.draw-scratch-card-reveal: hero re-laid as two columns (intro left, card right), card 640px, figure margin 0 (index.html)
- pointer.tilt-bento-grid-spotlight: "Edge map" band was the abstract-06 glitch asset; replaced by a self-drawn SVG dot map; sheen and ring strengthened; grid tilt added (0.1% -> 6.4%)
- Fixer claim checked and false: "base.css does not reset a figure's UA margins". shared/base.css lines 31-38 reset margin on * (unchanged in the brief).

## My own follow-ups after reading the fixed frames
- pointer.field-color-heat-map: scrim behind the whole .copy block (the white-hot cells still crossed the headline when the gate's second hover point lands in the copy zone)

## scroll B (agent_f012f5c2): 4 fixed, all gate-pass, none left
- scroll.pin-slice-image-layers-separate: plate min(48vw, 620px), right-aligned with an 11vw margin (index.html)
- scroll.sticky-header-shrink-logo: background-colour tween removed; the header surface stays opaque
- scroll.scrub-image-blob-mask: ASSET SWAP abstract-06.jpg -> abstract-02.jpg; blob path follows waypoints right of the copy, ease-in GROWTH 3 (new knob documented)
- scroll.scrub-image-inset-clip-close: paper scrim behind the note fading in at progress 0.26; kicker and rail label to full opacity with a dark glow

## pointer A (agent_067a6d08): 4 fixed, all gate-pass, none left
- pointer.button-jelly: while hovered the button dwells on the squashed shape and rocks slowly (new BREATHE knob) instead of decaying to rest between captures
- pointer.border-glow: ring 2 -> 3px, gradient holds colour further, RADIUS 260 -> 320
- pointer.hover-badge-tilt-shine: MAX_TILT 24 -> 40, GLINT_TRAVEL 78 -> 110, real translateZ layers (overflow hidden removed from .medallion), glint rests off-face
- pointer.pixel-magnify-grid: dark HUD panels behind the copy and the readout bars; brighter text (index.html)

## pointer B (agent_c12b36e7): 4 fixed, all gate-pass, none left
- pointer.wheel-zoom-map-centered: INTERACTION CHANGE: hovering now eases the map in (HOVER_ZOOM 2.5) because the hover gate never fires wheel; wheel takes over once used; eases back on leave
- pointer.click-radial-menu-bloom: real bug: items live at the viewport origin and bloomed around (0,0); bloom now anchored on the FAB's measured centre; ARC tightened
- pointer.parallax-panorama-wrap: ridges overscan 48px below the viewport. Fixer claim not verified and not added to the brief: a background-color on the ridges stopped data-URL SVG tiles painting in the gate's Chrome
- pointer.field-emoji-gaze-follow: cells intersecting the copy block (plus 26px) are hidden but keep their grid slots

## scroll D (agent_f65d7efc): 4 fixed, all gate-pass, none left
- scroll.parallax-three-column-stagger: same unit bug as multi-layer-horizon: (1 - speed) * THROW_VH * vh * p with THROW_VH in vh units was 100x too large; divided by 100; fixed column height removed; one figure added to the centre wall
- scroll.velocity-tilt-cards-list: GAIN 280->150, TIME_CONSTANT 0.7->2.5, RISE 16->100; pitch applied to one .sheet wrapper instead of per row
- scroll.3d-tilted-grid-flyover: grid lines brightened; Z_BASE -200 -> -380 so the stops span a ~10x zoom range
- scroll.counter-live-elevation-readout: last caption window end 1.01 -> 1.5 (it was 80% faded at p=1); tape-wrap widened 150 -> 260px so labels fit

## scroll A (agent_0ffc86e4, 134 minutes): 5 fixed, all gate-pass, none left
- Root cause in three of the five, proven with a live probe: draws that read scrubbed tween values were hooked to the ScrollTrigger's onUpdate, which fires when the scroll changes, before the scrubbed tween has caught up, and never again; every captured frame showed the previous stop's state. Moved onto the tween/timeline onUpdate.
- scroll.infinite-scroll-loop: onUpdate moved to the tween (readout drew stale values); fixed rail gets a dark scrim panel so rows pass under it
- scroll.grid-expand: onUpdate moved to the timeline; SCRUB 0.8 -> 0.3 (mid-scroll frame was pixel-identical to the first)
- scroll.pin-spin: the card does rotate, but its artwork is nearly rotationally symmetric so 180 and 360 degrees read as straight; readout callback moved to the timeline; "stops": [0, 0.25, 0.6] in pattern.json so captures land mid-turn
- scroll.depth-fade-layers: the 22px haze blur was invisible on soft-gradient artwork; haze blur(40px) saturate(0.5) brightness(1.2), plane travel 70/130px, SCRUB 0.25
- scroll.tilt-shift: BLUR 14 -> 40px, defocus desaturated and lifted, a new grain layer masked to the sharp band (the reference recipe of image.webgl-tilt-shift-focus-band), soft-copy scale 1.12; three new knobs documented

## Wave 2 total: 33 of 33 flagged patterns fixed; all fixed rows read by me; one follow-up of mine (field-color-heat-map scrim behind the whole copy).
