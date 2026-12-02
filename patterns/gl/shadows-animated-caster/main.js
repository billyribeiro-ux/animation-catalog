/**
 * Animated shadow caster. A brass orb rides a tilted circular orbit above a night rotunda;
 * the moonlight key casts the orb's shadow live onto the polished floor, so the shadow sweeps
 * around the room and stretches and shrinks as the orb rises and falls on the tilt. The guide
 * ring shows the path, and a slow camera sway keeps the composition drifting.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.55; // radians per second along the orbit
const ORBIT_RADIUS = 5.2; // metres from the centre of the room
const ORBIT_TILT = 0.32; // radians the orbit is tipped, which makes the orb rise and fall
const ORBIT_HEIGHT = 3.4; // height of the orbit's centre
const MOON_INTENSITY = 3.2;
const DUST_COUNT = 500;
const CAMERA_HEIGHT = 3.3;
const CAMERA_DISTANCE = 14.6; // outside the column ring, so no column occludes the view
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c10');
scene.fog = new THREE.FogExp2('#0b0c10', 0.026);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(34, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x1f2330, roughness: 0.45, metalness: 0.22 })
);
floor.receiveShadow = true;
scene.add(floor);

const stone = new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.6, metalness: 0.1 });
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2;
  const x = Math.cos(angle) * 10.5;
  const z = Math.sin(angle) * 10.5;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 14), stone);
  column.position.set(x, 2.2, z);
  column.castShadow = true;
  const capital = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), stone);
  capital.position.set(x, 4.5, z);
  capital.castShadow = true;
  scene.add(column, capital);
}

// The orbit: a guide ring in the horizontal plane, tipped as a group so the orb rises on one
// side and sinks on the other. The orb is positioned in the group's local space, so path and
// ring can never disagree.
const orbitGroup = new THREE.Group();
orbitGroup.position.y = ORBIT_HEIGHT;
orbitGroup.rotation.x = ORBIT_TILT;
const guide = new THREE.Mesh(
  new THREE.TorusGeometry(ORBIT_RADIUS, 0.014, 8, 160).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x3a4352, transparent: true, opacity: 0.55 })
);
orbitGroup.add(guide);
scene.add(orbitGroup);

const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.62, 32, 24),
  new THREE.MeshStandardMaterial({
    color: 0xf0b86a,
    metalness: 0.35,
    roughness: 0.28,
    emissive: 0x39210a,
    emissiveIntensity: 1.4,
  })
);
orb.castShadow = true;
scene.add(orb);
const orbLight = new THREE.PointLight(0xffb066, 12, 7, 2);
orb.add(orbLight);

const moon = new THREE.DirectionalLight(0xbfd3f2, MOON_INTENSITY);
moon.position.set(9, 11, 4);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -15;
moon.shadow.camera.right = 15;
moon.shadow.camera.top = 15;
moon.shadow.camera.bottom = -15;
moon.shadow.camera.near = 2;
moon.shadow.camera.far = 40;
moon.shadow.camera.updateProjectionMatrix();
moon.shadow.normalBias = 0.02;
scene.add(moon);
scene.add(new THREE.HemisphereLight(0x333a4c, 0x0e1016, 0.7));

const dustGeometry = new THREE.BufferGeometry();
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 18;
  dustPositions[i * 3 + 1] = Math.random() * 5 + 0.2;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 16;
  dustSeed[i] = Math.random() * Math.PI * 2;
}
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: 0x9fb4d8,
    size: 0.03,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  })
);
scene.add(dust);

scene.updateMatrixWorld();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const orbLocal = new THREE.Vector3();
let last = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, t - last);
  last = t;

  const angle = t * ORBIT_SPEED;
  orbLocal.set(Math.cos(angle) * ORBIT_RADIUS, 0, Math.sin(angle) * ORBIT_RADIUS);
  orb.position.copy(orbitGroup.localToWorld(orbLocal));
  orb.position.y += Math.sin(t * 1.7) * 0.15;

  camera.position.set(Math.sin(t * 0.13) * 1.2, CAMERA_HEIGHT + Math.sin(t * 0.09) * 0.22, CAMERA_DISTANCE);
  camera.lookAt(0, 1.7, 0);

  const positions = dust.geometry.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    let y = positions.getY(i) + dt * 0.07;
    if (y > 5.2) y = 0.2;
    positions.setY(i, y);
    positions.setX(i, positions.getX(i) + Math.sin(t * 0.4 + dustSeed[i]) * dt * 0.04);
  }
  positions.needsUpdate = true;

  const bearing = Math.round(((angle * 180) / Math.PI) % 360);
  readout.textContent = `${String(bearing).padStart(3, '0')}°`;

  renderer.render(scene, camera);
});
