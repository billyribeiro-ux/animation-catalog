# Wave 1 of the 5,000 round: 40 rows, 5 a category, 16 files

Dispatched from my own candidates (ideas/), 2026-12-21 02:30 UTC, after the repeat sieve and the lead's reading of every neighbour at 0.25 or above. Idea writers (namer/) still queued for waves 2 to 5: text, image, canvas, pointer, scroll, ui; the gl and transition writers were stopped (resumable) to free the service queue.

- assign/r1-c1.txt: canvas.walking-droplet-pilot-wave canvas.faraday-waves-vibrating-disc canvas.hele-shaw-viscous-fingers 
- assign/r1-c2.txt: canvas.photocalligram-words-shade canvas.rayleigh-taylor-mushroom-fingers 
- assign/r1-g1.txt: gl.liquid-glass-dock-refraction gl.halation-film-look-grade gl.voice-assistant-orb-states 
- assign/r1-g2.txt: gl.sprite-stack-slices-rotate gl.parallax-occlusion-brick-relief 
- assign/r1-i1.txt: image.hologram-plate-laser-reveal image.focus-peaking-edges-highlight image.star-filter-diffraction-spikes 
- assign/r1-i2.txt: image.emulsion-lift-polaroid-transfer image.color-grade-lift-gamma-gain-wheels 
- assign/r1-p1.txt: pointer.hover-corner-shape-morph-row pointer.drag-corner-pull-stretch pointer.drag-unroll-poster 
- assign/r1-p2.txt: pointer.hover-subject-pop-out-frame pointer.drag-track-pump-tyre-inflate 
- assign/r1-s1.txt: scroll.stuck-price-chip-scroll-state scroll.corner-shape-morph-on-cover scroll.rows-snap-to-reading-rule 
- assign/r1-s2.txt: scroll.car-wash-tunnel-stages scroll.jet-bridge-telescope-dock 
- assign/r1-t1.txt: text.reading-order-flip-two-poems text.braille-pin-display-line-refresh text.photo-lettering-project-expose 
- assign/r1-t2.txt: text.justification-rivers-flood-fill text.emphasis-marks-stamp-phrase 
- assign/r1-u1.txt: ui.liquid-glass-tab-bar-refraction ui.move-before-live-card-handoff ui.chat-answer-stream-token-fade 
- assign/r1-u2.txt: ui.input-spellcheck-squiggles-draw ui.media-rvfc-frame-synced-overlay 
- assign/r1-x1.txt: transition.vt-headline-words-scatter-to-cards transition.drag-page-card-aside transition.letters-open-into-gallery 
- assign/r1-x2.txt: transition.silhouette-figure-wipe transition.letter-expands-to-page 

## Dispatch (02:28:57 UTC)
First group of five authors: r1-s1, r1-g1, r1-t1, r1-i1, r1-x1. Second group (r1-c1, r1-u1, r1-p1) follows about five minutes later; the eight files of two rows follow as places free (at most seven authors and small agents at a time).
Second group at 02:34:22 UTC: r1-c1, r1-u1, r1-p1. Eight authors running; the files of two rows wait for completions.
02:49 UTC: all eight authors quiet since 02:33-02:34 behind the service's rate limit (249 rejections since 02:30); no wave 1 folder on disk yet. Nothing added to the queue.
03:04 UTC: service trickling (a completion or two every five minutes for thirteen agents); the five remaining idea writers stopped (resumable) so the eight authors hold the queue.

## r1-s1 (author reported 03:32 UTC; 2.3M; one fix round on the price chip and the reading rule)
- Author's report: stuck-price-chip ✓ (scroll-state query, stuck: top), corner-shape-morph-on-cover ✓ (as written), rows-snap-to-reading-rule ✓ (rows bow, snap, light, release). Tooling notes: the sheet's wait prints no per-pattern status; the change share under-reads type on dark; this Chrome matches `scroll-state(stuck: top)` and bare `stuck` but not `stuck: true`.
- Lead's read (03:34 UTC; gate ok on all three, no pairs in scroll; msclock is in the work folder's tools, path corrected for the next file):
  - Stuck price chip (scroll.stuck-price-chip-scroll-state) — PASS. Frame 0: headline, lede, first plate with a plain caption; frame 1: the rust pill FURROW 70 × 70 CM $165 stuck at the foot of the column over the second plate; frame 2: third plate with a plain caption again (released). Three stills, each its own picture.
  - Corner-shape cards (scroll.corner-shape-morph-on-cover) — FAIL. Frame 0: the first card rises over the lede and hides the end of its second line and the start of its third; frame 2: the leaving card's scoop cuts its own caption tab and hides its number. Frame 1 (the round middle card) is right. First fixer.
  - Rows snap to the reading rule (scroll.rows-snap-to-reading-rule) — FAIL. Frames 1 and 2 show one line of about 40 px type on an otherwise empty dark page (29% and 20% painted; the stops differ by 0.40%), and in frame 2 the chip reads SEATED 01 / 11 while row 02 is seated; in frame 1 the meta line touches the chip. First fixer, with sizes: the seated row at display size, ghost rows above and below.

## r1-u1 (author's report about 03:35 UTC: all three ✓, one fix round on the board)
- Lead's read (03:44 UTC; gate ok ×3, fresh; no pairs in ui; msclock clean):
  - Liquid-glass tab bar (ui.liquid-glass-tab-bar-refraction) — FAIL. The bending and magnifying read (stripes bent under the glass at 46%, mosaic at 90%), but the capsule's right end is cut square by a light edge in all three frames, and the inactive labels are lost against the feed (Search and Profile in frame 0, Home in frame 2). First fixer.
  - moveBefore board (ui.move-before-live-card-handoff) — PASS. Stopwatch 00:12 → 00:13 → 00:14 and the bar 40 → 44 → 47% across the flight; counts 3/2 → 2/3; the card in its column, over the gutter, seated in Done. First reader (review5/r1-u1-move.txt).
  - Chat answer stream (ui.chat-answer-stream-token-fade) — FAIL. The stills at 1 s and 2 s are one picture (0.23% apart: one line of 16 px type, then two); the panel is half empty in the first still. First fixer, with sizes.

## r1-i1 (author's report about 03:36 UTC: all three ✓, one fix round)
- Lead's read (03:44 UTC; gate ok ×3, fresh; msclock clean; pair sheet rule/pairs5-image-1.jpg: star filter | image.portrait-lighting-patterns-cycle at 0.16, ruled below):
  - Hologram plate (image.hologram-plate-laser-reveal) — PASS. Blank plate with the beam at its left edge (SCAN 000%), the wireframe standing where the beam has passed (061%, YAW 034°), the whole scene (100%, RECORDED).
  - Focus peaking (image.focus-peaking-edges-highlight) — PASS. Red on the crystal and crown, then the whole dial sharp with its rim still soft, then the engraved caseback; the chips agree in every frame.
  - Star filter (image.star-filter-diffraction-spikes) — PASS. Bare bulbs, half-length spikes, long spikes crossing with bloom; the copy stays clear.
  - First reader for the three.

## r1-c1 (author's report about 03:36 UTC: all three ✓, one fix round on two)
- Lead's read (03:44 UTC; gate ok ×3, fresh; no pairs in canvas; msclock clean):
  - Walking droplet (canvas.walking-droplet-pilot-wave) — FAIL. The dashed guide ring sits away from the droplet and its path in the last still; the action is small and faint (1 px rings, a 25 px droplet) in an empty bath; the path is a pentagon, not a woven orbit. Fixer, with sizes.
  - Faraday disc (canvas.faraday-waves-vibrating-disc) — FAIL (weak). Stripes and hexagons are soft grey blurs, no crest catching light, no amber; the copy panel covers the left third of the dish. Fixer.
  - Hele-Shaw (canvas.hele-shaw-viscous-fingers) — FAIL. Thin strands packed in a 100 px band, starting in mid-plate and tangled: not a branching tree from the inlet. Fixer with the picture specified; if it fails again the row is replaced.
- Launches 03:44: readers for i1 and the moveBefore row; fixers for the tab bar and the chat stream. The three canvas fixers and the next authors follow five minutes later (staggered after the morning's lockout).

## r1-g1 (author's report about 03:44 UTC: all three ✓, one fix round on two)
- Lead's read (03:51 UTC; gate ok ×3, fresh; no pairs in gl; msclock run on the whole catalog: no wave-1 row feeds a raw millisecond clock to a constant in seconds):
  - Liquid-glass dock (gl.liquid-glass-dock-refraction) — FAIL, and the twin of ui.liquid-glass-tab-bar-refraction (same scene, a glass capsule over a colour field; same action, the glass refracting what is behind it). The tab bar is the better one (a real control, scroll-driven, stripes visibly bending in the still); the dock is 450 × 100 px with 12 px icons on a field too soft to show refraction. Held: no reader, no fixer. It is dropped when the tab bar passes both reads, and the row is replaced.
  - Halation grade (gl.halation-film-look-grade) — PASS with a note: the first two stills are close (0.53% apart: red halos round the lamps and windows are the difference), the third is plainly another picture. The reader judges.
  - Voice orb (gl.voice-assistant-orb-states) — PASS. Breathing orb, rings, vortex; chip and waveform follow in every frame.
  - First reader for the two (review5/r1-g1-two.txt).

## r1-x1 (author's report about 03:45 UTC: all three ✓, one fix round each)
- Lead's read (03:51 UTC; gate ok ×3, fresh; no pairs in transition; msclock clean):
  - VT headline words to cards (transition.vt-headline-words-scatter-to-cards) — PASS. Hero whole; words and slices mid-flight under a clean title; settled four-card index. Note: a small stray mark at the top-left corner of the first picture (frames 0 and 2).
  - Drag page card aside (transition.drag-page-card-aside) — FAIL on copy: a stray italic "page" overlaps the hint's DRAG RIGHT in all three frames, and the sheet counter's number is too light to read. The motion reads: rest, a third aside with the slate page beneath, the limit with the meter. Tune of mine.
  - Letters open into gallery (transition.letters-open-into-gallery) — PASS. CHROMA lettered in six photographs, the letters swollen and flying, the settled 3 × 2 gallery with captions.
  - First reader for the other two (review5/r1-x1-two.txt).

## r1-t1 (author's report about 03:45 UTC: all three ✓, one fix round on two)
- Lead's read (03:51 UTC; gate ok ×3, fresh; no pairs in text; msclock clean):
  - Reading-order flip (text.reading-order-flip-two-poems) — PASS. Column numerals, words mid-glide, row numerals.
  - Braille display (text.braille-pin-display-line-refresh) — IN DOUBT: the stills differ only by the lit cell and a few 12 px pins (0.5 to 0.7%); whether the cells decode to the printed sentence and whether line 2 is really replacing line 1 is checked on a zoom before any reader sees it.
  - Photo-lettering (text.photo-lettering-project-expose) — PASS. Disk at P with blank paper; the amber beam folding onto the paper with PHOTO exposed and O white-hot; PHOTOSET on the cut proof.
  - First reader for the other two (review5/r1-t1-two.txt).
- Launches 03:51: fixers for the three canvas rows; readers for g1-two, x1-two, t1-two.

- Reader verdicts (03:53 to 03:59 UTC): moveBefore row ✓ (1 of 1) → good. i1 ✓ ✓ ✓ (3 of 3) → good. s1 reader: price chip ✓, corner-shape ✗ (paragraph hidden, frame 0), rows-snap ✗ (chip stale, frame 2), both as I read them; fixers were out. t1-two ✓ ✓ → good. x1-two ✓ ✓ → good.

## Corner-shape after its fixer, the braille zoom (03:59 UTC)
- Corner-shape (scroll.corner-shape-morph-on-cover): both named defects are gone (lede whole in frame 0; caption tabs centred and whole in frames 1 and 2). But the plates now run in a narrow left column (40vw) and the right half of the frame is empty in frames 1 and 2. Tune of mine: on wide frames the lede stands beside the headline in a grid, the plates centred again at min(52vw, 660px). Re-gate, my read, then the second reader.
- Braille zoom (zoom/braille-0.jpg, braille-2.jpg): the cells decode (line 2 reads l, i, g, h, t, space, n) and the second line is truly replacing the first. The stills still read alike at a glance (12 px pins, no visible mid-drop). Fixer with sizes.

## r1-p1 (author's report about 03:53 UTC: all three ✓, three gate runs)
- Lead's read (03:59 UTC; gate ok ×3, fresh; no pairs in pointer; msclock clean):
  - Hover corner-shape row (pointer.hover-corner-shape-morph-row) — PASS. Pointer on the first card: it squircles and its neighbour scoops; in the gap: both facing sides scoop (a ticket notch); on the last card: it squircles and 03 scoops. The two narrow cards show a number only (the author hides their titles on purpose: .frame-02 .cap, .frame-03 .cap). The reader judges.
  - Corner pull (pointer.drag-corner-pull-stretch) — PASS. Round card with a GRAB tab; the top-right corner drawn into a scoop at 62 px; a quarter of the card carved away at 180 px, the far corners square, the dashed measure following.
  - Unroll poster (pointer.drag-unroll-poster) — FAIL. The dowel runs through the headline's descenders in all three frames; a faint translucent box shows round the roll. Fixer.
  - First reader for the other two (review5/r1-p1-two.txt).

## Drag page aside (transition.drag-page-card-aside): tune of mine (03:59 UTC)
- The stray italic word is the meter's "⅓ page" label, drawn above the track onto the wrapped hint. Meter widened to 600 px and raised to 28 px from the foot, the label moved under the track; the sheet number was ivory on white, now #2b3140. Re-gate, my read, then the first reader.
budget 04:03 UTC: week 934.6M of about 1,330M; since 00:48: agents 36.3M, main 18.5M over 63 requests

- g1-two reader ✓ ✓ → good (halation, orb), 04:05 UTC. Tab bar fixer: both defects fixed (a clip wrapper with clip-path round 999px round the lens; dark glass pills under the inactive items). My read 04:06: PASS (both ends round, every label legible in frames 0 to 2, stripes bending at 46%) → first reader (review5/r1-u1-tab.txt).
- Drag page after the second tune (idle state colour #7d7768): my read 04:06: PASS → first reader (review5/r1-x1-drag.txt).
- s2 author finished at 04:05 on its own (the stall was the queue, as usual): both rows ✓ by its read.

## r1-s2 (author's report 04:05 UTC: both rows ✓, one fix round)
- Lead's read (04:06 UTC; gate ok ×2, fresh; msclock clean; pair sheet rule/pairs5-scroll-1.jpg: car wash | scroll.parking-spiral-descent at 0.15, ruled below):
  - Car wash tunnel stages (scroll.car-wash-tunnel-stages) — PASS. Car entering under the pre-rinse arch (STAGE 01 / 06), centred under the mitter curtains with lather on the roof (02), at the tunnel mouth in the dryer jets (06); the strip and its lamps agree in every frame. Note: the legend's last label ends about 2 px from the right edge.
  - Jet bridge telescope dock (scroll.jet-bridge-telescope-dock) — PASS. Stowed low at the rotunda (000%, 2.1 m, red lamp), half telescoped and rising (050%, 3.0 m), sealed on Door 1L with the bellows squashed and the lamp green (100%, 4.0 m).
  - First reader for both (assign/r1-s2.txt).
- Pair ruling (04:10 UTC): car wash and scroll.parking-spiral-descent share only a car — a side-view tunnel on a light page against a top-down spiral on a dark page; not a repeat. Star filter and image.portrait-lighting-patterns-cycle likewise (03:44): different composition and action.

## Queue episode (04:05 to about 04:30 UTC, 2026-12-21)
- Cause: 22 launches in sixteen minutes between 03:51 and 04:07, all mine (fixers, readers, idea writers and authors together). Completions fell from 20 to 46 a minute to 2 to 4; retries 4 to 8 a minute; stall notices for the Hele-Shaw fixer (quiet since 03:57), the image idea writer (since 04:01) and the c2 author (since 04:03).
- Response: nothing added. The idea writers for image and gl are stopped and resumable with their context (agent_e5f8748e-1490-44aa-9b0d-d85864c7f57c writes namer/image.txt; agent_7c7a333e-f4cc-49e1-9d0f-ce8e17524c26 writes namer/gl.txt); neither had written a file. The text idea writer keeps running (agent_2a9a0c10-4754-471e-ba51-6478739aecdb, writes namer/text.txt); it was not stopped. From here: at most five launches in ten minutes, every kind counted.
- In the queue at 04:28: authors g2, c2, x2, t2, i2, p2, u2; fixers rows-snap, chat stream, droplet, Faraday, Hele-Shaw, unroll poster, braille; readers p1-two, corner-shape (second), tab bar, drag page, s2.
- Reader verdicts (04:46 UTC): corner-shape, second reader ✓ (headline about 10% of the frame height, round card about 60%, notched exit; three well-painted frames) → good. Drag page, first reader ✗: the largest type on the page is the sheet's own title (about 32 px, under 5% of the frame height; the floor is 8%), a point my read missed. Fix round: the sheet widened to about 620 px with its title at about 58 px, the limit of the drag kept inside the frame.
- p1-two reader ✓ ✓ → good (hover corner-shape row, corner pull), 04:49 UTC. Drag page: the fix is mine (title 60 px on two lines, lede 16 px, picture 150 px; sheet and drag unchanged); re-gate and my read follow.
- Drag page after my type fix (04:50 UTC; gate ✓): my read PASS (title 60 px on two lines on both sheets, about 8% of the frame height; lede 16 px; picture 150 px; all else unchanged) → second reader (review5/r1-x1-drag.txt). One launch; the queue gave 2 to 16 completions a minute in the last ten.

## r1-c2 (author's report 04:53 UTC: both rows ✓, one fix round on the photocalligram)
- Lead's read (04:56 UTC; gate ok ×2, fresh; no pairs in canvas; msclock clean):
  - Photocalligram (canvas.photocalligram-words-shade) — FAIL. Frame 0 is right (scattered words on the ruled plate). Frame 1: the face region is a garbled pile, words in flight crossing the settled ones, nothing reads as a face set in words. Frame 2: a uniform block of small italic words with no feature of the face (words touching: "haircurl", "earlobe"). Fixer with sizes; if it fails again the row is replaced.
  - Rayleigh–Taylor (canvas.rayleigh-taylor-mushroom-fingers) — PASS. Flat interface (FINGERS 00), four mushroom-capped fingers with teal spikes rising (04), late mixing with rolled caps, droplets and second-generation fingers (12); a bold flat picture filling the frame; readouts agree.
  - First reader for Rayleigh–Taylor (review5/r1-c2-rt.txt).
- s2 reader ✓ ✓ → good (car wash, jet bridge).
- Unroll poster fixer (headline raised 30 px: glyph bottoms at about y = 105, dowel at 138; roll finishes clipped to the roll's silhouette) and braille fixer (1100 px slab, 15 px pins, a visible mid-drop band of four cells) have reported; their frames read next.
- My read of the two fixed rows (04:57 UTC):
  - Unroll poster (pointer.drag-unroll-poster) after its fixer — PASS. Headline at the top with clear air above the dowel in all three frames; the roll's ends round with nothing showing round the roll; 000 / 052 / 100% with the spent roller as a hem. First reader (review5/r1-p1-unroll.txt).
  - Braille display (text.braille-pin-display-line-refresh) after its fixer — PASS. 1100 px slab, 15 px pins; first still: six cells raised and the seventh lit; second: the line raised with its last cells still half raised; third: three cells of line 2, a dim band of mid-drop cells, line 1 still standing, the underline under "never". First reader (review5/r1-t1-braille.txt).
- Hele-Shaw (canvas.hele-shaw-viscous-fingers) after its fixer (05:00 UTC; the fixer itself sat 35 minutes in the queue and finished on its own): my read PASS with notes. Bud from the inlet (FINGERS 01), a six-finger young tree with true Y forks (06), a tree of fifteen tips with its widest finger on the far plate (15); bold cream on scarlet, three pictures; readouts agree. Notes for the reader: the fat corridor now runs in over the bolted rim at the left edge and hides the inlet port, and the fingers are angular, twig-like. First reader when the launch window allows (review5/r1-c1-hs.txt); the queue gave 4 to 8 completions a minute at 04:57 to 04:59, right after five launches.
- Tab bar, first reader ✓ (05:04 UTC) → good. The twin is settled: ui.liquid-glass-tab-bar-refraction stays. gl.liquid-glass-dock-refraction is DROPPED as a repeat of it (same scene, a glass capsule over a colour field; same action): its folder and report moved to catalog-5000/dropped/, its claim removed, its id in dropped5.txt. The row is replaced by the next gl candidate.

## r1-x2 (author's report 05:03 UTC: both rows ✓, one fix round each)
- Lead's read (05:06 UTC; gate ok ×2, fresh; no pairs in transition; msclock clean):
  - Silhouette figure wipe (transition.silhouette-figure-wipe) — PASS. Ochre page with the ink cyclist at the left; the cyclist mid-frame with the blue page revealed behind him through a soft feather; the blue page whole with hairpins, hills and road. Copy clear of the figure in every frame. Note: the blue page's new button is still a ghost in the middle frame (fading in).
  - Letter expands to page (transition.letter-expands-to-page) — PASS. Studio home with WORK underlined; the giant vermilion O with its ink rim filling the frame, the old page showing through its counter; the Work page with W●rk over four cards.
  - First reader for both (assign/r1-x2.txt) when the launch window allows (five launches between 04:58 and 05:05).
- Rayleigh–Taylor, first reader ✓ (05:09 UTC) → good.
- Chat answer stream (ui.chat-answer-stream-token-fade) after its fixer (05:09 UTC; gate ✓): my read PASS. A compact panel hugging one exchange; one line landing with its last tokens half faded and the caret at their end; six lines of 30 px type filling most of the panel. Note: the panel grows upward between stills (335 → 490 → 540 px) and the page round it is plain. First reader next (review5/r1-u1-chat.txt).

## r1-t2 (author's report 05:11 UTC: both rows ✓, one fix round each)
- Lead's read (05:14 UTC; gate ok ×2, fresh; no pairs in text; msclock clean):
  - Justification rivers (text.justification-rivers-flood-fill) — PASS. Two tinted channels through the justified block (RIVERS FOUND 02, TIDE 054 PX), the flood wide with cream words inside (126 PX, FLOODED), the block ragged with the rivers closed (000 PX). Three pictures; the chip agrees in every frame.
  - Emphasis marks (text.emphasis-marks-stamp-phrase) — PASS with a note. Quote bare (00 / 35), the first twenty words dotted with the third line's dots still landing (20 / 35), every word dotted (35 / 35). Note for the reader: the middle and last stills differ only in the dots of lines three to five (0.7%).
  - First reader for both (assign/r1-t2.txt).
- Faraday disc (canvas.faraday-waves-vibrating-disc) after its fixer (05:15 UTC; gate ✓, 28% / 21% / 24% changed): my read PASS. The dish centred in the free area right of the panel with clear air between; mirror calm; crisp standing bands with silver crests and amber-lit nodes; a hexagonal lattice with amber peaks. Three strong pictures; chips agree (Γ 2.1 / 3.5 / 4.9 g). First reader (review5/r1-c1-faraday.txt) — the sixth launch in ten minutes, one over the pace, on a queue serving 24 to 34 completions a minute.
- Unroll poster, first reader ✓ (05:08 UTC) → good.
- Drag page, second reader ✓ → good. (Clock note: the times I wrote by hand between 05:04 and 05:19 run about five minutes ahead; the clock read 05:10 UTC at this entry.)

## r1-p2 (author's report 05:08 UTC: both rows ✓, one fix round each)
- Lead's read (05:10 UTC; gate ok ×2, fresh; msclock clean; pair sheet rule/pairs5-pointer-1.jpg: track pump | pointer.bourdon-pressure-relief at 0.22 — a grey garage with a pump and a tyre against a dark page with a giant brass gauge; different scene and action, not a repeat):
  - Subject pop-out (pointer.hover-subject-pop-out-frame) — PASS. Flat print with the surfer inside and its caption plate; the head and bun breaking the top border, the caption slid aside; the surfer well out with his shadow on the wall. Copy clear of him in every frame.
  - Track pump (pointer.drag-track-pump-tyre-inflate) — PASS. Pump raised and the tyre squashed on its chalk ring; half stroke, the rim lifted and a pulse in the hose; pressed home, the wheel standing with puffs at the valve and the needle over. Note: the gauge is small (about 60 px).
  - First reader for both (assign/r1-p2.txt) when the launch window allows.
- Rows snap to the rule (scroll.rows-snap-to-reading-rule) after its fixer: the seated row is display size in the upper third with ghost neighbours and the chip counts 02 (fixed), but the seated title looks soft-focused; checked on a zoom (zoom/rowsnap-2.jpg) before a reader.
- Rows snap to the rule: the zoom shows most letters crisp and the first letter (S) smeared; in frame 1 the whole title is soft. Cause as I read the code: the seated title is a 44 px ghost scaled about 1.7 times through translate3d + scale with a fractional transform-origin, each character span on its own translate3d — composited text rasterised before the scale settles — while the chip already counts the row as seated. Last fixer for this row, tightly specified (a seated row must be crisp at the stops), then my read and the second reader.
- Braille display, first reader ✓ (05:16 UTC; the reader decoded the cells itself: flat cells at line 1's spaces right of the lit cell, line 2's left of it) → good.
- Faraday, first reader ✓ → good. x2 reader: letter-expands ✓ → good; silhouette figure wipe ✗ (third still: the cyclist has fully exited, the settled page only; the brief's third still is the figure leaving at the right with the new page whole). The reader is right; my read had let it pass. Tune of mine (the ride's timing) or a fixer.

## r1-i2 (author's report 05:14 UTC: both rows ✓, one fix round each)
- Lead's read (05:17 UTC; gate ok ×2, fresh; msclock clean; pair sheet rule/pairs5-image-1.jpg: emulsion lift | image.developer-tray-rock-emerge at 0.29, ruled below):
  - Emulsion lift (image.emulsion-lift-polaroid-transfer) — FAIL on its first still: the lift reads as a thin diagonal line across the print with a small tab, not a peel (no raised flap, no wet band, no shadow). The other two stills are right: the wrinkled skin afloat between the emptied shell and the paper; the transfer settled on the paper with fine creases. Fixer, with sizes.
  - Colour grade wheels (image.color-grade-lift-gamma-gain-wheels) — PASS. Ungraded dune, three wheels centred (0°); shadows to teal with the puck swung left (TEAL 183°, GRADE 50%); highlights to amber with the sky warm and the low bands dark teal (AMBER 35°, GRADE 100%). Three pictures, every readout agreeing.
  - First reader for the colour grade (review5/r1-i2-grade.txt).
- Pair ruling (05:19 UTC): emulsion lift and image.developer-tray-rock-emerge share a tray with a print; slate water on near-black against an amber developer tray on red-brown, a peel-float-transfer against a rock-to-develop. Not a repeat.
- Chat stream, first reader ✗ (05:19 UTC): the last still is not the brief's end state (still streaming at the 2.2 s capture, the button a stop square). My fixer brief asked for five lines at 2 s; the row's brief asks for the answer complete. Second round: a tune of mine (stream timing) so the answer is complete before about 1.9 s.
- Hele-Shaw, first reader ✓ → good (05:27 UTC).
- Reader verdicts (05:28 UTC): colour grade ✓ → good; t2 ✓ ✓ → good (rivers, emphasis marks); p2 ✓ ✓ → good (pop-out, track pump).

## My two retimed rows, the droplet, and r1-g2 ($(date -u +%H:%M) UTC)
- Silhouette figure wipe (ROLL_END 1990 → 2400; gate ✓ at 1072 / 2076 ms): my read PASS. The cyclist mid-frame with the blue page behind him; at the last stop his rear wheel is still crossing the right edge and the new page's headline, lede and button are whole, the feather a step behind him. → second reader.
- Chat answer stream (THINK 900 ms, 18 ms a word, caret hold 0.05 s; gate ✓ at 1138 / 2245 ms): the first lines landing with tokens half faded; the answer complete with the arrow back and the caret gone. One blemish: the thread scrolls just enough to slice the user's question bubble under the header. Tune of mine (the panel's cap), then the second reader.
- Walking droplet after its fixer (gate ✓): a real rosette now, the guide ring threading the loops, the action large in the free area; BOUNCES 003 / 010 / 017. The trace strands are 2 px at alpha 0.14 and break into beads in the stills (the fixer's noted residual). Tune of mine (3 px, alpha floor about 0.25), then the first reader.

## r1-g2 (author's report 05:26 UTC: both rows ✓, one fix round each)
- Lead's read (gate ok ×2, fresh; no pairs in gl; msclock clean):
  - Sprite stack (gl.sprite-stack-slices-rotate) — PASS. The sliced lighthouse from above-left with its top rings fanned, level and solid with the door notch and its paper shadow, from below-right with the base rings looming; the camera chip follows (24° above · 34° left / level · front / 8° below · 27° right).
  - Brick relief (gl.parallax-occlusion-brick-relief) — FAIL (weak in a still). The three stills are one picture of a wall: between camera left and camera right the bricks shift a few pixels (5.5% / 5.0% / 7.5% changed) and only the chip text plainly changes; the spall's inner wall flips, but nothing else reads. Fixer with sizes; if it fails again the row is replaced. Note: the chalk "20" is set in a dotted pixel face.
  - First reader for the sprite stack (review5/r1-g2-sprite.txt).

## Emulsion lift after its fixer (fixer's report 05:27 UTC; my read 05:34)
- The fixer replaced the full-diagonal fold stroke (the scratch) with a true corner peel at the print's top-right: the emulsion lifted from a corner triangle, a bare wet band, the flap folded back with the picture ghosting through it, a soft cast shadow and glossy edges; the lift retimed to 0.1 to 1.75 s. Gate ✓ on its first run (frames at 1160 / 2759 / 4356 ms; changed 11.00% / 13.14% / 8.51%; painted 87%).
- Lead's read: PASS. Frame 0 a broad flap folded back over the top-right corner with its shadow, the mountains still visible lower left; frame 1 the emptied shell and the wrinkled skin afloat over the paper's edge; frame 2 the transfer settled with its creases. No scratch anywhere; three pictures; the chip agrees with each. → second reader (review5/r1-i1-peel.txt).
- Bookkeeping: scroll.stuck-price-chip-scroll-state (passed both reads earlier) marked good at 05:33 UTC; good5.txt at 29.
- Two tunes of mine, 05:35 UTC: chat panel's height cap 540 → 580 px (the last still sliced the user's bubble under the header); droplet trace 2 → 3 px, alpha floor 0.14 → 0.26, cap 0.6 → 0.72 (the strands read beaded). One gate run for both, log gate-tune-5.log.
- 05:36 UTC second reader: transition.silhouette-figure-wipe 1/1 ✓ → good (30).

## The two tuned rows after gate-tune-5 (✓ ×2, 05:36 UTC)
- Chat answer stream (panel cap 580): my read PASS. The first lines landing with tokens half faded and the stop square; the last still has the user's bubble whole under the header, the full answer, the arrow back, the caret gone. → second reader (review5/r1-u1-chat2.txt).
- Walking droplet (trace 3 px, floor 0.26): the strands now hold at full size, but they still read as rows of beads: every segment is its own round-capped stroke, so neighbouring caps overlap and double the alpha. Second line of mine: butt caps for the walk, round restored after it. One more gate (gate-tune-6), then the reader.
- 05:39 UTC second reader: image.emulsion-lift-polaroid-transfer 1/1 ✓ → good (31).
- 05:39 UTC first reader: gl.sprite-stack-slices-rotate 0/1 — frame 1 broken (level on, the cap and lantern are hairline slice edges with a red fleck floating loose above the stack); frame 2 off brief (from below the slices gap apart, sea and sky show through the lower two thirds of the tower; a stray hairline rim past the tower's left edge). A reader's fail on a row I passed stands → fixer with sizes.
- Second fixer on scroll.rows-snap-to-reading-rule (report 05:39 UTC): the seated title now renders at real type size on the ramp (font-size interpolated, no scale on a ghost raster; no transform on the character spans when the bow is flat); gate ✓ at before / 962 / 1931 ms, scroll 0% / 14% / 22%, changed 2.25% / 2.03% / 2.56%. My read pending.
- Author u2 (report 05:39 UTC): ui.input-spellcheck-squiggles-draw ✓, ui.media-rvfc-frame-synced-overlay ✓ after one fix round (the stage pinned sticky; the strip pulled inside the frame; a 120-frame clip baked in scratch). My read pending.

## Twelve frames read at 05:41 UTC
- Walking droplet after the butt caps (gate-tune-6 ✓, 05:38): my read PASS. The strands are continuous now, 3 px, older loops fading but holding; frame 0 three rings and a clean trace, frames 1 and 2 a woven rosette around the dashed guide, ORBIT LOCKED at 010 and 016. Note: the first still's action sits small at the right of the bath. → first reader (review5/r1-c1-droplet.txt).
- Reading rule after the second fixer: my read PASS. "Meridian line" and "Salt paper fold" seated at true display size (about 104 px), crisp, baseline on the rule, numbers lit, SEATED 01 and 02 / 11; the next row bows in below as a ghost, earlier rows as ghosts above; the first still is the masthead with the first row bowing toward the empty rule. → second reader (review5/r1-s1-rows2.txt).
- ui.media-rvfc-frame-synced-overlay (gate ✓ 05:36; no pairs; msclock clean): my read PASS. The runner at START; mid-stride with streaks and boards streaming (12.9 m/s, 46.8 m, t 5.00 s · frame 061); past the FINISH gantry with the tape broken (100.0 m, frame 120); the strip inside the frame in all three. → first reader when the launch pace allows.
- ui.input-spellcheck-squiggles-draw (gate ✓ 05:04; no pairs): my read FAIL (weak in the frame; a reservation of mine, fixed before a reader). The whole action is one line of 23 px text in an 860 px window: a squiggle about 90 px wide and 2 px thick, a chip about 130 px wide, in a body that is mostly blank; changed 0.74% / 0.25%. → fixer with sizes.
- Second reader on the chat stream: 1/1 ✓ → good (32).

## Two more rows read at 05:42 UTC
- gl.line-boil-hatching-toon (replacement for the dropped dock; author's gate ✓ 05:25; no pairs in gl; msclock clean): my read PASS. The mug inked in sepia hatch on cream paper in three poses (handle right at 42°, toward the camera at 0°, away at 180°), the hatch crowding the shadow side, the saucer's hatched cast shadow, the plate frame with its caption; readouts BOIL 005 / 026 / 047 and TURN following; the mug about 56% of the frame height. → first reader (review5/r1-g3.txt).
- Photocalligram after its one fix round (gate ✓ ×2; warning: stops barely differ, 1.64% / 0.51%): the two defects are gone (no pile at the half stop; the face is ten feature words with rows only over hat and coat; 068 words). But at scroll 50% and 100% the copy column has scrolled away and the left half of the frame is blank cream, the readout with it. Small cure of mine: keep the copy column in view while the plate settles.
- Idea stock: namer/text.txt is written (92 lines) by the text idea writer, which is now quiet with its file on disk; nothing yet for image, gl or transition.
- 05:44 UTC second reader: scroll.rows-snap-to-reading-rule 1/1 ✓ → good (33).
- 05:44 UTC first reader: canvas.walking-droplet-pilot-wave 1/1 ✓ → good (34).
- Photocalligram, cause found (05:45): the plate's stage is fixed to the viewport; the copy column beside it is only absolute at the top of the document, so the scroll carries it off by the half stop. Cure of mine: position fixed on .copy.

## Photocalligram after my cure (gate-tune-7 ✓ 05:45; warning: two neighbouring stops differ by 0.5%)
- My read PASS. The copy column and its readout now hold at all three stops: SETTLED 000 / 068 with an empty bar; 035 / 068 with the bar half drawn, the hat and face set and the coat still scattered; 068 / 068 with the bar full and every word in its place. The pixel change between stops is small (thin italic words on tan), but the three are plainly three states and the readout names each. → reader (review5/r1-c1-pc.txt).
- 05:49 UTC first reader: gl.line-boil-hatching-toon 1/1 ✓ → good (35).

## Wave 2 ideas, from 05:49 UTC
- Stock on disk: namer files for text (92 lines), scroll (100), ui (92), canvas (96), pointer (41); my own leftover candidates in ideas/ (scroll 27, transition 17, ui 7, gl about 9, image 2, pointer 2, canvas 1, text 2, after wave 1's and the line-boil mug's); nothing from a writer yet for image, gl or transition.
- Plan: one judge a category under VET5-PROMPT.md rules both files of its category before any author gets a row; the image idea writer is resumed by id when a slot frees (two candidates left); a transition writer can wait (seventeen left).
- Fixer on gl.parallax-occlusion-brick-relief (report 05:50 UTC): camera swing widened to about 38° each way (chip reads 39° left / front / 35° right), relief deepened on one 110 mm scale (faces 45 mm proud of the mortar floors, a fifth of the bricks standing 17 mm proud, the spall floor 45 mm down), the ray march rewritten (crossing test and bisection) after its first run measured no shift; chalk gauge solid, reading 45 and agreeing with the chip and the lede. Gate ✓ at before / 978 / 1775 ms, changed 17.29% / 22.66% / 24.08%, painted 86% to 87%. Its residual: small cream glints at joint intersections in the oblique stills. My read pending.
- Budget at 05:49 UTC: 1,000.8M of about 1,330M used this week (about 329M left to Friday 19:36 UTC). Since 04:03: agents 41.9M, main 21.5M over 79 requests (about 272k a request).
- 05:52 UTC readers: canvas.photocalligram-words-shade 1/1 ✓ → good (36); ui.media-rvfc-frame-synced-overlay 1/1 ✓ → good (37).
- Brick relief after its fixer, my read at 05:52: the wall now shifts about 40 px between the left and right stills, the joints' inner walls change side, the chip reads 39° left / front / 35° right and the gauge, chip and lede agree on 45 mm; three plainly different pictures. One reservation: the chalk "45" does not read as forty-five at full size (the 4 is an odd glyph). Looking at it enlarged before I rule.
- Cause found (zoom/brick-gauge-1.jpg): the gauge reads "55". The digit function branches on a flag below one-half but is handed 4 and 5, so both digits take the five. Cure of mine: the branch at 4.5. One gate (gate-tune-8), my read of the gauge, then the reader.
- Brick relief after the digit cure (gate-tune-8 ✓ 05:54, 17.27% / 22.64% / 24.12%; zoom/brick-gauge-2.jpg): the gauge reads 45. My read PASS: the wall shifts about 40 px between the left and right stills with the joints' inner walls changing side; chip, gauge and lede agree on 45 mm; the copy on its parchment sheet; three plainly different pictures. Small cream glints remain at a few joint corners in the oblique stills (the fixer's residual; nothing near the copy, the gauge or the chip). → first reader (review5/r1-g2-brick.txt).
- Text idea writer finished 05:54 UTC: 45 ideas in namer/text.txt, each checked with briefpairs (13 repeats cut and replaced while drafting); 6.7M tokens. Its five best: pageswap-title-handoff, hand-to-type-resolve, interlinear-gloss-leading-open, wire-bender-glyph-path, print-preview-relayout.
- Fixer on ui.input-spellcheck-squiggles-draw (report 05:57 UTC): compose type 26 → 42 px so the sentence wraps to two lines; squiggle stroke 5 px with 8 px waves; chips 40 px tall at 18 px; a drawn caret 4 px by a full line; counter 16 px; chips steered past words they would cover. Gate ✓ at before / 1205 / 2425 ms, changed 1.05% / 0.71% (warning: stops barely differ). My read pending.
- Fixer on gl.sprite-stack-slices-rotate (report 05:57 UTC): slices 40 → 240 so the pitch (about 2.3 px) sits under the disc thickness at every angle; the top rebuilt as solid drums (navy gallery, amber lantern, red dome); a lathed solid core inside the discs for the grazing band. Gate ✓ at before / 881 / 1683 ms, changed 32.44% / 24.18% / 49.40%, painted 56% / 73% / 81%. Residual: faint disc-edge lines over the solid body at eye level. My read pending.
- Spell-check squiggles after its fixer (gate ✓ 05:56): my read PASS. Empty field with its 42 px placeholder; one line with "invooce" flagged, its 5 px squiggle drawn and its 40 px chip open, the caret a full line tall; the two-line message with two flags and two chips, 9 words · 2 underlined. → first reader (review5/r1-u2-squig.txt).
- Sprite stack after its fixer (gate ✓ 05:56): the tower is one solid body in all three views and its top reads as dome, lantern and gallery. Two defects of my own read, fixed before the reader: the dome is cut flat by the top edge in the first still; thin lines leave the gallery band and cross the tower at eye level in the other two. → fixer with sizes (second fix round on this row).
- 06:01 UTC first reader: gl.parallax-occlusion-brick-relief 1/1 ✓ → good (38). Wave 1 at 38 of 40; open: spell-check squiggles, sprite stack.
- 06:01 UTC first reader: ui.input-spellcheck-squiggles-draw 0/1 — frame 0 off brief: the first still asks for the field focused and empty, but it shows no caret and the plain grey border (focus only from frame 1). A reader's fail stands; small cure of mine: focus the field on load. Then my read and the second reader.

## Wave 2 ideas: text judged (report 06:05 UTC; 1.55M tokens)
- 51 ideas judged (my six leftovers and the writer's 45): 25 kept, 12 doubtful, 14 dropped (five already written this round; the rest thin or repeats of rows on disk). The judge's ranking is in vet/text.txt.
- Wave 2's five text rows, in its order: text.measure-lens-reflow, text.wire-bender-glyph-path, text.hand-to-type-resolve, text.pullquote-bridge-span, text.runaround-obstacle-reflow → assign/r2-t1.txt (first, third, fifth) and assign/r2-t2.txt (second, fourth); the rest of the ranking stays in vet/text.txt for waves 3 to 5.
- Spell-check squiggles, reader 0/1 at 06:01: the first still shows the field unfocused. Cure of mine: the field takes focus on load.
- Spell-check squiggles after the focus cure (gate-tune-9 ✓ 06:04, 0.60% / 0.71% / 1.11%): my read PASS. The first still now has the vermilion focus border and the caret before the placeholder; the other two unchanged. → second reader (review5/r1-u2-squig2.txt).
- Wave 2 text files made at 06:04 UTC: assign/r2-t1.txt (text.measure-lens-reflow, text.hand-to-type-resolve, text.runaround-obstacle-reflow) and assign/r2-t2.txt (text.wire-bender-glyph-path, text.pullquote-bridge-span); the five added to backlog.json as wave 70 rows.
- 06:11 UTC second reader: ui.input-spellcheck-squiggles-draw 1/1 ✓ → good (39). Wave 1 at 39 of 40; only the sprite stack is open (second fixer out since 05:58).
- 06:11:55 author: text r2-t1 (3 rows) and second reader for the squiggle row launched 06:06.

## Wave 2 ideas: ui judged (report 06:12 UTC; 1.3M tokens)
- 56 ideas judged (my six leftovers and the writer's 50): 31 kept, 9 doubtful, 16 dropped. Ranking in vet/ui.txt.
- Wave 2's five ui rows in its order: ui.floorplan-service-shift, ui.sheet-formula-cascade, ui.timezone-pin-drag-strip, ui.dovetail-joint-build, ui.dialog-exit-choreography → assign/r2-u1.txt (first, third, fifth) and assign/r2-u2.txt (second, fourth); added to backlog.json.

## Wave 2 ideas: scroll judged (report 06:13 UTC; 1.56M tokens)
- 80 ideas judged (my 26 leftovers and the writer's 54): 55 kept, 6 doubtful, 19 dropped. Ranking in vet/scroll.txt.
- Wave 2's five scroll rows in its order: scroll.grand-piano-action-cutaway, scroll.eruption-column-pyroclastic-flow, scroll.carrier-catapult-launch-shot, scroll.spillway-radial-gates-open, scroll.lost-wax-shell-burnout-pour → assign/r2-s1.txt (first, third, fifth) and assign/r2-s2.txt (second, fourth); added to backlog.json.
- Cross-category note (the judges rule one category each): a dovetail idea is kept in both lists — ui.dovetail-joint-build (wave 2) and scroll.dovetail-drawer-interlock (kept at 32nd). One craft, one row: the scroll one stays out of waves 3 to 5. ui.roomplan-wall-drag and ui.floorplan-service-shift share a floor plan with different actions: keep them in different waves.

## Wave 2 ideas: canvas judged (report 06:24 UTC; 1.45M tokens); one stall notice
- 52 ideas judged (my one leftover and the writer's 51): 43 kept, 3 doubtful, 6 dropped (five already written this round). Ranking in vet/canvas.txt.
- Wave 2's five canvas rows in its order: canvas.vacuum-triple-point-boil-freeze, canvas.prince-rupert-drop-shatter, canvas.chain-fountain-siphon-leap, canvas.tesla-valve-dye-flow, canvas.acoustic-levitation-nodes → assign/r2-c1.txt (first, third, fifth) and assign/r2-c2.txt (second, fourth); added to backlog.json.
- Cross-category twins between the canvas and scroll keep lists (one craft, one row; keep the higher-ranked when a later wave wants one): beaver dam (scroll.beaver-dam-pond-fills / canvas.beaver-dam-pond-rise), snow rollers, slab avalanche, rowing eight, fish ladder, wheelwright's tyre shrink (scroll, kept 8th / canvas, kept 26th), butter churn, grain elevator leg; dovetail also in canvas (canvas.dovetail-pull-apart, kept 11th) beside ui.dovetail-joint-build.
- Stall notice on the text author r2-t1 at 06:22 (quiet since 06:06:47): two of its three folders were already on disk and it was served again at 06:23:34, so it was the queue; nothing done.
- gl for wave 2, chosen by me from my own eight unused candidates (no gl judge yet; the three left aside — wet-street neon reflections, CSS3D cards on a ring, depth chromatic aberration — go to the gl judge with the writer's output): gl.rolling-ball-sculpture-loop, gl.click-decal-splat-on-object, gl.skinned-spine-arm-reach → assign/r2-g1.txt; gl.stop-motion-stepped-clay, gl.parallax-barrier-multiview → assign/r2-g2.txt.
- image for wave 2: one candidate of mine left (image.view-master-reel-click-advance); the other four wait for the image idea writer.

## Wave 2 ideas: pointer judged (report 06:33 UTC; 1.7M tokens)
- 47 ideas judged (my six leftovers and the writer's 41): 30 kept, 3 doubtful, 14 dropped. Ranking in vet/pointer.txt.
- The writer's ids have three parts (category, drive, name: pointer.drag.tensile-specimen-neck). Filed under the catalog's two-part form with the drive left in the brief's first word: pointer.tensile-specimen-neck, pointer.tide-predictor-crank, pointer.cuttlefish-chromatophore-wave, pointer.eddy-pipe-brake, pointer.tensegrity-float-lift → assign/r2-p1.txt (first, third, fifth) and assign/r2-p2.txt (second, fourth); added to backlog.json; no name collisions.
- Cross-category twins (pointer and canvas keep lists): slide rule (pointer.drag.slide-rule-scales, kept 8th / canvas.slide-rule-log-scales, 41st), Cartesian diver (pointer.hover.cartesian-diver-squeeze, 19th / canvas.cartesian-diver-squeeze, 12th), dippy bird (pointer.hover.dippy-bird-cycle, 20th / canvas.drinking-bob-evaporative, 17th). One of each when a later wave wants one.
- 06:35 UTC the two pointer files were corrected in place (assign refuses to overwrite): assign/r2-p1.txt and assign/r2-p2.txt now hold two-part ids; fix-pids.mjs renamed the five in backlog.json and reports/claims.json.

# Wave 2

## Author reports
- 06:42 UTC author r2-t2 (0.87M tokens): text.wire-bender-glyph-path ✓ (gate first pass; stops differ 2.99%: thin silver wire on dark ground), text.pullquote-bridge-span ✓ (gate first pass, 6.5 to 7.1%); no fix round. My read pending.
- 06:54 UTC author r2-s2 (1.23M tokens): scroll.eruption-column-pyroclastic-flow ✓ and scroll.spillway-radial-gates-open ✓ after one round each (the flow redrawn as a continuous tongue, the umbrella as one mass; the gates' windows re-timed so the chip agrees with the drawing). My read pending.
- Stall notice on the ui author r2-u2 at 06:48 (quiet since 06:33:10, after 8 minutes of work): the queue; nothing done.

## My read of the first four wave 2 rows (07:02 UTC; gates fresh; no pairs; msclock clean)
- text.wire-bender-glyph-path — PASS. Docked head with the spool wound and the jig empty; O, P and part of E formed with the head riding the third glyph and the feed wire sweeping in from the spool (BENDING, 2.7 m, 02/04); OPEN lit on the rack with the spool run out (LIT, 4.1 m, 04/04, 04/04). The wire is thin on dark ground but the three are plainly three pictures. → reader (review5/r2-t2.txt, with the next row).
- text.pullquote-bridge-span — PASS. The quote docked in column one under its rust rule; the rule drawn past the gutter with the quote spanning at three lines and the columns re-flowed; the rule full width with its end tick and the quote at two lines. → reader (review5/r2-t2.txt).
- scroll.spillway-radial-gates-open — PASS. Three gates down with the reservoir still (0 m³/s, 0/3); gate one open along its arc with one sheet pouring (520, 1/3); three sheets into the boiling basin (1560, 3/3); every readout agrees with its label. The foam still looks a little like bubbles; noted. → reader (review5/r2-s2-spill.txt).
- scroll.eruption-column-pyroclastic-flow — FAIL by my read on two stills (fixed before a reader). Frame 0: a dark grey cone on a near-black sky, barely separated from the ground (2.32% to the next still). Frame 1: the "rising column" is one round grey puff about 110 px wide on the crater. The last still (umbrella to both edges, ash, the glowing flow to the sea) is right. → fixer with sizes.

## Wave 2 ideas: transition judged (report 07:05 UTC; 1.04M tokens)
- 21 ideas judged (all my own leftovers): 6 kept, 15 dropped (five already written this round; the rest repeats of the fold, lens and wipe families or too fine). Ranking in vet/transition.txt. Six keeps cover wave 2 and leave one: a transition idea writer is needed before wave 4.
- Wave 2's five transition rows in its order: transition.vending-coil-spiral-dispense, transition.membrane-bulge-tear-reveal, transition.preloader-tiles-become-hero, transition.cross-document-back-slide-direction, transition.page-folds-to-bookmark → assign/r2-x1.txt (first, third, fifth) and assign/r2-x2.txt (second, fourth); added to backlog.json.
- Cross-category note: transition.text-reflow-sentence-to-headline (kept 6th, held for wave 3) is close to text.word-promote-vt-flight (kept 12th in text): one of the two only.
- 07:17 UTC reader: scroll.spillway-radial-gates-open 1/1 ✓ → good (the first wave 2 row; 40 in all).
- 07:18 UTC reader: text.wire-bender-glyph-path and text.pullquote-bridge-span 2/2 ✓ → good (42).

## Author reports, wave 2
- 07:14 UTC author r2-t1 (3.57M tokens, 67 minutes): text.measure-lens-reflow ✓ after a fix round (the re-set island overlaid the wall; wall words now yield under the glass; painted 66 / 70 / 68%); text.hand-to-type-resolve ✓ first pass (1.27% between stops: thin ink on cream); text.runaround-obstacle-reflow ✓ after two polish passes (floats missing in the columns; the "nearly empty frame" warning cured with a footer band and a larger resting plate; painted 19 / 28 / 17%). My read pending.
- 07:16 UTC author r2-s1 (2.4M tokens): scroll.grand-piano-action-cutaway ✓, scroll.carrier-catapult-launch-shot ✓, scroll.lost-wax-shell-burnout-pour ✓, each after one fix round. My read pending.

## My read of four more wave 2 rows (07:22 UTC)
- text.measure-lens-reflow — PASS. The brass cap resting closed on the wall (covered 0 words); the lens open mid-wall holding its 13-em island while the wall words yield under the glass (37 words); the lens parked at the right with another run of the paragraph re-set. → reader (review5/r2-t1a.txt).
- text.hand-to-type-resolve — PASS. The card fully inked (0 / 5); three lines set in Lora above two still handwritten (3 / 5); the whole card set with the type-works docket stamped (5 / 5). → reader (review5/r2-t1a.txt).
- text.runaround-obstacle-reflow — the middle still is right (plate inflated, headline split around it, lines bent along the arc); the first and last stills are near twins (0.99% apart: the flat spread before and after, the plate replaced by its dashed contour) and the right column's first lines look as if they touch the plate's edge. A crop (zoom/runaround-1.jpg) before I rule.
- scroll.grand-piano-action-cutaway — FAIL by my read (weak). The action is a hairline band squeezed along the bottom edge with its key fronts cut by the frame, the upper right of the frame empty (painted 18%), and the caption sits on the lede's first row. → fixer with sizes.
- text.runaround-obstacle-reflow, hand-to-type and measure-lens read at 07:21; the crop of the wrap edge was asked for before it existed; read at 07:25.
- scroll.carrier-catapult-launch-shot — PASS. The jet hooked to the shuttle with the deflector up (0 kt, holdback set); mid-deck, nose high, steam streaming (145 kt, stroke 70 m, 21 m to bow); airborne past the bow with the deck clear (165 kt). Painted 90%. → reader (review5/r2-s1a.txt).
- scroll.lost-wax-shell-burnout-pour — PASS. The wax figure above the slurry vat (step 1 of 4, investing); the kiln with the wax running from the cup in two streams (burn-out); the dull-red casting among its shell shards (broke out). The pour falls between the two last stops, so it is not in a still; three plainly different pictures. → reader (review5/r2-s1a.txt).
- 07:25 UTC author r2-c2 (1.88M tokens): canvas.prince-rupert-drop-shatter ✓ after one round (the drop never left the frame after the burst; glass lightened to glossy steel); canvas.tesla-valve-dye-flow ✓ after one round (a duplicate identifier crashed the script; the dye tank moved out of the copy block). My read pending.
- text.runaround-obstacle-reflow — PASS with a note (crop zoom/runaround-1.jpg: the right column's lines begin just outside the rim and follow the arc; nothing under the plate). Note: the first and last stills are both a flat spread, 0.99% apart (the plate becomes its dashed contour; the footer line changes). → reader (review5/r2-mix1.txt).
- Pair ruling: canvas.tesla-valve-dye-flow beside canvas.termite-mound-airflow-cutaway (0.18) — not a repeat. The mound row is a nature cross-section breathing with the day's warmth; the valve is a bench duct whose resistance depends on direction. Only the look is shared (a looped tube with a coloured flow).
- canvas.prince-rupert-drop-shatter — PASS with a note. The drop whole under the tap ram (temper locked, taps 05); the pliers on the tail with the chartreuse crack front racing up it and the head intact (fracturing); the powder heap in the catch tray (2400 grains). The tail is a hairline and the head sits near its ground's tone; both still read. → reader (review5/r2-mix1.txt).
- canvas.tesla-valve-dye-flow — FAIL by my read (copy on the drawing). The lede's four lines run into the first loop's outline, which cuts the end of a line, in all three stills; the RESISTANCE chip touches the dye drop at the inlet. The three states themselves are right (dye entering; forward fill with stubs rising into the loops; reverse with the loops pooled and the chevrons flipped). → fixer with sizes.
- Pace slip, noted at 07:24 UTC: I misjudged the clock and launched nine agents in ten minutes (07:17 gl g2; 07:18 pointer p2, transition x2 and the image writer; 07:21 the piano fixer; 07:23 four more). Adding nothing until the flow is read again at 07:35.
- 07:25 UTC fixer on scroll.eruption-column-pyroclastic-flow (0.5M tokens): the cone filled with a moonlit basalt gradient (#4a5563 to #2b333d) against the near-black sky, a cool rim light on the seaward edge, a faint air-glow band behind the summit; the column rebuilt as a counted stack of billows widening upward (157 px vent to top at the half stop; chip COLUMN 08.7 KM). Gate ✓ first run: 2.52% / 11.08% / 12.87%, painted 80% to 83%. My read pending.
- scroll.eruption-column-pyroclastic-flow after its fixer (gate ✓ 07:18): my read PASS. The cone stands clearly lighter than the sky with its rim light on the seaward flank and the fume at the summit; the column climbs from the crater as a stack of billows, lit from below (08.7 km); the umbrella, ash and glowing flow unchanged (12.0 km). → reader (review5/r2-s2-erupt.txt) when the launch pace allows.
- 07:29 UTC author r2-u1 (3.5M tokens, 68 minutes): ui.floorplan-service-shift ✓, ui.timezone-pin-drag-strip ✓, ui.dialog-exit-choreography ✓, each after fix rounds (a view-transition group keyframe coordinate bug; a crash that froze the page and digits that never moved; chips duplicated and clipped). My read pending.

## My read of ui file u1 (07:28 UTC; gates fresh; no pairs; msclock clean)
- ui.floorplan-service-shift — PASS. Opening seating with four chips under their stations and the printer empty; four chips mid-arc (MIA, AVA, NOOR, THEO) with the lamps changed and the chit half printed; the new seating with the chit's four lines matching the plan and RESEAT COMPLETE. Tidy and plain; the chips are the action and read clearly. → reader (review5/r2-u1a.txt).
- ui.dialog-exit-choreography — PASS with a note. The dialog open with its three tags lifted and the editor's tag slots empty behind the dim; the panel half-sunk and grey with two chips back at the slots and the third still in flight; the editor restored, chips seated, toast with UNDO. Note: the toast's top edge sits tight under the TAGS label. → reader (review5/r2-u1a.txt).
- ui.timezone-pin-drag-strip — FAIL by my read (readout disagrees with the drawing). The label reads SHARED DAYLIGHT 6.0H, 4.7H, 3.4H while the band keeps the same edges (about x 245 to 1098) in all three stills and only re-tints in the last; a slightly lighter unlabelled block stands right of the band (about x 1100 to 1220, y 207 to 541); the half-way still differs from the first by the pin and the digits alone (1.60%). → fixer with sizes.
- Launches held to 07:34 UTC after the pace slip: then the volcano's reader, the reader for floor plan and dialog exit, and the timezone strip's fixer.
- 07:29 UTC second fixer on gl.sprite-stack-slices-rotate (4.1M tokens): camera pulled back and its aim raised for the above view (dome tip 35 px inside the top edge; every subject edge at least 24 px inside the frame in all three angles); slices whose projected disc is thinner than 8 px skipped near eye level, slice textures without mipmaps, slice dots removed. Gate ✓ (26.41% / 26.07% / 43.09%, painted 54% / 70% / 80%). My read pending.
- gl.sprite-stack-slices-rotate after the second fixer (gate ✓ 07:09): my read PASS. The dome whole and 35 px inside the top edge in the above view; the level view clean, the gallery band a solid navy ring with nothing leaving it; the tower solid from below with the cap and lantern reading; three plainly different views, the camera chip following. One faint seam crosses the cream band at eye level in the below view (about 1 px); nothing else. → reader (review5/r1-g2-sprite2.txt), wave 1's last row.
- Budget at 07:35 UTC: 1,062.9M of about 1,330M used this week (about 267M left to Friday 19:36 UTC). Since 05:49: main 20.7M over 81 requests (about 255k a request), agents 41.2M. Wave 2 is tracking to about 110M in all; waves 2 and 3 fit before the reset, wave 4 does not at this cost.
- Cost notes for wave 3: two-row author files ran about 0.66M a row against 1.05M for three-row files (the context grows with each row), so wave 3 uses two-row files; fixer briefs get a cap on tool calls as well as gate runs (the lighthouse's second fixer made 73 tool calls and spent 4.1M); my own turns are a third of the spend, so bookkeeping rides with the next action and stall notices get no tool call.
- 07:46 UTC readers: scroll.carrier-catapult-launch-shot and scroll.lost-wax-shell-burnout-pour 2/2 ✓; text.runaround-obstacle-reflow and canvas.prince-rupert-drop-shatter 2/2 ✓ (the reader saw the flat end state as the brief asks) → good (46; wave 2 at 7).
- 07:50 UTC reader: ui.floorplan-service-shift ✓ → good (47); ui.dialog-exit-choreography 0/1 — frame 1 off brief: the editor behind the half-sunk panel is already fully bright while the third chip is still in flight (the backdrop should dim last). A reader's fail on a row I passed stands → fixer with timings.
- 07:57 UTC reader: text.hand-to-type-resolve ✓ → good (48); text.measure-lens-reflow 0/1 — frame 0 weak: the lens rests as an opaque brass disc hiding about ten lines while the chip reads COVERED · 0 WORDS, and the floating chip crosses the paragraph's last line. Stands → fixer with sizes.
- 07:58 UTC reader: gl.sprite-stack-slices-rotate 1/1 ✓ → good (50). WAVE 1 COMPLETE: its 40 rows good on both reads (39 kept, the liquid-glass dock dropped as a twin and replaced by the line-boil mug).
- 07:58 UTC reader: scroll.eruption-column-pyroclastic-flow 0/1 — frame 1 off brief: the chip reads 08.7 of 12.0 km (about 72%) and the column is clipped by the top edge, where the brief's middle still is a young column at a quarter of its height. The fault is my fixer brief's (it asked for a tall stack); one last, tightly specified round: the summit lowered so a short column has room to read.
- 07:58 UTC author r2-p1 (1.64M tokens): pointer.tensile-specimen-neck ✓, pointer.cuttlefish-chromatophore-wave ✓ (no fix round), pointer.tensegrity-float-lift ✓ after one round (the "nearly empty frame" cured with a tonal ground and a larger sculpture). My read pending.

## My read of pointer file p1 (08:01 UTC; gates fresh; no pairs; msclock clean)
- pointer.tensile-specimen-neck — PASS. The dogbone clamped at rest with the chart at its origin; stretched with its waist necked and the trace at 443 MPa, 24%, 14.4 mm (NECKING); snapped halves apart with the trace dropped to zero, its × at break and the FRACTURED stamp (34.0%, 20.4 mm). → reader (review5/r2-p1.txt).
- pointer.cuttlefish-chromatophore-wave — PASS. Quiet mottled skin (DISPLAY QUIET, WAVES 00); a dark front of open sacs rolling mid-mantle (WAVE ROLLING, 01); two bands crossed with the first draining (WAVES CROSSING, 02). The eye's W-shaped pupil is the animal's own. → reader.
- pointer.tensegrity-float-lift — PASS. The slab low over its plinth with the three cables sagging (000 N, 018 mm, 0/3 taut); lifted with the cables dead straight (097 N, 063 mm, 3/3); afloat (240 N, 108 mm). → reader.
- 08:00 UTC image idea writer (resumed; 2.05M tokens): 46 ideas in namer/image.txt. Its own five best include a line boil and a liquid-glass dock, both of which look like twins of rows this round already has; the file goes to a judge before anything is built from it.
- Wave 1's close-out, decided 08:01: the gallery checks compare the served count with expect.json and the README's count, and wave 2's rows are already on disk beside wave 1's. So the count-dependent steps (README paragraph, expect.json, the three gallery checks, the commit on main) close waves 1 and 2 together at 4,880 and 610 a category. Wave 1's card-size checks, build strict and health (close-r1.sh cards) run now, since they concern its own forty rows.

## Author reports, wave 2 (second batch)
- 08:12 UTC author r2-x2 (1.34M tokens): transition.membrane-bulge-tear-reveal ✓ after one round (the second page's headline was sliced behind a plate); transition.cross-document-back-slide-direction ✓ first pass (a true mid-slide with both documents visible; direction read on pageswap and pagereveal; next.html carries the same contract). My read pending.
- 08:18 UTC author r2-u2 (2.63M tokens, 96 minutes): ui.sheet-formula-cascade ✓ after two rounds (row labels off by one; crashes); ui.dovetail-joint-build ✓ after one round (the join button below the 720 px fold). My read pending.
- 08:20 UTC author r2-c1 (4.88M tokens, 96 minutes): canvas.vacuum-triple-point-boil-freeze ✓, canvas.chain-fountain-siphon-leap ✓, canvas.acoustic-levitation-nodes ✓, each after crashes or a missed beat. My read pending.

## My read of transition x2 and ui u2 (08:15 UTC)
- transition.membrane-bulge-tear-reveal — PASS. The page dim under its charcoal sheet with the creases reading through; the dome bulged at the press point with its white core and crease ring; the saffron page whole with the torn sheet clinging at the top-left corner (93.6% change). → reader (review5/r2-x2.txt). A pair at 0.24 with transition.masquerade-mask-lift-off to rule from the sheet.
- transition.cross-document-back-slide-direction — PASS. Page one settled with its cobalt link; a true mid-slide with both documents visible and the picture carried; page two settled with its back link. → reader (review5/r2-x2.txt).
- ui.sheet-formula-cascade — FAIL by my read (too fine for a still). The mechanism is right (three, then five precedent outlines, arrows down the column, totals rolling) but it is drawn in hairlines and small tags, and the stills change 0.47% and 0.59% between stops; the cascade cannot be seen at a glance. → fixer with sizes.
- ui.dovetail-joint-build — PASS. The joint exploded with its chalk guides and the gauge at 0.4 mm; two tails home with the third on its guide; the seam closed with the mallet resting on it and the gauge at zero. → reader (review5/r2-u2b.txt).
- 08:12 UTC reader: the three pointer rows 3/3 ✓ → good (53; wave 2 at 12).
- Wave 1's card checks (close-r1.sh cards, ended 08:02 UTC, status 0): five rows first failed at card size (pointer.drag-corner-pull-stretch, pointer.hover-corner-shape-morph-row and text.justification-rivers-flood-fill: no visible change there; transition.silhouette-figure-wipe and transition.letter-expands-to-page: the click probe timed out) and were then listed to play at full size in the card (573 → 578 of 4,874 cards); build strict and health passed.
- Reports in: 08:20 UTC Tesla fixer (the lede narrowed to 280 px; the dye feed moved right); 08:22 UTC author r2-x1 (2.53M tokens): vending coil, preloader tiles, page to bookmark; 08:24 UTC author r2-g2 (2.64M): stop-motion clay, parallax barrier; 08:25 UTC author r2-p2 (3.1M): tide predictor, eddy pipe. My reads pending.

## My read of canvas c1, the fixed Tesla valve and one pair (08:18 UTC)
- Pair transition.membrane-bulge-tear-reveal | transition.masquerade-mask-lift-off (0.24; sheet C/rule/pairs5-transition-1.jpg) — not a repeat: a studio page seen through a taut rubber sheet that bulges under the press and tears, against a mask on a string lifted off a ball page. They share the house dunes plate and palette only.
- canvas.vacuum-triple-point-boil-freeze — FAIL by my read. The jar, pump and copy are right, but the chip reads BOILING HARD over a simmer (bubbles under 10 px, thin streaks), and the freeze is drawn as loose white asterisks floating in the jar's air instead of ice in the dish and frost ferns on the glass. → fixer with sizes.
- canvas.chain-fountain-siphon-leap — PASS. The full beaker on its stand with the tray waiting; the tipped beaker with the beads arcing over the rim into the labelled hump and down into the tray (183 g, 59/110); the empty beaker and the heaped tray (341 g, 110/110). → reader.
- canvas.acoustic-levitation-nodes — FAIL by my read. The figure is a third of the frame height with the top 45% empty; after a hover stop the chip reads 0/11 with four beads up; at the last stop eight beads lift about 60 px and the chip reads 2/11; a stray translucent band shows under the heap in both hover stills. → fixer with sizes.
- canvas.tesla-valve-dye-flow after its fixer — PASS by my read. The lede (280 px) stands clear of loop 1's outline and of the dye feed; forward the dye runs the duct with only a prick into each loop's short leg (84%, 3/3 primed); reversed all three loops fill and the band's head sits at 58% from the outlet, as the chip says. → reader.
- Report in: 08:18 UTC the volcano's last fixer (0.58M, 23 tool calls): summit at y≈325, a 73 px stack of four billows at the half stop with the chip at COLUMN 03.0 KM; gate ✓, warning "stops barely differ 1.71%". My read pending; then one reader, and the row stands or is dropped on that read.
- 08:18 UTC launched: one reader for r2-mix2 (membrane, cross-document, dovetail, Tesla valve); fixers for ui.sheet-formula-cascade, canvas.vacuum-triple-point-boil-freeze, canvas.acoustic-levitation-nodes.

## My read of the volcano's last round and transition x1 (08:20 UTC)
- scroll.eruption-column-pyroclastic-flow, last round — PASS by my read. Quiet cone with its fume and rim light; a young stack of four billows a quarter height above a glowing crater, two bombs arcing, chip 03.0 KM; the column climbing into the umbrella at the top edge with ash falling and the glowing flow running down the left flank to the sea, chip 12.0 KM. The first two stills differ by 1.71% (gate warning). → one reader; the row stands or is dropped on it.
- transition.vending-coil-spiral-dispense — PASS. The machine full height with its credit at 1.50; the B2 packet tipped over the shelf edge with its coil turned, credit at 0.00, the slot's back showing; the packet in the tray under the pushed flap with the empty slot's coil bare and the restock button. → reader.
- transition.page-folds-to-bookmark — FAIL by my read. Frame 1 is three quarters flat near-black: the old sheet already gone, the ribbon a thin pale line, the new issue a strip at the right edge. The first and last stills are good. → fixer (retime and restage the fold).
- transition.preloader-tiles-become-hero — held until I read its brief: the last still has four blank numbered tiles (05, 06, 08, 10) among the patterned ones.
- Reports in (08:20 UTC): piano fixer (1.27M tokens, 49 tool calls, two gate runs): a lit panel behind the action, painted 18 → 56%, the parts 55% of the frame by the strict ruler, 0→1 change 3.52%; measure-lens fixer (0.50M): the brass cap removed, the chip row now LENS AT REST / COVERED · 35 WORDS, gate ✓ with a warning at 4.54%; timezone fixer (1.93M, 34 tool calls): the row washes removed, the band 732/572/412 px for 6.0/4.7/3.4 H, gate ✓ 8.55/8.67/16.13%; dialog-exit fixer (1.15M, 40 tool calls): a scrim element replaces the gradient backdrop, stepMs 550 → 1100, gate ✓ 5.34/34.90/33.42%. My reads pending. The gl g1 author (11.5M tokens so far) is parked on its own last gate run.

## My read of four fixed rows (08:22 UTC)
- transition.preloader-tiles-become-hero — FAIL by my read (off brief at the last stop): four of the twelve panels (05, 06, 08, 10) are blank sand with a number badge, while the brief's settled hero has the images faded in inside every panel. → fixer.
- scroll.grand-piano-action-cutaway after its fixer — PASS by my read, one blemish: the art now fills a lit panel two thirds of the frame high, the keys are whole, the copy is clear, and the three stills read (rest; three keys down with three hammers at the ringing strings and jacks set free; five hammers checked, five dampers up). The leftmost lower hammer head pokes half out of the panel's left edge in all three stills. → my tune if the layout makes it a few lines, then a reader.
- text.measure-lens-reflow after its fixer — PASS. Clear glass in its brass rim over the wall at rest (LENS AT REST · COVERED · 35 WORDS); the lens dragged with the 13-em island re-set inside it and the chip row reading LENS 13 EM · 37 WORDS; the lens parked at the right end with the wall clipped around it. → reader.
- ui.timezone-pin-drag-strip after its fixer — FAIL by my read (weak): the readout now agrees with the drawing (732/572/412 px for 6.0/4.7/3.4 H) and the stray block is gone, but the shared-daylight band is a flat, empty rectangle covering about a third of the frame at the first stop and a fifth at the last, and the margin right of it is flat too. → fixer: fill the band with drawing, its edges unchanged.
- ui.dialog-exit-choreography after its fixer — PASS by my read, one blemish: the dim holds while the three chips fly (frame 1: kestrel, wavetable, field-audio mid-cool above their slots); the editor is restored with the tags seated and the toast up. The toast's top edge sits about 1 px under the seated chips. → my tune (move the toast clear), then a reader.
- /tmp/catalog-fix5 is a real folder under /tmp: it is the fixer prompt's own scratch, not a catalog work folder.

## My read of gl g2 and pointer p2; the image judge (08:26 UTC)
- gl.stop-motion-stepped-clay — PASS. The clay figure three quarters of the frame high in three held poses (frames 013, 036, 059) with its seam lines and long shadow under the same copy. → reader.
- gl.parallax-barrier-multiview — FAIL by my read (weak). The porcelain ring is large and fine, but between the three stills it stays in one place and only two strip seams and the gold band move (about 70 px); the lede's promise that it racks from its near face around to the far side, standing clear of the page, is not in the stills. → fixer: tilt the ring so near and far faces differ, move the shadow, show the seams.
- pointer.tide-predictor-crank — held for a closer look at the chart: the HEIGHT readout reads +1.20 m at all three stops while the pen stands at different heights, and the curve looks uniform where the lede promises spring, neap and spring again; the bench right of the chart is empty.
- pointer.eddy-pipe-brake — FAIL by my read (weak). The bench is a flat slate panel four fifths of the frame tall with two thin tubes in it; the stills change by under half a percent between stops; at the last stop the BRAKED stamp is dim and crowded against the chips. The mid still (the magnet mid-pipe with its eddy rings while the nut has already landed with its clack) is the one good picture. → fixer with sizes.
- Image judge (1.15M tokens): 52 ideas judged, 20 kept, 7 doubtful, 25 dropped (my own view-master idea among them, as a repeat of the slide-tray advance). The ranking's first five taken: halftone-dot-retarget-swap, film-canister-coil-burst, lens-element-seat-resolve, water-curtain-drop-print, morgue-drawer-envelope-fan; none is a cross-category twin. Assigned as r2-i1 (the first two), r2-i2 (the next two), r2-i3 (the last alone).

## 08:28 UTC
- Reader (r2-mix2, 0.33M tokens): 4 of 4 rows right — membrane-bulge-tear-reveal, cross-document-back-slide-direction, dovetail-joint-build, tesla-valve-dye-flow → good (56; wave 2 at 16).
- Two tunes of mine, to gate before their reader: the piano action's cutaway shifted right so the first resting hammer head sits whole inside the lit panel; the dialog exit's toast parked at the right, clear of the seated tags.
- Wave 2 standing: 16 good; 5 passed by me and waiting for a reader (chain fountain, vending coil, volcano, stop-motion clay, measure lens); 2 tuned and to gate (piano action, dialog exit); 4 with fixers (sheet formula, vacuum jar, acoustic levitation, page fold); 5 to send to fixers (timezone strip, parallax barrier, preloader tiles, eddy pipe, tide predictor pending a closer look); 3 with the gl g1 author; 5 image rows assigned.

## 08:30 UTC
- pointer.tide-predictor-crank, on the zoomed chart (zoom/tide-0..2.jpg) — FAIL by my read. The HEIGHT readout reads +1.20 m at all three stops while the pen stands on the zero line; the pen's tip never sits on the curve's last point; the curve has one uniform amplitude drawn as sharp spikes where the lede promises spring, neap and spring again; the bench right of the chart is empty. → fixer (true constituent speeds, a fine sample, the chart widened, the readout live).
- Tunes made: scroll/grand-piano-action-cutaway/main.js line 98, L = W·0.1 + 74; ui/dialog-exit-choreography/index.html .toast, left 30 px → right 30 px. Gate run next, then my read and a reader.
- Launched: the three image author files (r2-i1, r2-i2, r2-i3) and the reader for r2-mix3.

## 08:31 UTC
- Reports in: sheet-formula fixer (0.89M tokens, 33 tool calls): outlines 3 px with 10 px ticks, arrows 4 px with 14 px heads, a 16% wash held on the four recalculated cells, digits 30 px, chip 18 px; gate ✓ with a warning at 0.69% (0→1) and 4.17% (1→2). Vacuum-jar fixer (0.83M, 23 tool calls): a hard boil with a domed froth and a crowd of bubbles; the freeze as a cracked slab with nine ferns rooted on the walls and base — by its own account the ferns cover nearer half the lower jar than a quarter, somewhat tangled; gate ✓ with warnings at 2.36% and 3.70%. My reads pending.
- 08:31 UTC launched: fixer for ui.timezone-pin-drag-strip (round two: the band filled with drawing).

## 08:32 UTC
- ui.sheet-formula-cascade after its fixer — PASS by my read. Three precedent cells outlined with tags while the formula is half typed; at the last stop five outlined precedents, the arrow lane and its branches, a wash held on the four recalculated cells with large rolling digits, the chip "recalc — 4 cells dirty". → reader.
- canvas.vacuum-triple-point-boil-freeze after its fixer — FAIL by my read. The boil now reads (a domed froth with bubbles and curls), but the freeze is a tangle of thick white branches crossing the jar from wall to wall, nearer brambles than frost ferns, with asterisks still floating in the air above. → one last, tightly specified fixer round.
- Launch pace: the window holds five until 08:40 UTC (four at 08:29, one at 08:31); next four fixers go then.

## 08:33 UTC
- The two tuned rows, gated 08:31, read: dialog exit — PASS (the toast parked at the right, clear of the tags; the chips in flight under the held dim). Piano action — my tune was wrong: the resting head hangs 52 px left of the cutaway's left edge and the panel moves with it, so shifting the cutaway left the first head whole outside the panel. Second tune: the cutaway back where it was and the panel widened to run 44 px in from each frame edge. Gate run next.
- Reader id files made: r2-mix4 (measure lens, sheet formula, stop-motion clay); r2-mix5 (piano action, dialog exit).

## 08:36 UTC
- Piano action after the second tune — PASS by my read: the panel now runs 44 px in from each frame edge and the first resting hammer head sits inside it (painted 61%). → reader (r2-mix5, with the dialog exit).
- Wave 3 picks for six categories (five each, best first from the judges' rankings, twins left out): text, ui, scroll, canvas, pointer, image. gl and transition wait on idea writers and judges.

## 08:40 UTC
- Budget at 08:37 UTC: 1,114.5M used since the reset, about 215M left. Each request of mine costs a full copy of my context (about 255k now), so from here: one command a turn where possible; a row's three frames read as one stacked image; readers first on fresh rows, my read spent only on rows that pass. pick5.mjs now matches a pointer id in either its two-part or its filed three-part form.
- Launched as the window opened: idea writers for gl and transition; fixers for gl.parallax-barrier-multiview and transition.preloader-tiles-become-hero.

## 08:43 UTC
- Report in: page-fold fixer (0.98M tokens, 26 tool calls): the fold retimed so the mid stop shows the old sheet at 60% with four red creases and the new issue unrolled over the right 44%; gate ✓ 65.47/70.32/93.73%. Readers first from here: one reader (launched 08:42 UTC) takes the six rows waiting (measure lens, sheet formula, stop-motion clay, piano action, dialog exit, page fold); my read follows only on the rows it passes.
- Wave 3 stands picked for six categories: r3-t, r3-u, r3-s, r3-c, r3-p, r3-i (five rows each, no pairs). No image-stacking tool on this machine (no ImageMagick, no PIL): my read uses the gate's own big sheet, two rows to an image.

## 08:46 UTC
- Reader (r2-mix3, 0.43M tokens): 2 of 3 right — the volcano's last round stands and the chain fountain passes → good (58; wave 2 at 18). Vending coil failed on one detail: in frame 0 the white coil stroke covers the highlighted packet's "B2" tag so it reads "B." → fixer.
- Stall notice: the image author r2-i2 (lens element, water curtain) has completed no request in its 15 minutes while its two neighbours raise no notice.
- 08:46 UTC stall notices: the image authors r2-i1 and r2-i2 have completed no request since launch (08:30); r2-i3 has written its pattern. Queue checked before any launch.
