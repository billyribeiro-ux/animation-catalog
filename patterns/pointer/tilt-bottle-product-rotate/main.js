/**
 * Product bottle rotation: a sculpted 3D perfume bottle built with LatheGeometry, inner amber
 * liquid core, curved typographic label, and brushed brass cap rotates on its Y axis following
 * pointer X and pitches on X following pointer Y.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_YAW = 1.9; // radians of Y-axis rotation across the plinth width
const MAX_PITCH = 0.62; // radians of X-axis tilt across the plinth height
const REST_YAW = 0.64; // resting three-quarter showcase yaw in radians
const REST_PITCH = -0.06; // resting slight upward tilt in radians
const HOVER_LIFT = 0.18; // vertical studio lift while inspecting the bottle
const DAMP_RATE = 8.0; // framerate-independent exponential follow rate (per second)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-bottle-stage]');
const angleReadout = document.querySelector('[data-angle-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
camera.position.set(0, 0.35, 8.2);
camera.lookAt(0, 0.05, 0);

// Studio key, warm fill, and crisp rim lights
const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.2);
keyLight.position.set(4.5, 6.5, 5.5);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xffdfb4, 1.1);
fillLight.position.set(-5, 2.5, 3.5);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0xffb76b, 14, 18, 2);
rimLight.position.set(-3, 4, -4);
scene.add(rimLight);

// Draw curved wrap-around apothecary label onto a canvas texture
function createLabelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f6f1e7';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle woven cotton paper lines
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.05)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Front face border (centered on the cylinder front)
  ctx.strokeStyle = '#1b1815';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 464);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(38, 38, 948, 436);

  ctx.fillStyle = '#7e5225';
  ctx.textAlign = 'center';
  ctx.font = '600 22px "Inter Var", system-ui, sans-serif';
  ctx.fillText('MAISON VERRE · PARIS', 512, 112);

  ctx.fillStyle = '#191614';
  ctx.font = '400 84px "Lora Var", Georgia, serif';
  ctx.fillText('SOLSTICE', 512, 226);

  ctx.fillStyle = '#9e5a23';
  ctx.font = '600 40px "Lora Var", Georgia, serif';
  ctx.fillText('№ 07', 512, 290);

  ctx.strokeStyle = 'rgba(25, 22, 20, 0.35)';
  ctx.beginPath();
  ctx.moveTo(312, 326);
  ctx.lineTo(712, 326);
  ctx.stroke();

  ctx.fillStyle = '#3d3730';
  ctx.font = '500 21px "Inter Var", system-ui, sans-serif';
  ctx.fillText('EXTRAIT DE PARFUM · HINOKI & AMBER', 512, 378);
  ctx.fillText('50 ML   e   1.7 FL. OZ.', 512, 422);

  // Side batch marks so rotation immediately reveals fresh typographic detail
  ctx.save();
  ctx.fillStyle = '#7d7367';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LOT 07-B', 64, 92);
  ctx.fillText('28% OIL', 64, 436);
  ctx.textAlign = 'right';
  ctx.fillText('ED. 2026', 960, 92);
  ctx.fillText('GRASSE', 960, 436);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const bottleRig = new THREE.Group();
scene.add(bottleRig);

// Sculpted outer glass bottle profile (LatheGeometry)
const outerProfile = [
  new THREE.Vector2(0.0, -1.55),
  new THREE.Vector2(0.92, -1.55),
  new THREE.Vector2(1.04, -1.42),
  new THREE.Vector2(1.08, -1.18),
  new THREE.Vector2(1.08, 0.42),
  new THREE.Vector2(1.02, 0.68),
  new THREE.Vector2(0.76, 0.92),
  new THREE.Vector2(0.36, 1.04),
  new THREE.Vector2(0.34, 1.32),
  new THREE.Vector2(0.38, 1.38),
];
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  roughness: 0.06,
  metalness: 0.08,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  transparent: true,
  opacity: 0.36,
  envMapIntensity: 2.0,
  depthWrite: false,
});
const outerGlass = new THREE.Mesh(new THREE.LatheGeometry(outerProfile, 56), glassMat);
bottleRig.add(outerGlass);

// Heavy solid glass base punt for authentic studio refraction weight
const basePunt = new THREE.Mesh(
  new THREE.CylinderGeometry(0.98, 0.9, 0.24, 48),
  new THREE.MeshPhysicalMaterial({
    color: 0xdccbb4,
    roughness: 0.12,
    metalness: 0.12,
    clearcoat: 1,
    transparent: true,
    opacity: 0.72,
  }),
);
basePunt.position.y = -1.36;
bottleRig.add(basePunt);

// Warm cognac-amber perfume liquid core inside the glass
const liquidProfile = [
  new THREE.Vector2(0.0, -1.24),
  new THREE.Vector2(0.93, -1.24),
  new THREE.Vector2(0.97, -1.06),
  new THREE.Vector2(0.97, 0.36),
  new THREE.Vector2(0.91, 0.56),
  new THREE.Vector2(0.0, 0.56),
];
const liquidMat = new THREE.MeshStandardMaterial({
  color: 0xb95c1a,
  emissive: 0x451a04,
  emissiveIntensity: 0.45,
  roughness: 0.16,
  metalness: 0.18,
  envMapIntensity: 1.35,
});
const liquidMesh = new THREE.Mesh(new THREE.LatheGeometry(liquidProfile, 48), liquidMat);
bottleRig.add(liquidMesh);

// Vertical glass flutes on the rear half of the bottle so turning reveals tactile architectural ribs
const fluteMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4e3cc,
  roughness: 0.12,
  metalness: 0.2,
  transparent: true,
  opacity: 0.45,
});
for (let i = 0; i < 9; i++) {
  const angle = Math.PI * 0.62 + (i / 8) * Math.PI * 0.76;
  const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.56, 10), fluteMat);
  rib.position.set(Math.sin(angle) * 1.07, -0.36, Math.cos(angle) * 1.07);
  bottleRig.add(rib);
}

// Wrap-around curved cream cotton label across the front arc (175 degrees)
const labelTexture = createLabelTexture();
const labelMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(1.095, 1.095, 1.18, 48, 1, true, -Math.PI * 0.46, Math.PI * 0.92),
  new THREE.MeshStandardMaterial({
    map: labelTexture,
    roughness: 0.82,
    metalness: 0.04,
  }),
);
labelMesh.position.y = -0.34;
bottleRig.add(labelMesh);

// Brushed brass atomizer collar & heavy chamfered cap with embossed top ring
const brassMat = new THREE.MeshStandardMaterial({
  color: 0xd9b372,
  metalness: 0.92,
  roughness: 0.22,
  envMapIntensity: 1.6,
});
const darkBrassMat = new THREE.MeshStandardMaterial({
  color: 0x3b3127,
  metalness: 0.78,
  roughness: 0.34,
});

const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.42, 0.24, 36), brassMat);
collar.position.y = 1.16;
bottleRig.add(collar);

const capProfile = [
  new THREE.Vector2(0.0, 1.28),
  new THREE.Vector2(0.56, 1.28),
  new THREE.Vector2(0.58, 1.33),
  new THREE.Vector2(0.58, 2.02),
  new THREE.Vector2(0.51, 2.1),
  new THREE.Vector2(0.0, 2.1),
];
const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 48), darkBrassMat);
bottleRig.add(cap);

const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.022, 12, 48), brassMat);
capBand.rotation.x = Math.PI * 0.5;
capBand.position.y = 1.4;
bottleRig.add(capBand);

const capEmblem = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 36), brassMat);
capEmblem.rotation.x = -Math.PI * 0.5;
capEmblem.position.y = 2.105;
bottleRig.add(capEmblem);

// Soft radial contact shadow on the studio floor beneath the bottle
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const grad = sctx.createRadialGradient(128, 128, 18, 128, 128, 120);
grad.addColorStop(0, 'rgba(35, 24, 14, 0.34)');
grad.addColorStop(0.55, 'rgba(35, 24, 14, 0.14)');
grad.addColorStop(1, 'rgba(35, 24, 14, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 256, 256);

const shadowDisc = new THREE.Mesh(
  new THREE.PlaneGeometry(3.4, 3.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
shadowDisc.rotation.x = -Math.PI * 0.5;
shadowDisc.position.y = -1.78;
scene.add(shadowDisc);

const state = {
  hovered: false,
  targetYaw: REST_YAW,
  targetPitch: REST_PITCH,
  curYaw: REST_YAW,
  curPitch: REST_PITCH,
  lift: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
  const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
  state.hovered = true;
  state.targetYaw = nx * MAX_YAW;
  state.targetPitch = ny * MAX_PITCH;
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetYaw = REST_YAW;
  state.targetPitch = REST_PITCH;
});

document.fonts.ready.then(() => {
  labelMesh.material.map = createLabelTexture();
  labelMesh.material.needsUpdate = true;
  renderer.render(scene, camera);
});

let lastTime = performance.now();

function applyRig() {
  bottleRig.rotation.order = 'YXZ';
  bottleRig.rotation.y = state.curYaw;
  bottleRig.rotation.x = state.curPitch;
  bottleRig.rotation.z = -state.curYaw * 0.06;
  bottleRig.position.y = -0.22 + state.lift;

  const shadowScale = 1 + state.lift * 0.55;
  shadowDisc.scale.set(shadowScale, shadowScale, 1);
  shadowDisc.material.opacity = 1 - state.lift * 1.1;

  const yawDeg = Math.round((state.curYaw * 180) / Math.PI);
  const pitchDeg = Math.round((state.curPitch * 180) / Math.PI);
  const fmt = (n) => `${n >= 0 ? '+' : '-'}${String(Math.abs(n)).padStart(2, '0')}°`;
  angleReadout.textContent = `YAW ${fmt(yawDeg)} · PITCH ${fmt(pitchDeg)}`;
}

function frame(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMP_RATE * dt);

  state.curYaw += (state.targetYaw - state.curYaw) * alpha;
  state.curPitch += (state.targetPitch - state.curPitch) * alpha;
  const targetLift = state.hovered ? HOVER_LIFT : 0;
  state.lift += (targetLift - state.lift) * alpha;

  applyRig();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

applyRig();
resize();
requestAnimationFrame(frame);
