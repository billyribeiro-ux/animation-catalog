/**
 * Particle type. Every point knows two places: where it starts in a loose cloud and where it
 * belongs inside the letterforms, which are triangulated outlines filled to a shallow depth
 * so the word is a volume rather than a surface. Scroll brings the points home with a
 * staggered arrival, then turns the finished word to show that depth.
 */
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TEXT = 'MOT\nION';
const COUNT = 24000;
const DEPTH = 0.16; // thickness of the word in ems: particles fill the letters, not just their faces
const CLOUD = [2.6, 1.6, 1.7]; // half-extents of the cloud the particles start in, in ems
const ARRIVE_BY = 0.45; // scroll progress at which every particle has reached its letter
const START_FORMED = 0.25; // share of the arrival already made before any scrolling
const TURN = 0.95; // radians the finished word turns over the rest of the scroll
const SIZE = 16; // particle size before perspective divides it by depth
const SCRUB = 1.2; // seconds the particles lag behind the scroll
const DISTANCE = 3.5; // camera distance to the centre of the word, in ems
const FRAME_SHIFT = 0.12; // share of the viewport the word sits right of centre, clear of the copy
const COLORS = ['#52f2d0', '#7c9dff']; // particle colour at the left and right of the word
const BACKGROUND = '#060913';
// ---------------------------------------------------------------------------------------------

// A compact geometric alphabet in typeface.json form, because the vendored three.js carries
// no font files: a 1000-unit em with a 700 cap height and a 150 stem.
const outline = (points) => points.map(([x, y], i) => `${i ? 'l' : 'm'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
// three.js reads a sub-path as solid when its signed area is positive, and as a hole when it is negative.
const contour = (points, solid) => {
  const area = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return (area > 0) === solid ? points : [...points].reverse();
};
const oval = (cx, cy, radius) =>
  Array.from({ length: 48 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    return [cx + radius * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.8, cy + radius * Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.8];
  });
const GLYPHS = {
  M: { ha: 760, o: outline(contour([[0, 0], [0, 700], [150, 700], [300, 400], [450, 700], [600, 700], [600, 0], [450, 0], [450, 387], [300, 87], [150, 387], [150, 0]], true)) },
  O: { ha: 790, o: `${outline(contour(oval(395, 350, 395), true))} ${outline(contour(oval(395, 350, 245), false))}` },
  T: { ha: 700, o: outline(contour([[0, 550], [225, 550], [225, 0], [375, 0], [375, 550], [600, 550], [600, 700], [0, 700]], true)) },
  I: { ha: 310, o: outline(contour([[0, 0], [0, 700], [150, 700], [150, 0]], true)) },
  N: { ha: 760, o: outline(contour([[0, 700], [150, 700], [450, 233], [450, 700], [600, 700], [600, 0], [450, 0], [150, 467], [150, 0], [0, 0]], true)) },
};
const font = new Font({ resolution: 1000, boundingBox: { yMin: 0, yMax: 700 }, underlineThickness: 60, glyphs: GLYPHS });

const readout = document.querySelector('[data-formed]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('[data-stage]').appendChild(renderer.domElement);

// Center the word on its bounding box, then triangulate each letter so points can be scattered
// over it in proportion to area.
const shapes = font.generateShapes(TEXT, 1);
const box = new THREE.Box2();
shapes.forEach((shape) => shape.getPoints(24).forEach((point) => box.expandByPoint(point)));
const center = box.getCenter(new THREE.Vector2());
const triangles = [];
let total = 0;
shapes.forEach((shape) => {
  const rim = shape.getPoints(24).map((point) => point.clone().sub(center));
  const holes = shape.holes.map((hole) => hole.getPoints(24).map((point) => point.clone().sub(center)));
  const vertices = [...rim, ...holes.flat()];
  THREE.ShapeUtils.triangulateShape(rim, holes).forEach(([a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    total += Math.abs((q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y)) / 2;
    triangles.push({ p, q, r, until: total });
  });
});

const target = new Float32Array(COUNT * 3);
const source = new Float32Array(COUNT * 3);
const delay = new Float32Array(COUNT);
const shade = new Float32Array(COUNT);
const scale = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  // A triangle chosen by area, then a uniform point inside it, pushed to a random depth.
  const { p, q, r } = triangles.find((triangle) => triangle.until >= Math.random() * total);
  let u = Math.random();
  let v = Math.random();
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  const x = p.x + (q.x - p.x) * u + (r.x - p.x) * v;
  const y = p.y + (q.y - p.y) * u + (r.y - p.y) * v;
  target.set([x, y, (Math.random() - 0.5) * DEPTH], i * 3);
  // The cloud: two uniforms averaged, which thins it toward the corners.
  source.set(CLOUD.map((extent) => (Math.random() + Math.random() - 1) * extent), i * 3);
  delay[i] = Math.random();
  shade[i] = (x + center.x - box.min.x) / (box.max.x - box.min.x);
  scale[i] = 0.6 + Math.random();
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(target, 3));
geometry.setAttribute('aSource', new THREE.BufferAttribute(source, 3));
geometry.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
geometry.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
geometry.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5); // vertices move in the shader

const uniforms = {
  uProgress: { value: START_FORMED },
  uTime: { value: 0 },
  uSize: { value: SIZE },
  uPixelRatio: { value: renderer.getPixelRatio() },
  uColorA: { value: new THREE.Color(COLORS[0]) },
  uColorB: { value: new THREE.Color(COLORS[1]) },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uProgress;
    uniform float uTime;
    uniform float uSize;
    uniform float uPixelRatio;
    attribute vec3 aSource;
    attribute float aDelay;
    attribute float aShade;
    attribute float aScale;
    varying float vShade;
    varying float vAlpha;

    void main() {
      // Each particle leaves on its own beat and eases into place.
      float arrival = clamp((uProgress - aDelay * 0.45) / 0.55, 0.0, 1.0);
      arrival = arrival * arrival * (3.0 - 2.0 * arrival);
      vec3 placed = mix(aSource, position, arrival);
      // A gentle breathing so the finished word never freezes.
      placed += 0.008 * vec3(
        sin(uTime * 0.9 + aDelay * 43.0 + placed.y * 11.0),
        cos(uTime * 0.7 + aDelay * 29.0 + placed.x * 9.0),
        sin(uTime * 0.8 + aDelay * 17.0)
      );
      vec4 view = modelViewMatrix * vec4(placed, 1.0);
      gl_Position = projectionMatrix * view;
      gl_PointSize = uSize * uPixelRatio * aScale / -view.z;
      vShade = aShade;
      vAlpha = 0.3 + 0.7 * arrival;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    varying float vShade;
    varying float vAlpha;

    void main() {
      float radius = length(gl_PointCoord - 0.5);
      float disc = smoothstep(0.5, 0.1, radius);
      if (disc < 0.01) discard;
      // A soft sprite with a hot centre, so overlapping particles read as light.
      vec3 color = mix(mix(uColorA, uColorB, vShade), vec3(1.0), smoothstep(0.22, 0.0, radius) * 0.7);
      gl_FragColor = vec4(color, disc * vAlpha);
    }
  `,
});
const word = new THREE.Points(geometry, material);
const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKGROUND);
scene.add(word);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.z = DISTANCE;
const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  camera.setViewOffset(width, height, -width * FRAME_SHIFT, 0, width, height);
  camera.updateProjectionMatrix();
  uniforms.uPixelRatio.value = renderer.getPixelRatio();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap
  .timeline({ scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB } })
  .to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const clamp = THREE.MathUtils.clamp;
renderer.setAnimationLoop((time) => {
  // First the arrival, then a slow turn of the finished word.
  uniforms.uProgress.value = THREE.MathUtils.lerp(START_FORMED, 1, clamp(move.progress / ARRIVE_BY, 0, 1));
  const turn = clamp((move.progress - ARRIVE_BY) / (1 - ARRIVE_BY), 0, 1);
  word.rotation.y = TURN * turn * turn * (3 - 2 * turn);
  uniforms.uTime.value = time / 1000;
  readout.textContent = `${String(Math.round(uniforms.uProgress.value * 100)).padStart(3, '0')}%`;
  fill.style.transform = `scaleX(${move.progress})`;
  renderer.render(scene, camera);
});
