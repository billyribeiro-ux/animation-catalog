/**
 * Instanced asteroid belt. One InstancedMesh carries 5,000 rocks; every frame each rock
 * advances along its own Keplerian orbit (angular speed falls off as r^-1.5, so the belt
 * shears) while tumbling about a private axis. A shaded planet, a fresnel atmosphere rim
 * and a two-layer starfield finish the scene.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 5000; // asteroids in the belt
const BELT_INNER = 12.5; // inner orbit radius
const BELT_OUTER = 21.5; // outer orbit radius
const BELT_HEIGHT = 1.5; // vertical scatter of the belt
const ORBIT_RATE = 0.16; // rad/s at the inner edge
const SPIN_SCALE = 1.0; // tumble speed multiplier
const ROCK_SIZE = 0.19; // base rock radius before per-instance scale
const TILT = 0.09; // belt plane tilt for depth
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);

// Deterministic PRNG so the belt is identical on every load.
let seed = 20261;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Planet and atmosphere rim.
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(5.1, 56, 36),
  new THREE.MeshStandardMaterial({ color: 0x356382, roughness: 0.88, metalness: 0.04 })
);
scene.add(planet);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(5.1 * 1.07, 56, 36),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.4);
        gl_FragColor = vec4(vec3(0.5, 0.74, 1.0) * rim, rim * 0.85);
      }
    `,
  })
);
scene.add(atmosphere);

// The belt: one instanced draw call, one flat array of orbital parameters.
const belt = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(ROCK_SIZE, 0),
  new THREE.MeshStandardMaterial({ color: 0x9d8d78, roughness: 0.95, metalness: 0.03, flatShading: true }),
  COUNT
);
belt.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
belt.frustumCulled = false;
belt.rotation.set(TILT, 0, 0.03);
scene.add(belt);

const dummy = new THREE.Object3D();
const orbitR = new Float32Array(COUNT);
const orbitA = new Float32Array(COUNT);
const orbitW = new Float32Array(COUNT);
const orbitY = new Float32Array(COUNT);
const spinX = new Float32Array(COUNT);
const spinY = new Float32Array(COUNT);
const spinZ = new Float32Array(COUNT);
const phaseX = new Float32Array(COUNT);
const phaseY = new Float32Array(COUNT);
const phaseZ = new Float32Array(COUNT);
const scl = new Float32Array(COUNT * 3);

for (let i = 0; i < COUNT; i++) {
  const r = BELT_INNER + Math.pow(rnd(), 0.85) * (BELT_OUTER - BELT_INNER);
  orbitR[i] = r;
  orbitA[i] = rnd() * Math.PI * 2;
  orbitW[i] = ORBIT_RATE * Math.pow(BELT_INNER / r, 1.5);
  orbitY[i] = (rnd() - 0.5) * 2 * BELT_HEIGHT;
  spinX[i] = (rnd() - 0.5) * 2.4 * SPIN_SCALE;
  spinY[i] = (rnd() - 0.5) * 2.4 * SPIN_SCALE;
  spinZ[i] = (rnd() - 0.5) * 2.4 * SPIN_SCALE;
  phaseX[i] = rnd() * Math.PI * 2;
  phaseY[i] = rnd() * Math.PI * 2;
  phaseZ[i] = rnd() * Math.PI * 2;
  const base = 0.45 + Math.pow(rnd(), 2.2) * 1.9;
  scl[i * 3 + 0] = base * (0.65 + rnd() * 0.7);
  scl[i * 3 + 1] = base * (0.65 + rnd() * 0.7);
  scl[i * 3 + 2] = base * (0.65 + rnd() * 0.7);
}

function updateBelt(t) {
  for (let i = 0; i < COUNT; i++) {
    const a = orbitA[i] + orbitW[i] * t;
    dummy.position.set(Math.cos(a) * orbitR[i], orbitY[i], Math.sin(a) * orbitR[i]);
    dummy.rotation.set(phaseX[i] + spinX[i] * t, phaseY[i] + spinY[i] * t, phaseZ[i] + spinZ[i] * t);
    dummy.scale.set(scl[i * 3], scl[i * 3 + 1], scl[i * 3 + 2]);
    dummy.updateMatrix();
    belt.setMatrixAt(i, dummy.matrix);
  }
  belt.instanceMatrix.needsUpdate = true;
}

// Starfield: two point clouds at different sizes.
function makeStars(count, size, tone) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const az = rnd() * Math.PI * 2;
    const el = Math.acos(rnd() * 2 - 1);
    const r = 95 + rnd() * 60;
    pos[i * 3 + 0] = Math.sin(el) * Math.cos(az) * r;
    pos[i * 3 + 1] = Math.cos(el) * r * 0.8 + 6;
    pos[i * 3 + 2] = Math.sin(el) * Math.sin(az) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size, color: tone, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true })
  );
}
scene.add(makeStars(900, 0.9, 0xcdd8f2));
scene.add(makeStars(450, 1.7, 0x94a6cc));

const sun = new THREE.DirectionalLight(0xffdfae, 2.4);
sun.position.set(18, 7, 11);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x54648a, 0x0a0d14, 0.55));

function frame(now) {
  const t = now / 1000;
  updateBelt(t);
  planet.rotation.y = t * 0.03;
  const az = 0.95 + t * 0.02;
  camera.position.set(Math.sin(az) * 28.5, 7.4 + Math.sin(t * 0.12) * 1.2, Math.cos(az) * 28.5);
  camera.lookAt(0, 0.4, 0);
  clockEl.textContent = `T+${t.toFixed(1)}s`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

updateBelt(0);
renderer.render(scene, camera); // first frame synchronously, before the loop
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
