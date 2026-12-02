/**
 * Moving point lights bouncing between objects. Each orb is a point light with a glowing bulb
 * and an additive halo, thrown with real physics: gravity, elastic floor and wall bounces.
 * Integration runs in wall-clock sub-steps, so the choreography stays true even when the
 * renderer only manages a few frames per second.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 10.5;
const RESTITUTION = 1; // elastic: the rig never loses energy
const WALL_X = 6.4; // half-width of the invisible room
const WALL_Z = 5.0; // half-depth of the invisible room
const CEILING = 5.6;
const ORBS = [
  { color: '#ffc27a', power: 95, radius: 0.16, pos: [-2.4, 3.4, 1.2], vel: [1.6, -0.6, -1.1] },
  { color: '#a9cdff', power: 85, radius: 0.13, pos: [2.8, 2.2, -0.8], vel: [-1.3, 2.2, 1.4] },
  { color: '#ff9d8a', power: 90, radius: 0.15, pos: [0.4, 4.6, 2.6], vel: [-1.9, -1.4, -0.7] },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bouncesReadout = document.querySelector('[data-bounces]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0f13');
scene.fog = new THREE.FogExp2('#0d0f13', 0.05);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.6, 10.8);

// The atrium: floor, back wall and a small sculpture garden for the light to land on.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#141720', roughness: 0.5, metalness: 0.08 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ color: '#10131a', roughness: 0.9 }));
wall.position.set(0, 7, -10);
scene.add(wall);

const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.28, 12, 28, Math.PI), new THREE.MeshStandardMaterial({ color: '#3a4048', roughness: 0.65 }));
arch.position.set(-2.8, 0.24, 0.2);
arch.rotation.y = 0.3;
scene.add(arch);
const orbiter = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28), new THREE.MeshStandardMaterial({ color: '#2e3540', roughness: 0.35, metalness: 0.3 }));
orbiter.position.set(2.6, 1.0, 0.6);
scene.add(orbiter);
const slab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 1.6), new THREE.MeshStandardMaterial({ color: '#39404c', roughness: 0.7 }));
slab.position.set(0.6, 1.7, -2.4);
slab.rotation.y = -0.2;
scene.add(slab);
[[-5.6, -1.6], [5.4, -1.4]].forEach(([x, z]) => {
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 2.6, 18), new THREE.MeshStandardMaterial({ color: '#31363f', roughness: 0.75 }));
  column.position.set(x, 1.3, z);
  scene.add(column);
});

// Halo texture shared by every orb.
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloCanvas.height = 128;
const haloCtx = haloCanvas.getContext('2d');
const haloGradient = haloCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
haloGradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
haloGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
haloCtx.fillStyle = haloGradient;
haloCtx.fillRect(0, 0, 128, 128);
const haloTexture = new THREE.CanvasTexture(haloCanvas);

const orbs = ORBS.map((config) => {
  const group = new THREE.Group();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(config.radius, 16, 12), new THREE.MeshBasicMaterial({ color: config.color }));
  group.add(bulb);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, color: config.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(config.radius * 10);
  group.add(halo);
  const light = new THREE.PointLight(config.color, config.power, 24, 2);
  group.add(light);
  scene.add(group);
  return {
    group,
    light,
    radius: config.radius,
    position: new THREE.Vector3(...config.pos),
    velocity: new THREE.Vector3(...config.vel),
  };
});

// Base light so the room never goes fully black between passes.
scene.add(new THREE.HemisphereLight('#2c3648', '#050608', 0.3));
const moon = new THREE.DirectionalLight('#33415e', 0.35);
moon.position.set(-6, 9, 4);
scene.add(moon);

let bounces = 0;
let shownBounces = -1;
const clock = { last: performance.now() / 1000 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.25, now - clock.last);
  clock.last = now;

  // Wall-clock sub-steps: big frame gaps become several small physical steps, not one leap.
  const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
  const h = dt / steps;
  for (let step = 0; step < steps; step++) {
    for (const orb of orbs) {
      const p = orb.position;
      const v = orb.velocity;
      v.y -= GRAVITY * h;
      p.addScaledVector(v, h);
      if (p.y < orb.radius && v.y < 0) {
        p.y = orb.radius;
        v.y = -v.y * RESTITUTION;
        bounces++;
      }
      if (p.y > CEILING && v.y > 0) {
        p.y = CEILING;
        v.y = -v.y * RESTITUTION;
      }
      if (p.x > WALL_X && v.x > 0) {
        p.x = WALL_X;
        v.x = -v.x * RESTITUTION;
      }
      if (p.x < -WALL_X && v.x < 0) {
        p.x = -WALL_X;
        v.x = -v.x * RESTITUTION;
      }
      if (p.z > WALL_Z && v.z > 0) {
        p.z = WALL_Z;
        v.z = -v.z * RESTITUTION;
      }
      if (p.z < -WALL_Z && v.z < 0) {
        p.z = -WALL_Z;
        v.z = -v.z * RESTITUTION;
      }
    }
  }

  orbs.forEach((orb, index) => {
    const p = orb.position;
    orb.group.position.copy(p);
    orb.light.intensity = ORBS[index].power * (0.82 + 0.18 * Math.sin(now * 9 + index * 2.1));
  });

  if (bounces !== shownBounces) {
    shownBounces = bounces;
    bouncesReadout.textContent = String(Math.min(bounces, 999)).padStart(3, '0');
  }

  camera.position.x = Math.sin(now * 0.22) * 0.35;
  camera.position.y = 2.6 + Math.sin(now * 0.45) * 0.1;
  camera.lookAt(0, 1.7, 0);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
