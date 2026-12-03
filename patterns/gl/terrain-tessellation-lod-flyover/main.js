/**
 * Distance-based LOD terrain under a forward-flying camera, scrubbed by scroll.
 *
 * The mesh is a concentric LOD grid: a fine centre disc around the camera, then rings whose
 * cell size doubles band by band out to 208 units. The grid follows the camera snapped to one
 * near-field cell so vertices keep sampling a stable world lattice; heights come from a value
 * noise heightfield evaluated in the vertex shader at world coordinates. A fading wireframe
 * overlay makes the tessellation density itself visible.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the flight lags behind the scroll
const FLIGHT_START = 46; // camera z at progress 0
const FLIGHT_END = -284; // camera z at progress 1
const CLEARANCE = 7.5; // metres the camera keeps above the ground
const FOG_DENSITY = 0.0072; // exponential haze falloff with distance
const WIRE_FADE = 0.02; // how quickly the wireframe overlay dies out with distance
const SEGS = 120; // angular segments per band
const DISC_R = 6.5; // fine centre disc radius
const DISC_ROWS = 6;
const RINGS = [6.5, 13, 26, 52, 104, 208]; // band boundaries; cell size doubles outward
const RING_ROWS = 5; // radial divisions per band
const SUN_DIR = [-0.42, 0.5, -0.3];
const FOG_COLOR = [0.91, 0.89, 0.835]; // matches the page background exactly
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fill = document.querySelector('[data-fill]');
const distanceEl = document.querySelector('[data-distance]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e8e3d5');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 420);

// GLSL noise shared by the terrain and its wireframe overlay.
const NOISE_GLSL = /* glsl */ `
  float vhash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = vhash(i);
    float b = vhash(i + vec2(1.0, 0.0));
    float c = vhash(i + vec2(0.0, 1.0));
    float d = vhash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float terrainH(vec2 p) {
    float h = vnoise(p * 0.012) * 20.0;
    h += vnoise(p * 0.048 + 7.3) * 5.5;
    h += vnoise(p * 0.14 + 2.1) * 1.3;
    float valley = smoothstep(5.0, 30.0, abs(p.x - sin(p.y * 0.012) * 14.0));
    return h * (0.12 + 0.88 * valley) - 1.5;
  }
`;

const vertexShader = /* glsl */ `
  ${NOISE_GLSL}
  uniform vec3 uSunDir;
  varying vec3 vN;
  varying vec3 vW;
  varying float vH;
  varying float vDist;
  void main() {
    vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;
    float e = 0.6;
    float h = terrainH(base.xz);
    float hx = terrainH(base.xz + vec2(e, 0.0));
    float hz = terrainH(base.xz + vec2(0.0, e));
    vec3 wp = vec3(base.x, h, base.z);
    vN = normalize(vec3(h - hx, e, h - hz));
    vW = wp;
    vH = h;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const terrainMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
    uFog: { value: new THREE.Vector3(...FOG_COLOR) },
  },
  vertexShader,
  fragmentShader: /* glsl */ `
    ${NOISE_GLSL}
    uniform vec3 uSunDir;
    uniform vec3 uFog;
    varying vec3 vN;
    varying vec3 vW;
    varying float vH;
    varying float vDist;
    void main() {
      vec3 n = normalize(vN);
      vec3 low = vec3(0.62, 0.55, 0.38);
      vec3 rock = vec3(0.47, 0.44, 0.40);
      vec3 snow = vec3(0.93, 0.94, 0.95);
      float rocky = smoothstep(5.5, 11.0, vH + vnoise(vW.xz * 0.15) * 3.0);
      vec3 alb = mix(low, rock, rocky);
      float snowM = smoothstep(14.5, 18.5, vH + vnoise(vW.xz * 0.1) * 4.0) * smoothstep(0.62, 0.86, n.y);
      alb = mix(alb, snow, snowM);
      float diff = max(dot(n, uSunDir), 0.0);
      vec3 col = alb * (0.34 + 0.72 * diff) * vec3(1.07, 1.0, 0.9);
      float fogF = 1.0 - exp(-pow(vDist * ${FOG_DENSITY.toFixed(4)}, 1.5));
      col = mix(col, uFog, clamp(fogF, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const wireMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  wireframe: true,
  transparent: true,
  depthWrite: false,
  uniforms: {
    uFog: { value: new THREE.Vector3(...FOG_COLOR) },
  },
  vertexShader: /* glsl */ `
    ${NOISE_GLSL}
    varying float vDist;
    void main() {
      vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;
      vec3 wp = vec3(base.x, terrainH(base.xz), base.z);
      vec4 mv = viewMatrix * vec4(wp, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
      gl_Position.z -= 0.0012 * gl_Position.w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uFog;
    varying float vDist;
    void main() {
      float a = 0.5 * exp(-vDist * ${WIRE_FADE.toFixed(3)});
      if (a < 0.015) discard;
      gl_FragColor = vec4(mix(vec3(0.16, 0.19, 0.16), uFog, clamp(vDist * 0.006, 0.0, 0.7)), a);
    }
  `,
});

// Concentric LOD grid: fine centre disc, then rings with doubling cells.
const positions = [];
const indices = [];
const addVertex = (x, z) => {
  positions.push(x, 0, z);
  return positions.length / 3 - 1;
};
for (let row = 0; row < DISC_ROWS; row++) {
  const r0 = (row / DISC_ROWS) * DISC_R;
  const r1 = ((row + 1) / DISC_ROWS) * DISC_R;
  for (let s = 0; s < SEGS; s++) {
    const a0 = (s / SEGS) * Math.PI * 2;
    const a1 = ((s + 1) / SEGS) * Math.PI * 2;
    if (r0 === 0) {
      const c = addVertex(0, 0);
      const va = addVertex(Math.cos(a0) * r1, Math.sin(a0) * r1);
      const vb = addVertex(Math.cos(a1) * r1, Math.sin(a1) * r1);
      indices.push(c, va, vb);
    } else {
      const v00 = addVertex(Math.cos(a0) * r0, Math.sin(a0) * r0);
      const v01 = addVertex(Math.cos(a1) * r0, Math.sin(a1) * r0);
      const v10 = addVertex(Math.cos(a0) * r1, Math.sin(a0) * r1);
      const v11 = addVertex(Math.cos(a1) * r1, Math.sin(a1) * r1);
      indices.push(v00, v10, v01, v01, v10, v11);
    }
  }
}
for (let k = 0; k < RINGS.length - 1; k++) {
  for (let row = 0; row < RING_ROWS; row++) {
    const ra = RINGS[k] + ((RINGS[k + 1] - RINGS[k]) * row) / RING_ROWS;
    const rb = RINGS[k] + ((RINGS[k + 1] - RINGS[k]) * (row + 1)) / RING_ROWS;
    for (let s = 0; s < SEGS; s++) {
      const a0 = (s / SEGS) * Math.PI * 2;
      const a1 = ((s + 1) / SEGS) * Math.PI * 2;
      const v00 = addVertex(Math.cos(a0) * ra, Math.sin(a0) * ra);
      const v01 = addVertex(Math.cos(a1) * ra, Math.sin(a1) * ra);
      const v10 = addVertex(Math.cos(a0) * rb, Math.sin(a0) * rb);
      const v11 = addVertex(Math.cos(a1) * rb, Math.sin(a1) * rb);
      indices.push(v00, v10, v01, v01, v10, v11);
    }
  }
}
const terrainGeo = new THREE.BufferGeometry();
terrainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
terrainGeo.setIndex(indices);

const terrain = new THREE.Mesh(terrainGeo, terrainMat);
terrain.frustumCulled = false;
scene.add(terrain);
const wire = new THREE.Mesh(terrainGeo, wireMat);
wire.frustumCulled = false;
scene.add(wire);

// JS mirrors of the shader heightfield, so the camera always clears the terrain.
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const vnoiseJS = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const h = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const terrainJS = (x, z) => {
  let h = vnoiseJS(x * 0.012, z * 0.012) * 20;
  h += vnoiseJS(x * 0.048 + 7.3, z * 0.048 + 7.3) * 5.5;
  h += vnoiseJS(x * 0.14 + 2.1, z * 0.14 + 2.1) * 1.3;
  const valley = smooth(5, 30, Math.abs(x - Math.sin(z * 0.012) * 14));
  return h * (0.12 + 0.88 * valley) - 1.5;
};

const SNAPPED = 1.0; // grid follows the camera on the near-field lattice
function placeCamera(p) {
  const z = FLIGHT_START + (FLIGHT_END - FLIGHT_START) * p;
  const x = Math.sin(z * 0.012) * 14;
  const y = Math.max(terrainJS(x, z) + CLEARANCE, 13 - p * 3);
  camera.position.set(x, y, z);
  const tz = z - 40;
  const tx = Math.sin(tz * 0.012) * 14;
  camera.lookAt(tx, Math.max(terrainJS(tx, tz) + 3.5, 4), tz);
  terrain.position.set(Math.round(x / SNAPPED) * SNAPPED, 0, Math.round(z / SNAPPED) * SNAPPED);
}

// Scroll: one timeline spans 0-1 and drives the flight plus every caption.
const move = { p: 0 };
gsap.set([captions[1], captions[2]], { autoAlpha: 0, yPercent: 12 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      distanceEl.textContent = `${(self.progress * 3.3).toFixed(2)} km`;
    },
  },
});
timeline.to(move, { p: 1, ease: 'none', duration: 1 }, 0);
timeline
  .fromTo(captions[0], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.02)
  .to(captions[0], { autoAlpha: 1, duration: 0.2 }, 0.1)
  .to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, 0.3)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out', immediateRender: false }, 0.4)
  .to(captions[1], { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, 0.62)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out', immediateRender: false }, 0.74);

function renderFrame() {
  placeCamera(move.p);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(renderFrame);
placeCamera(0);
renderer.render(scene, camera); // first frame synchronously

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
