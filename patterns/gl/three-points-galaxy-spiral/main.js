/**
 * Logarithmic spiral galaxy. 50,000 additive point sprites are seeded once along two
 * log-spiral arms plus a central bulge; a vertex shader recomputes each star's angle every
 * frame with a differential angular speed ω(r) = SPIN / (r + r0), so the core visibly
 * outruns the rim and the arms slowly wind. A second, much softer cloud of haze sprites
 * shares the same rotation and gives the disc its milky glow.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 50000; // point sprites in the disc
const HAZE_COUNT = 700; // large soft sprites that carry the glow
const ARMS = 2; // number of logarithmic arms
const SPIRAL_B = 0.26; // pitch of the logarithmic spiral, r = a · e^(b·θ)
const SPIRAL_A = 0.55; // scale of the logarithmic spiral
const R_MAX = 9.2; // disc radius
const ARM_SPREAD = 0.34; // radians of angular scatter around an arm, growing with radius
const SPIN = 0.5; // differential rotation strength: ω(r) = SPIN / (r + r0)
const R0 = 0.7; // softening radius of the rotation curve
const CORE_SHARE = 0.1; // share of stars in the central bulge
const DISC_SHARE = 0.24; // share of stars scattered off the arms
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const countReadout = document.querySelector('[data-count]');

let seed = 8754321;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => {
  const u = Math.max(random(), 1e-6);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mixColor = (out, c1, c2, t) => {
  out[0] = lerp(c1[0], c2[0], t);
  out[1] = lerp(c1[1], c2[1], t);
  out[2] = lerp(c1[2], c2[2], t);
};

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060d');
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 80);

const disc = new THREE.Group();
disc.rotation.set(-0.62, 0, 0.14);
scene.add(disc);

const vertexShader = `
  uniform float uTime;
  uniform float uSpin;
  uniform float uSoft;
  uniform float uSize;
  uniform float uPixel;
  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute vec3 aTint;
  attribute float aScale;
  attribute float aTw;
  varying vec3 vTint;
  varying float vTw;
  void main() {
    float omega = uSpin / (aRadius + uSoft);
    float ang = aAngle + uTime * omega;
    vec3 p = vec3(cos(ang) * aRadius, aHeight, sin(ang) * aRadius);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * aScale * uPixel / max(0.1, -mv.z), 1.0, 64.0);
    vTint = aTint;
    vTw = 0.5 + 0.5 * sin(uTime * (1.1 + aTw * 2.4) + aTw * 43.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = `
  uniform float uAlpha;
  uniform float uExp;
  varying vec3 vTint;
  varying float vTw;
  void main() {
    vec2 q = gl_PointCoord - vec2(0.5);
    float r2 = dot(q, q);
    if (r2 > 0.25) discard;
    float a = exp(-r2 * uExp) * uAlpha * (0.55 + 0.45 * vTw);
    gl_FragColor = vec4(vTint * a, a);
  }
`;

// Colour temperature by radius: warm core, white mid-disc, blue rim.
const CORE_WARM = [1.0, 0.86, 0.6];
const CORE_HOT = [1.0, 0.94, 0.78];
const MID_WHITE = [0.92, 0.94, 1.0];
const ARM_BLUE = [0.62, 0.73, 1.0];
const RIM_BLUE = [0.44, 0.55, 0.86];

function seedCloud(count, opts) {
  const positions = new Float32Array(count * 3);
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const height = new Float32Array(count);
  const tint = new Float32Array(count * 3);
  const scale = new Float32Array(count);
  const twinkle = new Float32Array(count);
  const tmp = [0, 0, 0];
  const coreCount = Math.round(count * (opts.coreShare ?? 0));
  for (let i = 0; i < count; i++) {
    let r, ang, y;
    if (i < coreCount) {
      // central bulge: a flattened gaussian ball of warm stars
      r = Math.abs(gauss()) * 0.62 + 0.05;
      ang = random() * Math.PI * 2;
      y = gauss() * 0.34;
      mixColor(tmp, CORE_WARM, CORE_HOT, random());
    } else if (random() < opts.discShare) {
      // disc scatter between the arms
      r = 0.3 + Math.pow(random(), 0.72) * (R_MAX - 0.3);
      ang = random() * Math.PI * 2;
      y = gauss() * (0.1 + 0.14 * (r / R_MAX));
      const t = Math.min(1, r / R_MAX);
      if (t < 0.4) mixColor(tmp, MID_WHITE, ARM_BLUE, t / 0.4);
      else mixColor(tmp, ARM_BLUE, RIM_BLUE, (t - 0.4) / 0.6);
    } else {
      // log-spiral arm: theta(r) = ln(r/a)/b, plus scatter that widens outward
      const arm = (i % ARMS) * ((Math.PI * 2) / ARMS);
      r = 0.35 + Math.pow(random(), 0.72) * (R_MAX - 0.35);
      r *= 1 + gauss() * 0.05;
      const theta = Math.log(Math.max(r, 0.2) / SPIRAL_A) / SPIRAL_B;
      ang = theta + arm + gauss() * ARM_SPREAD * (0.28 + 0.62 * (r / R_MAX));
      y = gauss() * (0.08 + 0.15 * (r / R_MAX));
      const t = Math.min(1, r / R_MAX);
      if (t < 0.35) mixColor(tmp, CORE_HOT, MID_WHITE, t / 0.35);
      else if (t < 0.7) mixColor(tmp, MID_WHITE, ARM_BLUE, (t - 0.35) / 0.35);
      else mixColor(tmp, ARM_BLUE, RIM_BLUE, (t - 0.7) / 0.3);
    }
    if (random() < 0.02) {
      // hot giants: a touch brighter and bluer than their neighbours
      mixColor(tmp, [0.85, 0.94, 1.0], [1.0, 1.0, 1.0], random());
    }
    radius[i] = r;
    angle[i] = ang;
    height[i] = y;
    positions[i * 3] = Math.cos(ang) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(ang) * r;
    tint[i * 3] = tmp[0];
    tint[i * 3 + 1] = tmp[1];
    tint[i * 3 + 2] = tmp[2];
    scale[i] = opts.scaleMin + random() * (opts.scaleMax - opts.scaleMin);
    twinkle[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
  geometry.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1));
  geometry.setAttribute('aHeight', new THREE.BufferAttribute(height, 1));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));
  geometry.setAttribute('aTw', new THREE.BufferAttribute(twinkle, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpin: { value: SPIN },
      uSoft: { value: R0 },
      uSize: { value: opts.size },
      uPixel: { value: 1 },
      uAlpha: { value: opts.alpha },
      uExp: { value: opts.exp },
    },
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

const stars = seedCloud(STAR_COUNT, { coreShare: CORE_SHARE, discShare: DISC_SHARE, scaleMin: 0.5, scaleMax: 1.35, size: 26, alpha: 0.85, exp: 16 });
const haze = seedCloud(HAZE_COUNT, { coreShare: 0.25, discShare: 0.1, scaleMin: 0.9, scaleMax: 1.6, size: 170, alpha: 0.05, exp: 3 });
disc.add(haze, stars);

countReadout.textContent = STAR_COUNT.toLocaleString('en-US');

let pixelScale = 1;
function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pixelScale = Math.max(0.6, Math.min(1.6, h / 720));
  stars.material.uniforms.uPixel.value = pixelScale;
  haze.material.uniforms.uPixel.value = pixelScale;
}
window.addEventListener('resize', layout);
layout();

renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  stars.material.uniforms.uTime.value = t;
  haze.material.uniforms.uTime.value = t;
  const orbit = t * 0.02;
  camera.position.set(Math.sin(orbit) * 10.4, 4.8 + Math.sin(t * 0.05) * 0.4, Math.cos(orbit) * 10.4);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});
