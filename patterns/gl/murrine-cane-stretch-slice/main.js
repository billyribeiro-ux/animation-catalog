/**
 * Murrine cane pull, scrubbed by scroll.
 *
 * A furnace-hot glass cane with a flower pattern running through its core comes out of the
 * furnace fat and glowing. Scroll stretches it: length grows while the radius shrinks with
 * the square root of the ratio (constant volume), and the bloom on the end cap shrinks with
 * it. The glass then cools, the thin cane fades away, and a fan of cut slices unfolds —
 * each wafer carrying the shrunken flower. The stub of the fat cane stays on the left as the
 * before/after reference. Black studio, carried by the cane's own orange light.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANE_R0 = 0.85;      // radius of the fat gather
const CANE_L0 = 2.3;       // length of the hot cane at the start of the pull
const CANE_LMAX = 7.4;     // length at full stretch
const PULL_START = 0.3;    // scroll progress where the pull begins
const PULL_END = 0.66;     // scroll progress where the pull ends
const COOL_START = 0.56;   // scroll progress where heat starts fading
const COOL_END = 0.8;      // scroll progress where the glass is cold
const FAN_OPEN = 0.78;     // scroll progress where the wafer fan starts unfolding
const FAN_RADIUS = 1.7;    // hinge-to-wafer distance in the fan
const FAN_SPREAD = 1.12;   // half spread of the fan, radians
const SLICE_COUNT = 12;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const keyed = (p, table) => {
  const seg = Math.min(table.length - 2, Math.floor(p * (table.length - 1)));
  const t = p * (table.length - 1) - seg;
  const s = t * t * (3 - 2 * t);
  const a = table[seg];
  const b = table[seg + 1];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
};

const stageEl = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];
const CAP_WINDOWS = [
  [-0.5, -0.4, 0.34, 0.44],
  [0.4, 0.5, 0.84, 0.94],
  [0.9, 1.0, 2.0, 3.0],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060505');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);

// --- Studio floor -----------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(34, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.32, metalness: 0.15, envMapIntensity: 0.45 })
);
scene.add(floor);

// --- Painted murrine bloom --------------------------------------------------------------------
function bloomTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const x = c.getContext('2d');
  const bg = x.createRadialGradient(256, 256, 20, 256, 256, 256);
  bg.addColorStop(0, '#4a1c0a');
  bg.addColorStop(1, '#1d0a04');
  x.fillStyle = bg;
  x.fillRect(0, 0, 512, 512);
  const petalCols = ['#e7e2d6', '#c24428', '#e2a52e', '#3f6fa8', '#e7e2d6', '#8a4a9e'];
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const ang = (i / petals) * Math.PI * 2 + i * 0.018;
    x.save();
    x.translate(256, 256);
    x.rotate(ang);
    x.fillStyle = petalCols[i % petalCols.length];
    x.strokeStyle = 'rgba(244, 233, 216, 0.5)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, -44);
    x.bezierCurveTo(30, -112, 26, -190, 0, -216);
    x.bezierCurveTo(-26, -190, -30, -112, 0, -44);
    x.fill();
    x.stroke();
    x.restore();
  }
  x.fillStyle = '#e2a52e';
  x.beginPath();
  x.arc(256, 256, 62, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#8a5a1e';
  x.lineWidth = 5;
  x.stroke();
  x.fillStyle = '#c24428';
  x.beginPath();
  x.arc(256, 256, 27, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#e7e2d6';
  x.lineWidth = 10;
  x.beginPath();
  x.arc(256, 256, 236, 0, Math.PI * 2);
  x.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const bloomTex = bloomTexture();

// --- Glass assembly ---------------------------------------------------------------------------
const glassGroup = new THREE.Group();
glassGroup.position.set(0, 1.35, 0);
glassGroup.rotation.y = -0.5; // shows the end cap to the camera
scene.add(glassGroup);

const hotSide = new THREE.MeshStandardMaterial({
  color: 0x38130a,
  emissive: 0xff7c22,
  emissiveIntensity: 2.3,
  roughness: 0.35,
  metalness: 0,
  transparent: true,
});
const hotCap = new THREE.MeshStandardMaterial({
  map: bloomTex,
  emissive: 0xffffff,
  emissiveMap: bloomTex,
  emissiveIntensity: 2.5,
  roughness: 0.3,
  metalness: 0,
  transparent: true,
});
const darkBack = new THREE.MeshStandardMaterial({ color: 0x1d0d06, roughness: 0.5, transparent: true });

// Stub of the fat gather (stays for reference)
const stub = new THREE.Mesh(new THREE.CylinderGeometry(CANE_R0, CANE_R0, 1.8, 40), [hotSide, hotCap, darkBack]);
stub.rotation.z = -Math.PI / 2;
stub.position.set(-0.9, 0, 0);
glassGroup.add(stub);

// Punty rod behind the stub
const punty = new THREE.Mesh(
  new THREE.CylinderGeometry(0.09, 0.09, 2.6, 10),
  new THREE.MeshStandardMaterial({ color: 0x4a4642, metalness: 0.7, roughness: 0.4 })
);
punty.rotation.z = -Math.PI / 2;
punty.position.set(-3.2, 0, 0);
glassGroup.add(punty);

// The working cane (unit cylinder, stretched by scale)
const cane = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), [hotSide, hotCap, darkBack]);
cane.rotation.z = -Math.PI / 2;
glassGroup.add(cane);

// Glow sprite at the cane centre
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 32, 2, 64, 32, 60);
  g.addColorStop(0, 'rgba(255,150,60,0.9)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
const glow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
);
glassGroup.add(glow);

// Cane light
const caneLight = new THREE.PointLight(0xff8a30, 60, 26, 2);
glassGroup.add(caneLight);

// --- Wafer fan --------------------------------------------------------------------------------
const coolFace = new THREE.MeshStandardMaterial({
  map: bloomTex,
  emissive: 0xffffff,
  emissiveMap: bloomTex,
  emissiveIntensity: 0.16,
  roughness: 0.16,
  metalness: 0.05,
  envMapIntensity: 1,
});
const coolEdge = new THREE.MeshStandardMaterial({ color: 0x241610, roughness: 0.3, envMapIntensity: 0.6 });
const fanHinge = new THREE.Vector3(3.9, 0.5, 1.5);
const slices = [];
const sliceGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.07, 36);
for (let i = 0; i < SLICE_COUNT; i++) {
  const mesh = new THREE.Mesh(sliceGeo, [coolEdge, coolFace, coolFace]);
  mesh.rotation.x = Math.PI / 2; // face the camera
  scene.add(mesh);
  const ang = -FAN_SPREAD + (2 * FAN_SPREAD * i) / (SLICE_COUNT - 1);
  slices.push({ mesh, ang });
}
function laySlices(open) {
  slices.forEach((s, i) => {
    const ti = clamp01((open - (i / SLICE_COUNT) * 0.4) / 0.6);
    const e = 1 - Math.pow(1 - ti, 3);
    const rest = [fanHinge.x, fanHinge.y + 0.016 * i, fanHinge.z + 0.012 * i];
    const arc = [
      fanHinge.x + Math.sin(s.ang) * FAN_RADIUS,
      fanHinge.y + Math.cos(s.ang) * FAN_RADIUS,
      fanHinge.z,
    ];
    s.mesh.position.set(
      rest[0] + (arc[0] - rest[0]) * e,
      rest[1] + (arc[1] - rest[1]) * e,
      rest[2] + (arc[2] - rest[2]) * e
    );
  });
}
laySlices(0);

// --- Lights -----------------------------------------------------------------------------------
const studioKey = new THREE.DirectionalLight(0xb8c4d6, 0.55);
studioKey.position.set(5, 8, 6);
scene.add(studioKey);
scene.add(new THREE.HemisphereLight(0x3a3a42, 0x0a0808, 0.16));
const warmFill = new THREE.PointLight(0xffb070, 8, 18, 2);
warmFill.position.set(-3, 3, 3);
scene.add(warmFill);

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
tl.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

function setCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const [in0, in1, out0, out1] = CAP_WINDOWS[i];
    const ain = ramp(p, in0, in1);
    const aout = ramp(p, out0, out1);
    const alpha = ain * (1 - aout);
    const dy = (1 - ain) * 26 - aout * 18;
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    el.style.transform = el.classList.contains('bc') ? `translate(-50%, ${dy.toFixed(1)}px)` : `translateY(${dy.toFixed(1)}px)`;
  }
}

const CAM_POS = [
  [-0.6, 1.7, 4.9],
  [0.2, 1.7, 6.6],
  [2.5, 1.55, 7.0],
];
const CAM_TGT = [
  [-1.6, 1.35, 0],
  [0.3, 1.35, 0.4],
  [2.2, 1.15, 1.1],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;

  // Pull: length grows, radius follows constant volume, cap bloom shrinks with the mesh
  const pull = ramp(p, PULL_START, PULL_END);
  const L = CANE_L0 + (CANE_LMAX - CANE_L0) * pull;
  const r = CANE_R0 * Math.sqrt(CANE_L0 / L);
  cane.scale.set(r, L, r);
  cane.position.set(L / 2, 0, 0);

  // Heat fades out; glass cools
  const heat = 1 - ramp(p, COOL_START, COOL_END);
  hotSide.emissiveIntensity = 0.1 + 2.2 * heat;
  hotCap.emissiveIntensity = 0.12 + 2.4 * heat;
  caneLight.intensity = 4 + 95 * heat;
  glow.position.set(L / 2, 0, 0);
  glow.scale.set(Math.max(L * 0.8, 2), 2.6, 1);
  glow.material.opacity = 0.5 * heat + 0.04;

  // Thin cane fades away as the fan unfolds
  const fadeOut = ramp(p, FAN_OPEN, FAN_OPEN + 0.09);
  hotSide.opacity = 1 - fadeOut;
  hotCap.opacity = 1 - fadeOut;
  darkBack.opacity = 1 - fadeOut;
  cane.visible = fadeOut < 0.99;
  punty.visible = true;

  laySlices(ramp(p, FAN_OPEN, 1));

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = '×' + (L / CANE_L0).toFixed(1);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
