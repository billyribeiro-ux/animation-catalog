/**
 * Vertex melt. A squashed sphere melts as you scroll: the whole body sags and flattens,
 * the base flares outward into a puddle, and value-noise patches on the lower flank
 * stretch downward into hanging drips while their normals tilt to follow. Droplet points
 * fall below the rim on deterministic per-drop schedules derived from the same progress,
 * so scrubbing back up un-melts everything exactly. A dark chocolate pool scales up under
 * the scoop in the same scrubbed timeline, and wetness picked in the vertex shader boosts
 * the specular so melted areas read glossy.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the melt lags behind the scroll
const SAG = 0.55; // how far the top sinks at full scroll
const DRIP_MAX = 1.15; // how far the deepest drip stretches down
const SPREAD = 0.4; // how much the melting base flares outward
const DROP_COUNT = 22;
const CAM_DIST = 9.8;
const CAM_HEIGHT = 1.7;
const CAM_ORBIT = 0.5; // radians the camera arcs across the scroll
const CAM_TARGET = [0.9, -0.15, 0]; // pushing the target right sets the scoop left of centre
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutValue = document.querySelector('[data-value]');
const readoutFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);

const uniforms = {
  uProgress: { value: 0 },
  uSag: { value: SAG },
  uDripMax: { value: DRIP_MAX },
  uSpread: { value: SPREAD },
  uBase: { value: new THREE.Color('#4a2a18') },
  uRim: { value: new THREE.Color('#ff9a5a') },
};

const geometry = new THREE.SphereGeometry(1.6, 72, 52);
geometry.scale(1, 0.72, 1);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uProgress;
    uniform float uSag;
    uniform float uDripMax;
    uniform float uSpread;
    varying vec3 vN;
    varying vec3 vV;
    varying float vWet;
    float hash01(vec2 q) {
      return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float vnoise(vec2 q) {
      vec2 i = floor(q);
      vec2 f = fract(q);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash01(i);
      float b = hash01(i + vec2(1.0, 0.0));
      float c = hash01(i + vec2(0.0, 1.0));
      float d = hash01(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    void main() {
      float t = uProgress * uProgress * (3.0 - 2.0 * uProgress);
      vec3 p = position;
      float h = clamp(p.y / 1.15 * 0.5 + 0.5, 0.0, 1.0);
      float n = vnoise(p.xz * 1.35 + vec2(4.7, 1.3)) * 0.62 + vnoise(p.xz * 3.1 + vec2(9.4, 7.7)) * 0.38;
      float dripMask = smoothstep(0.52, 0.78, n);
      float low = smoothstep(0.6, 0.1, h);
      float drip = t * dripMask * low;
      p.y -= t * uSag * (0.3 + 0.7 * h);
      p.xz *= 1.0 + t * uSpread * smoothstep(0.55, 0.0, h);
      p.y -= drip * uDripMax;
      p.xz *= 1.0 - drip * 0.25;
      vWet = drip;
      vec3 n2 = normalize(normal + vec3(0.0, -drip * 1.7, 0.0));
      vN = normalMatrix * n2;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uBase;
    uniform vec3 uRim;
    varying vec3 vN;
    varying vec3 vV;
    varying float vWet;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(vV);
      vec3 L = normalize(vec3(0.4, 0.7, 0.6));
      float diff = max(dot(N, L), 0.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
      vec3 col = uBase * (0.46 + 0.6 * diff);
      col *= 1.0 - vWet * 0.22;
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 30.0) * mix(0.25, 1.5, vWet);
      col += vec3(1.0, 0.85, 0.7) * spec;
      col += uRim * fres * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const scoop = new THREE.Mesh(geometry, material);
scoop.frustumCulled = false;
scene.add(scoop);

// The pool the scoop melts into, scaled up by the same scrubbed timeline.
const pool = new THREE.Mesh(
  new THREE.CircleGeometry(1, 56),
  new THREE.MeshBasicMaterial({ color: 0x3a2113, transparent: true, opacity: 0 })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = -1.38;
scene.add(pool);

// Droplets: deterministic per-drop schedules driven by the same progress.
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const dropSeeds = [];
for (let i = 0; i < DROP_COUNT; i++) {
  dropSeeds.push({
    angle: random() * Math.PI * 2,
    radius: 1.0 + random() * 0.45,
    threshold: 0.1 + random() * 0.76,
    rate: 2.2 + random() * 1.2,
  });
}
const dropPositions = new Float32Array(DROP_COUNT * 3).fill(-999);
const dropGeometry = new THREE.BufferGeometry();
dropGeometry.setAttribute('position', new THREE.BufferAttribute(dropPositions, 3));
const drops = new THREE.Points(
  dropGeometry,
  new THREE.PointsMaterial({ color: 0x33200f, size: 0.11, sizeAttenuation: true })
);
drops.frustumCulled = false;
scene.add(drops);

function updateDrops(p) {
  for (let i = 0; i < DROP_COUNT; i++) {
    const d = dropSeeds[i];
    const phase = (p - d.threshold) * d.rate;
    if (phase <= 0 || phase >= 1) {
      dropPositions[i * 3 + 1] = -999;
      continue;
    }
    dropPositions[i * 3] = Math.cos(d.angle) * d.radius;
    dropPositions[i * 3 + 1] = -0.6 - phase * 0.78;
    dropPositions[i * 3 + 2] = Math.sin(d.angle) * d.radius;
  }
  dropGeometry.attributes.position.needsUpdate = true;
}

const ease = (x) => x * x * (3 - 2 * x);

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const melt = Math.round(ease(self.progress) * 100);
      readoutValue.textContent = String(melt).padStart(3, '0');
      gsap.set(readoutFill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.fromTo(pool.scale, { x: 1.5, z: 1.5 }, { x: 2.5, z: 2.5 }, 0);
timeline.fromTo(pool.material, { opacity: 0 }, { opacity: 0.95 }, 0);

function updateCamera(p) {
  const azimuth = -0.24 + p * CAM_ORBIT;
  camera.position.set(Math.sin(azimuth) * CAM_DIST, CAM_HEIGHT, Math.cos(azimuth) * CAM_DIST);
  camera.lookAt(CAM_TARGET[0], CAM_TARGET[1], CAM_TARGET[2]);
}

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.p;
  updateDrops(ease(state.p));
  updateCamera(state.p);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
