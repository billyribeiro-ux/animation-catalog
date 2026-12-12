# Category notes

Read the section for your category after `AUTHORING-BRIEF.md`. Keep every pattern compact
(roughly 150–250 lines across `index.html` and `main.js`; the import map alone is 26, and
`gl` pages with custom shaders commonly run 300–600) so you can finish the whole list.

## scroll

- **Sent back by the eye review in stage 3 (2026-12-12):** lines of a drawing crossing the
  headline (a room's top corner through "scale"); a caption panel over the drawing that hides an
  annotation; two labels lying on the figure they measure; a plan drawn too small beside its
  copy; a copy panel narrower than its text, with the bright disc passing behind words. Keep the
  drawing clear of the copy, a label beside what it measures, and the subject large in the first
  stop.

- Closest reference: `patterns/scroll/camera-spline/`.
- Scroll patterns need a real scroll range and must respond to `window.scrollTo`. A fixed
  full-viewport layer plus a tall spacer track is a reliable structure; normal document flow
  works for reveals and parallax.
- ScrollTrigger maps scroll progress onto a scrubbed timeline's *full* duration. Drive a track
  with one timeline, or several that all span 0–1.
- Compose for the captured stops 0%, 50% and 100%, or set your own `"stops"`.
- Lenis is `import Lenis from 'lenis'`. Wire it with
  `lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((time) => lenis.raf(time * 1000)); gsap.ticker.lagSmoothing(0);`
  and never block native scroll.
- Native CSS patterns (`native-*`, `css-*`, `horizontal-scroller-timeline`) use no JavaScript
  for the motion: declare `"libs": ["css"]` and make sure the effect still works when the gate
  scrolls programmatically.
- Sequence and video patterns: preload everything, wait for `loadeddata`, add `settleMs`.

## text

- **Sent back by the eye review in stage 3 (2026-12-12):** a scrim that stopped short of the
  headline it was written for, so the headline sat on bright cards; an ember burst hiding the
  start of the kicker and sitting on a letter; a `time` row whose first frame showed an unlit
  lamp; two frames that read as one; a floor reflection leaving sliced letters at the bottom
  edge. A scrim reaches the whole copy block, a particle path never crosses letters, the first
  frame already shows the subject, and a reflection fades out before the edge.

- Closest reference: `patterns/text/line-mask-reveal/`.
- GSAP 3.15.1: `SplitText.create(target, { type, mask, autoSplit, onSplit })` from
  `gsap/SplitText`; `ScrambleTextPlugin`; `TextPlugin`. Split after `document.fonts.ready` and
  return the animation from `onSplit`.
- `var(--wide)` is Mona Sans (weight 200–900, width 75–125%): animate `font-weight`,
  `font-stretch` or `font-variation-settings`. `var(--serif)` is Lora (weight 400–700),
  `var(--sans)` is Inter, whose variable file also carries an optical-size axis (`opsz`
  14–32) usable through `font-variation-settings: 'opsz' 20`.
  Only those axes exist: no font ships an italic or slant file (`font-style: italic` gives a
  browser-synthesised slant), so a pattern named for italic or slant animates a `skewX`
  transform or a weight switch and says so in its `summary`.
- Time-driven patterns (tickers, marquees, loops) use `"interaction": "time"` and must be
  visibly changing between frames. Hover patterns declare a visible target.

## image

- **Sent back by the eye review in stage 3 (2026-12-12):** a drying seam that did not read
  between two stops, because an element built with `cloneNode(true)` carries the original's
  inline style (the wet art's `opacity`) and so never reached its dry state: set every state of
  a clone explicitly. Also labels sitting on the copy panel's border, struck by its edge and its
  accent line: a label has its own line inside the panel. Make each stop a state a reader can
  name.

- Closest reference: `patterns/image/liquid-transition/` for WebGL, `patterns/scroll/camera-spline/`
  for scrubbed stages.
- WebGL planes: an orthographic camera with a 2×2 plane fills the viewport; cover-fit the UVs.
  Pixel ratio ≤ 1.5, plane subdivisions ≤ 128².
- Hover patterns declare a visible target; scroll patterns a real scroll range.
- `assets/sequence.mp4` and `.webm` (1200×750, 48 frames at 30fps) for video; preload, mute,
  `playsinline`, wait for `loadeddata`.

## gl

- **Sent back by the eye review in stage 3 (2026-12-12):** header and HUD labels too faint where
  they sit (ink written for a light sky, on a dark wall): readouts go on a chip with light text;
  a copy panel sitting over the subject in one stop (move the subject or the panel per stop);
  the machine's crawlers cut by the bottom edge in the first stop (the whole subject inside the
  frame in every stop); a page error only at card size, from something built out of the
  viewport's size. The gate captures at 1280×720, but the gallery plays a card at 391×220 and on
  a phone at 358×201.

- Closest reference: `patterns/scroll/camera-spline/`.
- three.js 0.180.0: `import * as THREE from 'three'`, add-ons under `three/addons/`
  (post-processing in `postprocessing/`, `RoomEnvironment` in `environments/`,
  `Reflector` in `objects/`, `Lensflare` in `objects/`, `MarchingCubes` in `objects/`,
  `OrbitControls` in `controls/`). No typeface font is vendored, so `TextGeometry` and
  `FontLoader` have nothing to load: draw lettering to a canvas and use it as a texture.
  OGL: `import { Renderer, Program, Mesh, ... } from 'ogl'`.
- three.js 0.180 lights with physical units (the legacy mode is gone): a `PointLight` or
  `SpotLight` falls off with the square of the distance, so an intensity near 1 lights almost
  nothing a few units away. Give those tens to hundreds (roughly the square of the distance
  they must cover); `DirectionalLight`, `AmbientLight` and `HemisphereLight` keep values
  below 2 or so.
- A `MeshStandardMaterial` with a high `metalness` mirrors its surroundings, so with no
  environment map it renders almost black apart from the light's own highlight: give the scene
  one (`scene.environment` from a `PMREMGenerator` over `RoomEnvironment`), or keep `metalness`
  low and say "brushed" with roughness.
- Software WebGL budget: pixel ratio ≤ 1 for raymarching, bloom and heavy post; ≤ 1.5
  otherwise. Under 150k triangles. Particles 10k–30k. Raymarch steps ≤ 80 and render into a
  smaller canvas that CSS scales up when needed. At most two post passes.
- Scroll-driven scenes: a fixed canvas plus a tall spacer track, one scrubbed timeline.
  Ambient or pointer-driven scenes: `"interaction": "time"` or `"hover"` with a target over
  the canvas.
- Every pattern is a designed hero: a headline and a short line of copy over or beside the
  scene, a readout where it helps. Vary art direction.
- With tone mapping on, a lit floor meeting a flat `scene.background` leaves a visible horizon
  seam, and a fog colour that matches the background before tone mapping will not after it.
  Pick the fog and background as a pair (a fog whose tone-mapped result lands on the
  background, or a shader background that is tone mapped like the scene) and look for the seam
  on the sheet.
- A shader that fails to compile shows as a console error whose useful part is the
  `ERROR: <line>:<column>` lines; `sheet.mjs` prints them with their line numbers.
- Post-processing: `SSAOPass` needs a `RenderPass` before it in the composer, or the page is
  blank with no error. A composer whose last pass writes onto an empty buffer gives a
  transparent canvas that still clears the gate's painted check, so look at the sheet.
  `VerticalTiltShiftShader` names its blur amount `v` and `HorizontalTiltShiftShader` names
  its own `h`.
- three.js prepends its common GLSL chunks to every `ShaderMaterial` shader, so a function or
  constant of your own called `luminance`, `PI`, `saturate`, `rand`, `pow2` and the like
  collides with it and the shader fails to compile. Use your own names (`luma`, `TWO_PI`).
  GLSL also reserves plain words such as `active`, `input`, `output`, `filter`, `sample` and
  `patch`: a variable with one of those names fails to compile as well.
- A number interpolated into shader source by a template literal loses its decimal point
  (`${5.0}` prints `5`, an int in GLSL, and `vec2 * 5` fails): inject floats with
  `value.toFixed(1)` or write them as literals.
- GLSL `smoothstep(a, b, x)` clamps: it is 0 below `a` and 1 above `b`, so
  `1.0 - smoothstep(0.0, e, x)` is 1 wherever `x` is negative, not only near zero; and with
  `a` not below `b` the result is undefined. Check the edges when a mask covers everything.
- An `InstancedMesh` starts with every instance at the identity matrix: a per-frame loop that
  skips instances which are not active yet leaves a unit copy of the mesh at the origin, with
  no error. Write a zero-scale matrix for those.
- three.js sizes a draw call from `geometry.attributes.position`. A `Points` cloud that only
  carries a custom attribute (common in GPU techniques) therefore draws nothing, with no
  error: add a `position` attribute (a plain `Float32Array` of the right length is enough) or
  call `geometry.setDrawRange(0, count)`.
- A render target with an unsigned-byte texture (`UnsignedByteType`, the default) clamps to
  0–1 and cuts negative and larger values: a GPGPU state texture that carries signed or
  unclamped values needs a float texture (`type: THREE.HalfFloatType`), or the simulation
  freezes or snaps.
- `GPUComputationRenderer` injects `resolution` into every shader as a `#define`
  (`vec2( sizeX, sizeY )`): a line of your own reading `uniform vec2 resolution;` expands to
  `uniform vec2 vec2(256.0, 256.0)` and fails with `'vec2' : syntax error`. Use `resolution`
  without declaring it. For the same reason declare no sampler of your own: the helper
  prepends `uniform sampler2D <name>;` for every dependency given to
  `setVariableDependencies`, and a second declaration fails as a redefinition.
- A DOM layer placed after the canvas (or with a higher `z-index`) sits on top of a
  transparent WebGL canvas and tints or washes out the scene: put glows and scrims before
  the stage in the markup, or give the canvas the higher `z-index`.

## transition

- **Sent back by the eye review in stage 3 (2026-12-12):** a block running off the right edge of
  the viewport in every frame (the whole set inside the frame, with a margin). From older rows
  rebuilt the same week: a pass that is over before the first capture (about 1.1 s) shows the
  settled page twice. Hold the pass so it is mid-motion at 1.1 s and gone by 2.0 s, and make the
  mid frame a large, legible subject: a small circle in a dark corner reads as void.

- Every pattern moves between two designed views (heading, copy, an image from
  `/assets/abstract-*.jpg`). Expose one obvious trigger button declared as the `"target"` of a
  `"click"` interaction, and a way back so it can be replayed.
- The gate captures before the click, then about 0.65 s and 1.3 s after it (or `stepMs` and
  twice that), and nothing after the second. Since 2026-12-12 the gate renders on the machine's
  GPU and each capture lands within about 0.1 to 0.2 s of its planned moment (a heavy first
  frame, a full-viewport blur or a bloom, can cost 0.6 to 0.9 s and push that frame and the next
  later). In software rendering it was a median 1.8 s late, worst 19 s. The three stills of a
  transition are before, in flight and settled: the first captured frame shows the cover, fold
  or flood on and visibly moving, the second the settled new page, complete with its headline,
  copy and image. With `"stepMs": 1000` (captures at about 1.1 s and 2.1 s): cover on by about
  0.5 s, visibly moving until about 1.7 s, and everything of the pass gone by about 2.0 s, the
  exit of its cover, veil or readouts included. If the first frame comes back settled, lengthen
  the motion; if the second frame still shows any of the pass, finish it earlier. Two settled
  frames are sent back by the eye review even when the gate reports a large change (a drifting
  background counts as change). Time-driven preloaders use `"interaction": "time"`.
- The three stills must also be three pictures the eye accepts: a frame that paints under about
  15% of its pixels is nearly empty; the sheet prints `⚠ nearly empty frame` for it: fix such a
  row in the same round. The sheet also prints `⚠ stops barely differ` when two stops change
  under 5% of the pixels. That one is only a hint to look at the full-size frames: thin type
  moving on a light page reads 1 to 3% and is still plain to see.
- The pass goes from the first page to the second and stays there. The last frame shows the
  second page settled, never the first page again: a loop that returns, or a toggle that flips
  back by itself, reads as a transition that failed. Four of the first 42 new transition
  patterns built one.
- The carry itself has to be on view when the frames are taken. A pass that is over before
  about 0.6 s gives two frames of the finished page and none of the effect, which is what
  happens to most passes on a busy gate; keep the main action between about 0.6 s and 1.2 s.
- Keep the mechanism out of the copy column, at every moment of the pass: no pole, rope, staff
  line, sign or flying piece through a headline or a paragraph, and the old copy gone before
  the new copy arrives. The frames are read for this; in one round ten rows came back for it.
- A full-viewport SVG `<mask>` or `feTurbulence` filter is very slow to rasterise in the gate
  (first capture more than 2 s after the click): prefer `clip-path`, layered images or a 2D
  canvas with `destination-out` for the shape.
- `transition.cross-document` needs a second page (`next.html`) in the pattern folder.

## ui

- **Sent back by the eye review in stage 3 (2026-12-12):** a `time` row whose first frame showed
  the lamp dark before ignition (a larger `firstMs`, or a build that finishes sooner). The
  category's other new rows of that wave passed on the first read.

- Closest reference for layout quality: `patterns/text/line-mask-reveal/`.
- Build a realistic product surface (a settings page, a dashboard card, a shop, a profile) so
  the component sits in real context; the component itself is the focus.
- Click-driven components declare the trigger as `"target"`; scroll-driven ones need a real
  scroll range; self-running ones (loaders, backgrounds) use `"interaction": "time"` and must
  be visibly changing between frames.
- Drag-driven components (a slider, a swipe, a sortable list, a resize split) declare
  `"interaction": "drag"` with the draggable element as the `"target"` (the gate presses at its
  center) and `"drag": "up"`, `"down"`, `"left"` or `"right"`. A control that only reacts to a
  held pointer somewhere else, or to two pointers, uses `hover` with an ambient drift instead.
- Search boxes, live filters and autocompletes declare `"interaction": "type"` with the field
  as the `"target"` (an `<input>` or `<textarea>`, not its wrapper) and `"text"`, a short query
  such as `"deploy p"`: the gate clicks the field, types half, captures, types the rest,
  captures.
- Use `gsap` for the motion; `Flip` for layout changes; `CSS` only where no library is needed.

## pointer

- **Sent back by the eye review in stage 3 (2026-12-12):** the copy sitting on the subject and
  its rings (pull the camera back so the copy has dark ground); a subject cut by the bottom
  edge; a marble that never travelled because its start pocket was sealed in the code (a beat
  the brief names must be in the frames: a marble waits, travels, falls); a first frame with no
  subject on the board (place it on load, not in the first animation frame); a sub-line touching
  the board below it and too faint; a sentence promising chevrons and curls that the art never
  made (write the sentence the art keeps).

- Pointer patterns use `"interaction": "hover"` with a visible target. The gate moves to the
  center of the target in 12 steps, captures, then moves to a second point inside the target
  (30% across, 70% down) in 8 steps sent back to back, which reads as a fast jump, and captures
  again about 0.65s later: the frames must differ. An
  effect that follows the pointer (a custom cursor, a lens, a glow, a proximity field) shows
  two positions by itself, so write it straight; one that only reacts to entering the target
  should settle gently or keep a small ambient motion while hovered.
- Drag patterns declare `"interaction": "drag"` with the draggable element as the `"target"`
  (the gate presses at its center) and `"drag": "up"`, `"down"`, `"left"` or `"right"` for the
  direction; `"dragPx"` overrides the distance (40% of the target across that axis). The gate
  drags halfway, captures, drags to the end, captures, then releases, so the frames show the
  drag itself, never the snap-back after release. What it cannot drag: a pinch (two pointers)
  or a held button combined with hovering elsewhere. Those must work for a person, but for the
  gate show an ambient drift or sway while hovered and say so in the `summary`.
- Cursor patterns keep the real cursor visible too.

## canvas

- **Sent back by the eye review in stage 3 (2026-12-12):** a mushroom's stem running through
  the status chip (lift the subject or move the chip so no stem crosses a readout); a
  `translate()` given `NaN`, which paints the field at the origin; hairline seams between
  `clip-path` bands that tile the viewport.

- 2D canvas only: no WebGL, no three.js. `libs` must not be empty: list `css`, and add `gsap`
  or `ScrollTrigger` only when imported.
- Full-bleed hero: canvas behind a headline and a line of copy in the catalog fonts.
- Software rendering budget: ≤ 6,000 particles at 1280×720, device pixel ratio ≤ 1.5, no
  allocations inside the frame loop, image processing on canvases ≤ 480×300 scaled up by CSS.
  A gradient created inside the frame loop (`ctx.createRadialGradient` per particle under
  `lighter` or `screen` compositing) stalls the gate for a second or more per frame: draw the
  glow once to a small offscreen canvas and blit it with `drawImage`.
- A canvas font string (`ctx.font`) cannot use the CSS variables: name the families as
  `/shared/base.css` declares them, `'Mona Sans Var'`, `'Inter Var'` and `'Lora Var'`, and
  call `await document.fonts.load('700 80px "Mona Sans Var"')` before measuring or drawing.
- A brief event (a flicker, a flash) lasts at least 0.9 s per cycle, so that one of the gate's
  frames lands inside it.
- The gate counts a pixel as changed only when its colour differs by more than 12% per
  channel, so pale-on-pale motion (white on cream, a light fog drift, a faint alpha
  breathing) barely registers and can fail as "did not visibly change". Give a light-theme
  page saturated or shadowed movers, or set `"minChange"` deliberately.
- A path with many thousands of arcs is cheap to record but slow for the gate's software
  compositor (about 0.6 ms per arc at flush time; 21,600 dots took 13 s a frame). A hardware
  browser is fine with it, so do not restructure the pattern, but keep such pages under about
  10,000 dots and draw dense screens at half resolution (`INK_SCALE` in `comic-halftone-image`).
- `"interaction": "time"` for self-running simulations, `"hover"` with a target over the canvas
  for pointer-reactive ones, `"click"` for controls, `"scroll"` with a tall spacer for the
  scroll-driven ones (`raycaster`, `mode7`, `terrain`).
