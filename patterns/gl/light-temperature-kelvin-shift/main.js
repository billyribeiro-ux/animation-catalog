/**
 * Colour-temperature shift on one source.
 *
 * A still life — vase, pear, cup — is lit by a single shadow-casting pendant whose colour
 * comes from a Planckian-locus approximation: scroll scrubs the kelvin value from 1850 K to
 * 7400 K, and the same value re-tints the bulb's emissive material, the hemisphere fill and
 * the room's background and fog, so the whole image re-grades from candle warm to overcast
 * cool. Intensity rises with temperature, the way an overcast day reads brighter than a
 * candlelit table.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const K_WARM = 1850; // kelvin at the top of the page
const K_COOL = 7400; // kelvin at the bottom
const I_WARM = 100; // pendant intensity in candela when warm
const I_COOL = 265; // pendant intensity when cool
const SCRUB = 0.9; // seconds the grade lags behind the scroll
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Planckian locus approximation (Tanner Helland): kelvin → normalised RGB
function kelvinRGB(k) {
  const t = k / 100;
  let r;
  let g;
  let b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  }
  if (t >= 66) b = 255;
  else if (t <= 19) b = 0;
  else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp01(r / 255), clamp01(g / 255), clamp01(b / 255)];
}

const stage = document.querySelector('[data-stage]');
const kelvinEl = document.querySelector('[data-kelvin]');
const markerEl = document.querySelector('[data-marker]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG_WARM = new THREE.Color('#120c07');
const BG_COOL = new THREE.Color('#1e2328');
scene.background = BG_WARM.clone();
scene.fog = new THREE.FogExp2('#120c07', 0.05);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);

// The pendant
const lampPos = new THREE.Vector3(1.0, 4.6, 1.6);
const spot = new THREE.SpotLight(0xffffff, I_WARM, 0, 1.05, 0.7, 2);
spot.position.copy(lampPos);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.bias = -0.0004;
spot.shadow.camera.near = 1;
spot.shadow.camera.far = 16;
scene.add(spot);
spot.target.position.set(0, 1.0, 0);
scene.add(spot.target);

const bulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 24, 16),
  new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb46a, emissiveIntensity: 6, roughness: 0.4 })
);
bulb.position.copy(lampPos);
scene.add(bulb);
const cord = new THREE.Mesh(
  new THREE.CylinderGeometry(0.015, 0.015, 2.3, 8),
  new THREE.MeshStandardMaterial({ color: 0x191512, roughness: 0.9 })
);
cord.position.set(lampPos.x, lampPos.y + 1.32, lampPos.z);
scene.add(cord);

const hemi = new THREE.HemisphereLight(0x8a94a0, 0x3a3128, 0.08);
scene.add(hemi);

// Room
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: 0x262019, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 11),
  new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.95 })
);
wall.position.set(0, 3.4, -4.6);
wall.receiveShadow = true;
scene.add(wall);

const table = new THREE.Mesh(
  new THREE.BoxGeometry(7, 0.18, 4.6),
  new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.6 })
);
table.position.set(0, 0.91, 0);
table.castShadow = true;
table.receiveShadow = true;
scene.add(table);

// Still life
const lathePts = [
  [0.02, 0],
  [0.26, 0.02],
  [0.36, 0.1],
  [0.4, 0.3],
  [0.32, 0.56],
  [0.19, 0.8],
  [0.15, 0.96],
  [0.18, 1.1],
].map(([x, y]) => new THREE.Vector2(x, y));
const vase = new THREE.Mesh(
  new THREE.LatheGeometry(lathePts, 48),
  new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.38, metalness: 0.05 })
);
vase.position.set(-0.15, 1.09, -0.2);
vase.castShadow = true;
scene.add(vase);

const pear = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0x7f8f3a, roughness: 0.55 })
);
pear.scale.set(1, 1.3, 1);
pear.position.set(1.25, 1.42, 0.45);
pear.castShadow = true;
scene.add(pear);
const stem = new THREE.Mesh(
  new THREE.CylinderGeometry(0.018, 0.024, 0.16, 8),
  new THREE.MeshStandardMaterial({ color: 0x3a2a18, roughness: 0.9 })
);
stem.position.set(1.25, 1.86, 0.45);
stem.rotation.z = 0.3;
scene.add(stem);

const cup = new THREE.Mesh(
  new THREE.CylinderGeometry(0.2, 0.17, 0.28, 32),
  new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.4 })
);
cup.position.set(-1.35, 1.23, 0.6);
cup.castShadow = true;
scene.add(cup);

// Scroll drives one smoothed grade value
const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

const camFrom = new THREE.Vector3(0.4, 2.6, 6.6);
const camTo = new THREE.Vector3(-0.5, 2.0, 5.7);

renderer.setAnimationLoop(() => {
  const p = state.p;
  const k = lerp(K_WARM, K_COOL, p);
  const [r, g, b] = kelvinRGB(k);
  spot.color.setRGB(r, g, b);
  spot.intensity = lerp(I_WARM, I_COOL, p);
  bulb.material.emissive.setRGB(r, g, b);
  bulb.material.emissiveIntensity = lerp(5, 7, p);
  hemi.intensity = lerp(0.08, 0.55, p);
  scene.background.lerpColors(BG_WARM, BG_COOL, p);
  scene.fog.color.copy(scene.background);

  camera.position.lerpVectors(camFrom, camTo, p);
  camera.lookAt(0, 1.25, 0);

  kelvinEl.textContent = `${Math.round(k)} K`;
  markerEl.style.left = `${(p * 100).toFixed(1)}%`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
