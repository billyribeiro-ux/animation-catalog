/**
 * Rim silhouette. The subject's material stays close to black and the only strong lights in
 * the scene sit behind it: one warm, one cool. As the turntable rotates the figure, whichever
 * edge faces a back light catches it, so the outline of the silhouette is redrawn by the rims
 * alone. A faint front key and hemisphere keep the form from going fully invisible.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ROT_SPEED = 0.32; // turntable speed, radians per second
const RIM_WARM_INTENSITY = 260; // warm back light, behind the figure's left shoulder
const RIM_COOL_INTENSITY = 190; // cool back light, behind the figure's right shoulder
const FILL_INTENSITY = 0.5; // faint front key; keep low so the form stays a silhouette
const DUST_COUNT = 700;
const CAMERA_HEIGHT = 2.1;
const CAMERA_DISTANCE = 7.4;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060708');
scene.fog = new THREE.FogExp2('#060708', 0.03);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.85, metalness: 0.05 })
);
scene.add(floor);

// The subject: an abstract bust assembled from primitives, all one near-black material.
const skin = new THREE.MeshStandardMaterial({ color: 0x0e0f13, roughness: 0.62, metalness: 0.15 });
const figure = new THREE.Group();
const addPart = (geometry, y, sx = 1, sz = 1) => {
  const mesh = new THREE.Mesh(geometry, skin);
  mesh.position.y = y;
  mesh.scale.set(sx, 1, sz);
  figure.add(mesh);
};
figure.position.y = 0.55; // stand on the plinth top
addPart(new THREE.CylinderGeometry(1.05, 1.18, 0.55, 40), 0.275);
addPart(new THREE.CapsuleGeometry(0.72, 0.5, 8, 24), 1.52, 1.28, 0.78);
addPart(new THREE.CylinderGeometry(0.2, 0.3, 0.45, 20), 2.68);
addPart(new THREE.SphereGeometry(0.38, 32, 24), 3.18);
scene.add(figure);

// The two rims: strong point lights placed behind and to either side, so as the figure turns
// there is always one ready to catch an edge. They also spill soft pools onto the floor.
const rimWarm = new THREE.PointLight(0xff9a55, RIM_WARM_INTENSITY, 40, 2);
rimWarm.position.set(-4.6, 3.6, -3.2);
scene.add(rimWarm);
const rimCool = new THREE.PointLight(0x8ab4ff, RIM_COOL_INTENSITY, 40, 2);
rimCool.position.set(4.6, 3.1, -3.6);
scene.add(rimCool);
const fill = new THREE.DirectionalLight(0x9aa5bd, FILL_INTENSITY);
fill.position.set(3, 5, 7);
scene.add(fill);
scene.add(new THREE.HemisphereLight(0x232833, 0x0a0a0d, 0.5));

// Slow dust so the black studio has depth in the frames.
const dustGeometry = new THREE.BufferGeometry();
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 14;
  dustPositions[i * 3 + 1] = Math.random() * 4.6 + 0.2;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
  dustSeed[i] = Math.random() * Math.PI * 2;
}
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: 0xffc08a,
    size: 0.035,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  })
);
scene.add(dust);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let last = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, t - last);
  last = t;

  figure.rotation.y = t * ROT_SPEED;
  rimWarm.intensity = RIM_WARM_INTENSITY * (0.86 + 0.14 * Math.sin(t * 0.9));
  rimCool.intensity = RIM_COOL_INTENSITY * (0.9 + 0.1 * Math.sin(t * 0.7 + 2));

  camera.position.x = Math.sin(t * 0.11) * 0.3;
  camera.lookAt(0, 2.05, 0);

  const positions = dust.geometry.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    let y = positions.getY(i) + dt * 0.09;
    if (y > 4.8) y = 0.2;
    positions.setY(i, y);
    positions.setX(i, positions.getX(i) + Math.sin(t * 0.5 + dustSeed[i]) * dt * 0.05);
  }
  positions.needsUpdate = true;

  const bearing = Math.round(((t * ROT_SPEED * 180) / Math.PI) % 360);
  readout.textContent = `${String(bearing).padStart(3, '0')}°`;

  renderer.render(scene, camera);
});
