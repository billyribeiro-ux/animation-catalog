/**
 * Orrery: a stylised solar system that runs on its own clock. Each planet rides an inclined
 * circular orbit at a Kepler-ish relative period around a glowing sun; Saturn carries a ring,
 * Earth a moon. An asteroid belt and a starfield fill the mid and far ground, the camera
 * drifts slowly around the mechanism, and small HTML chips are projected each frame so four
 * worlds stay labelled in screen space.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.22;   // global time scale for every orbit
const CAMERA_ORBIT = 0.04;  // radians per second of the camera's drift
const BELT_COUNT = 1300;    // asteroids
const STAR_COUNT = 1100;    // background stars
// -----------------------------------------------------------------------------------------------

const PLANETS = [
  { name: 'Mercury', radius: 0.4,  orbit: 5.2,  period: 1.7,  color: '#9b8f84', tilt: 0.05 },
  { name: 'Venus',   radius: 0.62, orbit: 7.4,  period: 3.1,  color: '#d9b07c', tilt: 0.03 },
  { name: 'Earth',   radius: 0.68, orbit: 10.0, period: 5.2,  color: '#5e86c8', tilt: 0.0 },
  { name: 'Mars',    radius: 0.5,  orbit: 12.9, period: 8.4,  color: '#c06b45', tilt: 0.07 },
  { name: 'Jupiter', radius: 1.4,  orbit: 17.6, period: 14.5, color: '#c89a6e', tilt: 0.02 },
  { name: 'Saturn',  radius: 1.2,  orbit: 22.8, period: 20.5, color: '#d9c08f', tilt: 0.06 },
  { name: 'Uranus',  radius: 0.8,  orbit: 27.2, period: 28.0, color: '#9fc6cf', tilt: 0.09 },
  { name: 'Neptune', radius: 0.78, orbit: 31.0, period: 35.0, color: '#6e8cc8', tilt: 0.05 },
];

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060e');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 600);

function softDisc(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Sun and its halo.
const sun = new THREE.Mesh(
  new THREE.SphereGeometry(2.9, 32, 24),
  new THREE.MeshBasicMaterial({ color: '#ffc069' })
);
scene.add(sun);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: softDisc(),
  color: '#ffb46a',
  blending: THREE.AdditiveBlending,
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
}));
glow.scale.setScalar(16.5);
scene.add(glow);

let seed = 17;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Planets: an inclined pivot per world holds the orbit line and the travelling holder.
const worlds = [];
const ringGeoCache = new Map();
const labeled = [];
PLANETS.forEach((def, index) => {
  const pivot = new THREE.Group();
  pivot.rotation.z = def.tilt;
  scene.add(pivot);

  const points = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * def.orbit, 0, Math.sin(a) * def.orbit));
  }
  const orbitLine = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: '#8fa3c8', transparent: true, opacity: 0.24 })
  );
  pivot.add(orbitLine);

  const holder = new THREE.Group();
  pivot.add(holder);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(def.radius, 24, 18),
    new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.85, metalness: 0 })
  );
  holder.add(mesh);

  if (def.name === 'Saturn') {
    if (!ringGeoCache.has(def.name)) {
      ringGeoCache.set(def.name, new THREE.RingGeometry(def.radius * 1.42, def.radius * 2.3, 64).rotateX(-Math.PI / 2));
    }
    const ring = new THREE.Mesh(
      ringGeoCache.get(def.name),
      new THREE.MeshBasicMaterial({ color: '#cdb894', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.z = 0.28;
    holder.add(ring);
  }
  if (def.name === 'Earth') {
    const moonPivot = new THREE.Group();
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#b9bcc4', roughness: 0.95 })
    );
    moonMesh.position.x = 1.45;
    moonPivot.add(moonMesh);
    holder.add(moonPivot);
    worlds.push({ holder, moonPivot, def, phase: index * 2.399, spin: 0.8 });
  } else {
    worlds.push({ holder, def, phase: index * 2.399, spin: 0.5 / def.radius });
  }
  const tag = document.querySelector(`[data-tag="${def.name}"]`);
  if (tag) labeled.push({ holder, el: tag });
});

// Asteroid belt between Mars and Jupiter.
const beltPos = new Float32Array(BELT_COUNT * 3);
for (let i = 0; i < BELT_COUNT; i++) {
  const r = 14.3 + random() * 2.2;
  const a = random() * Math.PI * 2;
  beltPos[i * 3] = Math.cos(a) * r;
  beltPos[i * 3 + 1] = (random() - 0.5) * 0.7;
  beltPos[i * 3 + 2] = Math.sin(a) * r;
}
const beltGeo = new THREE.BufferGeometry();
beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
const belt = new THREE.Points(beltGeo, new THREE.PointsMaterial({
  size: 0.1,
  map: softDisc(),
  color: '#98a2b6',
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(belt);

// Starfield on a far shell.
const starPos = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(2 * random() - 1);
  const r = 150 + random() * 40;
  starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
  starPos[i * 3 + 1] = Math.cos(phi) * r;
  starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  size: 1.4,
  map: softDisc(),
  color: '#dfe8ff',
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(stars);

scene.add(new THREE.PointLight('#ffd9a8', 2.6, 0, 0));
scene.add(new THREE.AmbientLight('#3b4864', 0.85));

const labelVector = new THREE.Vector3();
let lastTagWrite = -1;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  worlds.forEach((world) => {
    const angle = world.phase + (t / world.def.period) * Math.PI * 2 * ORBIT_SPEED;
    world.holder.position.set(Math.cos(angle) * world.def.orbit, 0, Math.sin(angle) * world.def.orbit);
    world.holder.rotation.y = t * world.spin * 0.3;
    if (world.moonPivot) world.moonPivot.rotation.y = t * 1.6;
  });
  belt.rotation.y = t * 0.03;
  const camAngle = t * CAMERA_ORBIT + 0.6;
  camera.position.set(Math.cos(camAngle) * (38 + 2.5 * Math.sin(t * 0.05)), 21 + 5 * Math.sin(t * 0.05 + 1), Math.sin(camAngle) * (38 + 2.5 * Math.sin(t * 0.05)));
  camera.lookAt(0, 0, 0);
  glow.scale.setScalar(16 + Math.sin(t * 1.3) * 0.6);

  // Project the name chips in screen space.
  if (t - lastTagWrite > 0.03) {
    lastTagWrite = t;
    labeled.forEach(({ holder, el }) => {
      holder.getWorldPosition(labelVector);
      labelVector.project(camera);
      const behind = labelVector.z > 1;
      el.style.visibility = behind ? 'hidden' : 'visible';
      if (!behind) {
        const x = (labelVector.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-labelVector.y * 0.5 + 0.5) * window.innerHeight;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
    });
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
