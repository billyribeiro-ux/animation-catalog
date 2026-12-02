/**
 * A vinyl record spinning on a turntable.
 *
 * The record and its label rotate at a constant rate while a static sheen above the grooves
 * catches the light, the tonearm sways gently as it tracks, dust motes drift through the
 * key light and a wall clock ticks in the corner. Every frame is a pure function of the
 * clock, so the page warms up instantly and loops without state.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const RPM = 0.55; // revolutions per second; 33⅓ rpm is 0.556
const TRACK_DRIFT = 0.05; // radians the tonearm sways while tracking
const BREATH = 0.22; // amplitude of the slow camera drift, world units
const MOTES = 70; // dust motes in the key light
const START_AT = 141; // seconds already on the side when the page opens
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const BG = '#151009';
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 11, 30);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);

scene.add(new THREE.HemisphereLight('#8a7460', '#241a12', 0.55));
const key = new THREE.DirectionalLight('#ffd7a2', 2.0);
key.position.set(-4.5, 7, 5.5);
scene.add(key);
const rim = new THREE.DirectionalLight('#8a9ab8', 0.6);
rim.position.set(4, 5, -5);
scene.add(rim);

// Backdrop with a warm pool of light behind the deck.
const backdropCanvas = document.createElement('canvas');
backdropCanvas.width = 512;
backdropCanvas.height = 320;
{
  const g = backdropCanvas.getContext('2d');
  g.fillStyle = BG;
  g.fillRect(0, 0, 512, 320);
  const grad = g.createRadialGradient(300, 150, 30, 300, 150, 300);
  grad.addColorStop(0, '#3a2a18');
  grad.addColorStop(1, BG);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 320);
}
const backdropTex = new THREE.CanvasTexture(backdropCanvas);
backdropTex.colorSpace = THREE.SRGBColorSpace;
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 15),
  new THREE.MeshBasicMaterial({ map: backdropTex })
);
backdrop.position.set(0, 4.5, -7.5);
scene.add(backdrop);

// Floor and soft blob shadow.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 40),
  new THREE.MeshStandardMaterial({ color: BG, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const blobCanvas = document.createElement('canvas');
blobCanvas.width = 256;
blobCanvas.height = 256;
{
  const g = blobCanvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.7)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}
const blobTex = new THREE.CanvasTexture(blobCanvas);
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(8.4, 6.8),
  new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.6 })
);
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.004;
scene.add(blob);

// Plinth, feet, platter, spindle.
const PLINTH_TOP = 0.64;
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(6.2, 0.5, 4.8),
  new THREE.MeshStandardMaterial({ color: '#4a3423', roughness: 0.6, metalness: 0.05 })
);
plinth.position.y = 0.39;
scene.add(plinth);
const footGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12);
const footMat = new THREE.MeshStandardMaterial({ color: '#1c150e', roughness: 0.5, metalness: 0.3 });
[[-2.7, -2.05], [2.7, -2.05], [-2.7, 2.05], [2.7, 2.05]].forEach(([x, z]) => {
  const foot = new THREE.Mesh(footGeo, footMat);
  foot.position.set(x, 0.07, z);
  scene.add(foot);
});
const platter = new THREE.Mesh(
  new THREE.CylinderGeometry(2.05, 2.05, 0.14, 64),
  new THREE.MeshStandardMaterial({ color: '#1b1b1f', roughness: 0.3, metalness: 0.7 })
);
platter.position.set(-0.55, PLINTH_TOP + 0.07, 0.15);
scene.add(platter);
const spindle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10),
  new THREE.MeshStandardMaterial({ color: '#c9a24b', roughness: 0.3, metalness: 1 })
);
spindle.position.set(-0.55, PLINTH_TOP + 0.18, 0.15);
scene.add(spindle);

// The record: grooves baked to a canvas texture, spinning with its printed label.
const grooveCanvas = document.createElement('canvas');
grooveCanvas.width = 1024;
grooveCanvas.height = 1024;
{
  const g = grooveCanvas.getContext('2d');
  g.fillStyle = '#0a0a0c';
  g.fillRect(0, 0, 1024, 1024);
  const c = 512;
  g.lineWidth = 1.5;
  for (let r = 400; r > 170; r -= 3) {
    const alpha = 0.035 + 0.045 * ((Math.sin(r * 1.7) + 1) / 2);
    g.strokeStyle = 'rgba(255,255,255,' + alpha.toFixed(3) + ')';
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let r = 377; r > 170; r -= 46) {
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.arc(c, c, 402, 0, Math.PI * 2);
  g.stroke();
}
const grooveTex = new THREE.CanvasTexture(grooveCanvas);
grooveTex.colorSpace = THREE.SRGBColorSpace;
grooveTex.anisotropy = 4;

const labelCanvas = document.createElement('canvas');
labelCanvas.width = 512;
labelCanvas.height = 512;
const drawLabel = () => {
  const g = labelCanvas.getContext('2d');
  // Two-tone press: cream over burnt orange, so the spin reads unmistakably in any frame.
  g.fillStyle = '#e9dfc6';
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#d96f32';
  g.beginPath();
  g.moveTo(256, 256);
  g.arc(256, 256, 248, Math.PI / 2, Math.PI * 1.5);
  g.closePath();
  g.fill();
  g.strokeStyle = '#2a231c';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(256, 10);
  g.lineTo(256, 502);
  g.stroke();
  g.beginPath();
  g.arc(256, 256, 244, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#2a231c';
  g.textAlign = 'center';
  g.font = '700 42px Inter, sans-serif';
  g.fillText('HOLLOW PINE', 256, 150);
  g.font = 'italic 400 66px Lora, serif';
  g.fillText('Night Side', 256, 262);
  g.font = '500 27px Inter, sans-serif';
  g.fillText('SIDE B · 33⅓ RPM', 256, 340);
  g.fillStyle = BG;
  g.beginPath();
  g.arc(256, 256, 15, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2a231c';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(256, 256, 22, 0, Math.PI * 2);
  g.stroke();
};
drawLabel();
const labelTex = new THREE.CanvasTexture(labelCanvas);
labelTex.colorSpace = THREE.SRGBColorSpace;
labelTex.anisotropy = 4;

const spin = new THREE.Group();
spin.position.set(-0.55, PLINTH_TOP + 0.14 + 0.0225, 0.15);
scene.add(spin);
const vinyl = new THREE.Mesh(
  new THREE.CylinderGeometry(1.92, 1.92, 0.045, 96, 1),
  [
    new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.4, metalness: 0.1 }),
    new THREE.MeshStandardMaterial({ map: grooveTex, roughness: 0.42, metalness: 0.18 }),
    new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.5 }),
  ]
);
spin.add(vinyl);
const label = new THREE.Mesh(
  new THREE.CircleGeometry(0.72, 64),
  new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.6 })
);
label.rotation.x = -Math.PI / 2;
label.position.y = 0.025;
spin.add(label);

// Static sheen above the grooves: stays put while the record turns beneath it.
const sheenCanvas = document.createElement('canvas');
sheenCanvas.width = 512;
sheenCanvas.height = 512;
{
  const g = sheenCanvas.getContext('2d');
  const grad = g.createRadialGradient(170, 150, 20, 256, 256, 250);
  grad.addColorStop(0, 'rgba(255,240,214,0.35)');
  grad.addColorStop(1, 'rgba(255,240,214,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
}
const sheenTex = new THREE.CanvasTexture(sheenCanvas);
const sheen = new THREE.Mesh(
  new THREE.PlaneGeometry(4.1, 4.1),
  new THREE.MeshBasicMaterial({ map: sheenTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })
);
sheen.rotation.x = -Math.PI / 2;
sheen.position.set(-0.55, PLINTH_TOP + 0.21, 0.15);
scene.add(sheen);

// Tonearm: pivot at the rear right, reaching over the inner grooves.
const AIM = Math.atan2(-3.2, 2.05);
const arm = new THREE.Group();
arm.position.set(2.65, PLINTH_TOP + 0.34, -1.9);
arm.rotation.x = 0.055;
{
  const metal = new THREE.MeshStandardMaterial({ color: '#c9c4bb', roughness: 0.35, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#26221c', roughness: 0.5, metalness: 0.2 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 24), dark);
  base.position.y = -0.25;
  arm.add(base);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 12), metal);
  tube.rotation.x = Math.PI / 2;
  tube.position.z = 1.35;
  arm.add(tube);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 16), metal);
  weight.rotation.x = Math.PI / 2;
  weight.position.z = -0.28;
  arm.add(weight);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.4), dark);
  shell.position.set(0, -0.02, 2.78);
  arm.add(shell);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.06), metal);
  needle.position.set(0, -0.09, 2.9);
  arm.add(needle);
}
scene.add(arm);

// Dust motes drifting through the key light.
const moteGeo = new THREE.BufferGeometry();
const moteSeed = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) {
  moteSeed[i * 3] = -5.5 + Math.random() * 11;
  moteSeed[i * 3 + 1] = Math.random() * 3.6;
  moteSeed[i * 3 + 2] = -4.5 + Math.random() * 8;
}
moteGeo.setAttribute('position', new THREE.BufferAttribute(moteSeed.slice(), 3));
const motes = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({ color: '#ffd9a0', size: 0.035, transparent: true, opacity: 0.5, depthWrite: false })
);
scene.add(motes);

function render(time) {
  spin.rotation.y = -time * RPM * Math.PI * 2;
  arm.rotation.y = AIM + Math.sin(time * 0.021) * TRACK_DRIFT;
  camera.position.set(
    0.1 + Math.sin(time * 0.12) * BREATH,
    2.7 + Math.sin(time * 0.083) * BREATH * 0.5,
    6.3
  );
  camera.lookAt(-0.1, 0.55, 0.1);

  const arr = moteGeo.attributes.position.array;
  for (let i = 0; i < MOTES; i++) {
    arr[i * 3] = moteSeed[i * 3] + Math.sin(time * 0.18 + i) * 0.16;
    arr[i * 3 + 1] = (moteSeed[i * 3 + 1] + time * 0.05) % 3.6;
    arr[i * 3 + 2] = moteSeed[i * 3 + 2] + Math.cos(time * 0.14 + i * 1.7) * 0.16;
  }
  moteGeo.attributes.position.needsUpdate = true;

  const total = START_AT + time;
  clockEl.textContent =
    String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(Math.floor(total % 60)).padStart(2, '0');

  renderer.render(scene, camera);
}

// The label is typeset after the fonts arrive, then one frame is rendered synchronously so
// the very first capture is never blank.
document.fonts.ready.then(() => {
  drawLabel();
  labelTex.needsUpdate = true;
});
render(0);

renderer.setAnimationLoop((ms) => render(ms / 1000));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
