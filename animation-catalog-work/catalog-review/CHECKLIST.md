# Eye review of the earlier 4,000 patterns (500 per category, waves other than 7)

Reviewer prompt: /tmp/catalog-to600/REVIEW-PROMPT.md (read-only; 100 rows per reviewer; batches of 12 ids through `node tools/sheet.mjs --big`).
Fixer prompt: /tmp/catalog-to600/POLISH-PROMPT.md (one pattern at a time; gate themselves; no watcher running).
Per wave: review a category pair (10 reviewers) -> collect defects (wave<N>-defects.md, raw reports in wave<N>-raw.md) -> fixers (4-5 patterns each, told to read their lines from the defects file; reports summarised in wave<N>-fixes.md) -> I read every fixed "broken" row and every fourth "weak" row (in practice whole fixer-group sheets) -> commit that wave's pattern folders + reports. Generated files are rebuilt and committed once at the end (a strict build fails while other waves are mid-edit).
Reviewer cost: 1.9-4.8M tokens, 49-82 tool uses, 23-45 minutes per 100 patterns. Fixer cost: 1.0-3.8M tokens per 4-5 patterns, 32-60 minutes.
Known sheet-tool quirk: a pattern with no thumb-0.png gets a gate line but no sheet row (gl.model-rotation, pointer.cursor-dot-ring, scroll.pinned-section, text.line-slide); reviewers judged those from their previews.
Fixer claims checked and false: "base.css does not reset a figure's margins" (it does, lines 31-38).
Gate timing (checked in tools/verify.mjs): hover/click/drag frames about 0.8 s and 1.4 s after the interaction; a `time` pattern's first frame at its firstMs (250 ms default), the next two about 0.65 s apart; scroll frames settled at 0/50/100%. Captures land late under load (seen: 1354/1853 ms), so a short pass can be over by frame 1.

## Wave 1: canvas + gl  (review done 06:25 UTC: 933 of 1,000 right; 67 flagged = 14 broken + 53 weak; canvas 29, gl 38)
- [x] all 10 reviewers reported; defects in wave1-defects.md
- [x] all 14 fixers reported (67 fixed, none left) and I read all 67 rows; four follow-ups of mine (scroll-fov-breath, velvet-sheen, portal-stencil-window, vertex-flag-wave)
- [x] wave 1 committed ed5deea9 (the 67 pattern folders and their reports)

## Wave 2: pointer + scroll  (review done 06:58 UTC: 967 of 1,000 right; 33 flagged = 15 broken + 18 weak; pointer 16, scroll 17)
- [x] all 10 reviewers reported (the scroll 1-100 reviewer wrote "96 right" but listed 5 defects: it is 95); defects in wave2-defects.md
- [x] reported and rows read (29 of 33): scroll B, C, D; pointer A, B, C, D; one follow-up of mine (field-color-heat-map scrim behind the whole copy); one asset swap (scrub-image-blob-mask); one interaction change (wheel-zoom-map-centered zooms on hover)
- [x] scroll A agent_0ffc86e4 reported (5 fixed, rows read; root cause in three: draws hooked to the ScrollTrigger's onUpdate showed the previous stop's state)
- [x] wave 2 committed eb8cde5d (265 files: the 33 pattern folders and their reports)

## Wave 3: text + transition  (review done 08:05 UTC: 903 of 1,000 right; 97 flagged = 88 broken + 9 weak; text 491/500 right with 9 flagged; transition 412/500 right with 88 flagged, nearly all passes unfinished at the last frame)
- [x] all 10 reviewers reported; defects in wave3-defects.md (98 lines)
- [x] text B agent_59bf9208 reported (4 fixed, rows read; one real bug: slide-behind-mask's trigger end line was unreachable at full scroll)
- [x] text A agent_4ca9faff reported (5 fixed, rows read; two real bugs: a 23ch max-width resolved against the body font squeezed a headline into a 231px column; a word rotator's exit left italic tips inside the clip window)
- [x] transition reported and rows read (83 of 88): A, B, C, D, E, F, G, H, I, K, L, M, N, O, P, Q, R. Every fix is a shorter timeline (pass ends by about 1.15 s), every stage kept; two fixers also changed an ease or delay so frame 1 still shows the pass; M swapped two patterns off abstract-06.jpg (the fourth fixer to do so); A added padding-right 56px to right-aligned copy that the now-visible destination exposed as clipped (columns, curve-wipe, svg-circle); B's split-reveal had a real bug (text-stroke in currentColor on a transparent fill: the word "no" was invisible), B's claim about the capture browser was false, I restored the outline and the copy
- [x] transition J agent_da7a9caa reported (5 fixed, rows read)
- [ ] transition still running: none. Done and read: A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R
- [x] transition N agent_aa5375d8 reported (6 fixed, rows read); its split-diagonal-zipper gets its first capture at about 1.11 s, after the pass, so frame 1 reads as settled (left as is)
- [x] transition M agent_d8a71eca reported (5 fixed, rows read; two asset swaps off abstract-06.jpg)
- [ ] transition J agent_da7a9caa: (staircase-bars-diagonal, tile-rotate-3d-cascade, curtain-triple-band-wipe, split-vertical-zipper-fast, aperture-octagon-iris)
- [ ] transition still running, rows 301-500 (launched 08:25 UTC): O agent_7df1034b (DONE, 5 fixed and read)
- [x] all wave 3 reports in; fixed rows read by me; wave 3 committed 1830f13d (622 files: the 97 pattern folders and their reports). J's curtain-triple-band-wipe had a real bug: a CSS translate stacked on GSAP xPercent (the trap the brief already lists)
- [x] re-gate pass done for the 7 candidates (load was lower): circular-iris-offset, bar-grid-stagger-reveal, preloader-split-shutter-open, liquid-curtain-drop-wave now capture the pass mid-flight. Left as they are: paper-page-slide-peel, hex-iris-expand-center, page-iris-aperture-shut (their first capture itself costs 620-645 ms against 80-140 ms for other pages, so the pass is always over by frame 1; their stills show before and after), and J's two short passes (curtain-triple-band-wipe 0.64 s, split-vertical-zipper-fast 0.87 s)

## Wave 4: ui + image (reviewers launched 07:50 UTC)
- [x] ui rows 1-100 (agent_ef978ec2): 99 right, 1 weak (alert-pulse)
- [x] ui rows 101-200 (agent_c5baee52): 99 right, 1 weak (loader-progress-steps)
- [x] ui rows 201-300 (agent_3da74565, 10.4M tokens): 98 right, 2 flagged (overlay-spotlight-tour-ring broken: ring rests 40px above its target; feedback-pulse-live-badge weak)
- [x] ui rows 301-400 (agent_dacc1351): 96 right, 4 flagged (button-like-heart-confetti broken: no confetti; toggle-eye-password-reveal broken; skeleton-shimmer-card weak; pagination-load-more-morph weak)
- [x] ui rows 401-500 (agent_d91748dd): 99 right, 1 weak (card-spotlight-border-glow)
- [x] image rows 1-100 (agent_352af7b2): 96 right, 4 flagged (velocity-stretch broken: no pictures drawn; diamond-grid-reveal broken; mirror-reflect weak; hover-zoom-pan weak)
- [x] image rows 101-200 (agent_47123cab, 22.1M tokens, 90 minutes): its own rows gave 1 weak (perspective-corridor-frames); it then went on to re-review rows 209-484 and added 3 weak (analog-film-frame-jitter, clip-polygon-diagonal-wipe, blend-screen-light-leak). Sheet timestamps confirm rows 101-200 were all covered
- [x] 36 defects in all (10 broken, 26 weak) in wave4-defects.md; all ten reviewers in; 964 of 1,000 rows looked right; fixer for the last four: image F agent_05dbf885
- [x] image rows 201-300 (agent_202e13df): 96 right, 2 flagged (kaleidoscope-hex-mirror broken, blur-motion-streak weak)
- [x] image rows 301-400 (agent_e550ffe3): 97 right, 3 flagged (canvas-halftone-raster-scroll broken, grid-3d-cube-facets broken, reveal-blur-scale-settle weak)
- [x] image rows 401-500 (agent_f03a04f3): 86 right, 14 flagged (3d-accordion-fold-panorama broken, frame-matte-gallery-zoom broken, 12 weak: loops and hovers that look identical in stills)
- [x] the first 32 defects fixed by nine fixers, all read (ui A, B, C; image A, B, C, D, E)
- [x] fixer for the two newest: ui C agent_b9679c76 (overlay-spotlight-tour-ring, feedback-pulse-live-badge)
- [x] reported and rows read: ui A agent_8b31d3f8 (5 fixed; one real bug: loader-progress-steps' segments were both track and fill, so a filled step looked empty); ui B agent_d836ff76 (2 fixed); ui C agent_b9679c76 (2 fixed; overlay-spotlight-tour-ring's card was placed from mid-glide values); image A agent_c5688875 (4 fixed; velocity-stretch drew black: a hand-made THREE.Texture never marked needsUpdate and a renderer without alpha); image B agent_d0189809 (5 fixed; asset swap kaleidoscope-hex-mirror abstract-01 -> depth-color; grid-3d-cube-facets: edge-on right facets under CSS perspective); image C agent_fbb0430e (5 fixed); image E agent_2c686ff2 (4 fixed: ken-burns slideshow now shows a crossfade, viewfinder focus-lock dims everything outside the focus region). My follow-up on button-like-heart-confetti (22 dots that keep their size)
- [ ] still running: image F agent_05dbf885 (4 patterns). When it reports and its rows are read: commit wave 4's 36 folders + reports
- [x] fixers launched for those 30: ui A agent_8b31d3f8 (alert-pulse, loader-progress-steps, card-spotlight-border-glow, skeleton-shimmer-card, pagination-load-more-morph); ui B agent_d836ff76 (button-like-heart-confetti, toggle-eye-password-reveal); image A agent_c5688875 (velocity-stretch, diamond-grid-reveal, mirror-reflect, hover-zoom-pan); image B agent_d0189809 (kaleidoscope-hex-mirror, blur-motion-streak, canvas-halftone-raster-scroll, grid-3d-cube-facets, reveal-blur-scale-settle); image C agent_fbb0430e (3d-accordion-fold-panorama, frame-matte-gallery-zoom, 3d-floating-monolith-drift, filter-chromatic-bloom-glow, canvas-stipple-dot-density); image D agent_f972e3ca (canvas-scanline-bloom-crt, canvas-pixel-melt-drip, canvas-duotone-halftone-dots, webgl-curtain-cloth-wave, webgl-depth-tilt-parallax); image E agent_2c686ff2 (slideshow-ken-burns-pan-zoom, slideshow-circular-wipe-clock, frame-viewfinder-focus-lock, frame-ambient-color-halo)
- [ ] fixers for whatever the last two reviewers flag; all reports in; rows read; commit wave 4

## Close
- [x] wave 4 committed 2c854369 (285 files); the last fixer (image F) was killed by the 5-hour usage limit at about 09:25 UTC with three patterns finished and one edited but ungated; I gated and read all four at 13:45 UTC
- [x] strict build: 4,800 patterns, 4,800 verified; health clean; index, TODO.md, catalog.json and a pattern page answer 200 on 4174
- [x] README status line final; brief and category notes corrected; committed with the generated files as d20559cd; working tree clean; nothing pushed
- [x] memory updated with the outcome
- [x] final report to the user given
