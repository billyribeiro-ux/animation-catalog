/**
 * A spotlight sweeping the scene. The real SpotLight and a pair of additive cone shells both
 * aim along the same direction, so the visible beam agrees with the light it carries. The rig
 * yaws at a constant rate and the beam tilts down at a fixed angle, painting a moving pool of
 * light across the floor and the monoliths.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.42; // radians per second of the sweep
const TILT = 0.78; // radians the beam points below horizontal
const BEAM_ANGLE = 0.21; // half-angle of the spotlight cone
const BEAM_LENGTH = 9.5; // metres of visible cone
const INTENSITY = 6000; // candela of the spotlight
const LAMP = new THREE.Vector3(0, 6.4, 0);
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bearingReadout = document.querySelector('[data-bearing]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c10');
scene.fog = new THREE.FogExp2('#0b0c10', 0.026);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 4.6, 14.5);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: '#262b36', roughness: 0.45, metalness: 0.05 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const stone = new THREE.MeshStandardMaterial({ color: '#313845', roughness: 0.55 });
[
  [-6.5, 3.8, -5.5, 1.4],
  [-3.2, 2.8, -8, 1.2],
  [1.8, 5.2, -7, 1.6],
  [5.6, 3.4, -4.6, 1.3],
  [8.2, 4.4, 0.5, 1.5],
  [-9, 3.0, 1.2, 1.2],
  [3.4, 2.4, 4.6, 1.1],
].forEach(([x, height, z, width], index) => {
  const monolith = new THREE.Mesh(new THREE.BoxGeometry(width, height, width * 0.7), stone);
  monolith.position.set(x, height / 2, z);
  monolith.rotation.y = index * 0.6;
  scene.add(monolith);
});

// The rig: a small housing with a lamp globe, plus a faint point light so it reads in the dark.
const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.5, 12), new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.5, metalness: 0.4 }));
housing.position.copy(LAMP);
scene.add(housing);
const globeMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), globeMat);
globe.position.copy(LAMP).y -= 0.4;
scene.add(globe);
const rigGlow = new THREE.PointLight('#ffd9a0', 25, 12, 2);
rigGlow.position.copy(LAMP).y -= 0.4;
scene.add(rigGlow);

// The working light and its target, aimed every frame along the sweep direction.
const spot = new THREE.SpotLight('#ffe3b0', INTENSITY, 70, BEAM_ANGLE, 0.45, 1.3);
spot.position.copy(LAMP);
scene.add(spot);
scene.add(spot.target);

// Two open-ended cone shells make the beam visible: a faint wide shell and a brighter core.
const shellGeometry = new THREE.ConeGeometry(Math.tan(BEAM_ANGLE) * BEAM_LENGTH, BEAM_LENGTH, 28, 1, true);
shellGeometry.translate(0, -BEAM_LENGTH / 2, 0); // apex at the origin, cone pointing down -Y
const makeShell = (opacity, spread) => {
  const mesh = new THREE.Mesh(
    shellGeometry,
    new THREE.MeshBasicMaterial({
      color: '#ffe2b0',
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  mesh.scale.set(spread, 1, spread);
  return mesh;
};
const beamGroup = new THREE.Group();
beamGroup.add(makeShell(0.16, 1.3));
beamGroup.add(makeShell(0.3, 0.62));
beamGroup.position.copy(LAMP);
scene.add(beamGroup);

// Dust in the air picks up the sweep and keeps the beam volume alive.
const dustCount = 420;
const dustPositions = new Float32Array(dustCount * 3);
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < dustCount; index++) {
  const angle = random() * Math.PI * 2;
  const radius = random() * 11;
  dustPositions[index * 3] = Math.cos(angle) * radius;
  dustPositions[index * 3 + 1] = random() * 9;
  dustPositions[index * 3 + 2] = Math.sin(angle) * radius;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: '#ffd9a0',
    size: 0.09,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
scene.add(dust);

scene.add(new THREE.HemisphereLight('#39424f', '#0a0b0e', 0.5));
const fillLight = new THREE.DirectionalLight('#3a4a66', 0.9);
fillLight.position.set(-6, 8, 6);
scene.add(fillLight);

const DOWN = new THREE.Vector3(0, -1, 0);
const direction = new THREE.Vector3();
const pad3 = (value) => String(value).padStart(3, '0');
const clock = { last: performance.now() / 1000, yaw: 0 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - clock.last);
  clock.last = now;
  clock.yaw += dt * SPEED;

  const cosTilt = Math.cos(TILT);
  direction.set(Math.cos(clock.yaw) * cosTilt, -Math.sin(TILT), Math.sin(clock.yaw) * cosTilt);

  spot.target.position.copy(LAMP).addScaledVector(direction, 16);
  beamGroup.quaternion.setFromUnitVectors(DOWN, direction);

  dust.rotation.y = clock.yaw * 0.06;
  globeMat.color.setScalar(0.75 + 0.25 * Math.sin(now * 7));

  camera.position.x = Math.sin(now * 0.25) * 0.3;
  camera.position.y = 4.6 + Math.sin(now * 0.5) * 0.08;
  camera.lookAt(0, 1.2, 0);

  const bearing = Math.round((((clock.yaw * 180) / Math.PI) % 360 + 360) % 360);
  if (bearingReadout.textContent !== `${pad3(bearing)}°`) bearingReadout.textContent = `${pad3(bearing)}°`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
