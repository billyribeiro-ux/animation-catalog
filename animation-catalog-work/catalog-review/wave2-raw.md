# Wave 2 raw reviewer reports (pointer + scroll)

## scroll rows 101-200
All 100 reviewed; no defects.
100 rows looked right out of 100

## scroll rows 401-500
Defects:
- scroll.velocity-tilt-cards-list — velocity tilt invisible in the stills, the list sits perfectly straight in all three frames so the effect cannot be distinguished from a plain scroll — frame 1 — weak
- scroll.3d-tilted-grid-flyover — the flyover barely reads: the three frames are near-identical dark perspective grids with only a faint line shift, motion imperceptible in stills — frame 2 — weak
- scroll.counter-live-elevation-readout — end frame's "Challenger Deep" heading and paragraph are dark slate on near-black and barely legible, and the depth-ruler marker label is clipped to "zer Deep" — frame 2 — weak
97 rows looked right out of 100

## pointer rows 201-300
Defects:
- pointer.hover-badge-tilt-shine — medallion tilt and specular glint barely change across the three frames (tilt readout moves but the medal reads nearly identical in every still) — frame 2 — weak
- pointer.pixel-magnify-grid — body paragraph and bottom-left readout are low-contrast gray over the busy mosaic tiles and are hard to read in every frame — frame 0 — weak
- pointer.wheel-zoom-map-centered — the map never zooms in any captured frame (ZOOM stays 100%, map scale identical across all three); only the anchor reticle crawls to a new spot — frame 2 — broken
- pointer.click-radial-menu-bloom — after the FAB click no radial menu items bloom around the button; only a single "Poll" chip appears clipped at the viewport top edge while the page just dims — frame 1 — broken
96 rows looked right out of 100

## scroll rows 201-300
Defects:
- scroll.pin-slice-image-layers-separate — the striped plate occupies the left text column at rest and throughout: the italic line "one photograph.", the body paragraph, and the SEPARATION readout render on top of the stripes, smeared and unreadable in all three frames — frame 0 — broken
- scroll.sticky-header-shrink-logo — at 16% scroll the page heading ("Civic scale begins") bleeds through the translucent sticky header and collides with the MONOLITH wordmark (frost/blur not rendering), leaving both garbled; the compact end state at 100% works — frame 1 — broken
98 rows looked right out of 100

## scroll rows 1-100
Defects:
- scroll.infinite-scroll-loop — frames 0 and 1 are pixel-identical (gate changed 0.000%), so the looping movement leaves no visible trace in stills, and the fixed PASSES counter is printed across the "Lumen Hall" row in the last frame — frame 1 — weak
- scroll.depth-fade-layers — the three frames differ by under 1% total; the parallax depth separation reads as a frozen sunset, only the tiny plane-list highlight changes — frame 1 — weak
- scroll.tilt-shift — frames virtually identical (0.8% change); the focus band's blur shift is imperceptible on the already-soft scene, only the miniature focus slider and readout move — frame 1 — weak
- scroll.pin-spin — readout claims 120°/180° of rotation but the pinned picture sits perfectly straight in every frame; only the faint dotted ring text and the degree counter move, the advertised full-circle turn of the artwork is absent — frame 1 — broken
- scroll.grid-expand — frames 0 and 1 are identical (0.9% change), the frame grid shows no expansion at all through mid-scroll and the payoff lands only in the last frame — frame 1 — weak
96 rows looked right out of 100

## pointer rows 301-400
Defects:
- pointer.parallax-panorama-wrap — panning exposes a thin red/orange seam line along the very bottom viewport edge in the last frame, absent in the pre-hover frame — frame 2 — weak
99 rows looked right out of 100

## pointer rows 1-100
Note: pointer.cursor-dot-ring has no thumb-0.png so sheet.mjs skips it; judged from its previews: fine.
Defects:
- pointer.button-jelly — the jelly squash-and-wobble is invisible in the stills: all three frames show the "Build your box" pill essentially identical, with only a ~4px shift between frames — frame 1 — weak
- pointer.border-glow — the border light is too faint to read: at full size the STUDIO card's border shows only a barely perceptible brighter segment (0.07-0.14% of frame changed), so the three frames look the same — frame 2 — weak
98 rows looked right out of 100

## pointer rows 101-200
All 100 reviewed; no defects.
100 rows looked right out of 100

## scroll rows 301-400
Defects:
- scroll.scrub-image-blob-mask — at 100% coverage the "full bleed" reveal leaves the right half of the frame empty dark while the revealed image reads as smeared white/pink glitch bars, and at 50% the blob overlaps the headline copy — frame 2 — broken
- scroll.scrub-image-inset-clip-close — in the mid frame the page caption sits behind the orange stripe fill with no scrim, leaving it unreadable (kicker also washed out over stripes at 100%) — frame 1 — weak
- scroll.infinite-zoom-recursive-frames — in the resting first frame the gold-framed plate overlaps the headline ("collection" clipped) and intro paragraph, cutting words mid-sentence — frame 0 — broken
- scroll.parallax-depth-displacement — two caption lines collide into garbled overlapping text under the landscape, persisting unchanged into the end state — frame 2 — broken
- scroll.trigger-line-mask-paragraph — the paragraph is already fully revealed in the pre-trigger frame and stays identical in all three frames, so the line-mask effect is never visible — frame 0 — weak
- scroll.parallax-multi-layer-horizon — by 50-100% all five ridge layers have drifted out of the viewport, leaving frames 1-2 as an empty purple field with only the title block — frame 2 — broken
- scroll.parallax-three-column-stagger — at 100% only a plate sliver and caption remain at the very top; the rest of the final frame is blank beige — frame 2 — broken
93 rows looked right out of 100
