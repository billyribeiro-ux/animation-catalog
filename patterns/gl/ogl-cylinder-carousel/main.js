/**
 * Cylinder carousel. Eight prints, repeated twice, stand on the outside of a ring built from
 * OGL planes; scroll turns the ring so each print takes its turn at the front. A second mesh of
 * thin quads orbits inside the ring: line particles that stretch and brighten with scroll
 * velocity, and fade out as they come near the camera so they never cross the text.
 */
import { Renderer, Camera, Transform, Mesh, Program, Geometry, Plane, Texture } from 'ogl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the ring lags behind the scroll
const TURNS = 1.25; // revolutions of the ring over the full scroll; 2 prints per eighth turn
const KICK = 0.12; // radians of extra turn at full scroll velocity, like a flywheel
const RADIUS = 1; // radius of the ring, in world units
const DISTANCE = 1.8; // camera distance from the centre of the ring, in radii
const GAP = 0.18; // share of each ring segment left open between two prints
const ASPECT = 1.6; // print aspect ratio
const LINES = 220; // line particles around the ring
const LINE_PARALLAX = 1.4; // the lines orbit this many times faster than the ring turns
const LINE_DRIFT = 0.04; // radians per second the lines orbit when nothing scrolls
const FOV = 42;
// ---------------------------------------------------------------------------------------------

const ARTWORK = [
  ['Slow gradient', 'Silkscreen, three passes — 2024'],
  ['Arcs in rust', 'Silkscreen, two passes — 2023'],
  ['Signal stripes', 'Silkscreen, one pass — 2025'],
  ['Halftone field', 'Risograph, two passes — 2024'],
  ['Dune lines', 'Silkscreen, four passes — 2022'],
  ['Packet loss', 'Risograph, three passes — 2025'],
  ['Overprint', 'Letterpress, two passes — 2023'],
  ['Mosaic bloom', 'Silkscreen, five passes — 2024'],
];
const PAPER = [0.945, 0.922, 0.874];
const INK = 'vec3(0.106, 0.094, 0.075)';

const stage = document.querySelector('.stage');
const indexOut = document.querySelector('[data-index]');
const titleOut = document.querySelector('[data-title]');
const metaOut = document.querySelector('[data-meta]');
const currentOut = document.querySelector('[data-current]');
const marks = document.querySelector('[data-marks]');

const renderer = new Renderer({ dpr: Math.min(window.devicePixelRatio, 1.5), antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.gl.canvas);
const gl = renderer.gl;
// OGL has no clear-colour setter; the renderer clears with whatever the context holds.
gl.clearColor(...PAPER, 1);

const scene = new Transform();
const camera = new Camera(gl, { fov: FOV, aspect: window.innerWidth / window.innerHeight, near: 0.1, far: 40 });
camera.position.set(0, 0, DISTANCE * RADIUS);
// A camera on the positive z axis already looks down -z at the centre of the ring.
camera.setParent(scene);

const TAU = Math.PI * 2;
const COPIES = 2;
const COUNT = ARTWORK.length * COPIES;
const STEP = TAU / COUNT;

// --- The ring of prints -----------------------------------------------------------------------
const load = (source) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
const images = await Promise.all(ARTWORK.map((_, at) => load(`/assets/abstract-0${at + 1}.jpg`)));
const textures = images.map((image) => {
  const texture = new Texture(gl, { image });
  texture.minFilter = gl.LINEAR_MIPMAP_LINEAR;
  texture.magFilter = gl.LINEAR;
  texture.anisotropy = Math.min(4, renderer.parameters.maxAnisotropy);
  return texture;
});

// Each print is drawn as a mounted card: a cream margin and a hairline around the image.
const card = new Program(gl, {
  vertex: /* glsl */ `
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    precision highp float;
    uniform sampler2D uMap;
    uniform float uAspect;
    varying vec2 vUv;
    void main() {
      vec2 edge = min(vUv, 1.0 - vUv) * vec2(uAspect, 1.0);
      float toEdge = min(edge.x, edge.y);
      vec3 color = mix(texture2D(uMap, vUv).rgb, vec3(${PAPER.join(', ')}), step(toEdge, 0.016));
      color = mix(color, ${INK}, step(toEdge, 0.0035));
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: { uMap: { value: textures[0] }, uAspect: { value: ASPECT } },
});
const width = 2 * RADIUS * Math.sin(STEP / 2) * (1 - GAP);
const geometry = new Plane(gl, { width, height: width / ASPECT });
const ring = new Transform();
for (let at = 0; at < COUNT; at++) {
  const texture = textures[at % ARTWORK.length];
  const mesh = new Mesh(gl, { geometry, program: card });
  const angle = at * STEP;
  mesh.position.set(Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS);
  mesh.rotation.y = angle;
  // One program serves every card; each swaps in its own texture just before it is drawn.
  mesh.onBeforeRender(() => {
    card.uniforms.uMap.value = texture;
  });
  mesh.setParent(ring);
}
ring.setParent(scene);

// --- The line particles -----------------------------------------------------------------------
// One quad per line. The centre of the line, its direction along the orbit, which end and
// which side of the line this corner is, and a per-line random are baked into the attributes.
const lines = new Program(gl, {
  vertex: /* glsl */ `
    attribute vec3 position;
    attribute vec3 aDirection;
    attribute float aEnd;
    attribute float aSide;
    attribute float aRandom;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    uniform float uStretch;
    uniform float uLength;
    uniform float uWidth;
    varying float vAlpha;
    void main() {
      float span = uLength * (0.5 + aRandom) * (1.0 + uStretch * 7.0);
      vec3 point = position + aDirection * aEnd * span * 0.5;
      point.y += aSide * uWidth * 0.5 * (1.0 - aEnd * aEnd * 0.75);
      vec4 view = modelViewMatrix * vec4(point, 1.0);
      // Lines close to the camera would sweep across the headline and caption, so a line only
      // exists once it is more than a radius and a bit away.
      vAlpha = smoothstep(1.3, 2.0, -view.z) * (0.45 + 0.55 * aRandom);
      gl_Position = projectionMatrix * view;
    }
  `,
  fragment: /* glsl */ `
    precision highp float;
    uniform float uOpacity;
    varying float vAlpha;
    void main() {
      gl_FragColor = vec4(${INK}, vAlpha * uOpacity);
    }
  `,
  uniforms: { uStretch: { value: 0 }, uLength: { value: 0.085 }, uWidth: { value: 0.0034 }, uOpacity: { value: 0.34 } },
  transparent: true,
  depthWrite: false,
  cullFace: gl.NONE,
});
const positions = new Float32Array(LINES * 4 * 3);
const directions = new Float32Array(LINES * 4 * 3);
const ends = new Float32Array(LINES * 4);
const sides = new Float32Array(LINES * 4);
const randoms = new Float32Array(LINES * 4);
const indices = new Uint16Array(LINES * 6);
let seed = 5;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let at = 0; at < LINES; at++) {
  const angle = random() * TAU;
  const orbit = (0.5 + random() * 0.45) * RADIUS;
  const lift = (0.2 + random() * 0.3) * RADIUS * (random() < 0.5 ? -1 : 1);
  const centre = [Math.sin(angle) * orbit, lift, Math.cos(angle) * orbit];
  const direction = [Math.cos(angle), 0, -Math.sin(angle)];
  const luck = random();
  for (let corner = 0; corner < 4; corner++) {
    const at3 = (at * 4 + corner) * 3;
    positions.set(centre, at3);
    directions.set(direction, at3);
    ends[at * 4 + corner] = corner < 2 ? -1 : 1;
    sides[at * 4 + corner] = corner % 2 === 0 ? -1 : 1;
    randoms[at * 4 + corner] = luck;
  }
  indices.set([0, 1, 2, 2, 1, 3].map((corner) => at * 4 + corner), at * 6);
}
const streaks = new Mesh(gl, {
  program: lines,
  geometry: new Geometry(gl, {
    position: { size: 3, data: positions },
    aDirection: { size: 3, data: directions },
    aEnd: { size: 1, data: ends },
    aSide: { size: 1, data: sides },
    aRandom: { size: 1, data: randoms },
    index: { data: indices },
  }),
});
const orbit = new Transform();
streaks.setParent(orbit);
orbit.setParent(scene);

// --- Readouts ---------------------------------------------------------------------------------
ARTWORK.forEach(() => marks.appendChild(document.createElement('i')));
const marksOut = [...marks.children];

// --- Scroll -----------------------------------------------------------------------------------
// Progress lives on a plain object so ScrollTrigger can scrub it like any other value. The
// trigger's velocity is kept separately: it drives the flywheel kick and the line particles.
const move = { progress: 0 };
const velocity = { wanted: 0, current: 0, stamp: -Infinity };
gsap.to(move, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      velocity.wanted = gsap.utils.clamp(-1, 1, self.getVelocity() / 4000);
      velocity.stamp = performance.now();
    },
  },
});

const resize = () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.perspective({ aspect: camera.aspect });
};
window.addEventListener('resize', resize);

// --- Loop -------------------------------------------------------------------------------------
let shown = -1;
let previous = performance.now();
const started = previous;
const update = () => {
  const now = performance.now();
  const ease = 1 - Math.exp(-(Math.min(0.05, (now - previous) / 1000)) * 6);
  previous = now;
  // The velocity dies away a moment after the last scroll event, and the kick follows it.
  if (now - velocity.stamp > 120) velocity.wanted *= 0.8;
  velocity.current += (velocity.wanted - velocity.current) * ease;

  const turn = -move.progress * TURNS * TAU + velocity.current * KICK;
  ring.rotation.y = turn;
  orbit.rotation.y = turn * LINE_PARALLAX + ((now - started) / 1000) * LINE_DRIFT;

  const speed = Math.abs(velocity.current);
  lines.uniforms.uStretch.value = speed;
  lines.uniforms.uOpacity.value = 0.34 + speed * 0.6;

  // The print facing the camera names itself.
  const front = ((Math.round(-turn / STEP) % COUNT) + COUNT) % COUNT;
  const at = front % ARTWORK.length;
  if (at !== shown) {
    shown = at;
    const number = String(at + 1).padStart(2, '0');
    indexOut.textContent = number;
    titleOut.textContent = ARTWORK[at][0];
    metaOut.textContent = ARTWORK[at][1];
    currentOut.textContent = number;
    marksOut.forEach((mark, index) => mark.classList.toggle('on', index === at));
    gsap.fromTo('.caption', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out', overwrite: true });
  }

  renderer.render({ scene, camera });
  requestAnimationFrame(update);
};
update();
