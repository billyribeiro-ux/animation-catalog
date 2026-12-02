# Reference patterns

Three patterns that pass the gate, reproduced in full. Match their structure, their tunables block and the way `pattern.json` describes them. Their live pages and captured frames are in the same folders under `patterns/`.

## 1. `scroll.camera-spline` — three.js scene driven by a scrubbed ScrollTrigger timeline, captions and a progress rail

Folder: `patterns/scroll/camera-spline/`

### `pattern.json`

```json
{
  "summary": "A scroll-scrubbed camera rides a Catmull-Rom spline through a 3D scene while its look-at target follows a separate curve and the field of view is keyed per stop, giving cinematic moves with dolly-zoom moments.",
  "tags": ["scroll", "3d", "camera", "cinematic", "hero"],
  "libs": ["gsap", "ScrollTrigger", "three"],
  "knobs": [
    { "name": "SCRUB", "description": "Seconds the camera lags behind the scroll" },
    { "name": "CAMERA_STOPS", "description": "x, y, z points the camera path curves through" },
    { "name": "TARGET_STOPS", "description": "x, y, z points the look-at target curves through" },
    { "name": "FOV_KEYS", "description": "Field of view at each stop; a wide value next to a narrow one gives a dolly zoom" }
  ],
  "interaction": "scroll",
  "settleMs": 2200,
  "files": ["index.html", "main.js"]
}
```

### `index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Camera Spline</title>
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
      html,
      body {
        background: #07080a;
      }
      .stage {
        position: fixed;
        inset: 0;
        z-index: 0;
      }
      .stage canvas {
        width: 100%;
        height: 100%;
      }
      .vignette {
        position: fixed;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background:
          linear-gradient(to bottom, rgba(7, 8, 10, 0.75), transparent 28%, transparent 70%, rgba(7, 8, 10, 0.8)),
          radial-gradient(120% 90% at 50% 50%, transparent 55%, rgba(7, 8, 10, 0.7));
      }
      .grain {
        position: fixed;
        inset: -50%;
        z-index: 2;
        pointer-events: none;
        opacity: 0.16;
        background: url('/assets/noise.png') repeat;
        background-size: 360px;
        mix-blend-mode: overlay;
        animation: grain 0.9s steps(4) infinite;
      }
      @keyframes grain {
        to {
          transform: translate(6%, -4%);
        }
      }
      .caption {
        position: fixed;
        z-index: 3;
        max-width: 34rem;
        opacity: 0;
        visibility: hidden;
      }
      .caption.center {
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        text-align: center;
        max-width: 48rem;
      }
      .caption.left {
        left: 6vw;
        top: 24vh;
        text-shadow: 0 2px 24px rgba(7, 8, 10, 0.75), 0 0 2px rgba(7, 8, 10, 0.6);
      }
      .caption.right {
        right: 6vw;
        bottom: 18vh;
        text-align: right;
      }
      .caption h2 {
        margin: 0;
        font: 300 clamp(2.6rem, 7.2vw, 7.4rem) / 0.92 var(--wide);
        font-stretch: 112%;
        letter-spacing: -0.035em;
        text-transform: uppercase;
      }
      .caption h2 em {
        font: italic 400 0.82em / 0.92 var(--serif);
        text-transform: none;
        letter-spacing: -0.02em;
        color: #ffb38a;
      }
      .caption p {
        margin: 1.1rem 0 0;
        font: 400 1rem / 1.5 var(--sans);
        color: #b9bcc4;
        max-width: 26rem;
      }
      .caption.right p,
      .caption.center p {
        margin-left: auto;
      }
      .caption.center p {
        margin: 1.1rem auto 0;
      }
      .rail {
        position: fixed;
        z-index: 3;
        left: 6vw;
        bottom: 6vh;
        width: 200px;
      }
      .rail .label {
        display: flex;
        justify-content: space-between;
        margin-bottom: 10px;
        font: 500 11px / 1 var(--sans);
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: #8c9099;
      }
      .rail .label b {
        font: 500 11px / 1 ui-monospace, SFMono-Regular, Menlo, monospace;
        color: #f4f1ea;
      }
      .rail .track {
        position: relative;
        height: 1px;
        background: rgba(244, 241, 234, 0.18);
      }
      .rail .fill {
        position: absolute;
        inset: 0 auto 0 0;
        width: 100%;
        transform-origin: 0 50%;
        transform: scaleX(0);
        background: #ffb38a;
      }
      .track {
        position: relative;
        z-index: 4;
        height: 700vh;
      }
    </style>
  </head>
  <body>
    <div class="stage" aria-hidden="true"></div>
    <div class="vignette" aria-hidden="true"></div>
    <div class="grain" aria-hidden="true"></div>

    <section class="caption center" data-caption>
      <h2>Form in<br /><em>motion</em></h2>
      <p>The camera rides a spline through the scene while the scroll decides where it is along the path.</p>
    </section>
    <section class="caption left" data-caption>
      <h2>Orbit</h2>
      <p>Each stop frames the sculpture from a new angle as the field of view opens and closes.</p>
    </section>
    <section class="caption center" data-caption>
      <h2><em>Arrival</em></h2>
      <p>A final wide shot ends the move where the next section begins.</p>
    </section>

    <div class="rail" aria-hidden="true">
      <div class="label"><span>Shot progress</span><b data-readout>000</b></div>
      <div class="track"><div class="fill" data-fill></div></div>
    </div>

    <div class="track" data-track></div>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

### `main.js`

```js
/**
 * Scroll-scrubbed camera on a Catmull-Rom spline.
 *
 * The camera position and its look-at target each follow their own spline, so the move and
 * the framing are composed independently. Field of view is keyed along the same progress,
 * which is what gives the "dolly zoom" feel at the second stop.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const CAMERA_STOPS = [
  [0, 1.6, 15],
  [8.5, 3.4, 6.5],
  [0, 13, 12],
];
const TARGET_STOPS = [
  [0, 1.5, 0],
  [-3.6, 1.7, 0.4],
  [0, 2.2, 0],
];
const FOV_KEYS = [38, 56, 42]; // one per camera stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07080a');
scene.fog = new THREE.FogExp2('#07080a', 0.034);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 120);

const chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde6, metalness: 1, roughness: 0.12 });
const matte = new THREE.MeshStandardMaterial({ color: 0x14161b, metalness: 0.2, roughness: 0.55 });
const ember = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff3d00, emissiveIntensity: 2.4, roughness: 0.4 });

// The sculpture: one large knot, smaller knots around it, and a field of pillars.
const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(2.1, 0.62, 300, 48, 2, 3), chrome);
hero.position.set(0, 2.2, 0);
scene.add(hero);
[[5.5, 0.6, -4, 0.7], [-5.2, 4.4, -3.2, 0.55], [3.8, 6.6, -6.5, 0.42]].forEach(([x, y, z, radius]) => {
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(radius, radius * 0.34, 200, 32), chrome);
  knot.position.set(x, y, z);
  scene.add(knot);
});
const count = 190;
const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1, 0.5), matte, count);
const dummy = new THREE.Object3D();
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < count; index++) {
  const angle = random() * Math.PI * 2;
  const distance = 11 + random() * 34;
  dummy.position.set(Math.cos(angle) * distance, random() * 9 - 5.5, Math.sin(angle) * distance - 6);
  dummy.scale.set(1, 2 + random() * 17, 1);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pillars.setMatrixAt(index, dummy.matrix);
}
scene.add(pillars);
const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 12), ember, 40);
for (let index = 0; index < 40; index++) {
  const angle = random() * Math.PI * 2;
  const distance = 9 + random() * 26;
  dummy.position.set(Math.cos(angle) * distance, random() * 12 - 3, Math.sin(angle) * distance - 6);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  beacons.setMatrixAt(index, dummy.matrix);
}
scene.add(beacons);
scene.add(new THREE.DirectionalLight(0xfff1e0, 1.6).translateX(6).translateY(10).translateZ(8));
const rim = new THREE.PointLight(0xff5a1f, 60, 40, 2);
rim.position.set(-7, 3, 5);
scene.add(rim);

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const fovCurve = new THREE.CatmullRomCurve3(FOV_KEYS.map((fov) => new THREE.Vector3(fov, 0, 0)), false, 'centripetal');

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const position = new THREE.Vector3();
const target = new THREE.Vector3();

// One timeline drives the camera and every caption, so scroll progress maps to the same
// moment for all of them. Its total duration is 1 by construction.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera is on a stop and crossfade while it travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: ease in and out between stops so the camera lingers on each framing.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop((time) => {
  const progress = dwell(move.progress);
  cameraPath.getPointAt(progress, position);
  targetPath.getPointAt(progress, target);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.fov = fovCurve.getPointAt(progress).x;
  camera.updateProjectionMatrix();
  hero.rotation.y = time * 0.00012;
  hero.rotation.x = Math.sin(time * 0.0001) * 0.2;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

## 2. `text.line-mask-reveal` — SplitText lines revealed through masks, editorial typography

Folder: `patterns/text/line-mask-reveal/`

### `pattern.json`

```json
{
  "summary": "Headlines and short passages are split into lines, each wrapped in a clipped mask, and rise into view one after another when the block scrolls into the viewport. The classic editorial entrance.",
  "tags": ["scroll", "text", "reveal", "editorial"],
  "libs": ["gsap", "ScrollTrigger", "SplitText"],
  "knobs": [
    { "name": "DURATION", "description": "Seconds for one line to arrive" },
    { "name": "STAGGER", "description": "Seconds between successive lines" },
    { "name": "EASE", "description": "Arrival curve; a strong out-quad or out-power curve reads best" },
    { "name": "START", "description": "ScrollTrigger start position for when a block begins revealing" },
    { "name": "ONCE", "description": "Play only on first entry, or replay on each entry" }
  ],
  "interaction": "scroll",
  "settleMs": 1800,
  "files": ["index.html", "main.js"]
}
```

### `index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Line Mask Reveal</title>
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
      body {
        background: #f2eee6;
        color: #17150f;
      }
      .page {
        max-width: 1240px;
        margin: 0 auto;
        padding: 8vh 5vw 16vh;
      }
      .kicker {
        display: flex;
        justify-content: space-between;
        margin-bottom: 9vh;
        font: 500 12px / 1 var(--sans);
        letter-spacing: 0.2em;
        text-transform: uppercase;
        color: #7b7566;
      }
      h1 {
        margin: 0 0 9vh;
        max-width: 17ch;
        font: 300 clamp(3rem, 8.4vw, 8.6rem) / 0.94 var(--wide);
        font-stretch: 108%;
        letter-spacing: -0.04em;
      }
      h1 em {
        font: italic 400 0.9em / 0.94 var(--serif);
        letter-spacing: -0.03em;
        color: #b8451a;
      }
      .lede {
        margin: 0 0 16vh auto;
        max-width: 44ch;
        font: 400 clamp(1.25rem, 2.1vw, 1.8rem) / 1.42 var(--serif);
      }
      .columns {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 4vw;
        margin-bottom: 16vh;
      }
      .columns h2 {
        margin: 0 0 1.2rem;
        font: 600 13px / 1 var(--sans);
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      .columns p {
        margin: 0;
        font: 400 1.02rem / 1.72 var(--sans);
        color: #3d392f;
      }
      .pull {
        margin: 0 auto 18vh;
        max-width: 24ch;
        text-align: center;
        font: 400 clamp(2.2rem, 5.4vw, 5.2rem) / 1.08 var(--wide);
        font-stretch: 118%;
        letter-spacing: -0.035em;
      }
      .outro {
        display: grid;
        grid-template-columns: 1fr 1.4fr;
        gap: 4vw;
        align-items: start;
      }
      .outro h2 {
        margin: 0;
        font: 300 clamp(2rem, 4.6vw, 4.4rem) / 1 var(--wide);
        letter-spacing: -0.035em;
      }
      .outro p {
        margin: 0;
        font: 400 1.14rem / 1.75 var(--sans);
        color: #3d392f;
      }
    </style>
  </head>
  <body>
    <main class="page">
      <div class="kicker"><span>Field Notes</span><span>Issue 04 — Motion</span></div>

      <h1 data-reveal>Design is the <em>silence</em> between two moves</h1>

      <p class="lede" data-reveal>
        A line mask reveal lets each line of type surface from its own clipped track. The eye
        reads the text in the order it arrives, so the sentence lands with the rhythm of speech.
      </p>

      <div class="columns">
        <div data-reveal>
          <h2>Timing</h2>
          <p>Lines enter a beat apart. Too fast and the text pops; too slow and the reader waits for you. Eight hundredths of a second per line is the sweet spot for editorial copy.</p>
        </div>
        <div data-reveal>
          <h2>Easing</h2>
          <p>A strong exit curve makes each line arrive decisively and settle softly. The mask hides the first part of the travel, so what the reader sees is only the graceful end of the move.</p>
        </div>
        <div data-reveal>
          <h2>When to use it</h2>
          <p>Headlines, ledes and pull quotes. Body paragraphs are better served by a quiet fade or no motion at all, so the page keeps a hierarchy of attention.</p>
        </div>
      </div>

      <p class="pull" data-reveal>Reveal what matters. Let the rest simply be there.</p>

      <div class="outro">
        <h2 data-reveal>Set up once, read forever</h2>
        <p>
          Split after the fonts are ready so the lines break where the reader will see them
          break. Re-split on resize so a narrower or wider viewport never reveals half a line.
          Keep the original text accessible to assistive technology, and respect a reader who
          asks for less motion by showing the text without the entrance.
        </p>
      </div>
    </main>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

### `main.js`

```js
/**
 * Line mask reveal: text is split into lines after the fonts are ready, each line is wrapped
 * in a clipped mask, and the line rises into view when its block enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for one line to arrive
const STAGGER = 0.08; // seconds between lines
const EASE = 'power4.out';
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-reveal]').forEach((element) => {
    // autoSplit re-splits when the width or fonts change; onSplit returns the animation so
    // SplitText can revert and replay it cleanly after a re-split.
    const split = SplitText.create(element, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 115,
          duration: DURATION,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: ONCE },
        });
      },
    });
    if (reduced) split.revert();
  });
});
```

## 3. `canvas.terminal` — pure canvas 2D driven by a clock, no library

Folder: `patterns/canvas/terminal/`

### `pattern.json`

```json
{
  "summary": "A terminal types commands character by character, streams check-marked output, runs a counter and fills a progress bar, with a block cursor blinking at the prompt. The whole transcript is a pure function of a clock, so it warms up, loops and seeks without state. Use it as the hero of a developer-tool or CLI landing page.",
  "tags": ["time", "canvas", "text", "terminal", "typing", "cli", "hero", "dark"],
  "libs": ["css"],
  "knobs": [
    { "name": "SCRIPT", "description": "Transcript to play: commands, output lines, counters, tasks with a progress bar and gaps" },
    { "name": "CPS", "description": "Characters per second while a command is typed" },
    { "name": "LINE_PAUSE", "description": "Seconds an output line holds the stage before the next step" },
    { "name": "GAP", "description": "Seconds of blank line before a new command" },
    { "name": "BAR_AFTER", "description": "Tasks longer than this many seconds get a progress bar" },
    { "name": "BAR_CELLS", "description": "Cells in the progress bar" },
    { "name": "HOLD", "description": "Seconds the finished transcript stays before it fades and restarts" },
    { "name": "BLINK", "description": "Seconds the cursor stays on, then off" },
    { "name": "WARMUP", "description": "Seconds of script already on screen when the page opens" }
  ],
  "interaction": "time",
  "minChange": 0.0005,
  "files": ["index.html", "main.js"]
}
```

### `index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Terminal</title>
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
      html,
      body {
        background: #0b0d11;
      }
      .hero {
        position: relative;
        min-height: 100vh;
        overflow: hidden;
      }
      .scene {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
      }
      .copy {
        position: absolute;
        z-index: 2;
        left: 6vw;
        top: 50%;
        transform: translateY(-50%);
        max-width: 30rem;
      }
      .kicker {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        margin: 0 0 1.5rem;
        font: 500 12px / 1 var(--sans);
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: #7d8796;
      }
      .kicker::before {
        content: '';
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #5eea7a;
        box-shadow: 0 0 0 4px rgba(94, 234, 122, 0.16);
      }
      h1 {
        margin: 0;
        font: 600 clamp(2.8rem, 5vw, 5.4rem) / 1 var(--sans);
        letter-spacing: -0.045em;
        text-wrap: balance;
      }
      h1 em {
        font-style: normal;
        color: #5eea7a;
      }
      .lede {
        margin: 1.6rem 0 0;
        max-width: 34ch;
        font: 400 1.06rem / 1.6 var(--sans);
        color: #9aa4b2;
      }
      .install {
        display: inline-flex;
        align-items: center;
        gap: 0.8rem;
        margin-top: 2.2rem;
        padding: 0.75rem 1rem;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        background: #11141a;
        font: 500 14px / 1 ui-monospace, SFMono-Regular, Menlo, monospace;
        color: #e9edf3;
      }
      .install span {
        color: #5eea7a;
      }
      @media (max-width: 960px) {
        .hero {
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          min-height: 100svh;
        }
        .copy {
          position: relative;
          top: auto;
          left: auto;
          transform: none;
          padding: 12vh 6vw 2rem;
        }
      }
    </style>
  </head>
  <body>
    <section class="hero">
      <canvas class="scene" data-canvas aria-hidden="true"></canvas>

      <div class="copy">
        <p class="kicker">Forge CLI · release 3.2</p>
        <h1>Ship it from the <em>prompt</em></h1>
        <p class="lede">
          One binary, no config. Forge bundles, tests and deploys a project from a single
          command and prints exactly what it did.
        </p>
        <code class="install"><span>$</span>npm i -g @forge/cli</code>
      </div>
    </section>
    <script type="module" src="./main.js"></script>
  </body>
</html>
```

### `main.js`

```js
/**
 * Terminal. The transcript is compiled into a list of timed events (typed command, output
 * line, counter, task with a progress bar) and every frame is a pure function of the clock:
 * typed characters, counters and the blinking block cursor are all read off that list, so the
 * sequence can be warm-started, looped or seeked without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRIPT = [
  ['cmd', 'forge init'],
  ['out', 'Detected SvelteKit · 214 files'],
  ['out', 'Wrote forge.toml'],
  ['out', 'Linked atlas.forge.dev'],
  ['gap'],
  ['cmd', 'forge test --coverage'],
  ['count', 'Running specs', 0.9, 148],
  ['gap'],
  ['cmd', 'forge deploy --prod'],
  ['task', 'Bundling 214 modules', 2.8, 'Bundled 214 modules in 2.8s'],
  ['task', 'Promoting to 12 edge regions', 0.9, 'Edge functions live · 12 regions'],
  ['out', 'Live at https://atlas.forge.dev'],
];
const CPS = 44; // characters per second while a command is typed
const LINE_PAUSE = 0.22; // seconds an output line holds the stage before the next step
const GAP = 0.32; // seconds of blank line before a new command
const BAR_AFTER = 1.2; // tasks that run longer than this many seconds get a progress bar
const BAR_CELLS = 14; // cells in the progress bar
const HOLD = 2.8; // seconds the finished transcript stays before it fades
const FADE = 0.45; // seconds the fade takes, then the transcript restarts
const BLINK = 0.53; // seconds the cursor stays on, then off
const WARMUP = 1.2; // seconds of script already on screen when the page opens
const FONT = 15; // px size of the terminal text in a 720px-tall hero
const LEADING = 27; // px between two lines
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = {
  panel: '#11141a', chrome: '#0d1015', edge: 'rgba(255, 255, 255, 0.1)', ink: '#e9edf3',
  text: '#aab3c0', dim: '#5f6977', path: '#7aa7ff', ok: '#5eea7a', run: '#ffc247', track: '#222831',
};
const DOTS = ['#ff5f57', '#febc2e', '#28c840'];
// ---------------------------------------------------------------------------------------------

// Compile the script: every step gets a start, an end and the rows it occupies.
const events = [];
let clock = 0;
let rows = 1; // the resting prompt at the end
for (let [kind, text = '', duration = 0, extra = 0] of SCRIPT) {
  if (kind === 'gap') {
    clock += GAP;
    rows++;
    continue;
  }
  if (kind === 'cmd') duration = text.length / CPS;
  if (kind === 'out') duration = LINE_PAUSE;
  const bar = kind === 'task' && duration > BAR_AFTER;
  events.push({ at: clock, done: clock + duration, kind, text, duration, extra, bar });
  clock += duration;
  rows += 1 + (bar ? 1 : 0);
}
const END = clock; // when the resting prompt appears
const LOOP = END + HOLD + FADE;

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const panel = { x: 0, y: 0, w: 0, h: 0, header: 0, footer: 0, pad: 0, scroll: 0 };
let width = 1;
let height = 1;
let unit = 1;
let font = FONT;
let leading = LEADING;
let charW = 9;
let glow = null;
const two = (value) => String(value).padStart(2, '0');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));
  font = Math.round(FONT * unit);
  leading = Math.round(LEADING * unit);
  ctx.font = `${font}px ${MONO}`;
  charW = ctx.measureText('0').width;
  panel.header = Math.round(40 * unit);
  panel.footer = Math.round(32 * unit);
  panel.pad = Math.round(22 * unit);
  const inset = Math.round(48 * unit);
  const box = copy.getBoundingClientRect();
  const side = width >= 960;
  panel.x = side ? Math.max(width * 0.47, box.right + inset) : inset;
  panel.y = side ? Math.round(height * 0.12) : Math.round(box.bottom + inset * 0.6);
  panel.w = width - panel.x - inset;
  panel.h = (side ? height - panel.y : height - inset) - panel.y;
  const fit = Math.floor((panel.h - panel.header - panel.footer - panel.pad * 1.6) / leading);
  panel.scroll = Math.max(0, rows - fit);
  glow = ctx.createRadialGradient(panel.x, panel.y + panel.h, 0, panel.x, panel.y + panel.h, Math.max(width, height) * 0.7);
  glow.addColorStop(0, 'rgba(94, 234, 122, 0.1)');
  glow.addColorStop(1, 'rgba(94, 234, 122, 0)');
}

function render(now) {
  const time = (now + WARMUP) % LOOP;
  const fade = Math.min(1, (LOOP - time) / FADE);
  const blink = now % (BLINK * 2) < BLINK;
  const { x, y, w, h, header, footer, pad } = panel;
  const left = x + pad;
  const top = y + header + pad;
  const base = (row) => top + (row + 0.76) * leading;
  const write = (str, col, row, color) => {
    ctx.fillStyle = color;
    ctx.fillText(str, left + col * charW, base(row));
  };
  const marker = (row, done) => write(done ? '✓' : '▸', 2, row, done ? PALETTE.ok : PALETTE.run);
  const prompt = (row) => {
    write('~/atlas', 0, row, PALETTE.path);
    write('$', 9, row, PALETTE.dim);
  };

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // The window: body, title bar and status bar.
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 12 * unit);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = PALETTE.chrome;
  ctx.fillRect(x, y, w, header);
  ctx.fillRect(x, y + h - footer, w, footer);
  ctx.fillStyle = PALETTE.edge;
  ctx.fillRect(x, y + header, w, 1);
  ctx.fillRect(x, y + h - footer - 1, w, 1);
  ctx.restore();

  // Title bar: traffic lights, a title and a pulsing "live" lamp.
  for (let index = 0; index < 3; index++) {
    ctx.fillStyle = DOTS[index];
    ctx.beginPath();
    ctx.arc(x + (20 + index * 20) * unit, y + header / 2, 5.5 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `500 ${Math.round(12 * unit)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('forge — atlas — zsh', x + w / 2, y + header * 0.64);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ok;
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 3);
  ctx.fillText('● live', x + w - pad, y + header * 0.64);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('zsh · node 22.4 · 0 errors', left, y + h - footer * 0.36);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${two(Math.floor(now / 60))}:${two(Math.floor(now % 60))}.${String(Math.floor((now * 1000) % 1000)).padStart(3, '0')}`, x + w - pad, y + h - footer * 0.36);

  // The transcript.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + header, w, h - header - footer);
  ctx.clip();
  ctx.textAlign = 'left';
  ctx.font = `${font}px ${MONO}`;
  ctx.globalAlpha = fade;
  let row = -panel.scroll;
  let cursorRow = 0;
  let cursorCol = -1;
  let typing = false;
  for (let index = 0; index < events.length; index++) {
    const event = events[index];
    if (event.at > time) break;
    const running = time < event.done;
    const onStage = index === events.length - 1 || time < events[index + 1].at;
    if (event.kind === 'cmd') {
      prompt(row);
      const count = running ? Math.min(event.text.length, Math.floor((time - event.at) * CPS)) : event.text.length;
      write(event.text.slice(0, count), 11, row, PALETTE.ink);
      if (onStage || running) {
        cursorRow = row;
        cursorCol = 11 + count;
        typing = running;
      }
      row++;
    } else if (event.kind === 'out') {
      marker(row, true);
      write(event.text, 4, row, PALETTE.text);
      if (onStage) {
        cursorRow = row;
        cursorCol = 4 + event.text.length + 1;
      }
      row++;
    } else if (event.kind === 'count') {
      marker(row, !running);
      const progress = Math.min(1, (time - event.at) / event.duration);
      write(running ? `${event.text}  ${String(Math.floor(progress * event.extra)).padStart(3)} / ${event.extra}` : `${event.extra} specs · 0 failed · ${event.duration.toFixed(1)}s`, 4, row, PALETTE.text);
      row++;
    } else {
      marker(row, !running);
      write(running ? event.text : event.extra, 4, row, running ? PALETTE.ink : PALETTE.text);
      row++;
      if (event.bar) {
        const progress = running ? Math.min(1, (time - event.at) / event.duration) : 1;
        const filled = progress * BAR_CELLS;
        for (let cell = 0; cell < BAR_CELLS; cell++) {
          const share = Math.max(0, Math.min(1, filled - cell));
          const cellX = left + (4 + cell) * charW + 1;
          const cellY = base(row) - font * 0.62;
          ctx.globalAlpha = fade;
          ctx.fillStyle = PALETTE.track;
          ctx.fillRect(cellX, cellY, charW - 3, font * 0.66);
          if (share > 0) {
            ctx.globalAlpha = share * fade;
            ctx.fillStyle = PALETTE.ok;
            ctx.fillRect(cellX, cellY, charW - 3, font * 0.66);
          }
        }
        ctx.globalAlpha = fade;
        write(`${String(Math.round(progress * 100)).padStart(3)}%  ${(running ? time - event.at : event.duration).toFixed(1)}s`, 4 + BAR_CELLS + 1, row, PALETTE.dim);
        row++;
      }
    }
  }
  if (time >= END) {
    prompt(row);
    cursorRow = row;
    cursorCol = 11;
  }
  if (cursorCol >= 0 && (typing || blink)) {
    ctx.globalAlpha = fade;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(left + cursorCol * charW, base(cursorRow) - font * 0.78, charW - 1, font);
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```
