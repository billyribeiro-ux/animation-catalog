/**
 * Wool felt — matting by agitation.
 *
 * A press-and-drag rolls a wooden pin across a tub of wet roving. The felt amount is the
 * dragged distance, so everything tangles live while the pointer moves: the drifting fiber
 * cloud is pulled into a dense sheet, fiber yaw aligns into two interlocking directions,
 * cloud-white deepens to ivory, foam thins and ripple rings spread behind the pin. Releasing
 * holds the state; dragging back loosens it again.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FELT_MAX_PX = 300; // drag distance in pixels that completes the felt
const FIBERS = 2000; // wool fiber strands on the water
const CLOUDS = 7; // soft roving blobs above the fibers
const FOAM = 64; // soap bubbles gathered at the tub edges
const RIPPLES = 4; // ripple rings trailing the pin
const PIN_FROM = -0.6; // where the rolling pin rests, in the open water clear of the copy panel
const PIN_TO = 2.3; // where the rolling pin ends a full pass
const SHEET = { x: 0.55, y: 0.12, sx: 1.35, sy: 0.75 }; // center and spread of the finished felt
const CLOUD_SPREAD = { x: 1.7, y: 0.95 }; // spread of the loose roving cloud
const CLOUD_CENTER_X = 0.3; // loose roving drifts right of the resting pin
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#38291b');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 4.5, 4.1);
camera.lookAt(0, -0.55, 0);

scene.add(new THREE.HemisphereLight(0xd8ece6, 0x5a4632, 0.75));
const sun = new THREE.DirectionalLight(0xfff1dc, 1.7);
sun.position.set(-3, 6, 4);
scene.add(sun);

// --- Canvas textures ---------------------------------------------------------------------------
let tseed = 13;
const trnd = () => {
  tseed = (tseed * 16807) % 2147483647;
  return tseed / 2147483647;
};

function waterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 352;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 352);
  base.addColorStop(0, '#4f8a7f');
  base.addColorStop(0.5, '#639c8f');
  base.addColorStop(1, '#548b80');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 352);
  for (let i = 0; i < 34; i++) {
    g.strokeStyle = `rgba(255, 255, 255, ${0.05 + trnd() * 0.05})`;
    g.lineWidth = 3 + trnd() * 7;
    g.beginPath();
    const y0 = trnd() * 352;
    g.moveTo(-20, y0);
    g.bezierCurveTo(150, y0 + (trnd() - 0.5) * 90, 340, y0 + (trnd() - 0.5) * 90, 532, y0 + (trnd() - 0.5) * 70);
    g.stroke();
  }
  const v = g.createRadialGradient(256, 176, 110, 256, 176, 400);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(16, 38, 34, 0.42)');
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 352);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function fiberTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.5, 'rgba(255,255,255,1)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(0, 4, 64, 8, 4);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function radialTexture(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rippleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(240, 250, 246, 0.9)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(64, 64, 54, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(240, 250, 246, 0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(64, 64, 42, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- Tub: water surface, wooden rim, table ------------------------------------------------------
const water = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 5.6), new THREE.MeshBasicMaterial({ map: waterTexture() }));
water.rotation.x = -Math.PI / 2;
scene.add(water);

const table = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshBasicMaterial({ color: 0x38291b }));
table.rotation.x = -Math.PI / 2;
table.position.y = -0.42;
scene.add(table);

const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.75, metalness: 0.02 });
const rimSpecs = [
  [0, 0.12, 2.9, 8.6, 0.55, 0.55],
  [0, 0.12, -2.9, 8.6, 0.55, 0.55],
  [-4.15, 0.12, 0, 0.55, 0.55, 6.3],
  [4.15, 0.12, 0, 0.55, 0.55, 6.3],
];
for (const [x, y, z, w, h, d] of rimSpecs) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
  box.position.set(x, y, z);
  scene.add(box);
}

// --- Wool fibers: instanced thin strands lying on the water --------------------------------------
const fiberTex = fiberTexture();
const ivory = new THREE.Color('#e9dfc6');
const cloudWhite = new THREE.Color('#f7f5ef');
const fiberMat = new THREE.MeshBasicMaterial({ map: fiberTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85, color: cloudWhite.clone() });
const fibers = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), fiberMat, FIBERS);
fibers.frustumCulled = false;
fibers.renderOrder = 2;
scene.add(fibers);

const fiberData = [];
{
  const gauss = () => (trnd() + trnd() + trnd() - 1.5) / 1.5;
  const tint = new THREE.Color();
  for (let i = 0; i < FIBERS; i++) {
    const dir = i % 2;
    fiberData.push({
      sx: CLOUD_CENTER_X + gauss() * CLOUD_SPREAD.x,
      sy: gauss() * CLOUD_SPREAD.y + 0.1,
      fx: SHEET.x + gauss() * SHEET.sx,
      fy: SHEET.y + gauss() * SHEET.sy,
      yaw0: trnd() * Math.PI,
      yaw1: dir * (Math.PI / 2) + (trnd() - 0.5) * 0.24,
      tilt: (trnd() - 0.5) * 0.16,
      len: 0.15 + trnd() * 0.1,
      wid: 0.014 + trnd() * 0.007,
      phase: trnd() * Math.PI * 2,
    });
    fibers.setColorAt(i, tint.setScalar(0.94 + trnd() * 0.06));
  }
  fibers.instanceColor.needsUpdate = true;
}

// --- Roving cloud blobs --------------------------------------------------------------------------
const cloudTex = radialTexture(128, 'rgba(255, 253, 248, 0.68)', 'rgba(255, 253, 248, 0)');
const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.3, color: cloudWhite.clone() });
const clouds = [];
for (let i = 0; i < CLOUDS; i++) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7), cloudMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 3;
  mesh.position.set(CLOUD_CENTER_X + (trnd() - 0.5) * 2 * CLOUD_SPREAD.x, 0.16, (trnd() - 0.5) * 2 * CLOUD_SPREAD.y);
  scene.add(mesh);
  clouds.push({ mesh, sx: mesh.position.x, sy: mesh.position.z, s: 0.8 + trnd() * 0.5, phase: trnd() * Math.PI * 2 });
}

// --- Foam at the tub edges, thinning as the felt closes ------------------------------------------
const foamTex = radialTexture(64, 'rgba(255, 255, 255, 0.9)', 'rgba(255, 255, 255, 0)');
const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, depthWrite: false, opacity: 0.55 });
const foamGroup = new THREE.Group();
scene.add(foamGroup);
for (let i = 0; i < FOAM; i++) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), foamMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  let x = 0;
  let z = 0;
  do {
    x = (trnd() * 2 - 1) * 3.7;
    z = (trnd() * 2 - 1) * 2.5;
  } while (Math.abs(x) < 1.7 && Math.abs(z) < 1.4);
  const s = 0.05 + trnd() * 0.09;
  mesh.scale.set(s, s, 1);
  mesh.position.set(x, 0.03, z);
  foamGroup.add(mesh);
}

// --- Ripples behind the pin ----------------------------------------------------------------------
const rippleMat = new THREE.MeshBasicMaterial({ map: rippleTexture(), transparent: true, depthWrite: false, opacity: 0 });
const ripples = [];
for (let i = 0; i < RIPPLES; i++) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rippleMat.clone());
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  mesh.position.y = 0.02;
  scene.add(mesh);
  ripples.push({ mesh, at: 0.14 + i * 0.22 });
}

// --- Rolling pin ----------------------------------------------------------------------------------
const pin = new THREE.Group();
const spin = new THREE.Group();
pin.add(spin);
const pinWood = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.6, metalness: 0.03 });
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.6, 18), pinWood);
body.rotation.x = Math.PI / 2;
spin.add(body);
const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.5), new THREE.MeshStandardMaterial({ color: 0x5d4029, roughness: 0.7 }));
stripe.position.y = 0.16;
spin.add(stripe);
for (const side of [-1, 1]) {
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 10), pinWood);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = side * 0.96;
  spin.add(handle);
}
pin.position.set(PIN_FROM, 0.34, 0.15);
scene.add(pin);

const pinShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshBasicMaterial({ map: radialTexture(128, 'rgba(10, 8, 5, 0.5)', 'rgba(10, 8, 5, 0)'), transparent: true, depthWrite: false, opacity: 0.5 }));
pinShadow.rotation.x = -Math.PI / 2;
pinShadow.renderOrder = 1;
scene.add(pinShadow);

// --- Firm felt sheet: an ivory slab with a wobbly, clearly defined edge, condensing late ---------
function sheetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');
  const p1 = 0.7;
  const p2 = 2.1;
  const p3 = 4.4;
  const blob = () => {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const w = 1 + 0.055 * Math.sin(3 * a + p1) + 0.04 * Math.sin(5 * a + p2) + 0.03 * Math.sin(7 * a + p3);
      const x = 128 + Math.cos(a) * 116 * w;
      const y = 80 + Math.sin(a) * 70 * w;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  };
  const body = g.createLinearGradient(0, 12, 0, 148);
  body.addColorStop(0, '#efe6cd');
  body.addColorStop(0.5, '#e7dcbf');
  body.addColorStop(1, '#dcd0ab');
  blob();
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(146, 124, 84, 0.4)'; // defined rim against the teal water
  g.lineWidth = 3;
  g.stroke();
  for (let i = 0; i < 420; i++) {
    const x = 128 + (trnd() - 0.5) * 224;
    const y = 80 + (trnd() - 0.5) * 136;
    if (Math.hypot((x - 128) / 116, (y - 80) / 70) > 0.93) continue;
    g.fillStyle = trnd() > 0.5 ? 'rgba(120, 100, 64, 0.08)' : 'rgba(255, 250, 238, 0.16)';
    g.beginPath();
    g.arc(x, y, 0.8 + trnd() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sheetMat = new THREE.MeshBasicMaterial({ map: sheetTexture(), transparent: true, depthWrite: false, opacity: 0 });
const feltSheet = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.85), sheetMat);
feltSheet.rotation.x = -Math.PI / 2;
feltSheet.renderOrder = 1;
feltSheet.position.set(SHEET.x, 0.028, SHEET.y);
scene.add(feltSheet);

// --- Pointer: the drag IS the agitation -----------------------------------------------------------
let dragging = false;
let startX = 0;
let feltTarget = 0;
let felt = 0;

stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  try {
    stage.setPointerCapture(e.pointerId);
  } catch (err) {
    /* synthetic pointer may not support capture */
  }
});
stage.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  feltTarget = clamp01(Math.abs(e.clientX - startX) / FELT_MAX_PX);
});
const endDrag = () => {
  dragging = false;
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

// --- Scene update, driven by felt amount and a gentle clock ---------------------------------------
const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';

function updateScene(f, time) {
  for (let i = 0; i < FIBERS; i++) {
    const d = fiberData[i];
    const bob = Math.sin(time * 1.3 + d.phase) * 0.014 * (1 - f * 0.85);
    dummy.position.set(lerp(d.sx, d.fx, f), 0.045 + bob, lerp(d.sy, d.fy, f));
    dummy.rotation.set(-Math.PI / 2 + d.tilt * (1 - f * 0.7), lerp(d.yaw0, d.yaw1, f), 0);
    dummy.scale.set(d.len, d.wid, 1);
    dummy.updateMatrix();
    fibers.setMatrixAt(i, dummy.matrix);
  }
  fibers.instanceMatrix.needsUpdate = true;
  fiberMat.color.copy(cloudWhite).lerp(ivory, f);

  for (const c of clouds) {
    c.mesh.position.x = lerp(c.sx, SHEET.x, f * 0.8);
    c.mesh.position.z = lerp(c.sy, SHEET.y, f * 0.8);
    c.mesh.position.y = 0.16 + Math.sin(time * 0.9 + c.phase) * 0.02;
    const s = c.s * (1 - f * 0.4);
    c.mesh.scale.set(s, s, 1);
  }
  cloudMat.opacity = 0.3 - f * 0.14;
  cloudMat.color.copy(cloudWhite).lerp(ivory, f);

  // The sheet condenses late: a solid ivory slab, growing to full spread with a hard edge.
  const sk = clamp01((f - 0.5) / 0.5);
  const skS = sk * sk * (3 - 2 * sk);
  sheetMat.opacity = skS * 0.97;
  const ss = 0.62 + 0.38 * skS;
  feltSheet.scale.set(ss, ss, 1);

  foamMat.opacity = 0.55 * (1 - f * 0.9);

  for (const r of ripples) {
    const local = (f - r.at) / 0.28;
    if (local <= 0 || local >= 1) {
      r.mesh.material.opacity = 0;
      continue;
    }
    r.mesh.position.x = lerp(PIN_FROM, PIN_TO, Math.pow(r.at, 1.25));
    const s = 0.5 + local * 1.5;
    r.mesh.scale.set(s, s, 1);
    r.mesh.material.opacity = (1 - local) * 0.32;
  }

  const pinT = Math.pow(f, 1.25); // the pin lags the felt a touch, so the mat reads all around it
  pin.position.x = lerp(PIN_FROM, PIN_TO, pinT);
  pin.position.y = 0.34 - Math.sin(Math.PI * f) * 0.06;
  spin.rotation.z = -f * 14;
  pinShadow.position.x = pin.position.x;
}

let hudText = '';
function updateHud() {
  const stageName = felt < 0.12 ? 'loose roving' : felt < 0.55 ? 'matting' : felt < 0.9 ? 'condensing' : 'firm felt';
  const text = `${Math.round(felt * 100)}% · ${stageName}`;
  if (text !== hudText) {
    hudText = text;
    readout.textContent = text;
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, Number.isFinite(rawDt) && rawDt > 0 ? rawDt : 0.016);
  last = now;
  felt += (feltTarget - felt) * Math.min(1, dt * 22);
  updateScene(felt, now / 1000);
  updateHud();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateScene(0, 0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
