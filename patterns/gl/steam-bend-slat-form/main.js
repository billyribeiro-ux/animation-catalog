/**
 * Steam bending. Scroll feeds an oak slat out of its steam box and wraps it around an iron
 * form: the slat is one deforming mesh whose stations follow a curvature walk, so the outer
 * face stretches and lightens while the inner face gathers compression wrinkles; a tension
 * strap rides the outer face and the wood cools from hot honey to a dry, set curve.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the scene lags behind the scroll
const SLAT_LEN = 8.6;
const SLAT_W = 1.3;
const SLAT_T = 0.16;
const FORM_R = 2.1; // radius of the bending form
const FORM_X = 2.4;
const FORM_Z = -0.6;
const SLOT_X = -6.2; // where the slat leaves the steam box
const SLOT_Z = 2.15;
const WRAP_R = FORM_R + SLAT_W / 2; // wrap centerline radius: the inner face rides the form
const S_TANGENT = FORM_X - SLOT_X; // arc length from the slot to the tangency on the form
const SLAT_Y = 2.36; // height the slat rides at
const STATIONS = 140;
const UE_MIN = 0.12; // engaged length at scroll 0 (tip just kissing the form)
const UE_MAX = 8.93; // engaged length at scroll 1 (about 186 degrees of wrap)
const WRINKLE_AMP = 0.11; // inner-face compression wrinkles
const STEAM_SPRITES = 16;
const CAMERA_STOPS = [
  [-2.4, 5.6, 12.0],
  [-0.8, 6.0, 9.6],
  [6.2, 10.5, -5.2],
];
const TARGET_STOPS = [
  [-3.0, 2.9, 1.1],
  [1.5, 1.9, -0.3],
  [4.6, 0.05, 1.2],
];
const FOV_KEYS = [44, 42, 40];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (v) => v - Math.floor(v);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a130d');
scene.fog = new THREE.FogExp2('#1a130d', 0.016);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 200);

function softPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 5, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 252, 244, 0.9)');
  grad.addColorStop(0.55, 'rgba(255, 252, 244, 0.34)');
  grad.addColorStop(1, 'rgba(255, 252, 244, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const puffTex = softPuffTexture();

function oakTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#b98954';
  g.fillRect(0, 0, 512, 128);
  let x = 0;
  while (x < 512) {
    const w = 2 + Math.random() * 9;
    const shade = 0.82 + Math.random() * 0.3;
    g.fillStyle = `rgba(${Math.round(122 * shade)}, ${Math.round(78 * shade)}, ${Math.round(40 * shade)}, 0.55)`;
    g.fillRect(x, 0, w, 128);
    x += w + Math.random() * 8;
  }
  g.strokeStyle = 'rgba(74, 44, 18, 0.5)';
  for (let i = 0; i < 26; i++) {
    g.lineWidth = 0.6 + Math.random() * 1.3;
    g.beginPath();
    let yy = Math.random() * 128;
    g.moveTo(0, yy);
    for (let xx = 16; xx <= 512; xx += 16) {
      yy += (Math.random() - 0.5) * 2.2;
      g.lineTo(xx, yy + Math.sin(xx * 0.05 + i) * 2.4);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// --- Workshop ---------------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 70),
  new THREE.MeshStandardMaterial({ color: '#14100b', roughness: 1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 16),
  new THREE.MeshStandardMaterial({ color: '#221a12', roughness: 0.95 })
);
wall.position.set(0, 8, -9);
scene.add(wall);

const benchMat = new THREE.MeshStandardMaterial({ color: '#4a3728', roughness: 0.85 });
const benchTop = new THREE.Mesh(new THREE.BoxGeometry(11, 0.18, 4.8), benchMat);
benchTop.position.set(0.2, 0.69, -0.4);
scene.add(benchTop);
for (const [lx, lz] of [[-4.6, -2.4], [-4.6, 1.6], [5.0, -2.4], [5.0, 1.6]]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), benchMat);
  leg.position.set(lx, 0.3, lz);
  scene.add(leg);
}

// iron bending form
const drumMat = new THREE.MeshStandardMaterial({ color: '#3c4046', roughness: 0.38, metalness: 0.72 });
const drum = new THREE.Mesh(new THREE.CylinderGeometry(FORM_R, FORM_R, 1.5, 48), drumMat);
drum.position.set(FORM_X, 1.53, FORM_Z);
scene.add(drum);
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 16), drumMat);
shaft.position.set(FORM_X, 2.5, FORM_Z);
scene.add(shaft);

// steam box on its trestle
const boxMat = new THREE.MeshStandardMaterial({ color: '#5c4429', roughness: 0.8 });
const steamBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 1.7), boxMat);
steamBox.position.set(-8.4, 2.36, 2.15);
scene.add(steamBox);
const lid = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 1.8), new THREE.MeshStandardMaterial({ color: '#3f2f1c', roughness: 0.8 }));
lid.position.set(-8.4, 2.99, 2.15);
scene.add(lid);
for (const bx of [-7.4, -9.4]) {
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 1.78), new THREE.MeshStandardMaterial({ color: '#333333', roughness: 0.5, metalness: 0.5 }));
  band.position.set(bx, 2.36, 2.15);
  scene.add(band);
}
const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.52), new THREE.MeshStandardMaterial({ color: '#0c0906', roughness: 0.9 }));
slot.position.set(-6.18, 2.36, 2.15);
scene.add(slot);
for (const lx of [-9.8, -6.9]) {
  for (const lz of [1.6, 2.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.78, 0.14), benchMat);
    leg.position.set(lx, 0.89, lz);
    scene.add(leg);
  }
}
const crossRail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.12), benchMat);
crossRail.position.set(-8.35, 1.5, 2.15);
scene.add(crossRail);

// --- Slat -------------------------------------------------------------------------------------
let dsTip = SLAT_LEN / (STATIONS - 1);
const walkPx = new Float32Array(STATIONS);
const walkPz = new Float32Array(STATIONS);
const walkH = new Float32Array(STATIONS);
const walkC = new Float32Array(STATIONS);

// The feed path is anchored to the form: a straight run from the slot, tangent to a circular
// wrap centered on the drum, so the bent slat hugs the form no matter how far it has wrapped.
function fillWalk(p) {
  const ue = UE_MIN + (UE_MAX - UE_MIN) * smooth(0.06, 0.92, p);
  const sTip = S_TANGENT + ue;
  dsTip = sTip / (STATIONS - 1);
  for (let i = 0; i < STATIONS; i++) {
    const s = i * dsTip;
    let x;
    let z;
    let h;
    if (s <= S_TANGENT) {
      x = SLOT_X + s;
      z = SLOT_Z;
      h = 0;
    } else {
      const a = (s - S_TANGENT) / WRAP_R;
      x = FORM_X + WRAP_R * Math.sin(a);
      z = FORM_Z + WRAP_R * Math.cos(a);
      h = -a;
    }
    walkPx[i] = x;
    walkPz[i] = z;
    walkH[i] = h;
    walkC[i] = smooth(S_TANGENT - 0.45, S_TANGENT + 0.45, s);
  }
  return sTip;
}

function sampleWalk(u, out) {
  const f = u / dsTip;
  const i0 = Math.min(STATIONS - 2, Math.max(0, Math.floor(f)));
  const fr = clamp01(f - i0);
  out.x = walkPx[i0] + (walkPx[i0 + 1] - walkPx[i0]) * fr;
  out.z = walkPz[i0] + (walkPz[i0 + 1] - walkPz[i0]) * fr;
  out.h = walkH[i0] + (walkH[i0 + 1] - walkH[i0]) * fr;
  out.c = walkC[i0] + (walkC[i0 + 1] - walkC[i0]) * fr;
}

// build the slat as a non-indexed tube of stations (flat-shaded planks)
const halfW = SLAT_W / 2;
const halfT = SLAT_T / 2;
const vU = [];
const vY = [];
const vZ = [];
const vV = [];
const faceCross = [
  [halfT, -halfW, halfT, halfW],
  [-halfT, halfW, -halfT, -halfW],
  [halfT, halfW, -halfT, halfW],
  [-halfT, -halfW, halfT, -halfW],
];
for (const [y1, z1, y2, z2] of faceCross) {
  for (let i = 0; i < STATIONS - 1; i++) {
    const u0 = i * (SLAT_LEN / (STATIONS - 1));
    const u1 = (i + 1) * (SLAT_LEN / (STATIONS - 1));
    vU.push(u0, u0, u1, u0, u1, u1);
    vY.push(y1, y2, y2, y1, y2, y1);
    vZ.push(z1, z2, z2, z1, z2, z1);
    vV.push(0, 1, 1, 0, 1, 0);
  }
}
for (const capU of [0, SLAT_LEN]) {
  vU.push(capU, capU, capU, capU, capU, capU);
  vY.push(halfT, halfT, -halfT, halfT, -halfT, -halfT);
  vZ.push(-halfW, halfW, halfW, -halfW, halfW, -halfW);
  vV.push(0.3, 0.7, 0.7, 0.3, 0.7, 0.3);
}
const slatCount = vU.length;
const slatGeo = new THREE.BufferGeometry();
const slatPos = new Float32Array(slatCount * 3);
const slatCol = new Float32Array(slatCount * 3);
const slatUV = new Float32Array(slatCount * 2);
for (let k = 0; k < slatCount; k++) {
  slatUV[k * 2] = vU[k] * 0.26;
  slatUV[k * 2 + 1] = vV[k];
}
slatGeo.setAttribute('position', new THREE.BufferAttribute(slatPos, 3));
slatGeo.setAttribute('color', new THREE.BufferAttribute(slatCol, 3));
slatGeo.setAttribute('uv', new THREE.BufferAttribute(slatUV, 2));
const slatMat = new THREE.MeshStandardMaterial({
  map: oakTexture(),
  vertexColors: true,
  roughness: 0.68,
  metalness: 0.02,
  side: THREE.DoubleSide,
  emissive: '#8a4514',
  emissiveIntensity: 0.3,
});
const slat = new THREE.Mesh(slatGeo, slatMat);
slat.position.y = SLAT_Y;
slat.frustumCulled = false;
scene.add(slat);

const sample = { x: 0, z: 0, h: 0, c: 0 };
function updateSlat(p) {
  const sTip = fillWalk(p);
  for (let k = 0; k < slatCount; k++) {
    const u = vU[k];
    const s = (u / SLAT_LEN) * sTip;
    sampleWalk(s, sample);
    const z = vZ[k];
    let zeff;
    if (z < 0) {
      const buckle = sample.c * WRINKLE_AMP * (0.5 + 0.5 * Math.sin(s * 12.0 + 2.0));
      zeff = z + buckle * (-z / halfW);
    } else {
      zeff = z + sample.c * 0.012;
    }
    const rx = -Math.sin(sample.h);
    const rz = Math.cos(sample.h);
    slatPos[k * 3] = sample.x + rx * zeff;
    slatPos[k * 3 + 1] = vY[k];
    slatPos[k * 3 + 2] = sample.z + rz * zeff;
    let shade = 1 + sample.c * (z > 0 ? 0.15 : -0.13) + sample.c * 0.06 * Math.sin(s * 23.0) * Math.sin(s * 7.7);
    shade = Math.min(1.35, Math.max(0.6, shade));
    slatCol[k * 3] = shade;
    slatCol[k * 3 + 1] = shade * 0.985;
    slatCol[k * 3 + 2] = shade * 0.95;
    slatUV[k * 2] = s * 0.26;
  }
  slatGeo.attributes.position.needsUpdate = true;
  slatGeo.attributes.color.needsUpdate = true;
  slatGeo.attributes.uv.needsUpdate = true;
  slatGeo.computeVertexNormals();
  return sTip;
}

// --- Tension strap ----------------------------------------------------------------------------
const STRAP_SEGS = 55;
const strapVerts = (STRAP_SEGS) * 6;
const strapGeo = new THREE.BufferGeometry();
const strapPos = new Float32Array(strapVerts * 3);
strapGeo.setAttribute('position', new THREE.BufferAttribute(strapPos, 3));
const strapMat = new THREE.MeshStandardMaterial({ color: '#9aa1a8', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide });
const strap = new THREE.Mesh(strapGeo, strapMat);
strap.position.y = SLAT_Y;
strap.frustumCulled = false;
scene.add(strap);

function updateStrap(sTip) {
  const wrapLen = sTip - S_TANGENT;
  if (wrapLen < 0.4) {
    strap.visible = false;
    return;
  }
  strap.visible = true;
  let v = 0;
  for (let i = 0; i < STRAP_SEGS; i++) {
    const u0 = S_TANGENT + wrapLen * (i / STRAP_SEGS);
    const u1 = S_TANGENT + wrapLen * ((i + 1) / STRAP_SEGS);
    sampleWalk(u0, sample);
    const r0x = -Math.sin(sample.h);
    const r0z = Math.cos(sample.h);
    const ax = sample.x + r0x * (halfW + 0.045);
    const az = sample.z + r0z * (halfW + 0.045);
    const bx = sample.x + r0x * (halfW + 0.045);
    const bz = sample.z + r0z * (halfW + 0.045);
    sampleWalk(u1, sample);
    const r1x = -Math.sin(sample.h);
    const r1z = Math.cos(sample.h);
    const cx = sample.x + r1x * (halfW + 0.045);
    const cz = sample.z + r1z * (halfW + 0.045);
    const dx = cx;
    const dz = cz;
    strapPos[v++] = ax; strapPos[v++] = 0.13; strapPos[v++] = az;
    strapPos[v++] = bx; strapPos[v++] = -0.13; strapPos[v++] = bz;
    strapPos[v++] = cx; strapPos[v++] = -0.13; strapPos[v++] = cz;
    strapPos[v++] = ax; strapPos[v++] = 0.13; strapPos[v++] = az;
    strapPos[v++] = cx; strapPos[v++] = -0.13; strapPos[v++] = cz;
    strapPos[v++] = dx; strapPos[v++] = 0.13; strapPos[v++] = dz;
  }
  strapGeo.attributes.position.needsUpdate = true;
  strapGeo.computeVertexNormals();
}

// --- Steam ------------------------------------------------------------------------------------
const emPos = [
  { x: -6.15, y: 2.55, z: 2.15 },
  { x: 0, y: 2.42, z: 0 },
  { x: 0, y: 2.42, z: 0 },
  { x: FORM_X, y: 3.1, z: FORM_Z },
];
const steamSprites = [];
for (let i = 0; i < STEAM_SPRITES; i++) {
  const mat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  scene.add(sp);
  steamSprites.push({ mat, sp, em: i % 4, ph: i / STEAM_SPRITES, seed: fract(i * 0.73) });
}

// --- Lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#f4e0bd', '#241a10', 0.42));
const key = new THREE.SpotLight('#ffd9a8', 480, 0, 0.6, 0.7, 2);
key.position.set(2.5, 9.5, 6.5);
key.target.position.set(0.3, 1.4, 0.3);
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#9fb4c4', 0.5);
rim.position.set(-6, 5, -7);
scene.add(rim);
const boxGlow = new THREE.PointLight('#ffb877', 55, 13, 2);
boxGlow.position.set(-7.5, 4.4, 3.2);
scene.add(boxGlow);

// --- Scroll rig -------------------------------------------------------------------------------
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)));
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)));
const fovPath = new THREE.CatmullRomCurve3(FOV_KEYS.map((f) => new THREE.Vector3(f, 0, 0)));

const move = { progress: 0 };
const dwell = (p) => {
  const scaled = p * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const ue = UE_MIN + (UE_MAX - UE_MIN) * smooth(0.06, 0.92, p);
      const deg = String(Math.round((ue / WRAP_R) * (180 / Math.PI))).padStart(3, '0');
      const stageWord = p < 0.3 ? 'STEAMING' : p < 0.85 ? 'BENDING' : 'SET';
      readout.textContent = `BEND ${deg}° · ${stageWord}`;
      gsap.set(fill, { scaleX: p });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (i) => i / (captions.length - 1);
captions.forEach((caption, i) => {
  const stop = stopAt(i);
  const first = i === 0;
  const last = i === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(
      caption,
      { autoAlpha: 0, yPercent: 12 },
      { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' },
      first ? 0 : stop - 0.12
    )
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = dwell(clamp01(move.progress));
  const sTip = updateSlat(p);
  updateStrap(sTip);
  const cool = smooth(0.62, 1.0, p);
  slatMat.color.setRGB(1 - 0.14 * cool, 0.9 - 0.05 * cool, 0.74 + 0.08 * cool);
  slatMat.emissiveIntensity = 0.32 * (1 - cool);
  // steam emitters ride the slat
  emPos[0].x = -6.15;
  emPos[0].y = 2.55;
  emPos[0].z = 2.15;
  sampleWalk(3.4, sample);
  emPos[1].x = sample.x;
  emPos[1].z = sample.z;
  sampleWalk(5.6, sample);
  emPos[2].x = sample.x;
  emPos[2].z = sample.z;
  const steamAmt = 1 - 0.85 * smooth(0.7, 1.0, p);
  steamSprites.forEach((s, i) => {
    const rise = fract(s.ph + p * 0.85 + s.seed * 0.13);
    const e = emPos[s.em];
    const x = e.x + Math.sin(rise * 6.3 + i * 1.7) * 0.32 * rise;
    const y = e.y + rise * 2.6;
    const z = e.z + Math.cos(rise * 4.1 + i * 2.3) * 0.22 * rise;
    const sc = (0.6 + rise * 1.7) * (s.em === 0 ? 1.3 : 1.0);
    s.sp.scale.set(sc, sc, 1);
    s.sp.position.set(x, y, z);
    s.mat.opacity = steamAmt * (1 - rise) * smooth(0, 0.15, rise) * 0.55;
  });
  const dt = clamp01(p);
  cameraPath.getPoint(dt, camPos);
  targetPath.getPoint(dt, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  camera.fov = fovPath.getPoint(dt).x;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
