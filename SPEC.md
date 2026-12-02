# Authoring spec

A pattern is one self-contained, working demo of a single motion technique. Each lives in
`patterns/<category>/<name>/` and is described by its `pattern.json`.

```
patterns/scroll/camera-spline/
  index.html        the demo page
  main.js           module script (optional; inline <script type="module"> is fine too)
  style.css         optional
  pattern.json      catalog metadata (see below)
  preview-0..2.jpg  written by the verifier, never by hand
```

## Categories

| Category | For patterns about |
| --- | --- |
| `scroll` | Scroll-driven layout and choreography: pinning, horizontal runs, parallax, velocity, progress, native CSS scroll timelines |
| `text` | Type in motion: line/char/word reveals, scrambles, kinetic type, variable fonts |
| `image` | Pictures and video: reveals, masks, sequence and video scrubbing, depth parallax, image shaders |
| `gl` | Three.js / OGL scenes and effects: cameras, models, particles, raymarching, post-processing |
| `transition` | Page and view transitions, preloaders, curtains, shared-element morphs |
| `ui` | Components in motion: menus, dialogs, tabs, accordions, cards, lists |
| `pointer` | Mouse and touch: magnetic, tilt, cursors, trails, drag and inertia |
| `canvas` | 2D canvas simulations: flow fields, particle text, image particles |

## Page skeleton

Copy the import map exactly. Every path is absolute from the catalog root, so the catalog
must be served (`./serve.sh`), not opened from disk.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Pattern Name</title>
    <link rel="stylesheet" href="/shared/base.css" />
    <script type="importmap">
      {
        "imports": {
          "gsap": "/vendor/gsap/index.js",
          "gsap/": "/vendor/gsap/",
          "gsap/ScrollTrigger": "/vendor/gsap/ScrollTrigger.js",
          "gsap/ScrollSmoother": "/vendor/gsap/ScrollSmoother.js",
          "gsap/SplitText": "/vendor/gsap/SplitText.js",
          "gsap/Flip": "/vendor/gsap/Flip.js",
          "gsap/DrawSVGPlugin": "/vendor/gsap/DrawSVGPlugin.js",
          "gsap/ScrambleTextPlugin": "/vendor/gsap/ScrambleTextPlugin.js",
          "gsap/TextPlugin": "/vendor/gsap/TextPlugin.js",
          "gsap/Draggable": "/vendor/gsap/Draggable.js",
          "gsap/InertiaPlugin": "/vendor/gsap/InertiaPlugin.js",
          "gsap/MorphSVGPlugin": "/vendor/gsap/MorphSVGPlugin.js",
          "gsap/MotionPathPlugin": "/vendor/gsap/MotionPathPlugin.js",
          "gsap/CustomEase": "/vendor/gsap/CustomEase.js",
          "gsap/Observer": "/vendor/gsap/Observer.js",
          "gsap/Physics2DPlugin": "/vendor/gsap/Physics2DPlugin.js",
          "lenis": "/vendor/lenis/lenis.mjs",
          "three": "/vendor/three/build/three.module.js",
          "three/addons/": "/vendor/three/examples/jsm/",
          "ogl": "/vendor/ogl/src/index.js"
        }
      }
    </script>
    <style>
      /* pattern styles */
    </style>
  </head>
  <body>
    <!-- markup -->
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

Available modules: `gsap`, `gsap/ScrollTrigger`, `gsap/ScrollSmoother`, `gsap/SplitText`,
`gsap/Flip`, `gsap/DrawSVGPlugin`, `gsap/ScrambleTextPlugin`, `gsap/TextPlugin`,
`gsap/Draggable`, `gsap/InertiaPlugin`, `gsap/MorphSVGPlugin`, `gsap/MotionPathPlugin`,
`gsap/CustomEase`, `gsap/Observer`, `gsap/Physics2DPlugin` (all gsap 3.15.1),
`lenis` (1.3.27), `three` (0.180.0) plus `three/addons/<path>` for anything under
`vendor/three/examples/jsm/`, and `ogl` (1.0.11). Register GSAP plugins at module scope.

## Rules

1. **Look like a real site section.** Compose real typography, spacing and imagery. No test
   pages, no visible captions such as "Demo" or "Pattern", no `console.log`.
2. **One technique per pattern.** Make that technique unmistakable and well tuned.
3. **No external requests.** Only `/vendor`, `/assets` and `/shared`. No CDNs, no webfonts.
4. **Scroll patterns must have a real scroll range** and must respond to programmatic
   `window.scrollTo`. Pinning, scrubbing and smoothing must settle within about two seconds.
5. **Hover and click patterns** must show their target in the first viewport at 1280×720.
6. **It renders in software WebGL** during verification: cap pixel ratio at 1.5 and keep
   geometry and render targets modest.
7. **Fonts:** `var(--sans)` (Inter), `var(--wide)` (Mona Sans, weight and width axes),
   `var(--serif)` (Lora). Colors: `var(--ink)`, `var(--paper)`, `var(--accent)`, or your own.
8. **Clean up:** if a pattern adds listeners or render loops, it is fine to leave them for
   the page lifetime, but nothing may throw on resize.

## Assets (all generated locally)

| Path | Contents |
| --- | --- |
| `/assets/abstract-01.jpg` … `abstract-08.jpg` | 1600×1000 abstract artwork: mesh gradient, arcs, stripes, dot grid, dunes, glitch, circles, mosaic |
| `/assets/depth-color.jpg`, `/assets/depth-map.jpg` | Layered landscape and its depth map (dark = far) |
| `/assets/noise.png` | 512×512 smooth grayscale noise |
| `/assets/sequence/frame-000.jpg` … `frame-047.jpg` | 48 frames, 1200×750, a chrome form turning |
| `/assets/sequence.mp4`, `/assets/sequence.webm` | The same sequence as video |

## pattern.json

```json
{
  "summary": "One or two sentences saying what moves, what drives it, and when to reach for it.",
  "tags": ["scroll", "3d", "camera"],
  "libs": ["gsap", "ScrollTrigger", "three"],
  "knobs": [
    { "name": "scrub", "description": "Seconds the camera lags behind the scroll" }
  ],
  "interaction": "scroll",
  "settleMs": 1600,
  "target": ".selector",
  "files": ["index.html", "main.js"]
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `summary` | yes | At least 20 characters. It is what the catalog shows and what a reader uses to choose the pattern. |
| `tags` | yes | Lowercase keywords used for filtering: the driver (`scroll`, `hover`, `click`, `time`, `drag`), the medium (`3d`, `shader`, `text`, `image`, `video`, `svg`, `canvas`, `css`), and the feel or use (`cinematic`, `hero`, `gallery`, `editorial`, `subtle`, `bold`). |
| `libs` | yes | Any of: `gsap`, `ScrollTrigger`, `ScrollSmoother`, `SplitText`, `Flip`, `DrawSVG`, `ScrambleText`, `TextPlugin`, `Draggable`, `InertiaPlugin`, `MorphSVG`, `MotionPath`, `CustomEase`, `Observer`, `Physics2D`, `lenis`, `three`, `ogl`, `css`. |
| `knobs` | no | The values a user would tune. Name them after the constants in the code. |
| `interaction` | no | How the verifier exercises it: `scroll` (default), `time`, `hover`, `click`, `drag`, `type`. |
| `target` | for hover/click/drag/type | Selector of the element to hover, click or drag, or of the field to click and type into. The verifier acts at its center. |
| `drag` | no | `drag` patterns only: direction of the drag, `left` (default), `right`, `up` or `down`. |
| `dragPx` | no | `drag` patterns only: how far to drag. Default 40% of the target across that axis, kept between 60 and 320 px. The verifier presses, drags halfway, captures, drags to the end, captures, then releases. The report records the distance as `dragPx`. |
| `text` | for type | `type` patterns only: the string the verifier types into `"target"`, keystroke by keystroke: half of it, a capture, the rest, a capture. |
| `settleMs` | no | Minimum wait before a frame is captured; the verifier then waits until the frame stops changing (up to `maxSettleMs`). Default 500. For `time`, `hover`, `click`, `drag` and `type` patterns it is also the gap between captures unless `stepMs` is set. |
| `maxSettleMs` | no | Longest the verifier waits for a scroll-driven frame to stop changing. Default 3500. `0` captures as soon as the page has scrolled, for effects that only exist while the scroll is moving. |
| `stepMs` | no | Gap between the three captures for `time`, `hover`, `click`, `drag` and `type` patterns. Defaults to `settleMs`, else 650. The report records the real time of each capture as `capturedMs`. |
| `firstMs` | no | `time` patterns only: wait after load before the first capture. Default 250. Raise it for a heavy scene whose first frame is still blank that early under software WebGL. |
| `stops` | no | Three scroll fractions (first must be 0) captured as the previews when 0, 50 and 100% do not show the effect best. |
| `minChange` | no | Smallest frame change that counts as motion, as a fraction of the whole frame. Default `0.0015`. |
| `minPainted` | no | Smallest share of the frame that must differ from its corner for the frames to count as painted. Default `0.01`; lower it only for a deliberately sparse screen such as a preloader. |
| `expectChange` | no | `false` for patterns whose frames are not expected to differ. |
| `files` | no | Source files to read when porting the pattern. |

Patterns are written from the author's own knowledge of a technique, never from the installed
skills under `~/.agents/skills`, so there is no field for citing one.

## Verify before you call it done

```sh
node tools/verify.mjs scroll.camera-spline
```

It must print `✓`. It opens the pattern in headless Chrome, scrolls (or hovers, clicks),
captures `preview-0.jpg`, `preview-1.jpg`, `preview-2.jpg`, and fails on page errors,
console errors, failed requests, blank frames or a frame that never changes.

Then **look at the three previews** and confirm the effect reads clearly and the composition
holds at each frame. A passing gate with an ugly or unclear frame is still a failure.
