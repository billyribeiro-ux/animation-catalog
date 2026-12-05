/**
 * Velvet sheen on a draped cloth.
 *
 * A plane is displaced over three hidden domes so it reads as fabric thrown over furniture,
 * then shaded with MeshPhysicalMaterial's sheen lobe: a retro-reflective tint that only
 * appears at grazing view angles, exactly where real velvet glows. The key light sits 9
 * degrees above the horizon so the whole silhouette is grazing, and it follows the pointer
 * (with a gentle idle sway when nobody is pointing) so the sheen band travels the folds.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const DOMES = [
  [-2.7, -0.9, 3.5, 1.95], // cx, cz, radius, height — forms hidden under the cloth
  [2.5, 0.9, 3.1, 1.5],
  [0.3, -2.8, 2.3, 1.05],
];
const RIPPLE = 0.13; // amplitude of the fine fold ripples
const CLOTH = { w: 19, d: 13.5, segsX: 150, segsZ: 108 };
const BASE_COLOR = '#1d0d13'; // deep burgundy pile
const SHEEN_COLOR = '#c98a74'; // warm halo colour at grazing angles
const SHEEN = 1.0; // sheen strength
const SHEEN_ROUGHNESS = 0.3; // softness of the sheen lobe
const GRAZE_ELEVATION = 9; // degrees — key light height, near the horizon
const LIGHT_RANGE = 13;
const FOLLOW = 0.26; // per-frame lerp of the light toward the pointer
const DRIFT = 0.3; // radians of idle light sway when no pointer is present
const SWING = 2.4; // radians of azimuth the pointer can sweep the light across
const HOVER_DIP = 0.07; // radians the light dips while the pointer is engaged
const KEY_BASE = 4.5; // key light intensity at rest
const ENGAGE_BOOST = 2.0; // extra key intensity while the pointer is engaged
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const azimuthEl = document.querySelector('[data-azimuth]');
const elevationEl = document.querySelector('[data-elevation]');
elevationEl.textContent = String(GRAZE_ELEVATION).padStart(2, '0') + '\u00B0';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0a0d');
scene.fog = new THREE.FogExp2('#0d0a0d', 0.05);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);

// The drape: a horizontal plane pushed up over the hidden domes, with fine ripples that
// fade toward the free edges so the hem lies flat on the floor.
function drape(x, z) {
  let h = 0;
  for (const [cx, cz, r, amp] of DOMES) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r) h = Math.max(h, amp * Math.sqrt(1 - (d / r) ** 2));
  }
  const edge = Math.max(Math.abs(x) / (CLOTH.w / 2), Math.abs(z) / (CLOTH.d / 2));
  const taper = Math.min(1, Math.max(0, (1 - edge) / 0.16));
  const folds = RIPPLE * Math.sin(x * 2.3 + 0.7) * Math.sin(z * 2.9 + 1.1)
    + RIPPLE * 0.4 * Math.sin(x * 3.7 + 2.1) * Math.sin(z * 4.3 + 0.4);
  return h + folds * taper;
}

const clothGeometry = new THREE.PlaneGeometry(CLOTH.w, CLOTH.d, CLOTH.segsX, CLOTH.segsZ);
clothGeometry.rotateX(-Math.PI / 2);
const clothPosition = clothGeometry.attributes.position;
for (let i = 0; i < clothPosition.count; i++) {
  clothPosition.setY(i, drape(clothPosition.getX(i), clothPosition.getZ(i)));
}
clothGeometry.computeVertexNormals();

const cloth = new THREE.Mesh(
  clothGeometry,
  new THREE.MeshPhysicalMaterial({
    color: BASE_COLOR,
    roughness: 0.88,
    metalness: 0,
    sheen: SHEEN,
    sheenColor: new THREE.Color(SHEEN_COLOR),
    sheenRoughness: SHEEN_ROUGHNESS,
    envMapIntensity: 0.1,
  })
);
scene.add(cloth);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#120c10', roughness: 1 })
);
floor.position.y = -0.02;
scene.add(floor);

const key = new THREE.DirectionalLight('#ffd2ae', KEY_BASE);
scene.add(key);
const rim = new THREE.DirectionalLight('#8fb0ff', 0.55);
rim.position.set(-7, 3.2, -9);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#33262e', '#0d0a0d', 0.22));

// The pointer steers the key light's azimuth (and slightly its elevation); the light eases
// toward it so the sheen keeps travelling for a beat after the pointer stops.
let pointerX = 0;
let pointerY = 0;
let hasPointer = false;
window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / window.innerWidth) * 2 - 1;
  pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  hasPointer = true;
});

let azimuth = 0;
let elevation = (GRAZE_ELEVATION * Math.PI) / 180;
const baseElevation = (GRAZE_ELEVATION * Math.PI) / 180;
let engage = 0; // eases toward 1 while the pointer is over the stage

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const targetAz = Math.sin(t * 0.16) * DRIFT + (hasPointer ? pointerX * SWING : 0);
  const targetEl = baseElevation - (hasPointer ? HOVER_DIP + pointerY * 0.16 : 0);
  azimuth += (targetAz - azimuth) * FOLLOW;
  elevation += (targetEl - elevation) * FOLLOW;
  engage += ((hasPointer ? 1 : 0) - engage) * FOLLOW;
  key.intensity = KEY_BASE + ENGAGE_BOOST * engage;
  const horizontal = Math.cos(elevation) * LIGHT_RANGE;
  key.position.set(Math.sin(azimuth) * horizontal, Math.sin(elevation) * LIGHT_RANGE, Math.cos(azimuth) * horizontal);

  camera.position.set(Math.sin(t * 0.07) * 0.4, 2.5 + Math.sin(t * 0.11) * 0.07, 10.4);
  camera.lookAt(0, 0.8, 0);

  const degrees = ((azimuth * 180) / Math.PI + 360) % 360;
  azimuthEl.textContent = String(Math.round(degrees)).padStart(3, '0') + '\u00B0';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
