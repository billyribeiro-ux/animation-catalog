/**
 * Bubble chamber event loop, driven purely by a clock. Two beam bunches spiral in through
 * the detector coils from opposite sides, collide at the centre, and the chamber prints a
 * rose of curling tracks — each a circular arc in the transverse field, winding one way for
 * each sign of charge, hot white at the head heating through amber in the tail, holding as
 * a full rose, then fading before the next event. Tracks are fat screen-space lines.
 */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 5.6;      // seconds per event
const BURST_T = 0.95;   // seconds into the cycle when the bunches collide
const TRACKS = 84;      // charged particles printed per event
const SEG = 46;         // points per track curve
const BASE_EVT = 47;    // first event number shown
const LINE_W = 2.2;     // track width, CSS pixels
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const evtEl = document.querySelector('[data-evt]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070d');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.5, 9.8);
camera.lookAt(0, 0.25, 0);

// Detector coils: stacked rings plus vertical struts, one merged hairline drawing.
const ringPts = [];
for (const R of [2.0, 3.1, 4.2, 5.3]) {
  for (let yi = 0; yi < 7; yi++) {
    const y = -1.8 + yi * 0.6;
    const n = 56;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2;
      const a1 = ((k + 1) / n) * Math.PI * 2;
      ringPts.push(Math.cos(a0) * R, y, Math.sin(a0) * R, Math.cos(a1) * R, y, Math.sin(a1) * R);
    }
  }
}
for (let k = 0; k < 10; k++) {
  const a = (k / 10) * Math.PI * 2;
  ringPts.push(Math.cos(a) * 5.3, -1.8, Math.sin(a) * 5.3, Math.cos(a) * 5.3, 1.8, Math.sin(a) * 5.3);
}
const coilGeo = new THREE.BufferGeometry();
coilGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ringPts), 3));
const coils = new THREE.LineSegments(
  coilGeo,
  new THREE.LineBasicMaterial({ color: 0x31465f, transparent: true, opacity: 0.6 })
);
scene.add(coils);

function glowTexture(colorInner, colorMid) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, colorInner);
  grad.addColorStop(0.4, colorMid);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The two beam bunches: precomputed spirals from opposite sides, printed as they travel.
function beamPath(sign) {
  const pts = [];
  const N = 80;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const th = sign * (Math.PI * 0.88 - s * Math.PI * 0.85);
    const r = 9.4 * Math.pow(1 - s, 1.35) + 0.22;
    pts.push(new THREE.Vector3(
      Math.cos(th) * r,
      Math.sin(th) * r * 0.6 + 0.32,
      Math.sin(s * 6.28 + sign * 1.3) * 0.22
    ));
  }
  pts[N].set(0.1 * sign, 0.32, 0);
  return pts;
}
const BEAM_N = 80;
function beamLine(sign, colorA, colorB) {
  const pts = beamPath(sign);
  const geo = new LineGeometry();
  const pos = [];
  const col = [];
  for (let i = 0; i < pts.length; i++) {
    pos.push(pts[i].x, pts[i].y, pts[i].z);
    const f = i / (pts.length - 1);
    col.push(colorA[0] + (colorB[0] - colorA[0]) * f, colorA[1] + (colorB[1] - colorA[1]) * f, colorA[2] + (colorB[2] - colorA[2]) * f);
  }
  geo.setPositions(pos);
  geo.setColors(col);
  geo.instanceCount = 0;
  const mat = new LineMaterial({
    linewidth: 2.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mat.resolution.set(window.innerWidth, window.innerHeight);
  const line = new Line2(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  return { geo, pts };
}
const beamA = beamLine(1, [0.85, 0.98, 1.0], [0.35, 0.6, 0.85]);
const beamB = beamLine(-1, [1.0, 0.95, 0.85], [0.85, 0.6, 0.3]);

const headTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)');
const headA = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTex, color: 0xdaf2ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
const headB = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTex, color: 0xfff0da, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
headA.scale.setScalar(0.75);
headB.scale.setScalar(0.75);
scene.add(headA, headB);

// Collision flash, the amber heat light, and a warm pool over the finished rose.
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,240,210,1)', 'rgba(255,150,60,0.5)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
flash.position.set(0, 0.32, 0);
scene.add(flash);
const burstLight = new THREE.PointLight(0xffb054, 0, 0, 2);
burstLight.position.set(0, 0.4, 0.8);
scene.add(burstLight);
const roseGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,200,120,1)', 'rgba(255,140,50,0.35)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
roseGlow.position.set(0, 0.32, -0.6);
roseGlow.scale.setScalar(5.2);
scene.add(roseGlow);

// Tracks: circular arcs in the transverse field; sign of charge picks the winding.
const groupMats = [0, 1, 2].map(() => new LineMaterial({
  linewidth: LINE_W,
  vertexColors: true,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
groupMats.forEach((m) => m.resolution.set(window.innerWidth, window.innerHeight));

const tracks = [];
const headPosArr = new Float32Array(TRACKS * 3);
const headColArr = new Float32Array(TRACKS * 3);
for (let i = 0; i < TRACKS; i++) {
  const q = Math.random() < 0.5 ? 1 : -1;
  const phi0 = Math.random() * Math.PI * 2;
  const mom = 0.5 + Math.random() * 2.1;
  const r0 = 0.5 + mom * 1.1;
  const sweep = (1.15 + Math.random() * 1.5) * Math.PI;
  const len = 0.45 + Math.random() * 0.55;
  const z0 = (Math.random() - 0.5) * 0.8;
  const zdrift = (Math.random() - 0.5) * 1.0;
  const cx = -Math.cos(phi0) * r0 + (Math.random() - 0.5) * 0.16;
  const cy = -Math.sin(phi0) * r0 + (Math.random() - 0.5) * 0.16;
  const bright = 0.75 + mom * 0.16;
  const pos = new Float32Array(SEG * 3);
  const col = new Float32Array(SEG * 3);
  for (let k = 0; k < SEG; k++) {
    const s = (k / (SEG - 1)) * len;
    const th = phi0 + q * s * sweep;
    const r = r0 * (1 - 0.3 * s);
    pos[k * 3] = cx + Math.cos(th) * r;
    pos[k * 3 + 1] = cy + Math.sin(th) * r + 0.32;
    pos[k * 3 + 2] = z0 + zdrift * s;
    const heat = k / (SEG - 1);
    col[k * 3] = (1.0 - heat * 0.18) * bright;
    col[k * 3 + 1] = (0.94 - heat * 0.42) * bright;
    col[k * 3 + 2] = (0.78 - heat * 0.62) * bright;
  }
  const geo = new LineGeometry();
  geo.setPositions(Array.from(pos));
  geo.setColors(Array.from(col));
  geo.instanceCount = 0;
  const group = i % 3;
  const line = new Line2(geo, groupMats[group]);
  line.frustumCulled = false;
  scene.add(line);
  tracks.push({ geo, start: BURST_T + 0.05 + Math.random() * 0.3, dur: 0.55 + Math.random() * 0.45, len, phi0, q, sweep, r0, cx, cy, z0, zdrift, group });
  headColArr[i * 3] = 1;
  headColArr[i * 3 + 1] = 0.88;
  headColArr[i * 3 + 2] = 0.6;
}
const headsGeo = new THREE.BufferGeometry();
headsGeo.setAttribute('position', new THREE.BufferAttribute(headPosArr, 3));
headsGeo.setAttribute('color', new THREE.BufferAttribute(headColArr, 3));
const heads = new THREE.Points(headsGeo, new THREE.PointsMaterial({
  map: headTex,
  size: 0.2,
  transparent: true,
  opacity: 0,
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
heads.frustumCulled = false;
scene.add(heads);

function trackPoint(tr, s, out) {
  const th = tr.phi0 + tr.q * s * tr.sweep;
  const r = tr.r0 * (1 - 0.3 * s);
  out.set(tr.cx + Math.cos(th) * r, tr.cy + Math.sin(th) * r + 0.32, tr.z0 + tr.zdrift * s);
}

const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
function render() {
  const t = clock.getElapsedTime();
  const tc = t % CYCLE;

  // Beams spiral in, printing their path, then vanish at the burst.
  const bs = Math.min(1, tc / BURST_T);
  const ease = bs * bs * (3 - 2 * bs);
  const head = Math.min(BEAM_N, Math.floor(ease * BEAM_N));
  if (tc < BURST_T) {
    beamA.geo.instanceCount = Math.max(0, head);
    beamB.geo.instanceCount = Math.max(0, head);
    beamPts(beamA, tmp, head);
    headA.position.copy(tmp);
    beamPts(beamB, tmp, head);
    headB.position.copy(tmp);
    headA.material.opacity = 1;
    headB.material.opacity = 1;
  } else {
    beamA.geo.instanceCount = 0;
    beamB.geo.instanceCount = 0;
    headA.material.opacity = 0;
    headB.material.opacity = 0;
  }

  // Collision flash and heat.
  if (tc > BURST_T && tc < BURST_T + 0.7) {
    const e = (tc - BURST_T) / 0.7;
    flash.scale.setScalar(0.4 + 7 * e);
    flash.material.opacity = Math.pow(1 - e, 1.5);
    burstLight.intensity = 140 * Math.exp(-(tc - BURST_T) * 4.2);
  } else {
    flash.material.opacity = 0;
    burstLight.intensity = 0;
  }

  // Tracks grow, hold as a rose, fade.
  let maxOp = 0;
  for (let i = 0; i < TRACKS; i++) {
    const tr = tracks[i];
    const gs = Math.min(1, Math.max(0, (tc - tr.start) / tr.dur));
    if (gs <= 0) {
      tr.geo.instanceCount = 0;
      headPosArr[i * 3 + 2] = 999;
      continue;
    }
    tr.geo.instanceCount = Math.max(1, Math.ceil(gs * (SEG - 1)));
    trackPoint(tr, gs * tr.len, tmp);
    headPosArr[i * 3] = tmp.x;
    headPosArr[i * 3 + 1] = tmp.y;
    headPosArr[i * 3 + 2] = tmp.z;
  }
  headsGeo.attributes.position.needsUpdate = true;
  for (let g = 0; g < 3; g++) {
    const fadeAt = 3.3 + g * 0.22;
    const o = tc < fadeAt ? 1 : Math.max(0, 1 - (tc - fadeAt) / 1.2);
    groupMats[g].opacity = o * (0.9 + 0.08 * Math.sin(t * 6));
    maxOp = Math.max(maxOp, groupMats[g].opacity);
  }
  heads.material.opacity = maxOp;
  roseGlow.material.opacity = maxOp * 0.22;

  // HUD readout.
  const evt = BASE_EVT + Math.floor(t / CYCLE);
  evtEl.textContent = String(evt).padStart(4, '0');
  let phase = 'CHAMBER RESET';
  if (tc < BURST_T) phase = 'INJECTION';
  else if (tc < BURST_T + 0.45) phase = 'COLLISION';
  else if (tc < 3.3) phase = 'TRACK ROSE';
  else if (tc < 4.6) phase = 'DECAY';
  phaseEl.textContent = phase;

  renderer.render(scene, camera);
}

function beamPts(beam, out, index) {
  const pts = beam.pts;
  const i = Math.min(BEAM_N, Math.max(0, index));
  out.copy(pts[i]);
}

render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  groupMats.forEach((m) => m.resolution.set(window.innerWidth, window.innerHeight));
});
