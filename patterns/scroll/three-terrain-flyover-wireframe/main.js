/**
 * Wireframe terrain flyover. A grid of line segments is displaced entirely in the vertex
 * shader by fBm and ridged noise; scroll scrubs a camera down a straight flight path while
 * the same progress drives waypoint captions, so the whole page is a pure function of scroll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the flight lags behind the scroll
const GRID_X = 130; // columns of the line grid
const GRID_Z = 170; // rows of the line grid
const PLANE_W = 320; // world width of the terrain sheet
const PLANE_D = 420; // world depth of the terrain sheet
const PLANE_Z0 = -350; // far edge of the sheet
const NOISE_SCALE = 0.045; // noise frequency; lower is broader ridges
const CAM_HEIGHT = 11.6; // cruise altitude
const FLIGHT = { from: 70, to: -210 }; // camera z at progress 0 and 1
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const waypoints = [...document.querySelectorAll('[data-wp]')];
const distEl = document.querySelector('[data-dist]');
const altEl = document.querySelector('[data-alt]');
const sectorEl = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060a0e);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 900);

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.03 + vec2(19.7, 7.3);
      amp *= 0.5;
    }
    return v;
  }
`;

const terrainMat = new THREE.ShaderMaterial({
  uniforms: {
    uNoiseScale: { value: NOISE_SCALE },
    uLow: { value: new THREE.Color(0x0f4a42) },
    uHigh: { value: new THREE.Color(0x7df2d4) },
    uFog: { value: new THREE.Color(0x081015) },
  },
  vertexShader: /* glsl */ `
    uniform float uNoiseScale;
    varying float vH;
    varying float vDist;
    ${NOISE_GLSL}
    void main() {
      vec3 p = position;
      vec2 q = p.xz * uNoiseScale;
      float base = fbm(q);
      float rg = 1.0 - abs(vnoise(q * 0.52) * 2.0 - 1.0);
      float h = (base - 0.45) * 12.0 + rg * rg * 6.0 - 2.4;
      p.y = h;
      vH = h;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uLow;
    uniform vec3 uHigh;
    uniform vec3 uFog;
    varying float vH;
    varying float vDist;
    void main() {
      vec3 col = mix(uLow, uHigh, smoothstep(-3.0, 8.5, vH));
      float f = smoothstep(60.0, 215.0, vDist);
      gl_FragColor = vec4(mix(col, uFog, f), 1.0);
    }
  `,
});

function buildGridGeometry() {
  const pts = [];
  const x0 = -PLANE_W / 2;
  const x1 = PLANE_W / 2;
  for (let iz = 0; iz <= GRID_Z; iz++) {
    const z = PLANE_Z0 + (PLANE_D * iz) / GRID_Z;
    for (let ix = 0; ix < GRID_X; ix++) {
      const xa = x0 + (PLANE_W * ix) / GRID_X;
      const xb = x0 + (PLANE_W * (ix + 1)) / GRID_X;
      pts.push(xa, 0, z, xb, 0, z);
    }
  }
  for (let ix = 0; ix <= GRID_X; ix++) {
    const x = x0 + (PLANE_W * ix) / GRID_X;
    for (let iz = 0; iz < GRID_Z; iz++) {
      const za = PLANE_Z0 + (PLANE_D * iz) / GRID_Z;
      const zb = PLANE_Z0 + (PLANE_D * (iz + 1)) / GRID_Z;
      pts.push(x, 0, za, x, 0, zb);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geometry;
}

const grid = new THREE.LineSegments(buildGridGeometry(), terrainMat);
grid.frustumCulled = false;
scene.add(grid);

// A sparse static dome of stars for depth.
{
  const starPts = [];
  for (let i = 0; i < 520; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 260 + Math.random() * 260;
    const y = 40 + Math.random() * 260;
    starPts.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0x8fb4c4,
        size: 1.4,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    )
  );
}

const state = { p: 0 };

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      distEl.textContent = `${(p * 4.2).toFixed(2)} KM`;
      altEl.textContent = `${(CAM_HEIGHT + Math.sin(p * 8.6) * 1.3).toFixed(1)} M`;
      sectorEl.textContent = `K-${String(Math.round(p * 47)).padStart(2, '0')}`;
      state.p = p;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

const WINDOWS = [
  [0.02, 0.3],
  [0.4, 0.68],
  [0.78, 1.0],
];

function cameraPose(p) {
  const z = FLIGHT.from + (FLIGHT.to - FLIGHT.from) * p;
  const x = Math.sin(p * 5.1) * 6;
  const y = CAM_HEIGHT + Math.sin(p * 8.6) * 1.3;
  return { x, y, z };
}

renderer.setAnimationLoop(() => {
  const p = state.p;
  const { x, y, z } = cameraPose(p);
  camera.position.set(x, y, z);
  camera.lookAt(x * 0.5, 3.5, z - 70);
  waypoints.forEach((el, i) => {
    const [a, b] = WINDOWS[i];
    const o = Math.max(0, Math.min((p - a) / 0.05, (b - p) / 0.05, 1));
    el.style.opacity = o.toFixed(2);
    el.style.transform = `translateY(${((1 - o) * 10).toFixed(1)}px)`;
  });
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
