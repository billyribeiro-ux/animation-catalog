/**
 * Particle morph.
 *
 * One geometry carries three sets of positions for the same points — a sphere, a trefoil
 * knot and a flat ring — as three attributes. The vertex shader mixes between them with a
 * per-point stagger, so points leave in waves, bulge outward and twist on the way. Scroll
 * scrubs the two morphs; a little breathing and a slow sway keep the rest states alive.
 * Nothing is re-uploaded after the first frame: the morph is pure shader math.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 20000; // points, reused for every body
const RADIUS = 2.15; // radius of the first body, a sphere
const KNOT_SCALE = 0.68; // size of the trefoil curve the second body is threaded on
const KNOT_TUBE = 0.4; // radius of the tube around that curve
const RING = { inner: 1.35, outer: 2.6, thickness: 0.06 }; // third body: a flat, banded ring
const MORPH_WINDOWS = [
  [0.16, 0.42],
  [0.58, 0.84],
]; // scroll ranges of the two morphs
const STAGGER = 0.4; // share of a morph spent easing points in and out of step
const ARC = 0.9; // how far points bulge outward in mid-flight, in world units
const SWIRL = 1.1; // radians points twist around the vertical axis in mid-flight
const WOBBLE = 0.22; // vertical ripple in mid-flight, in world units
const SIZE = 30; // sprite size at the focal distance, in pixels
const TURNS = 2.0; // radians of yaw added by one full scroll
const OFFSET_X = 2.44; // shifts the bodies right of the copy; the plate in the CSS assumes it
const SCRUB = 1; // seconds the points lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const steps = [...document.querySelectorAll('[data-step]')];
const figures = [...document.querySelectorAll('.fig span')];
const fill = document.querySelector('[data-fill]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 9.5);

// Seeded so the bodies look the same on every load.
let seed = 23;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const sphere = new Float32Array(COUNT * 3);
const knot = new Float32Array(COUNT * 3);
const ring = new Float32Array(COUNT * 3);
const rand = new Float32Array(COUNT);
const tint = new Float32Array(COUNT);
const scale = new Float32Array(COUNT);

const golden = Math.PI * (3 - Math.sqrt(5));
const trefoil = (t, out) => out.set(Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t));
const centre = new THREE.Vector3();
const ahead = new THREE.Vector3();
const tangent = new THREE.Vector3();
const normal = new THREE.Vector3();
const binormal = new THREE.Vector3();
const axis = new THREE.Vector3(0.2, 1, 0.1).normalize();

// Density of the ring across its width: fine grooves with two clean gaps.
const band = (rho) =>
  (0.45 + 0.55 * Math.pow(Math.abs(Math.sin(rho * 46)), 1.5)) *
  (1 - Math.exp(-(((rho - 0.44) / 0.03) ** 2))) *
  (1 - 0.95 * Math.exp(-(((rho - 0.79) / 0.018) ** 2))) *
  smooth(rho / 0.1);

for (let index = 0; index < COUNT; index++) {
  // Sphere: a Fibonacci lattice, so the points are evenly spread.
  const y = 1 - (2 * index) / (COUNT - 1);
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = golden * index;
  sphere.set([Math.cos(theta) * r * RADIUS, y * RADIUS, Math.sin(theta) * r * RADIUS], index * 3);

  // Knot: points scattered on the surface of a tube that follows a trefoil curve.
  const t = (index / COUNT) * Math.PI * 2;
  trefoil(t, centre);
  trefoil(t + 0.002, ahead);
  tangent.subVectors(ahead, centre).normalize();
  normal.crossVectors(tangent, axis).normalize();
  binormal.crossVectors(tangent, normal).normalize();
  const phi = random() * Math.PI * 2;
  const across = Math.cos(phi) * KNOT_TUBE;
  const around = Math.sin(phi) * KNOT_TUBE;
  knot.set(
    [
      centre.x * KNOT_SCALE + normal.x * across + binormal.x * around,
      centre.y * KNOT_SCALE + normal.y * across + binormal.y * around,
      centre.z * KNOT_SCALE + normal.z * across + binormal.z * around,
    ],
    index * 3,
  );

  // Ring: three turns around the disc so neighbouring points stay neighbours.
  const angle = (index / COUNT) * Math.PI * 6 + (random() - 0.5) * 0.05;
  let rho = random();
  while (random() > band(rho)) rho = random();
  const radius = RING.inner + rho * (RING.outer - RING.inner);
  ring.set([Math.cos(angle) * radius, Math.sin(angle) * radius, (random() - 0.5) * RING.thickness], index * 3);

  const ember = random() < 0.08;
  rand[index] = random();
  tint[index] = ember ? random() * 0.08 : 0.08 + random() * 0.92;
  scale[index] = (0.7 + Math.pow(random(), 1.5) * 0.9) * (ember ? 1.25 : 1);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(sphere, 3));
geometry.setAttribute('aKnot', new THREE.BufferAttribute(knot, 3));
geometry.setAttribute('aRing', new THREE.BufferAttribute(ring, 3));
geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
geometry.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));

const uniforms = {
  uMorph: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uSize: { value: SIZE },
  uPixelRatio: { value: renderer.getPixelRatio() },
  uInk: { value: new THREE.Color('#17150f') },
  uPaper: { value: new THREE.Color('#f2ebdf') },
  uEmber: { value: new THREE.Color('#d9481c') },
  uMist: { value: new THREE.Color('#4d5c70') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STAGGER, ARC, SWIRL, WOBBLE },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform vec2 uMorph;
    uniform float uTime;
    uniform float uSize;
    uniform float uPixelRatio;
    uniform vec3 uPaper;

    attribute vec3 aKnot;
    attribute vec3 aRing;
    attribute float aRand;
    attribute float aTint;
    attribute float aScale;

    varying float vAlpha;
    varying float vFog;
    varying float vFlight;
    varying float vTint;

    vec2 turn(vec2 v, float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c) * v;
    }

    // Ease a point into and out of step with its neighbours.
    float stage(float progress, float seed) {
      return smoothstep(0.0, 1.0, clamp((progress - seed * STAGGER) / (1.0 - STAGGER), 0.0, 1.0));
    }

    // Travel between two bodies: points bulge outward and twist around the vertical mid-flight.
    vec3 travel(vec3 from, vec3 to, float p, float seed) {
      float lift = sin(p * 3.14159265);
      vec3 pos = mix(from, to, p);
      pos += normalize(pos + vec3(0.001, 0.0, 0.0)) * lift * ARC * (0.25 + seed);
      pos.xz = turn(pos.xz, lift * SWIRL * (seed - 0.5));
      pos.y += sin(seed * 43.0 + p * 6.2831853) * lift * WOBBLE;
      return pos;
    }

    void main() {
      float first = stage(uMorph.x, aRand);
      float second = stage(uMorph.y, fract(aRand * 7.31));
      vec3 pos = travel(position, aKnot, first, aRand);
      pos = travel(pos, aRing, second, fract(aRand * 7.31));

      // Idle breathing, so a resting body never looks frozen.
      pos += vec3(sin(uTime * 0.9 + aRand * 90.0), cos(uTime * 0.7 + aRand * 60.0), sin(uTime * 0.8 + aRand * 30.0)) * 0.012;

      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mv;

      float distanceToCamera = -mv.z;
      // The denser a body is, the smaller its points, so all three read as stipple.
      float bodySize = mix(1.0, 0.8, first) * mix(1.0, 0.7, second);
      gl_PointSize = max(uSize * uPixelRatio * aScale * bodySize / distanceToCamera, 1.5);

      // Far points fade towards the paper; points in flight warm up.
      float fog = smoothstep(7.8, 12.4, distanceToCamera);
      float flight = max(sin(first * 3.14159265), sin(second * 3.14159265));
      vAlpha = (1.0 - fog * 0.7) * (0.7 + 0.3 * aScale);
      vFog = fog;
      vFlight = flight;
      vTint = aTint;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uInk;
    uniform vec3 uPaper;
    uniform vec3 uEmber;
    uniform vec3 uMist;

    varying float vAlpha;
    varying float vFog;
    varying float vFlight;
    varying float vTint;

    void main() {
      float radius = length(gl_PointCoord - 0.5) * 2.0;
      if (radius > 1.0) discard;
      vec3 base = vTint < 0.08 ? uEmber : (vTint < 0.22 ? uMist : uInk);
      vec3 color = mix(base, uEmber, vFlight * 0.35);
      color = mix(color, uPaper, vFog * 0.9);
      float alpha = (1.0 - smoothstep(0.2, 1.0, radius)) * vAlpha;
      gl_FragColor = vec4(color, alpha);
      #include <colorspace_fragment>
    }
  `,
});

const group = new THREE.Group();
group.position.x = OFFSET_X;
const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
group.add(points);
scene.add(group);

// Progress lives on a plain object so one timeline can scrub the morph and every chapter.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Chapters hold while a body is at rest and crossfade while the points travel.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -12, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

let active = 0;
const markActive = (index) => {
  if (index === active) return;
  active = index;
  steps.forEach((step, at) => step.classList.toggle('active', at === index));
  figures.forEach((figure, at) => figure.classList.toggle('active', at === index));
};
markActive(0);

renderer.setAnimationLoop((time) => {
  const progress = state.progress;
  const seconds = time * 0.001;
  uniforms.uTime.value = seconds;
  MORPH_WINDOWS.forEach(([from, to], index) => {
    uniforms.uMorph.value.setComponent(index, smooth((progress - from) / (to - from)));
  });

  // The yaw earned from scrolling unwinds as the ring forms, so the disc settles square to
  // the camera and only sways from there.
  const tilt = smooth((progress - 0.5) / 0.36);
  group.rotation.y = 0.25 * Math.sin(seconds * 0.2) + (1 - tilt) * progress * TURNS;
  group.rotation.x = -0.18 + tilt * (-0.5 + 0.08 * Math.sin(seconds * 0.3));

  markActive(Math.round(progress * 2));
  fill.style.transform = 'scaleX(' + progress + ')';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uPixelRatio.value = renderer.getPixelRatio();
});
