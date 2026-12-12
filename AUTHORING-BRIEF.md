# Authoring brief

You are authoring patterns for a served catalog of animation and scroll techniques at
`/Users/billyribeiro/clones/animation-catalog`. Each pattern is one small, self-contained,
working demo page that a designer browses and later asks for by name (for example
`scroll.horizontal-gallery`). Quality matters more than speed: every pattern must look like
a section of a real, well-designed website and must pass the browser quality gate.

## Start here (read before writing anything)

1. `SPEC.md` — the authoring spec: page skeleton (import map), rules, assets, `pattern.json`,
   verification. Follow it exactly.
2. `REFERENCE.md` — three patterns that pass the gate, reproduced in full: a three.js scene
   scrubbed by scroll, SplitText line reveals, and a pure canvas page. Read it once instead of
   opening other patterns' files; its "Lessons" are summarised below.
3. Write every pattern from your own knowledge of the technique. This catalog is built from
   the author's own learned patterns: do not open, read or rely on the installed skills under
   `~/.agents/skills` (such as `animaxxing`, `frontend-atlas`, `gsap-*` or `threejs-*`), and
   do not set a `recipe` field in `pattern.json`. The vendored libraries' own source under
   `vendor/` is fine to consult for API details.

## Workflow

Every model turn is expensive: the service that runs authors is rate-limited and the plan has
a usage quota, so fewer turns per pattern means more patterns get finished. **The gate runs by
itself**: within a few minutes of your last edit a watcher checks the pattern and writes its
result. You never need to run `verify.mjs` yourself, and you never need to write a polling
loop: `sheet.mjs --wait` does the waiting. Work in batches of six.

The catalog is served at `http://127.0.0.1:4174/` (a pattern page is
`http://127.0.0.1:4174/patterns/<category>/<name>/`). Port 4173 belongs to another project on
this machine: a page opened from there is not this catalog, whatever its address says. You
rarely need the page in a browser: the gate's frames are in the pattern's folder as
`preview-0.jpg`, `preview-1.jpg` and `preview-2.jpg`.

1. **Write six patterns in two steps.** For each pattern, create `patterns/<category>/<name>/`
   and issue the `Write` calls for `index.html`, `main.js` and `pattern.json` together in ONE
   message (three patterns per message, three `Write` calls each). A pattern that needs no
   script omits `main.js`, lists only `index.html` in `files` and sets `"libs": ["css"]`.
2. **Run ONE command for all six:**
   `cd /Users/billyribeiro/clones/animation-catalog && node tools/sheet.mjs --wait --big <id> <id> <id> <id> <id> <id>`
   It checks that each script parses, waits for the gate, prints each pattern's result (`✓`,
   `✗` with the reasons) and how the gate drove the page (for example `scroll 0%/50%/100%`
   or `hover .card`, with the time of each captured frame), and writes contact sheets with a
   row per pattern, its three captured frames left to right at 640×360. With `--big` a sheet
   holds three rows, so six patterns give two images and seven give three. Drop `--big` only
   to save tokens on pages with no small text.
3. **Read that one image** and judge each row like a design director: is the effect
   unmistakable, is the composition strong in all three frames, is text legible, does
   anything look broken, cramped or accidental? The first frame of a `click` or `drag` row is
   the state before the press, so judge the interaction itself on the second and third. Open a
   full-size `preview-1.jpg` only when a
   row still looks wrong on the big sheet and you need the detail to fix it.
4. **Fix in one step what the sheet shows** (gate failures, and frames where something is
   broken or illegible), then run the same command again for only the ids you changed; the
   gate is shared, and re-checking untouched patterns keeps others waiting. One round of
   polish is enough: restyling a row that already reads well costs more than it gives. When
   every row is `✓`, stop and report.

## Hard constraints

- Create files only under `patterns/<category>/` for the patterns assigned to you. Other
  authors work in the same catalog at the same time. Do not modify `tools/`, `vendor/`,
  `shared/`, `assets/`, `SPEC.md`, `README.md`, `index.html`, `catalog.json`, `backlog.json`,
  or patterns that are not yours, and do not leave stray files (such as probe scripts) in a
  category folder. Do not read the installed skills under
  `/Users/billyribeiro/.agents/skills/` or `/Users/billyribeiro/.zcode/skills/`. Do not run
  `tools/build.mjs`, `tools/backlog.mjs assign` (beyond your first claim),
  `tools/make-assets.mjs`, `tools/watch.mjs` or any git command.
- No network, no CDNs, no package installs, no npm/pnpm. Everything needed is vendored.
- The gate runs headless Chrome with software WebGL, shared by many authors at once. If it
  reports a Chrome launch failure or lock timeout, wait a few seconds and run it again.
  Keep 3D and shaders modest: pixel ratio ≤ 1.5, under ~150k triangles, around 10k–30k
  particles, raymarch steps ≤ 80, at most two post passes.
- Use the exact import map from SPEC. Canonical GSAP imports are extensionless
  (`gsap/ScrollTrigger`, `gsap/Flip`, `gsap/Draggable` …); Lenis is `import Lenis from 'lenis'`.
  In `pattern.json`, `libs` may name only `css`, `gsap`, a plugin by its import name
  (`ScrollTrigger`, `SplitText`, `Flip` …), `lenis`, `three` or `ogl`: SVG and Canvas 2D count
  as `css`, and `"svg"` is rejected by the gate.

## What the curator rejects (the gate cannot see it)

Every pattern that passes the gate is also read by eye, in its three captured frames, before
it is kept. In the 2026-12-05 review 311 of 4,800 passing patterns were sent back, most of
them for the same few things:

- **The subject is too small.** A small object in a large, dark or empty page. The subject
  fills most of the frame: a figure at least about 60% of the viewport height, a scene that
  reaches the edges.
- **The type is too small.** Display type is large (a headline at least about 8% of the
  viewport height); a paragraph is set large enough to read in a 1280-wide frame.
- **A frame that is nearly black or nearly empty.** A dark scene still shows its forms: rim
  light, fill, a lit background. If a frame paints under about 15% of its pixels, it is too
  empty.
- **Copy over art.** Text that crosses a bright or busy area sits on a scrim (a translucent
  panel or gradient) or moves off it.
- **Three frames that could be one.** The stops the gate captures (top, middle and end of a
  scroll; before, 0.8 s and 1.4 s after one interaction; three moments after load) must be
  three clearly different, well-composed pictures: the idea in each, a clear change between
  them. Judge that on the full-size frames, not on the gate's change share: a flight of words
  on a light page changes 2% of the pixels and is plain to see, a slow drift of a full-bleed
  picture changes 30% and is not.
- **An effect too fine to see.** Hairlines, a 3% zoom, a 1% shift: make the effect big enough
  that a still shows it.
- **A first frame that shows almost nothing.** A `time` pattern's first capture is at
  `firstMs` (250 ms by default): the subject must already be on screen, in an earlier state
  of the effect. Rows have opened on an empty stage, a dark lamp or a few dots; a larger
  `firstMs` (about 900 to 1400) or a build that finishes sooner fixed each.
- **A clock in the wrong unit.** A frame callback's timestamp and `performance.now()` are in
  milliseconds. `render(now - t0)` feeding `const t = nowMs % LOOP`, with `LOOP` in seconds,
  makes the page jump around its whole loop many times a second. Every still of it looks
  like a valid moment, so three frames pass while the live page strobes. Divide by 1000
  once, where the clock is made: `const t = (nowMs / 1000) % LOOP;`. The page's own readout
  tells the truth: one such row read "0.80 s" where the clock stood at 2.3 s.
- **An end frame that stops mid-job, or a copy block that goes blank between two states.**
  The last captured frame shows the finished page: every counter, date and ornament done,
  the tool at rest. One row ended on a half-cut date under a counter that already read 25
  of 25. And a before-and-after page never has an empty copy column while one headline
  leaves and the next arrives: the first copy stays until the change has nearly settled, or
  the two overlap briefly.
- **Copy wider than its panel, or a scrim that stops short.** A plate or panel is wider than
  its text at every stop, and a scrim reaches the whole copy block. One gradient faded out
  below the headline it was written for, and the headline sat on bare bright cards.
- **Sliced letters at an edge.** A reflection or a copy block that runs off the viewport
  edge leaves half letters along it. A reflected headline read as a row of clipped marks:
  fade a reflection out before the edge, and keep copy inside the frame. The same goes for a
  label on a dial or a ring larger than the frame: one row's numeral showed only its lower
  half along the top edge of the first frame. Draw a label only where it fits whole.
- **An end frame that hangs on a fast mover.** Something that crosses the frame in under a
  second stands somewhere else on the next run of the gate. One row's rake was mid-frame in
  its author's run and only entering at the edge in the next, at the same capture time. Let
  the last captured frame show a state that holds for at least a third of a second: slow the
  pass, and set `firstMs` and `stepMs` so the capture lands mid-sweep with a margin.
- **A scrim that hides the subject.** When copy crosses art, the first answer is to move one
  off the other. A panel put over the copy covers whatever stood behind it: one row's scrim
  hid the lower half of the very picture the page was about.
- **A page that contradicts itself, or a first frame that is not a composed picture.** What
  is printed, counted or stamped shows only what the page did: one proof showed a letter its
  block never received, and a button still read "PRINTING" after the screen said the ticket
  was printed. And the first captured frame is the gallery card's face: loose strokes, a
  hand or a chip cut by the frame's edge, or a stray fleck in a corner, are defects there too.
  A word the page sets is set clean, no letter on its neighbour.
- **A stage that no captured stop can see.** A scroll row is captured at the top, the middle
  and the end of the scroll. A stage that lives only between two stops never reaches the
  card: one row revealed its last twelve letters from 62% to 100%, so the card jumped from a
  counter of 21 to one of 34 with no letter seen arriving. Lay the stages out so the middle
  stop lands inside the last of them, mid-way.
- **The subject touching the copy.** A word whose baseline sits on the copy card's top edge
  hides nothing and still reads as a collision. Leave clear ground between the subject and
  the copy at every stop (about 30 px at 1280 wide).
- **A label that does not follow its subject.** Dots, leaders and labels drawn outside the
  scene's transform must use the same scale and offset as the scene. When one row's hull was
  scaled down to clear the copy card, its labels kept the old mapping and every dot slid
  below its feature.

Read your own sheets against this list before you report; a row that fails it comes back.

## Lessons from the reference patterns

- ScrollTrigger maps scroll progress onto a scrubbed timeline's *full* duration. Drive a
  scroll track with one timeline (or timelines that all span 0–1), not several of different
  lengths.
- If the 50% frame lands on a degenerate moment (a card edge-on, a fold passing exactly
  through the centre), set `"stops"` in `pattern.json` so the mid frame shows the effect.
- ScrollTrigger measures a trigger's rotated bounding box, which quietly shifts the scrub
  window. Trigger on an untransformed wrapper and rotate what is inside it.
- In the vendored GSAP, `gsap.utils.degToRad`, `radToDeg` and `lerp` do not exist although the
  docs list them; use `value * Math.PI / 180` and `a + (b - a) * t` (or `gsap.utils.interpolate`
  for numbers). `clamp`, `mapRange`, `toArray` and colour `interpolate` do work.
- JavaScript refuses a unary minus directly before `**`: `-x ** 2` is a syntax error that stops
  the whole script. Write `-(x ** 2)`, for example `Math.exp(-(((x - c) / w) ** 2))`.
- A sticky layer can only leave at the bottom edge of its containing block. Layers that share
  one container therefore leave at different moments and collide: give each its own wrapper
  whose `bottom` is computed from where the layer is pinned (`100vh − top − height`).
- The gate only scrolls the window. A nested scroller (a horizontal row with its own scroll
  timeline) never moves unless a few lines of script copy the vertical progress into its
  `scrollLeft`; say so in the `summary`.
- The gate's stops are soft: anything that scrolls the window on its own (ScrollTrigger `snap`,
  a smooth-scroll library, `scroll-behavior: smooth` on the root) can carry the page past the
  intended stop, and the gate then captures the settled wrong state as a pass. Leave `snap`
  out of a pattern meant to be scrubbed, or keep the page on native scrolling.
- Full-screen layers that are each opaque outside their own radius only ever show the
  innermost one. Concentric bands need every layer but the last to be an annulus, with an
  inner and an outer radius.
- A reveal that expands from the centre to cover the viewport needs half the viewport's
  diagonal, `Math.hypot(width / 2, height / 2)`; the full diagonal doubles every radius.
- An effect that only exists while the scroll is moving (velocity skew, speed lines) needs a
  low `settleMs` and `"maxSettleMs": 0`, which captures as soon as the jump has landed
  (about 0.3 s after it under the gate). With any larger `maxSettleMs` the gate waits another
  round and the burst has decayed by the first frame. A page with an ambient loop never
  settles either, so it should set `"maxSettleMs": 0` as well: otherwise the gate burns the
  whole 3.5 s at every stop, on a gate that every author shares.
- `mix-blend-mode` is silently disabled when any ancestor of the blended element creates a
  stacking context (`z-index`, `transform`, `filter`, `opacity` below 1, `isolation`): the
  blend is then isolated against a transparent backdrop. Keep the blended element in the same
  stacking context as what it must blend with.
- The gate fails a page that shows `undefined`, `NaN` or `[object Object]` as text. The usual
  cause is a caption read from a field that was never stored (`mesh.userData.name`), often
  after replacing the object wholesale.
- Do not put a starting state inside a scrubbed timeline as `timeline.set(el, {...}, 0)`: at
  scroll 0 the gate's first frame can still show the CSS-hidden state. Set the starting state
  with a plain `gsap.set` before building the timeline, and keep the timeline for motion.
- A self-running page is first captured 0.25 s after load, and under software WebGL a heavy
  scene may still be compiling then, which gives a blank first frame. Render one frame
  synchronously when the scene is built, and set `"firstMs"` (for example 900) if the first
  frame still comes too early.
- Register every GSAP plugin a pattern uses. An unregistered one (a `scrollTrigger` in the
  tween vars without `gsap.registerPlugin(ScrollTrigger)`) is reported only as a console
  warning, and the page then renders frozen at its final state; the gate fails on that warning.
- In a repeating timeline a `gsap.fromTo` renders its from-state the moment it is built,
  which hides the target until its turn comes: pass `immediateRender: false`. In a scrubbed
  timeline the opposite holds: with `immediateRender: false` the target stays in its natural
  state until the playhead reaches the tween, so the first stop shows no "before" state at
  all. Leave the default there, or write the start state with `gsap.set`. Position
  tweens with explicit times; empty-object spacer tweens (`tl.to({}, { duration })`) did not
  hold their duration in the vendored GSAP.
- Keep `scrub` values at 2 seconds or less so the gate captures settled frames; add
  `settleMs` in `pattern.json` when a pattern needs longer to load or warm up. The gate waits
  for two consecutive frames to differ by under 0.4%, for at most `maxSettleMs` (3.5 s by
  default), so a page that never goes still is captured wherever its motion happens to be:
  on a canvas page, draw from progress directly (`onUpdate(self)` calling
  `draw(self.progress)`) instead of through a smoothed tween.
- Put tunables in a clearly marked block of named constants at the top of `main.js` and list
  them as `knobs`.
- Split text after `document.fonts.ready`; with SplitText use `autoSplit: true` and return
  the animation from `onSplit` so re-splits on resize stay clean. `autoSplit` re-splits on
  resize only for line-based splits; a chars-only split needs its own resize handling.
- A `requestAnimationFrame` callback hands you milliseconds: divide by 1000 before treating
  them as seconds. A `gsap.ticker` callback already hands you seconds: do not divide again
  (a second `/ 1000` freezes the loop between captured frames).
- For hover, click and time patterns the gate captures two frames about 0.65 s and 1.3 s after
  the interaction starts (or `stepMs` and twice that), measured on the wall clock. Nothing is
  captured after the second, so that frame is the last thing anyone sees of the pattern. The
  gate renders on the machine's GPU and each capture lands within about 0.1 to 0.2 s of its
  planned moment (a heavy first frame, a full-viewport blur or a bloom, can cost 0.6 to 0.9 s
  and push that frame and the next later; in software rendering captures were a median 1.8 s
  late, worst 19 s). The gate does not wait for a pass to finish.
  - A click pattern whose result is a new state (an opened drawer, a built scene) reaches it by
    about 1.2 s after the click, so the second frame shows it settled.
  - A click **transition** is its own motion, and its stills must show it: the first captured
    frame shows the pass in flight (a cover, fold or flood that is on and visibly moving), the
    second the settled new page. Two frames of the settled new page are a row the eye review
    sends back, whatever the gate's changed numbers say: a drifting background can count every
    pixel as changed while the eye sees one page. With `"stepMs": 1000` (captures at about
    1.1 s and 2.1 s): the cover on by about 0.5 s, moving until about 1.7 s, everything of the
    pass gone by about 2.0 s, the exit of its cover, veil or readouts included. Read your sheet
    and correct once: if the first frame is already settled, lengthen the motion; if the second
    frame still shows any of the pass, finish it earlier. The last frame must always show the
    settled new page.
  - The gate also fails a pattern whose last frame has far less on screen than its first,
    because a transition that ends on an emptied page still counts as "changed". The last frame
    shows the new page complete: headline, copy and image in place.
  - A `time` pattern is captured at `firstMs`, then `firstMs + stepMs` and `firstMs + 2 × stepMs`
    after the gate's clock starts (0.25 s, 0.9 s and 1.55 s by default). That clock starts once
    the page's fonts are ready and one frame has been painted, so a page that waits for
    `document.fonts.ready` before it starts is captured where it planned. Place the
    loop's stages so that those three times fall in three plainly different pictures: stretch
    the loop and raise `stepMs` when the stages are long, and read the "frames at … ms" the
    result line prints. A loop that looks the same in all three frames is sent back.
- Give every pattern real content: typography, spacing, imagery. Vary art direction (dark
  and light themes, serif and sans) so a category does not look repetitive. Each pattern's
  imagery is its own: overlapping translucent circles, layered dune hills, concentric rainbow
  arcs and diagonal stripes are already the picture of many patterns, so a pattern built on one
  of them looks like its neighbours. Draw the pattern's subject instead.
- Wrap up `pattern.json`: a specific `summary` (what moves, what drives it, when to use it),
  useful `tags`, accurate `libs`, and `knobs` named after constants in the code.

## Bugs the gate keeps catching

- A CSS property beats the presentation attribute it mirrors. If script sets an SVG attribute
  (`stroke-dasharray`, `points`, `r`, `d` …), no stylesheet rule may set the same property.
- SVG shape geometry (`points`, `cx`, `r`, `d`) takes numbers, never percentages. Give masks and
  clips pixel coordinates measured from the stage, or size them with CSS `clip-path`.
- An SVG shape with no `fill` paints solid black, and `shared/base.css` does not reset it: a
  stroke-only drawing (a spiral guide, a timeline arc, a polyline) becomes a black blob, and
  the gate passes it because the frame still changes. Write `fill="none"` on every
  stroke-only shape.
- A canvas needs a wrapper with real size. An empty `<div>` is 0px tall: give the stage
  `position: absolute; inset: 0` (or `width/height: 100%`) before measuring it for the renderer.
- `gsap.set()` returns a tween, so it cannot be chained: write two `gsap.set()` calls.
- GSAP reads a CSS `transform: translate(106%)` as a pixel `x`, because the computed matrix no
  longer carries the percentage. An element parked that way in the stylesheet and then animated
  with `xPercent: 0` never arrives, and nothing errors. Park it with
  `gsap.set(el, { xPercent: 106 })` and use the same unit on both ends.
- `:first-of-type` and `:nth-of-type()` count by tag, not by class: `.card:first-of-type`
  matches nothing when an element of the same tag without the class comes first. Give the
  first item a class of its own.
- `shared/base.css` gives every inline SVG `display: block; max-width: 100%`. An SVG sized in
  `vh` or pixels inside a zero-width parent (an absolutely positioned anchor, a flex item
  without a width) collapses to width 0 with no error anywhere: size the parent, or set
  `max-width: none` on that SVG.
- A hundred or more stacked full-size `<img>` layers (a band or slice effect built from
  copies of the photo) exceed the compositor's layer budget under software rendering: only
  some of them paint, with no error. Give each strip one small element with a CSS background
  slice, or draw the strips on a canvas.
- State changed inside a `pointermove` or `scroll` handler redraws nothing on its own for a
  canvas or WebGL page: render from a `requestAnimationFrame` loop (or call the render
  function in the handler), or the frames read 0.000% changed like a frozen page.
- Call `SplitText.create` once per element and reuse the `.chars` it returns; splitting the
  same element again leaves the earlier chars detached.
- OGL is not three.js. It adds nothing to a shader, so declare what a shader uses yourself
  (`attribute vec3 position; attribute vec2 uv; uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;`), attach objects with `setParent()` (there is no
  `scene.add`), drive frames with `requestAnimationFrame` (there is no
  `renderer.setAnimationLoop`), and set the clear colour with `gl.clearColor(r, g, b, a)`. A
  camera placed on
  the positive z axis already faces the origin; `camera.lookAt()` on it pointed the wrong way
  in one pattern. OGL reports a shader that fails to compile as a console warning, which the
  gate does not show: a page with no errors and an empty canvas means a broken shader.
- Two stacked siblings with the same `z-index` stack in markup order. Give the card that must
  be in front the higher `z-index`, or the click will act on a card the visitor cannot see.
- A frame loop schedules its own next frame: `requestAnimationFrame(frame)` goes inside
  `frame`. A loop started only once from the bottom of the file draws a single frame, which
  the first resize then clears, leaving a blank canvas with no error in the console.
- A one-line clip window must clip, not translate: roll the text by moving an inner stack,
  and remember `yPercent` is relative to the element's own height (two lines means −50, not
  −100).
- Later siblings paint over earlier ones, so a notch or backdrop goes before the label it
  frames, or behind it in `z-index`.
- A selector used by the script must match only the elements it drives: if arcs and a period
  switch both carry `data-seg`, the arc code also hits the switch.
- The gate's software rendering may run a heavy canvas page at 3–8 fps, and one gate is shared
  by every author, so a round can take ten minutes. A loop that advances by
  `Math.min(0.05, dt)` then stretches its motion across the captured frames: integrate in
  wall-clock sub-steps, or drive the choreography from timestamps, and keep the per-frame
  draw count modest. `sheet.mjs` prints the time of each captured frame; believe those times,
  not the nominal ones in the table above.
- A `time` pattern's first frame can land 1.4–2.3 s after load instead of at `firstMs` (0.25 s)
  when the shared gate is busy. An entrance of about 2 s is then over before the second frame,
  and one of about 3 s shows the same finished page in all three frames and fails as "never
  changes". Let a build-in run about 4–5 s, or keep something moving after it (a loop, a
  drift, a ticking readout).
- Exactly 0.000% changed in every frame means nothing is animating, not something too subtle:
  CSS keyframes and GSAP loops both register normally on the gate (a plain keyframe animation
  changes about 8% of the frame per capture). Look for a script tag that was never added, a
  class or style the script never sets, or a timeline left paused, before making the effect
  bigger or rewriting it.
- The gate hovers or clicks the centre of the target element. Build a pointer-reactive scene
  around the point that centre will land on (the viewport centre for a full-screen target).
  For `hover` it then moves the pointer on to a second point inside the target (30% across,
  70% down) before the second frame, so an effect that follows the pointer shows two positions
  without any idle drift of its own. A trail or smear driven by pointer velocity has faded by
  the first frame, which is taken one step (650 ms) after the pointer stops: let it live for
  about 1.5 s. Whatever sits at the target's centre must be a stable hit area several dozen
  pixels wide: a press that lands on a thin or swaying stroke beside the listener is a silent
  no-op. The declared click target must also stand still and stay on top: the gate waits for
  the target's box to stop moving before it presses, so a button that bobs or breathes makes the
  click time out ("probe failed"), and a decorative layer laid over the button takes the press
  unless it has `pointer-events: none`. Keep the target still and animate an inner wrapper. The
  gate presses the first match of the selector in the document: when a second view has its own
  button of the same class (a way back), the gate would press that hidden or off-screen one and
  time out, or scroll the stage to reach it, so give the second view's button a class of its own. The centre of a row or grid of items can fall in the gap
  between two of them, where nothing is listening: when the target is such a container, handle
  the click on the container itself and resolve it to the nearest item. The same goes for a
  `hover` target: its second point (30% across, 70% down) must land on content too.
- In a timeline that carries a `scrollTrigger`, a tween without a duration gets GSAP's default
  half second, so it finishes halfway down the scroll range while later tweens are still
  waiting. Give the timeline `defaults: { duration: 1 }` in its own settings
  (`gsap.timeline({ defaults: { duration: 1 } })`: a timeline has no `defaults()` method, and
  calling one throws `defaults is not a function`) and position everything in seconds on a 0–1
  scale.
- A scrubbed block at the very end of the page never finishes if its trigger ends above the
  viewport bottom (`end: 'bottom 58%'`): the page stops scrolling while the block's bottom is
  still at the viewport bottom, so the end frame shows the effect incomplete. Leave a spacer
  after the block, or end the trigger at `bottom bottom`. The same happens to rows further up
  when their end line (`top 48%`) is lower than the row can ever reach before the document
  stops: the rows freeze part-way through their slide. End a row's trigger where it will
  certainly arrive (`top 82%`).
- A light page needs its background on both roots: `html, body { background: … }`. Setting it
  on `html` alone leaves the dark `--paper` from `shared/base.css` on `body`.
- The `hidden` attribute is only the browser's default `display: none`, and any `display` rule
  of your own overrides it: an element marked `hidden` whose class sets `display: flex` shows
  at load, with no error. Hide it with a class of its own, with `visibility` or `opacity`, or
  with GSAP's `autoAlpha`.
- The gate needs about 0.15% of the frame to change between captures, and it passes on the
  largest of its three pair changes, so one pair may sit below the bar. A pixel counts as
  changed only when its colour differs by more than 12% per channel, so a translucent fill or
  a faint pulse barely registers: move solid shapes that contrast with their surroundings.
  Effects that live in a
  small element (a loader, a typing cursor, a thin border glow) legitimately change less: show
  the effect clearly in the frames and set `"minChange": 0.0005` in `pattern.json`. A
  deliberately sparse screen (a preloader with one small mark) may set `"minPainted": 0.002`
  to lower the "frames look blank" bar; never use it to pass a page that renders nothing.
- A mask or clip is drawn in the user space of the element that references it. Panning a masked
  SVG `<image>` with a `transform` carries the mask along with the picture: move the picture
  by tweening its `x` and `y` attributes, or reference the mask from a parent `<g>` and
  transform the child.
- A press on an `<img>` starts the browser's own image drag, which cancels the pointer stream:
  a `drag` pattern then gets no `pointermove` after the first few. Give artwork
  `pointer-events: none; -webkit-user-drag: none` and drive the drag from the wrapper.
- Media events can fire before a deferred module listens for them. A local video can have its
  metadata loaded before the script attaches `loadedmetadata`, leaving `duration` at 0 for
  good. Check `readyState` first and only then wait for the event.
- A distance written as a constant in `vh` and then multiplied by `window.innerHeight` is a
  hundred times too far: `THROW_VH = 40` times 720 px moves the layer 28,800 px, not 40% of
  the viewport, so it leaves the screen on the first scroll pixel. The gate passes it, because
  the frame still changes. Divide by 100 (`THROW_VH * window.innerHeight / 100`) or write the
  distance as a CSS length.
- A draw that reads a scrubbed tween's values belongs on that tween's or timeline's own
  `onUpdate`, not on the ScrollTrigger's. `scrollTrigger.onUpdate` fires when the scroll
  position changes, before the scrubbed tween has caught up, and with scrub smoothing it does
  not fire again: every frame then shows the previous stop's state (three scroll patterns drew
  stale readouts and a half-finished grid this way). A ScrollTrigger callback receives the
  trigger; a timeline's `onUpdate` receives nothing, so read progress from the timeline.
- The gate sends no wheel event: it scrolls, hovers, clicks, drags and types. A pattern that
  reacts to `wheel` alone shows nothing under a `"hover"` or `"click"` interaction. Give the
  pointer or the click a role of its own (a zoom that eases in on hover, for instance) and let
  the wheel refine it.
- Outline type is written `color: transparent; -webkit-text-stroke: 2px <colour>`, and the
  colour must be named: `currentColor` is the transparent fill, so the stroke is transparent
  too and the word vanishes in every browser (one headline lost its "no" and said the opposite)
  while the gate passes.
- A `ch` or `em` width on a wrapper is resolved against the wrapper's own font size (the 16px
  body), not against the headline inside it: `max-width: 23ch` around an 87px headline made a
  231px column seven times taller than the viewport. Set the width on the headline itself, or
  write it in `rem`.
- A `THREE.Texture` made by hand (`new THREE.Texture(image)`) is never uploaded until
  `texture.needsUpdate = true` is set (`TextureLoader` sets it for you): every surface that
  samples it draws black, with no error anywhere.
- `new THREE.WebGLRenderer()` is opaque by default. A full-viewport canvas created without
  `alpha: true` paints its clear colour over the page's own background, and everything behind
  it disappears, again with no error.
- A wrapper that takes an animated `filter` (or a transform, or `will-change: transform`)
  becomes the containing block for absolutely positioned copy inside it: a headline that was
  placed against the viewport is laid out against that wrapper instead, and lands under the art
  or off an edge (hit twice in one wave). Such a wrapper is itself `position: absolute; inset: 0`,
  or the copy sits outside it.
- A canvas that is never sized draws at the wrong scale and raises no error: its backing store
  stays at the browser's default (300×150) or at whatever a failed first sizing left, while its
  CSS box is large. One author chased dot brightness for two rounds before seeing it. Set
  `width` and `height` from the element's box before the first frame, and look at the gate's
  first frame for it.
- A canvas `translate()` that is given `NaN` is ignored and raises no error: everything
  drawn after it lands at the origin. One row's whole pigment field sat in the top-left
  corner while the page only looked empty. Check a computed position for `NaN` before it
  reaches `ctx.translate`.
- A bare component class can match a state class on the page root. `.go { opacity: 0 }`,
  written to hide a GO pill until a click, also styled `<main class="go">`, and the click
  hid the page. A state class has one owner: write `.pill.go`, or use a state name no other
  element takes.
- Bands that tile the viewport with `clip-path` show hairline seams between neighbours,
  because each edge is antialiased on its own. Overlap neighbours by about 0.6% of the
  viewport.
- Two elements with the same data hook send `querySelector` to the first: a readout that
  never changed was being written to a leftover copy of its element. A hook has one owner;
  a `querySelectorAll` with more than one match finds the duplicate.
- A scroll fraction can land a hair past a stop at another frame size, because scroll positions
  are whole pixels. In a 201-pixel-high frame a stop at 98% settled at 0.9801, a camera path's
  parameter came out as 1.0001, `curve.getPointAt(u)` read past its arc-length table and threw
  from inside the curve, and the render loop died there (nothing wrong at 1280×720). Clamp a
  value that is used as a curve parameter to the interval from 0 to 1.

## Choosing the interaction

| Interaction | Use when | What the gate does |
| --- | --- | --- |
| `scroll` (default) | Scroll drives the effect | Captures the top of the page first, then scrolls to 50% and 100% (or your `"stops": [0, x, y]`) and captures each settled frame. Leave no trailing padding after the last section: a stop that lands on blank space fails |
| `time` | The effect plays by itself | Captures 0.25 s after load (`firstMs` to hold that back; up to about 2 s later on a busy gate), then about 0.9 s and 1.6 s — the frames must still differ, so loop or last ≥ 4 s |
| `hover` | The pointer drives it | Moves to the center of the first `"target"` element in 12 steps, captures, moves on to a second point inside it (30% across, 70% down), waits, captures again |
| `click` | A control triggers it | Clicks the first `"target"` element, captures, waits, captures again |
| `drag` | Pressing and moving drives it | Presses at the center of the first `"target"` element, drags halfway toward `"drag"` (`left` by default, or `right`, `up`, `down`), captures, drags to the end (`"dragPx"`, else 40% of the target across that axis), captures, then releases. Both frames are taken during the drag, so a result that appears only on release is never captured: seat or solve it live while the pointer moves |
| `type` | Typing into a field drives it | Clicks the first `"target"` element (name the input or textarea), types half of `"text"`, captures, types the rest, captures |

- Hover, click, drag and type targets must be visible in the first viewport at 1280×720.
- Declare `type` for a search box, a live filter or an autocomplete: the target is the field
  itself, and `"text"` is a short query (two or three words) whose first half already changes
  the page. Do not focus the field by script on load; the gate's click does that.
- Declare `drag` for a pattern whose real interaction is pressing and moving (a slider thumb,
  a swipe, a sortable row, a pull-to-refresh): the gate then exercises the same pointer-down,
  pointer-move and pointer-up code a visitor does. Name the draggable element as the target,
  because the gate presses at its center. What the gate cannot do is multi-touch (a pinch) or
  a held button combined with hovering elsewhere: such patterns still work for a person, but
  for the gate show an ambient drift, sway or loop while hovered (declare `hover` on the
  draggable area) or run on their own (`time`), and say so in the `summary`.
- Effects that snap back the instant the pointer stops are hard to capture: let them follow the
  pointer smoothly (a lerp or spring that is still travelling half a second after the pointer
  moves on), settle gently, or keep a subtle ambient motion while hovered.
- `gsap.killTweensOf(items)` does not interrupt the children of a staggered tween created on
  that array (each child's target is one element, so the arrays do not match). To interrupt a
  staggered hover tween, keep the tween (`const tween = gsap.to(items, { stagger })`) and call
  `tween.kill()`.
- Patterns must respond to programmatic `window.scrollTo`. When Lenis drives scrolling, do
  not block native scroll.
- For `<video>` scrubbing use `preload="auto"`, `muted`, `playsinline`, wait for `loadeddata`
  and set `currentTime` from scroll progress.

## Assets

| Path | Contents |
| --- | --- |
| `/assets/abstract-01.jpg` … `abstract-08.jpg` | 1600×1000 abstract artwork: `01` dark blue-rose-teal mesh gradient (nearly featureless: an effect that needs structure in the picture, such as mirroring, sampling or displacement, shows nothing with it; use a plate with edges such as `depth-color.jpg`) · `02` concentric black and rust arcs on cream · `03` rust diagonal stripes on cream · `04` orange halftone dots fading out on black · `05` layered dunes, cream to dark brown · `06` glitch bars, white and magenta on dark (reads as a broken page at full size: use it small or as a texture, never as the backdrop of a settled page or behind copy; in the December 2026 eye review four fixers replaced it there) · `07` overlapping green, navy and orange ellipses on cream · `08` rainbow mosaic of squares and diamonds on black |
| `/assets/depth-color.jpg`, `/assets/depth-map.jpg` | A layered landscape and its depth map (dark = far) |
| `/assets/noise.png` | 512×512 smooth grayscale noise |
| `/assets/sequence/frame-000.jpg` … `frame-047.jpg` | 48 frames, 1200×750, a chrome form turning |
| `/assets/sequence.mp4`, `/assets/sequence.webm` | The same sequence as video |

Fonts from `shared/base.css`: `var(--sans)` (Inter), `var(--wide)` (Mona Sans; variable
weight 200–900 and width 75–125%), `var(--serif)` (Lora). Colors: `var(--ink)`,
`var(--paper)`, `var(--accent)`, or your own.

## Report

When finished, reply with only: the pattern ids you completed with `✓`, any you could not
complete with the reason, and anything the catalog tooling should improve. Do not paste
file contents.
