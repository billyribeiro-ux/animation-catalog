/**
 * MatCap flow. A stream of instanced spheres rides a Catmull-Rom curve and scroll decides how
 * far along it each sphere is. Nothing in the scene is lit: both matcaps are painted at runtime
 * on a canvas and indexed by each sphere's view-space normal, so sixty-four spheres cost what
 * one does. Scroll also sends the second matcap down the stream as a wave.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the stream lags behind the scroll
const COUNT = 64; // spheres in the stream
const LOOPS = 1.4; // path lengths a sphere travels across the full scroll
const IDLE = 0.014; // path per second the stream keeps drifting when the page rests
const FOV = 32; // vertical field of view
const DISTANCE = 14; // camera distance from the z = 0 plane
// Centre line of the stream: x and y are viewport fractions (y measured from the bottom), z is depth.
const PATH = [
  [-0.06, 0.3, 2.2],
  [0.16, 0.14, 0.6],
  [0.42, 0.1, -1.6],
  [0.64, 0.28, 1.2],
  [0.84, 0.56, -0.8],
  [1.06, 0.7, 1.4],
];
const FRAME_SEGMENTS = 240; // samples along the path used to orient the stream's cross-section
const TUBE = 0.85; // how far spheres stray from the centre line, in world units
const SIZE = [0.32, 1.15]; // radius of the smallest and largest spheres
const SWAP = [0.15, 0.85]; // scroll progress between which the second matcap takes over
const SWAP_WIDTH = 0.1; // width of the swap wave, as a share of the path
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lines = [...document.querySelectorAll('.line')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const glazes = [...document.querySelectorAll('.glaze')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.z = DISTANCE;

// A matcap is a photo of a matte sphere under studio light, used as a lookup table: the base
// gradient falls away from the key light, a white blob is the specular, a band is the bounce card.
function paintMatcap(stops, blobs, band) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const base = ctx.createRadialGradient(106, 102, 0, 128, 128, 150);
  stops.forEach(([at, color]) => base.addColorStop(at, color));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  if (band) {
    ctx.fillStyle = band(ctx);
    ctx.fillRect(0, 0, 256, 256);
  }
  blobs.forEach(([x, y, radius, color]) => {
    const blob = ctx.createRadialGradient(x, y, 0, x, y, radius);
    blob.addColorStop(0, color);
    blob.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, 256, 256);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const matcapA = paintMatcap(
  [
    [0, '#f4f7ff'],
    [0.16, '#8eaaf3'],
    [0.5, '#2547c9'],
    [0.84, '#142b87'],
    [1, '#0a1752'],
  ],
  [
    [92, 88, 30, 'rgba(255, 255, 255, 0.95)'],
    [176, 192, 84, 'rgba(130, 175, 255, 0.4)'],
  ],
);
const matcapB = paintMatcap(
  [
    [0, '#fff4dc'],
    [0.2, '#f5c48f'],
    [0.55, '#c96a2e'],
    [0.85, '#6e2a0f'],
    [1, '#2b0d05'],
  ],
  [[100, 96, 32, 'rgba(255, 255, 255, 0.9)']],
  (ctx) => {
    const horizon = ctx.createLinearGradient(0, 30, 0, 226);
    horizon.addColorStop(0, 'rgba(255, 236, 200, 0.5)');
    horizon.addColorStop(0.42, 'rgba(255, 236, 200, 0)');
    horizon.addColorStop(0.54, 'rgba(50, 14, 6, 0)');
    horizon.addColorStop(1, 'rgba(50, 14, 6, 0.6)');
    return horizon;
  },
);

let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const spheres = Array.from({ length: COUNT }, (_, index) => ({
  at: (index / COUNT + random() * (0.5 / COUNT)) % 1, // place in the stream
  angle: random() * Math.PI * 2, // where it sits around the centre line
  stray: 0.2 + random() * 0.8, // how far out it sits, as a share of TUBE
  size: SIZE[0] + Math.pow(random(), 1.7) * (SIZE[1] - SIZE[0]),
}));

const geometry = new THREE.SphereGeometry(1, 40, 28);
geometry.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(spheres.map((sphere) => sphere.at)), 1));

const uniforms = {
  uMatcapA: { value: matcapA },
  uMatcapB: { value: matcapB },
  uSwap: { value: -SWAP_WIDTH },
  uSwapWidth: { value: SWAP_WIDTH },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    attribute float aPlace;
    varying vec3 vNormal;
    varying float vPlace;
    void main() {
      vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      vPlace = aPlace;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMatcapA;
    uniform sampler2D uMatcapB;
    uniform float uSwap;
    uniform float uSwapWidth;
    varying vec3 vNormal;
    varying float vPlace;
    void main() {
      // The whole trick: a view-space normal is already a point on a sphere that faces the
      // camera, so it indexes the matcap directly.
      vec2 capUv = normalize(vNormal).xy * 0.5 + 0.5;
      float swap = smoothstep(vPlace - uSwapWidth, vPlace + uSwapWidth, uSwap);
      gl_FragColor = vec4(mix(texture2D(uMatcapA, capUv), texture2D(uMatcapB, capUv), swap).rgb, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const stream = new THREE.InstancedMesh(geometry, material, COUNT);
stream.frustumCulled = false; // instances travel far beyond the unit sphere's own bounds
scene.add(stream);

// The centre line is authored in viewport fractions so it can be composed against the copy.
let curve;
let frames;
const buildPath = () => {
  const halfHeight = DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const halfWidth = halfHeight * camera.aspect;
  curve = new THREE.CatmullRomCurve3(
    PATH.map(([x, y, z]) => {
      const depth = 1 - z / DISTANCE; // nearer points fill more of the frame
      return new THREE.Vector3((x - 0.5) * 2 * halfWidth * depth, (y - 0.5) * 2 * halfHeight * depth, z);
    }),
    false,
    'centripetal',
  );
  frames = curve.computeFrenetFrames(FRAME_SEGMENTS, false);
};
buildPath();

// One scrubbed timeline drives the flow and the copy, so scroll progress is one number for all.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      glazes.forEach((glaze, index) => glaze.classList.toggle('is-active', (index === 1) === (self.progress >= 0.5)));
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Copy holds while the stream is between stops and crossfades around each one.
lines.forEach((line, index) => {
  const stop = index / (lines.length - 1);
  const first = index === 0;
  const last = index === lines.length - 1;
  const shown = first ? 0 : stop - 0.06;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(line, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(line, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(line, { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, hidden);
});

const dummy = new THREE.Object3D();
const point = new THREE.Vector3();

renderer.setAnimationLoop((time) => {
  const flow = state.progress * LOOPS + time * 0.001 * IDLE;
  uniforms.uSwap.value = THREE.MathUtils.mapLinear(
    THREE.MathUtils.clamp(state.progress, SWAP[0], SWAP[1]),
    SWAP[0],
    SWAP[1],
    -SWAP_WIDTH,
    1 + SWAP_WIDTH,
  );
  for (let index = 0; index < COUNT; index++) {
    const sphere = spheres[index];
    const along = (sphere.at + flow) % 1;
    curve.getPointAt(along, point);
    // Frenet frames are sampled once; the stream slowly twists around its own axis.
    const frame = Math.min(FRAME_SEGMENTS, Math.round(along * FRAME_SEGMENTS));
    const sway = sphere.angle + time * 0.00025;
    point.addScaledVector(frames.normals[frame], Math.cos(sway) * TUBE * sphere.stray);
    point.addScaledVector(frames.binormals[frame], Math.sin(sway) * TUBE * sphere.stray);
    dummy.position.copy(point);
    // Spheres shrink into the curve's ends so nothing pops when they wrap around.
    const edge = THREE.MathUtils.smoothstep(along, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(along, 0.88, 1));
    dummy.scale.setScalar(Math.max(0.001, sphere.size * edge));
    dummy.updateMatrix();
    stream.setMatrixAt(index, dummy.matrix);
  }
  stream.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  buildPath();
});
