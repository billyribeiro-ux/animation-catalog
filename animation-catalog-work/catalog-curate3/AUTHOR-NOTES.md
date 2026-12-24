# Notes from the wave 10 reads

Read this after AUTHOR-PROMPT.md. Two rows in three came back from their first read in wave 10 with
one of the defects below, and each cost a fix round. The gate cannot see any of them; an eye can.

1. **Copy must not sit on drawing or art.** Lines of a diagram (facade bays, grids, contours, the
   slats of a machine) may not run through the headline or the lede, and a caption may not sit on a
   photograph or a stripe field. Give the copy block its own clear ground: a panel of the sheet
   colour, a scrim, or clear the drawing behind it.
2. **A readout must agree with the drawing in every captured frame.** If the chip says DIP, the quill
   is in the pot; if it says ABOARD 1/4, one vehicle is on the deck; if the copy says a dozen, the
   readout does not say 4.
3. **The page's copy is a promise.** Every beat the headline, the lede or a card names must be
   visible in one of the three stills: the smoke, the switch flicking, the water falling in threads,
   the ledger that balances. If it cannot be seen, do not write it.
4. **The brief's stills are a contract.** Lay the three captured frames on the brief's three stills,
   in their order: a steady spin before a collapse, a dip before a blot. The last still is the
   finished state (100%, complete, settled).
5. **The middle still must carry the motion.** A dark screen, a blank page or an unmoved subject
   between two composed pages is a near-empty frame. Let the beam, the blur, the streaks or the
   mid-action pose be visible in it.
6. **No two stills may be near twins.** If the subject is in the same place in two frames, move it,
   change its state, or retime the captures.
7. **Depth order must read true.** Nothing passes through a solid: a rod through an ink pot, a leaf
   through a pot floor, a vehicle over the hull plating.
8. **Digits must be unambiguous at their size.** No dotted or slashed zero in a monospace face at
   small sizes (70 read as 78). Prefer tabular lining figures in the page sans.
9. **Clock.** A loop's time zero latches when the fonts are ready, so the gate's capture times land
   on the planned stages. The first still is taken `firstMs` after that mark, the others one and two
   `stepMs` later.
10. **Type.** The display headline's cap height is about 8% of the frame height or more. Small
    readouts need contrast against their ground: not grey on grass, not white on cream.
11. **A soft effect still has to read at full size.** Steam, smoke, condensation and speed streaks
    drawn as a pale tint on a pale ground, or as a glow that fades to nothing from its centre,
    cannot be seen in a still. Give each puff or streak a held core and a tone a clear step from
    its ground.
12. **A label points at what it names.** The dot or line a label sends into the drawing must land
    on the feature itself. Where the drawing leaves a gap (before a point, between two parts), the
    label follows the part that is drawn.

Notes from the wave 11 reads (ten of its thirty-eight rows came back; the other twenty-eight
passed both reads as written):

13. **A handshape, a letter, a glyph or a traced curve must read as the real thing.** Draw an ASL
    letter as the hand makes it (N folds index and middle over the thumb, thumb and fingers
    pointing the same way), not as a neighbouring shape. When a page prints or traces a curve, the
    printed curve is the same curve (the same sag for its span), not a look-alike.
14. **Clamp every size handed to a canvas.** In a card-sized frame an element can come out
    narrower than its own padding, and a negative radius or width throws on every frame:
    `Math.max(8, w)` at the head of the drawing function.
15. **The last still's beat must be large.** A still that differs from the one before it only by a
    few small marks and new readout text is a near twin. Give the final beat size: a card sliding
    in, leader lines across the drawing, a stamp, rings of a hundred pixels, not forty.
16. **A still holds the whole composition.** When a frame freezes, floods or covers the page,
    everything stays in place under it, copy block included: no half-empty frame.
17. **Readouts and labels follow the drawing.** A count is derived from what is drawn at that
    instant, never from a timer. A label leaves with the state it names. Every count the lede
    promises at the start is on the page in the first still.

Notes from the wave 12 reads (fifteen of its forty-eight rows were changed before they passed both
reads; the other thirty-three passed as written):

18. **Lay the brief's stills on the gate's capture times before writing.** A time row is captured
    at `firstMs`, then one and two `stepMs` later; every other row at three stops of the gate's
    own drive. Each still the brief names must fall inside a captured frame, with margin for a
    capture that lands 30 to 120 ms late, and each state it names must be reached by that drive (a
    burnt stub that needed 410 px of drag was never reached by a 320 px drag). Derive every keyed
    time from the tunables, never from a literal second: a blade's flight keyed to 2.3 s left it
    on the floor when the cut moved.
19. **The subject fills its page.** A candle 200 px tall and a camera dolly 230 px tall in a 720 px
    frame both came back as too small: the subject of a still stands about half the frame's height
    or more. An empty half page is not atmosphere.
20. **Two neighbouring stills differ in the drawing, not only in the readouts.** If two stops of
    the gate's drive find the subject in the same place with the same marks, spread the stops: the
    dolly's second and third stills differed by 110 px of travel and two numbers.
21. **What the brief names as the action is seen to happen.** Sunflower heads that track the sun
    were the same round faces in all three stills, with only a light arc changing side: a head
    that turns is foreshortened or leaned, and a burn that travels shows its front on the stick.
22. **A picture made of small things reads as the picture in the last still.** A culture dish
    reached 8% coverage of specks where the brief asked for 35 to 45% forming a photograph: size
    the elements from the true spacing (halftone neighbours sit two radii apart, not one), and let
    the middle still show the picture half built, its darkest tones first.
23. **A chip belongs to its panel.** On a wall of tiles that roll, a tile's label and stamp are
    placed by that tile and wait until its own top strip is clear of the tiles over it: nothing
    is drawn twice and no label sits inside another tile.
24. **Hand over a file clean, or name exactly what is left.** An author that left a row broken and
    said which still and why had it cured in one round; one that passed a broken still to the
    readers paid for a fixer's diagnosis as well.

Notes from the wave 13 reads (twenty of its fifty-one rows were changed before they passed both
reads; the other thirty-one passed as written):

25. **A piece in flight is lifted off its resting line.** A duct section slid in from the right at
    the seated height, its streaks off-screen, and the middle still read as a sixth section seated
    while two slots stood empty: a piece on its way in stands clear of the line it will rest on,
    with its empty slot shown beside or above it, and it rises or drops into that slot.
26. **The last still shows the mechanism at rest.** Adder wheels rested between two digits (a roll
    keyed to the fraction of the place value froze there for good), a heal finished before the
    second capture and left the last still a twin of the first, and a fade opened at the capture
    and left its smear in the recovered still: at the last stop every wheel, crack and smear is
    where it ends, and every fade ends a beat before the frame that should be clean.
27. **Every state the brief names stays drawn until the next one begins.** An insect was switched
    off for the whole caught state, so the last still showed a fish at the surface beside a bare
    leaf and no catch: when a state ends, look at what the next still shows of the thing that
    got there.
28. **A small pale triangle reads as a mouse pointer.** A chipped tine tip drawn as an ivory
    triangle on brown ground was taken for a cursor caught in the still: small pale shapes are
    rounded, curved or long, never a notched arrowhead.
29. **No panel runs over another.** A pin rail 70 px too long hid a sorter bin and cut the next
    bin's label in every still: lay the parts of a machine with a gap between them, and look at
    the corners where two parts come nearest.
30. **A rewind, a roll or a spin shows in the big picture, not in the digits.** Two stills with
    the same picture, ten seconds apart in the counter, read as one: a state of motion gets
    speed bands, a large mark, a blur that is plain at full size, and a copy line that names it.
31. **Still against still, the hand, the subject and the measure all move.** Two stills of a
    swaying hand differed by 0.18% of the frame: give the motion a measure on the page (a dashed
    line with its length written beside it) whose length and angle change between the stills.
32. **After a change to the copy, count its lines again.** A hyphenated name kept whole made a
    third headline line that pushed the chip under a panel; an attribution wrap left a year
    alone on its line; a card's bottom edge took the foot of a letter; a lede said seven where
    eleven were drawn, and "bedrooms" where the plan had one.
33. **A sum on the page adds up.** Four loop chips at a manifold summed to 345 m against a 387 m
    total: every part shown is one of the parts of the whole, or the whole says "of".
34. **Two read-outs of one fact are set from one value.** A chip read a dash while the measure
    beside it read 485 px: both come from the same number, so they cannot disagree.
35. **Pins, anchors and ends hold still.** A wire that coiled dragged its end pins across the
    board: the ends are fixed points, and every shape the wire takes shares them.
36. **Before the cursor arrives, the page is clean.** An opening press left rings in the still
    taken before the click, and a cursor's warmth leaked out under the copy card: the demo's
    marks are gone before the first capture, and a glow is drawn only where its reach meets the
    thing it warms.
37. **An actor answers a trigger once, then rests.** A spoon sent down by a patch's heat was sent
    down again after every lift, because the heat never fell, so it never rested. Whatever summons
    an actor marks the thing that summoned it, and the actor then waits for the next summoner.
38. **A count counts what the eye can count.** Patches were registered every 64 px of travel while
    each was 64 px across, so three fused into one blob under a chip that read 5 PATCHES: space
    counted things so that each is its own visible thing, or count only what is seen.
39. **A mechanism's change is sized to be seen.** A brass tube that the copy said straightened moved
    its free end 12 px and stayed a C: at card size nothing had happened. Give the named mover a
    travel the eye follows (60 px or more at 1280 wide) and let its rod, sector and crank move too.
40. **A line that names a thing travels with it.** A viewing cone stayed pinned to the screen's
    centre while its corridor moved; a callout's leader left every label by the same edge and so
    ran through two labels' own text. A leader leaves by the edge nearest its part and lands on it.
41. **A clean, an erase or a reveal covers its whole ground.** A varnish lift stamped its eraser in
    the wrong coordinate space and with a feathered disc, so the left half of the plate never
    changed and stripes survived between the rows: stamp in the picture's own space, solid to the
    swath's edge, and compare the restored still with the first one edge to edge, all four sides.
42. **A home-drawn stroke alphabet is not a Roman line.** A respelling row drew its Roman state from
    skeleton strokes and read as garbled: Roman text is set in the page's real face; only an
    invented script is drawn stroke by stroke.
43. **Keep a short name whole and a tab clear of its picture.** A kicker broke VEG-TAN and DUNES AT
    DUSK across its lines: a no-break span keeps each whole (then count the lines again, note 32).
    A caption tab ran over the corner of the hide it labelled: shorten it or set it on clear ground.
44. **A thing moves as its kind moves, and a state is as strong as its word.** A lane door rose as
    one sliding panel: a roller door coils at the top and its face shortens as it rolls. A standby
    the copy calls near-black is near-black, not a third grey.
45. **The gate's hover stills come about one and two seconds after the pointer arrives.** A hover row
    is read at those two moments: plan what stands on the page at each (what the pointer has made,
    where the helper actors are), not only at the start and the end of the loop.
46. **Three stops that share one big still body need a large event in the last one.** A board that
    gains two stones and a caption, a burst that swaps its ring for hairline dots, a line of glyphs
    that changes three letters: readers fail these as one picture though the gate passes them.
    The last stop changes a large element: a long run on its edge and the frame turned to the other
    colour, a flash wash and a gap in the wall, a ribbon that completes and a legend that lights.
47. **The three stills are taken at times you set.** A loop's clock is not the wall clock once the page
    has loaded, so a still can land a beat early or late. `firstMs` and `stepMs` in `pattern.json`
    (1000 and 1400 by default) say when the three frames are taken on the page's own clock: set them
    so each still lands on its beat (the twist half way, the rings in bloom), then read the frames
    the gate took, not the plan.
48. **A light band on a light ground needs another blend.** A coloured ring, glow or streak drawn with
    `screen`, or as pale alpha, over near-white fog or paper leaves no colour at all: multiply the
    coloured part into the ground, and screen only what should stay white.
49. **A thing that flies toward the subject is kept off its whole path.** Speed streaks aimed at a
    runner were tested only where they began, so their far ends crossed his head: test the end of
    the path too, or stop it at the subject's box.
50. **A label measures its distance to the copy.** A part's name set in the gap under the lede's last
    long line sat four pixels from the type and on a diagram line: put it beside its part, on clear
    ground, a full line's height from any type.
51. **The first still is the idle state.** A parcel shown already folded under copy that begins
    "wrap the roast" hides the roast and the bare sheet: the first still shows the subject before
    anything has happened (the roast on the sheet, the bulb out of its socket, the page unwritten).
52. **Hold the row to every subject its brief names.** A brief that says "a face and a portrait"
    wants both drawn in the picture; two abstract blobs under that name is off brief even when the
    effect itself is right.
53. **A subject may not hide behind the copy.** A moving element whose path runs behind the copy
    column is gone in the still that should show it: lay the path in the art panel, or move the
    panel.
54. **When a figure turns, it stays upright.** A side-view train past the half turn drew upside
    down: a turn about the vertical axis flips left and right only; mirror the drawing, never swap
    its top and bottom.
55. **Stamps follow the tool, not the pointer.** Polish marks were keyed to where the pointer
    landed rather than to the cloth, so they appeared where the cloth never was: whatever a tool
    leaves behind is placed from the tool's own position.
56. **A counter starts on its own ground.** A cutter fired once at load and never again because its
    travel was counted before the pointer reached the dough: count travel only while the tool is
    over its ground.
57. **Compare the first still with the last.** The gate warns on the largest change between two
    neighbouring stills, so a first and a last that are near twins pass unwarned: each of the three
    must be its own picture, in both directions.
58. **Type alone is a thin still.** A page of pure type trips the painted-share bar (the share of
    the frame that is drawing): set the type on a tonal field, or give the letterforms a drawn
    body.
59. **A glow needs an opaque strip under it.** A glow drawn over a transparent strip of the canvas
    shows as a hard-edged block where the strip ends: fill the strip with the page colour first.
60. **The first frames after load are the fragile ones.** A negative frame timestamp right after
    the fonts latch threw and froze a page at its idle frame; a stamp drawn inside a transformed
    group landed off-screen. Clamp the clock, and draw stamps and labels in the coordinates of the
    thing they sit on.
61. **The brief's last beat is on the last still.** A cistern's last still was caught mid-refill (65%,
    stream on) under a brief that ends on standing water: with the default capture times the action
    ran on past the last still. Set `firstMs` and `stepMs` so the last still is the settled state
    the brief ends with, and the first still already shows the first beat in action.
62. **A readout is not caught mid-count.** An expense sheet's middle still showed a line still
    counting (AIRFARE 114.80 beside a receipt for 118.00): a number that counts up finishes before
    the still that shows its result, and every figure beside a thing equals that thing.
63. **A count equals what touches the subject.** An archery target's chip said one shaft had landed
    while three stood in its face: a landed count is taken from the things whose tips have reached
    the subject, never from a clock that runs beside the drawing.
64. **A letter that changes never reads as a third letter.** In a word ladder a letter half-way
    through its change read as another letter altogether, so the rung showed a word that is in no
    dictionary: change a letter by fading the old one out and the new one in, never by bending one
    glyph through shapes that are neither.
65. **A stamp stays clear of the word it seals.** A SOLVED stamp ran across the lower half of the
    ladder's last word: a stamp lands beside the result, on clear ground, never over type the
    reader must read.
66. **A mechanism's arm keeps its length.** A handbrake's pawl stretched and shrank as its pivot
    rode the ratchet, because the arm was drawn between two points that moved independently: a
    rigid link is drawn from one pivot at a constant length, and its far end goes where that
    length puts it.
67. **A word drawn with objects is read without knowing it.** Thirteen arrow shafts were laid on a
    letter table 62 wide by 170 tall with less than a stroke's width between letters; the author
    read TRUE because he knew it was there, and an independent reader read a jumble. Test a
    picture-word by its shapes alone: letters about half as wide as tall, a clear gap between
    letters, strokes in a colour that stands on every ground they cross.
68. **The marks of the ground go under what rides on it.** Foam dashes of a current drawn last
    showed on top of a log dropping over the flume's lip: streaks, wakes and road marks are drawn
    before the things that move over them.
69. **A gallery card is 391 by 220: the copy must not push the drawing out of it.** In eighteen
    rows of one wave the copy stacked on top at a card's size and filled it, so the card showed
    only the headline and the drawing sat below the fold (the gallery then opens the pattern at
    full size instead of playing it in its card). At every size the drawing keeps the larger
    part of the frame: in a card the headline may take two short lines at the top, the lede
    goes or shrinks, and the drawing fills the rest. Look at the page at 391×220 before you
    report.

70. **A pointer row's moving subject is sized for its stills.** The gate reads a hover row about one
    second and two after the pointer arrives, so what moves must be large enough to change the
    picture between those stills: a tetherball 85 px across on a wide court left the first two
    stills 1.44% apart, and a thrower 165 px tall left them 0.68% apart. When the first two stills
    differ by under about 2% because the subject is small, the remedy is the framing and it is
    named in the first fix (the ball about 170 px across; the thrower about 330 px tall with his
    feet near the bottom of the frame and no empty field under him).
71. **A subject in the tone of its ground is unseen.** A mole dark on dark loam, a pane of glass
    dark on a dark room, a machine part drawn in its plate's own colour: give the subject a tone a
    clear step from its ground, a rim or an outline, or a panel of the other lightness under it.
72. **Each still is read at its own capture time, so every readout must be true at that moment.**
    A limbo dancer's status read KNOCKED OUT in the still where she still stood, and the bar kept
    lowering after the knock-out. Lay the brief's three stills on the gate's times (a time row at
    firstMs, then stepMs, then twice stepMs; a click row one and two stepMs after the click; a
    hover row about 1.0 and 1.9 s after the pointer arrives) and give each beat a window of about
    half a second.
73. **The brief's three stills are three states of the subject, not one pose with something else
    moved.** A dancer asked to walk tall, arch deeply and fall leaned 17 degrees in all three
    stills while only the bar came down; a gem asked to blaze was the same ochre blob with an
    outline and two sparkles. Draw the three states first and check that each differs from the
    others in the subject itself.
74. **The working parts of a machine meet their material inside the frame.** A wire harp hung
    90 px above the clay column it should have sliced, a dopped stone never touched its lap, and a
    cut spring lay across a tray a third of its height. Before you report, point in each still to
    where the tool meets the work, and make the receiver of the work large enough to hold it.
75. **The copy stays off the ground where the action happens.** A mole's ridge and molehill rose
    straight through the headline and the lede: the mole starts at the left and rests at 30% of the
    width, right under the copy block. Find where the gate's pointer or scroll puts the work in
    each still and keep the copy, the chips and the readouts out of that ground. A label under a
    resting control is cut by it: a stop paddle at rest covered its cabinet's stencil and left its
    plate reading LINE RUNNI.
76. **A headline is at least 8% of the frame's height (about 58 px at 720), even on a quiet
    bookish page.** A reader failed a row whose story and stills were right because its headline
    was 44 px. When a bigger headline would run into the drawing, break it into short lines and
    give the copy column the width it needs.
77. **A calligraphic stroke has a thick and a thin and starts inside the letter.** Swashes drawn
    as uniform round-ended lines under a word read as underlines. A tail begins in the letter's own
    terminal at the stroke's full width, tapers to a hairline along its sweep, and shares the
    letter's colour.
78. **A small subject on a wide landscape makes thin stills; frame the subject.** A climber a
    fifth of the frame's height on a wide glacier and a hall of figures 90 px tall left three
    stills that read as one. Bring the camera to the action (the ladder about 600 units wide, the
    climber about 300 px tall, the seated figures about 150 px) and leave no empty band of field or
    sky.
79. **A pass drawn with a blend mode is ended.** After a pass drawn with a compositing blend (a
    multiply, an erase, a colour dodge), set the blend back to normal: a cancel stroke drawn after
    an erase pass came out over the finished stamp. And a bloom belongs to its state: a lamp's
    first sputter that blooms as wide as its steady light makes the strike still and the full-on
    still one picture.
80. **What the code draws is not what the eye sees until it is in the frame.** A hall of mirrors
    computed its reflections at a NaN (a box function that returned no height), so none was
    painted; a line that sweeps in about a second was caught a third swept at a click still. Look
    for each drawn thing in the frame at full size, check that a value read from a function's
    return object is defined, and finish a sweep before the first capture or let the still show it
    whole. A still moved to another time can land on the copy: read all three again after any
    retiming.
