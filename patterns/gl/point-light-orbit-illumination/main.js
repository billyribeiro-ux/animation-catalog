/**
 * Coloured point lights orbiting a field of pillars.
 *
 * Three point lights — cyan, magenta, amber — travel independent circular paths at
 * different heights and speeds, each casting its own cube shadow map, so highlights and
 * shadows sweep and cross-paint the pillars continuously. The pillars are one instanced
 * mesh over a dark floor; a small camera drift adds parallax, and a mono readout tracks
 * each light's azimuth. One draw call for the field, three for the lights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 9;
const ROWS = 5;
const GAP_X = 2.7;
const GAP_Z = 2.5;
const HEIGHT_MIN = 1.6;
const HEIGHT_MAX = 5.4;
const SHADOW_MAP = 256; // per-light cube shadow resolution
const CAMERA_DRIFT = 2.2; // amplitude of the slow camera sway
const LIGHTS = [
  { color: 0x4fc3ff, intensity: 150, radius: 5.4, height: 3.6, speed: 0.42, phase: 0 },
  { color: 0xff5fa2, intensity: 140, radius: 6.8, height: 4.6, speed: 0.3, phase: 2.1 },
  { color: 0xffb454, intensity: 130, radius: 6.0, height: 2.6, speed: 0.55, phase: 4.2 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = {
  l0: document.querySelector('[data-l0]'),
  l1: document.querySelector('[data-l1]'),
  l2: document.querySelector('[data-l2]'),
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090c');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 90);

scene.add(new THREE.HemisphereLight(0x2a3138, 0x05060a, 0.28));

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(34, 64),
  new THREE.MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.55, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// The pillar field: one instanced mesh, jittered grid, varied heights.
const count = COLS * ROWS;
const pillars = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.72, 1, 0.72),
  new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.35, metalness: 0.2 }),
  count
);
pillars.castShadow = true;
pillars.receiveShadow = true;
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const dummy = new THREE.Object3D();
let index = 0;
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const h = HEIGHT_MIN + rand() * (HEIGHT_MAX - HEIGHT_MIN);
    dummy.position.set(
      (col - (COLS - 1) / 2) * GAP_X + rand() * 0.9 - 0.45,
      h / 2,
      (row - (ROWS - 1) / 2) * GAP_Z + rand() * 0.9 - 0.45
    );
    dummy.scale.set(1, h, 1);
    dummy.rotation.y = rand() * 0.4 - 0.2;
    dummy.updateMatrix();
    pillars.setMatrixAt(index, dummy.matrix);
    index++;
  }
}
pillars.instanceMatrix.needsUpdate = true;
scene.add(pillars);

// The orbiting lights, each with a cube shadow map and a glow sprite.
const glowCv = document.createElement('canvas');
glowCv.width = 128;
glowCv.height = 128;
const gctx = glowCv.getContext('2d');
const ggrad = gctx.createRadialGradient(64, 64, 4, 64, 64, 64);
ggrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
ggrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.25)');
ggrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
gctx.fillStyle = ggrad;
gctx.fillRect(0, 0, 128, 128);
const glowTex = new THREE.CanvasTexture(glowCv);

const rigs = LIGHTS.map((cfg) => {
  const light = new THREE.PointLight(cfg.color, cfg.intensity, 26, 2);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  light.shadow.bias = -0.006;
  light.shadow.camera.near = 0.5;
  light.shadow.camera.far = 26;
  scene.add(light);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: cfg.color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sprite.scale.setScalar(3.2);
  scene.add(sprite);
  return { cfg, light, sprite };
});

const az = (light) => {
  const v = light.position;
  return ((Math.atan2(v.z, v.x) * 180) / Math.PI + 360) % 360;
};

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  rigs.forEach(({ cfg, light, sprite }, i) => {
    const ang = t * cfg.speed + cfg.phase;
    light.position.set(Math.cos(ang) * cfg.radius, cfg.height + Math.sin(t * 0.8 + i * 2.1) * 0.3, Math.sin(ang) * cfg.radius);
    sprite.position.copy(light.position);
    readout[`l${i}`].textContent = `${String(Math.round(az(light))).padStart(3, '0')}° · R ${cfg.radius.toFixed(1)}`;
  });
  camera.position.set(Math.sin(t * 0.07) * CAMERA_DRIFT, 7.4, 15);
  camera.lookAt(0, 1.8, 0);
  renderer.render(scene, camera);
});
camera.position.set(0, 7.4, 15);
camera.lookAt(0, 1.8, 0);
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
