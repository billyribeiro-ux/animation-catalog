/**
 * Topographic Contour Wire Terrain.
 *
 * A scroll-scrubbed Three.js alpine massif combining a displaced procedural heightfield,
 * screen-space anti-aliased topographic contour lines, a fine wireframe terrain grid, and
 * summit beacons. Scrolling orbits the camera from a low valley approach to a high summit
 * overview while an elevation band lights up contour slices from base camp to peak.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the camera orbit lags behind scroll
const TERRAIN_SIZE = 28; // world width/depth of the alpine massif
const TERRAIN_SEGS = 116; // mesh subdivisions per axis
const CONTOUR_STEP = 0.48; // vertical spacing between topographic contour lines
const ORBIT_START = -0.62; // starting azimuth angle in radians (valley view)
const ORBIT_SWEEP = 2.45; // total horizontal orbit sweep in radians across scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const stageEl = document.querySelector('[data-stage]');
const elevEl = document.querySelector('[data-elev]');
const fillEl = document.querySelector('[data-fill]');
const azimuthEl = document.querySelector('[data-azimuth]');
const beaconEl = document.querySelector('[data-beacon]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090e14');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);

// --- Deterministic ridge-noise heightfield ----------------------------------------------------
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgeFbm(x, z) {
  let sum = 0;
  let amp = 0.55;
  let freq = 0.16;
  for (let i = 0; i < 4; i++) {
    const n = smoothNoise(x * freq + i * 7.1, z * freq - i * 5.3);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += ridge * ridge * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return sum;
}

function sampleElevation(x, z) {
  const r = Math.hypot(x, z);
  const falloff = Math.exp(-((r / 10.6) ** 2));

  // Primary alpine summit peak + secondary ridge spur, scaled to ~6.4 units max height
  const peak1 = Math.exp(-(((x - 0.6) ** 2 + (z + 0.3) ** 2) / 18.0)) * 4.4;
  const peak2 = Math.exp(-(((x + 4.0) ** 2 + (z - 2.0) ** 2) / 13.0)) * 2.85;
  const ridge = Math.exp(-(((x * 0.45 + z * 0.85) ** 2) / 7.5)) * falloff * 1.45;
  const detail = ridgeFbm(x, z) * 2.25 * falloff;

  return Math.max(0.0, (peak1 + peak2 + ridge + detail - 0.25) * falloff);
}

// --- Displaced massif mesh with contour + wireframe shader ------------------------------------
const terrainGeom = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
terrainGeom.rotateX(-Math.PI / 2);

const posAttr = terrainGeom.attributes.position;
let maxHeight = 0.01;
let summitX = 0;
let summitZ = 0;

for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const z = posAttr.getZ(i);
  const y = sampleElevation(x, z);
  posAttr.setY(i, y);
  if (y > maxHeight) {
    maxHeight = y;
    summitX = x;
    summitZ = z;
  }
}
terrainGeom.computeVertexNormals();

const bgColor = new THREE.Color('#090e14');

const terrainUniforms = {
  uMaxHeight: { value: maxHeight },
  uSliceNorm: { value: 0.16 },
  uProgress: { value: 0.0 },
  uContourStep: { value: CONTOUR_STEP },
  uBgColor: { value: bgColor },
};

const terrainMat = new THREE.ShaderMaterial({
  uniforms: terrainUniforms,
  vertexShader: /* glsl */ `
    varying float vHeight;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying vec2 vGridUv;

    void main() {
      vHeight = position.y;
      vGridUv = uv * 42.0;
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorldPos = world.xyz;
      vNormalDir = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uMaxHeight;
    uniform float uSliceNorm;
    uniform float uProgress;
    uniform float uContourStep;
    uniform vec3 uBgColor;

    varying float vHeight;
    varying vec3 vWorldPos;
    varying vec3 vNormalDir;
    varying vec2 vGridUv;

    void main() {
      float hNorm = clamp(vHeight / max(0.01, uMaxHeight), 0.0, 1.0);
      vec3 N = normalize(vNormalDir);
      vec3 lightDir = normalize(vec3(0.55, 0.78, 0.32));
      float diffuse = clamp(dot(N, lightDir) * 0.5 + 0.5, 0.0, 1.0);

      // Alpine ink base surface with crisp relief shading
      vec3 inkDeep = vec3(0.025, 0.042, 0.062);
      vec3 inkSlope = vec3(0.085, 0.125, 0.168);
      vec3 col = mix(inkDeep, inkSlope, diffuse * (0.45 + hNorm * 0.55));

      // Displaced wireframe grid lines (screen-space anti-aliased)
      vec2 grid = abs(fract(vGridUv - 0.5) - 0.5) / max(vec2(0.0001), fwidth(vGridUv));
      float wireLine = 1.0 - min(min(grid.x, grid.y), 1.0);
      vec3 wireCol = vec3(0.24, 0.32, 0.40);
      col = mix(col, wireCol, wireLine * (0.28 + hNorm * 0.24));

      // Crisp minor & major topographic contour lines
      float minorCoord = vHeight / uContourStep;
      float minorDist = abs(fract(minorCoord - 0.5) - 0.5) / max(0.0001, fwidth(minorCoord));
      float minorLine = 1.0 - min(minorDist, 1.0);

      float majorCoord = vHeight / (uContourStep * 4.0);
      float majorDist = abs(fract(majorCoord - 0.5) - 0.5) / max(0.0001, fwidth(majorCoord));
      float majorLine = 1.0 - min(majorDist, 1.0);

      // Elevation illumination sweep from base camp to summit
      float litRegion = 1.0 - smoothstep(uSliceNorm - 0.05, uSliceNorm + 0.04, hNorm);
      float activeBand = exp(-pow((hNorm - uSliceNorm) / 0.055, 2.0));

      vec3 cream = vec3(0.93, 0.90, 0.84);
      vec3 dimCream = vec3(0.36, 0.43, 0.50);
      vec3 orange = vec3(1.0, 0.36, 0.12);

      // Contours below the active elevation slice light up in warm contour cream
      // Mask out flat y=0 basin triangles where fwidth(vHeight) is zero
      float elevMask = smoothstep(0.04, 0.18, vHeight);
      vec3 contourTint = mix(dimCream, cream, litRegion);
      float contourMask = max(minorLine * 0.62, majorLine * 1.0) * elevMask;
      col = mix(col, contourTint, contourMask * (0.42 + litRegion * 0.54));

      // Subtle warm terrace fill inside the active slice band
      col += orange * activeBand * (0.16 + wireLine * 0.36 + contourMask * 1.05);

      // Summit cap glow when scroll reaches high overview
      float summitGlow = smoothstep(0.72, 1.0, hNorm) * smoothstep(0.64, 1.0, uProgress);
      col += orange * summitGlow * (0.28 + majorLine * 0.95);

      // Smooth radial fade to exact linear background color (zero seam)
      float edgeDist = length(vWorldPos.xz);
      float edgeFade = smoothstep(13.2, 8.6, edgeDist);
      col = mix(uBgColor, col, edgeFade);

      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

const terrain = new THREE.Mesh(terrainGeom, terrainMat);
scene.add(terrain);

// --- Base camp, ridge camp, and summit beacons ------------------------------------------------
function createBeacon(x, z, scale, isSummit) {
  const y = sampleElevation(x, z);
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const mastHeight = isSummit ? 2.1 : 1.05;
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025 * scale, 0.025 * scale, mastHeight, 8),
    new THREE.MeshBasicMaterial({ color: isSummit ? 0xff5a1f : 0xede6d6, transparent: true, opacity: 0.75 })
  );
  mast.position.y = mastHeight * 0.5;
  group.add(mast);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16 * scale, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  orb.position.y = mastHeight;
  group.add(orb);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32 * scale, 0.42 * scale, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72 * scale, 0.79 * scale, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff7b47,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.08;
  group.add(outerRing);

  scene.add(group);
  return { group, mast, orb, ring, outerRing, hNorm: y / maxHeight };
}

const baseBeacon = createBeacon(-5.2, 5.4, 0.85, false);
const ridgeBeacon = createBeacon(-4.2, 2.0, 0.95, false);
const summitBeacon = createBeacon(summitX, summitZ, 1.35, true);

// --- Scroll-driven camera orbit & elevation slice ---------------------------------------------
const state = { progress: 0 };

function applyProgress(rawProgress) {
  const p = THREE.MathUtils.clamp(rawProgress, 0, 1);

  // Camera orbits around the massif and climbs from low valley to high summit overview,
  // keeping the entire massif and summit beacon cleanly framed right-of-center
  const angle = ORBIT_START + p * ORBIT_SWEEP;
  const radius = THREE.MathUtils.lerp(24.5, 20.5, p);
  const camY = THREE.MathUtils.lerp(4.6, 16.5, Math.pow(p, 1.05));
  const lookY = THREE.MathUtils.lerp(maxHeight * 0.52, maxHeight * 0.42, p);

  // Offset target slightly left in screen space so the massif sits cleanly to the right of the copy
  const rightX = Math.cos(angle);
  const rightZ = -Math.sin(angle);
  const screenShift = window.innerWidth / Math.max(1, window.innerHeight) > 1.15 ? -2.2 : 0;

  camera.position.set(Math.sin(angle) * radius, camY, Math.cos(angle) * radius);
  camera.lookAt(summitX + rightX * screenShift, lookY, summitZ + rightZ * screenShift);

  // Elevation slice climbs smoothly from base camp (0.18) to summit (1.02)
  const sliceNorm = THREE.MathUtils.lerp(0.18, 1.02, p);
  terrainUniforms.uSliceNorm.value = sliceNorm;
  terrainUniforms.uProgress.value = p;

  // Update camp & summit beacons
  const baseGlow = THREE.MathUtils.smoothstep(sliceNorm, 0.05, 0.22);
  baseBeacon.ring.scale.setScalar(0.85 + baseGlow * 0.45);
  baseBeacon.ring.material.opacity = 0.25 + baseGlow * 0.55;
  baseBeacon.outerRing.material.opacity = baseGlow * 0.28;

  const ridgeGlow = THREE.MathUtils.smoothstep(sliceNorm, 0.42, 0.62);
  ridgeBeacon.ring.scale.setScalar(0.8 + ridgeGlow * 0.65);
  ridgeBeacon.ring.material.opacity = 0.18 + ridgeGlow * 0.72;
  ridgeBeacon.outerRing.scale.setScalar(0.85 + ridgeGlow * 0.55);
  ridgeBeacon.outerRing.material.opacity = ridgeGlow * 0.42;

  const summitGlow = THREE.MathUtils.smoothstep(p, 0.7, 0.98);
  summitBeacon.orb.scale.setScalar(0.75 + summitGlow * 0.95);
  summitBeacon.mast.material.opacity = 0.35 + summitGlow * 0.65;
  summitBeacon.ring.scale.setScalar(0.7 + summitGlow * 1.15);
  summitBeacon.ring.material.opacity = 0.2 + summitGlow * 0.8;
  summitBeacon.outerRing.scale.setScalar(0.8 + summitGlow * 1.45);
  summitBeacon.outerRing.material.opacity = summitGlow * 0.65;

  // Update cartographic HUD readouts from scrubbed timeline progress
  const meters = Math.round(2140 + p * (4478 - 2140));
  const azmDeg = Math.round(38 + p * 149);
  const compass = azmDeg < 75 ? 'NE' : azmDeg < 135 ? 'SE' : 'S';

  elevEl.textContent = `${meters.toLocaleString('en-US')} M`;
  azimuthEl.textContent = `AZM ${String(azmDeg).padStart(3, '0')}° ${compass}`;
  fillEl.style.transform = `scaleX(${p})`;

  if (p < 0.34) {
    stageEl.textContent = '01 · LOW VALLEY BASE';
    beaconEl.textContent = 'BASE CAMP ACTIVE';
  } else if (p < 0.76) {
    stageEl.textContent = '02 · RIDGE CONTOURS LIT';
    beaconEl.textContent = 'RIDGE BAND LOCKED';
  } else {
    stageEl.textContent = '03 · SUMMIT OVERVIEW';
    beaconEl.textContent = 'PEAK BEACON GLOWING';
  }

  renderer.render(scene, camera);
}

// Synchronous first frame
applyProgress(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    applyProgress(state.progress);
  },
});

timeline.to(state, { progress: 1 }, 0);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  applyProgress(state.progress);
});
