/**
 * Ambient breathe-scale. One stone swells and settles on a slow asymmetric cycle — a short
 * inhale, a longer exhale — its inner glow swelling with it, while a caption names the
 * current half of the breath. Scale, height and glow are pure functions of the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BACKDROP = '#150f0b';
const PERIOD = 5.4; // seconds for one full breath
const INHALE_SHARE = 0.42; // share of the cycle spent inhaling
const AMP = 0.13; // peak scale added on a full inhale
const RISE = 0.09; // world units the stone lifts at full lungs
const EMISSIVE_LOW = 0.06;
const EMISSIVE_HIGH = 0.34;
const STONE_POSITION = [1.6, 1.5, 0];
const CAMERA = [0, 1.6, 7.4];
const LOOK_AT = [1.2, 1.5, 0];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const wordEl = document.querySelector('[data-word]');
const cycleEl = document.querySelector('[data-cycle]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);
scene.fog = new THREE.FogExp2(BACKDROP, 0.028);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

scene.add(new THREE.HemisphereLight(0x3a2f28, 0x0d0906, 0.85));
const key = new THREE.DirectionalLight(0xffdcb4, 1.5);
key.position.set(4, 5, 6);
scene.add(key);
const rim = new THREE.PointLight(0xff8a4d, 22, 20, 2);
rim.position.set(-3, 2.5, -2);
scene.add(rim);

const stone = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 64, 48),
  new THREE.MeshStandardMaterial({
    color: 0xa5715a,
    roughness: 0.62,
    metalness: 0.03,
    emissive: 0xff7a3d,
    emissiveIntensity: EMISSIVE_LOW,
  })
);
stone.position.set(...STONE_POSITION);
scene.add(stone);

// A quiet ring of pebbles anchors the stone without moving.
[[-0.4, 0.28, -1.4, 0.3], [1.1, 0.22, -1.9, 0.24], [3.0, 0.3, -1.2, 0.34], [2.6, 0.2, 0.9, 0.2]].forEach(
  ([x, y, z, radius]) => {
    const pebble = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 32, 20),
      new THREE.MeshStandardMaterial({ color: 0x4a382c, roughness: 0.85 })
    );
    pebble.position.set(x, y, z);
    scene.add(pebble);
  }
);

// Breathing curve: a smooth rise over the inhale share, a smooth fall over the rest.
function breath(t) {
  const cycle = (t % PERIOD) / PERIOD;
  return cycle < INHALE_SHARE
    ? Math.sin((cycle / INHALE_SHARE) * Math.PI * 0.5)
    : Math.cos(((cycle - INHALE_SHARE) / (1 - INHALE_SHARE)) * Math.PI * 0.5);
}

cycleEl.textContent = `cycle ${PERIOD.toFixed(1)} s`;

renderer.setAnimationLoop((time) => {
  const t = time * 0.001;
  const f = breath(t);
  stone.scale.setScalar(1 + AMP * f);
  stone.position.y = STONE_POSITION[1] + RISE * f;
  stone.material.emissiveIntensity = EMISSIVE_LOW + (EMISSIVE_HIGH - EMISSIVE_LOW) * f;
  const word = breath(t + 0.05) > f ? 'inhale' : 'exhale';
  if (wordEl.textContent !== word) wordEl.textContent = word;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
