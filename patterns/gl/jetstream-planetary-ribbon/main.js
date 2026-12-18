/**
 * Jet stream — planetary ribbon.
 *
 * A tilted globe carries a luminous ribbon of wind at mid-latitudes. Scroll scrubs one progress
 * value: the meander amplitude grows from flat zonal flow to a deep Rossby wave, then the neck
 * near BREAK_LON pinches off into a closed, spinning cut-off eddy while the main ribbon flattens
 * and gains a gap. The ribbon is rebuilt every frame as independent quads; particles ride the
 * same path and circle the eddy as they cross the gap. Clock is seconds throughout.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GLOBE_R = 2.2;
const TILT = 0.38; // axial tilt of the whole planet group (radians)
const LAT0 = 0.62; // core latitude of the jet (radians above the equator)
const WAVE_LON = 3; // meanders around the globe
const BREAK_LON = 2.95; // longitude where the neck pinches off
const RIB_STEPS = 300;
const RIB_HALF_W = 0.055;
const EDDY_STEPS = 72;
const FLOW_N = 700;
const FLOW_SPEED = 0.05;
const CAM_STOPS = [
  { lon: -2.35, lat: 0.3, r: 7.8 },
  { lon: 0.55, lat: 0.82, r: 7.0 },
  { lon: 2.95, lat: 0.58, r: 6.75 },
];
const PAN_X = 152 / 1280; // viewport-width fraction: keeps globe, ribbon and rim right of the copy column
// ---------------------------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function smooth(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
function angDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function spt(lon, lat, rad, out, o) {
  const cl = Math.cos(lat);
  out[o] = rad * cl * Math.sin(lon);
  out[o + 1] = rad * Math.sin(lat);
  out[o + 2] = rad * cl * Math.cos(lon);
}

// --- Flow path --------------------------------------------------------------------------------
function waveAmp(p) {
  return lerp(0.05, 0.34, smooth(0.06, 0.5, p));
}
function breakAmt(p) {
  return smooth(0.55, 1.0, p);
}
function flowLat(lon, p, time) {
  const pinch = breakAmt(p) * Math.exp(-Math.pow(angDiff(lon, BREAK_LON) / 0.55, 2));
  const w = Math.sin(lon * WAVE_LON - time * 0.32) + 0.45 * Math.sin(lon * (WAVE_LON * 2 + 1) + 1.3 - time * 0.2);
  return LAT0 + w * waveAmp(p) * (1 - 0.85 * pinch);
}
function eddyShape(p) {
  const b = breakAmt(p);
  return { b, cLon: BREAK_LON, cLat: LAT0 - 0.4 - 0.07 * b, r: 0.09 + 0.26 * b, gap: 0.12 + 0.66 * b };
}

// --- Renderer, scene, camera ------------------------------------------------------------------
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070d');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
// Shift the projection so the globe (and everything riding it) sits right of the copy column.
function applyPan() {
  camera.setViewOffset(window.innerWidth, window.innerHeight, -PAN_X * window.innerWidth, 0, window.innerWidth, window.innerHeight);
}
applyPan();

const world = new THREE.Group();
world.rotation.z = TILT;
scene.add(world);

// --- Globe ------------------------------------------------------------------------------------
const globe = new THREE.Mesh(
  new THREE.SphereGeometry(GLOBE_R, 84, 56),
  new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(0.5, 0.35, 0.8).normalize() } },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vP;
      varying vec2 vUv;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vP = (modelMatrix * vec4(position, 1.0)).xyz;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uLight;
      varying vec3 vN;
      varying vec3 vP;
      varying vec2 vUv;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vP);
        float day = max(dot(n, uLight), 0.0);
        vec3 col = mix(vec3(0.030, 0.052, 0.100), vec3(0.075, 0.130, 0.235), day);
        float mx = min(fract(vUv.x * 24.0), 1.0 - fract(vUv.x * 24.0));
        float my = min(fract(vUv.y * 12.0), 1.0 - fract(vUv.y * 12.0));
        float grid = (1.0 - smoothstep(0.0, 0.016, mx)) + (1.0 - smoothstep(0.0, 0.016, my));
        col += vec3(0.24, 0.42, 0.60) * grid * (0.22 + 0.35 * day);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 2.8);
        col += vec3(0.35, 0.62, 0.90) * fr * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
world.add(globe);

// --- Stars ------------------------------------------------------------------------------------
{
  const N = 380;
  const arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const lon = rnd() * Math.PI * 2;
    const lat = Math.asin(rnd() * 2 - 1);
    const r = 34 + rnd() * 24;
    spt(lon, lat, r, arr, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  scene.add(
    new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 1.6,
        sizeAttenuation: false,
        color: 0x8fa8cc,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      })
    )
  );
}

// --- Ribbon (core + glow), rebuilt per frame --------------------------------------------------
const QUADS = RIB_STEPS + EDDY_STEPS;
function ribbonSet(radiusMul, hwMul) {
  const pos = new Float32Array(QUADS * 6 * 3);
  const vAcross = new Float32Array(QUADS * 6);
  const vWarm = new Float32Array(QUADS * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aV', new THREE.BufferAttribute(vAcross, 1));
  geo.setAttribute('aWarm', new THREE.BufferAttribute(vWarm, 1));
  return { geo, pos, vAcross, vWarm, radiusMul, hwMul };
}
const core = ribbonSet(1.012, 1);
const glow = ribbonSet(1.006, 2.3);

function writeQuad(set, q, lonA, latA1, latA2, lonB, latB1, latB2, warm) {
  // Edge pair A1..A2 sits across the flow at the segment start, B1..B2 at its end.
  const o = q * 18;
  const R = GLOBE_R * set.radiusMul;
  const p = set.pos;
  spt(lonA, latA1, R, p, o);
  spt(lonB, latB1, R, p, o + 3);
  spt(lonB, latB2, R, p, o + 6);
  spt(lonA, latA1, R, p, o + 9);
  spt(lonB, latB2, R, p, o + 12);
  spt(lonA, latA2, R, p, o + 15);
  const v = set.vAcross;
  v[q * 6] = 0; v[q * 6 + 1] = 0; v[q * 6 + 2] = 1;
  v[q * 6 + 3] = 0; v[q * 6 + 4] = 1; v[q * 6 + 5] = 1;
  const w = set.vWarm;
  for (let k = 0; k < 6; k++) w[q * 6 + k] = warm;
}
function collapseQuad(set, q) {
  const p = set.pos;
  for (let k = 0; k < 18; k++) p[q * 18 + k] = 0;
}
function ribbonMaterial(coreAlpha, tint) {
  return new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: coreAlpha }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: `
      attribute float aV;
      attribute float aWarm;
      varying float vV;
      varying float vW;
      void main() {
        vV = aV;
        vW = aWarm;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uAlpha;
      uniform vec3 uTint;
      varying float vV;
      varying float vW;
      void main() {
        float e = abs(vV * 2.0 - 1.0);
        vec3 cool = vec3(0.72, 0.98, 1.0);
        vec3 warm = vec3(1.0, 0.66, 0.38);
        vec3 col = mix(cool, warm, clamp(e * 0.85 + vW * 0.5, 0.0, 1.0)) * uTint;
        float a = (1.0 - e);
        gl_FragColor = vec4(col * (0.85 + 0.8 * (1.0 - e)), a * a * uAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}
const coreMesh = new THREE.Mesh(core.geo, ribbonMaterial(0.95, '#ffffff'));
const glowMesh = new THREE.Mesh(glow.geo, ribbonMaterial(0.2, '#8fd8ff'));
coreMesh.frustumCulled = false;
glowMesh.frustumCulled = false;
world.add(glowMesh, coreMesh);

function updateRibbon(p, time) {
  const ed = eddyShape(p);
  const hwC = RIB_HALF_W;
  const hwG = RIB_HALF_W * 2.3;
  const dLon = (Math.PI * 2) / RIB_STEPS;
  for (let i = 0; i < RIB_STEPS; i++) {
    const lon = -Math.PI + i * dLon;
    const lon2 = lon + dLon;
    const inGap =
      Math.abs(angDiff(lon, ed.cLon)) < ed.gap && Math.abs(angDiff(lon2, ed.cLon)) < ed.gap;
    if (inGap) {
      collapseQuad(core, i);
      collapseQuad(glow, i);
      continue;
    }
    const la = flowLat(lon, p, time);
    const lb = flowLat(lon2, p, time);
    const slope = (flowLat(lon + 0.06, p, time) - flowLat(lon - 0.06, p, time)) / 0.12;
    const warm = smooth(0.16, 0.55, Math.abs(slope)) * 0.85;
    writeQuad(core, i, lon, la - hwC, la + hwC, lon2, lb - hwC, lb + hwC, warm);
    writeQuad(glow, i, lon, la - hwG, la + hwG, lon2, lb - hwG, lb + hwG, warm * 0.6);
  }
  if (ed.b > 0.02) {
    const hwIn = ed.r - RIB_HALF_W * 1.5;
    const hwOut = ed.r + RIB_HALF_W * 1.5;
    for (let s = 0; s < EDDY_STEPS; s++) {
      const q = RIB_STEPS + s;
      const a0 = (s / EDDY_STEPS) * Math.PI * 2;
      const a1 = ((s + 1) / EDDY_STEPS) * Math.PI * 2;
      const inLon0 = ed.cLon + Math.cos(a0) * hwIn * 1.45;
      const inLat0 = ed.cLat + Math.sin(a0) * hwIn * 0.92;
      const outLon0 = ed.cLon + Math.cos(a0) * hwOut * 1.45;
      const outLat0 = ed.cLat + Math.sin(a0) * hwOut * 0.92;
      const inLon1 = ed.cLon + Math.cos(a1) * hwIn * 1.45;
      const inLat1 = ed.cLat + Math.sin(a1) * hwIn * 0.92;
      const outLon1 = ed.cLon + Math.cos(a1) * hwOut * 1.45;
      const outLat1 = ed.cLat + Math.sin(a1) * hwOut * 0.92;
      writeQuad(core, q, inLon0, inLat0, outLat0, inLon1, inLat1, outLat1, 0.4);
      writeQuad(glow, q, inLon0, inLat0, outLat0, inLon1, inLat1, outLat1, 0.25);
    }
  } else {
    for (let s = 0; s < EDDY_STEPS; s++) {
      collapseQuad(core, RIB_STEPS + s);
      collapseQuad(glow, RIB_STEPS + s);
    }
  }
  core.geo.attributes.position.needsUpdate = true;
  glow.geo.attributes.position.needsUpdate = true;
  core.geo.attributes.aV.needsUpdate = true;
  glow.geo.attributes.aV.needsUpdate = true;
  core.geo.attributes.aWarm.needsUpdate = true;
  glow.geo.attributes.aWarm.needsUpdate = true;
}

// --- Flow particles ---------------------------------------------------------------------------
const flowGeo = new THREE.BufferGeometry();
const flowPos = new Float32Array(FLOW_N * 3);
flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
const flowData = [];
for (let i = 0; i < FLOW_N; i++) {
  flowData.push({ lon: rnd() * Math.PI * 2, sp: 0.6 + rnd() * 1.3, jit: rnd() });
}
const flow = new THREE.Points(
  flowGeo,
  new THREE.PointsMaterial({
    color: 0xcfeeff,
    size: 0.03,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
flow.frustumCulled = false;
world.add(flow);

function updateFlow(p, time) {
  const ed = eddyShape(p);
  for (let i = 0; i < FLOW_N; i++) {
    const d = flowData[i];
    const lon = d.lon + time * FLOW_SPEED * d.sp;
    const dd = angDiff(lon, ed.cLon);
    if (ed.b > 0.03 && Math.abs(dd) < ed.gap) {
      const u = (dd / ed.gap + 1) / 2;
      const a = u * Math.PI * 2 + Math.PI * 0.5;
      const rr = ed.r * 0.9;
      spt(ed.cLon + Math.cos(a) * rr * 1.45, ed.cLat + Math.sin(a) * rr * 0.92, GLOBE_R * 1.03, flowPos, i * 3);
    } else {
      spt(lon, flowLat(lon, p, time) + (d.jit - 0.5) * 0.03, GLOBE_R * 1.03, flowPos, i * 3);
    }
  }
  flowGeo.attributes.position.needsUpdate = true;
}

// --- Scroll choreography ----------------------------------------------------------------------
const chipLine = document.querySelector('[data-chip-line]');
const chipVal = document.querySelector('[data-chip-val]');
const notes = [...document.querySelectorAll('[data-note]')];
const page = { p: 0 };
function dwell(u) {
  const s = u * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  return (i + l * l * (3 - 2 * l)) / 2;
}
gsap.set(notes[0], { autoAlpha: 1 });
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      const p = self.progress;
      let v = lerp(34, 62, smooth(0.1, 0.5, p));
      v = lerp(v, 38, smooth(0.6, 0.95, p));
      chipLine.textContent = p < 0.3 ? 'Phase 01 · Zonal flow' : p < 0.8 ? 'Phase 02 · Rossby wave' : 'Phase 03 · Cut-off eddy';
      chipVal.textContent = `jet core ${String(Math.round(v)).padStart(3, '0')} m/s`;
    },
  },
});
tl.to(page, { p: 1, duration: 1 }, 0);
tl.to(notes[0], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.18)
  .fromTo(notes[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.24)
  .to(notes[1], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.6)
  .fromTo(notes[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.66);

function placeCamera(p) {
  const s = p * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  const a = CAM_STOPS[i];
  const b = CAM_STOPS[i + 1];
  const lon = lerp(a.lon, b.lon, l);
  const lat = lerp(a.lat, b.lat, l);
  const r = lerp(a.r, b.r, l);
  const cl = Math.cos(lat);
  camera.position.set(r * cl * Math.sin(lon), r * Math.sin(lat), r * cl * Math.cos(lon));
  camera.lookAt(0, 0, 0);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  applyPan();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateRibbon(0, 0);
updateFlow(0, 0);
placeCamera(0);
renderer.render(scene, camera);

renderer.setAnimationLoop((tms) => {
  const time = tms / 1000;
  const p = dwell(page.p);
  updateRibbon(p, time);
  updateFlow(p, time);
  placeCamera(p);
  renderer.render(scene, camera);
});
