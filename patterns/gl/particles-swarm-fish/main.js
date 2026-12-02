/**
 * A school of fish swarming. 420 instanced fish run classic boids — separation, alignment,
 * cohesion — plus a soft pull toward an attractor drifting on a slow Lissajous path, so the
 * school circles, bunches and streams through the tank as one body. God rays and marine
 * snow fill the water.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Tunables ---------------------------------------------------------------------------------
const FISH_COUNT = 420; // fish in the school
const PERCEPTION = 2.0; // radius for alignment and cohesion
const SEPARATION = 0.8; // radius for separation
const COHESION = 0.9; // pull toward the local centre
const ALIGNMENT = 1.35; // pull toward the local heading
const SEPARATION_FORCE = 3.0; // push away from crowding
const ATTRACTOR_FORCE = 0.55; // pull toward the roaming attractor
const MAX_SPEED = 4.4; // units per second
const MIN_SPEED = 1.8;
const SNOW_COUNT = 2400; // drifting specks of marine snow
const RAY_COUNT = 6; // god rays from the surface
// ---------------------------------------------------------------------------------------------

let seed = 66;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const speedEl = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#072430');
scene.fog = new THREE.FogExp2('#072430', 0.042);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 3.0, 10.5);
camera.lookAt(0, 3.0, -1);

scene.add(new THREE.HemisphereLight('#3a6a72', '#081018', 1.15));
const key = new THREE.DirectionalLight('#cfe8e2', 1.3);
key.position.set(5, 12, 4);
scene.add(key);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 70),
  new THREE.MeshLambertMaterial({ color: '#153a44' })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// God rays: additive gradient planes slanting down from the surface.
const rayCanvas = document.createElement('canvas');
rayCanvas.width = 128;
rayCanvas.height = 256;
const rayCtx = rayCanvas.getContext('2d');
const rayGrad = rayCtx.createLinearGradient(0, 0, 0, 256);
rayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
rayCtx.fillStyle = rayGrad;
rayCtx.fillRect(0, 0, 128, 256);
const rayTexture = new THREE.CanvasTexture(rayCanvas);
const rays = [];
for (let i = 0; i < RAY_COUNT; i++) {
  const material = new THREE.MeshBasicMaterial({
    map: rayTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    opacity: 0.05,
  });
  const ray = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 22), material);
  const x = -9 + i * 3.6 + (random() - 0.5) * 1.6;
  ray.position.set(x, 9, -5 - random() * 6);
  rays.push({
    mesh: ray,
    baseY: (random() - 0.5) * 0.8,
    baseZ: 0.1 + random() * 0.08,
    phase: random() * Math.PI * 2,
    baseOpacity: 0.09 + random() * 0.05,
  });
  scene.add(ray);
}

// Marine snow: one GPU point cloud drifting down and swaying sideways.
const snowGeometry = new THREE.BufferGeometry();
{
  const positions = new Float32Array(SNOW_COUNT * 3);
  const phase = new Float32Array(SNOW_COUNT);
  const speed = new Float32Array(SNOW_COUNT);
  const size = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    positions[i * 3] = (random() - 0.5) * 28;
    positions[i * 3 + 1] = random() * 16;
    positions[i * 3 + 2] = -12 + random() * 18;
    phase[i] = random() * Math.PI * 2;
    speed[i] = 0.15 + random() * 0.35;
    size[i] = 0.05 + random() * 0.06;
  }
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  snowGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  snowGeometry.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  snowGeometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
}
const snowMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uScale;
    attribute float aPhase;
    attribute float aSpeed;
    attribute float aSize;
    varying float vFog;
    void main() {
      vec3 p = position;
      p.y = mod(p.y - uTime * aSpeed, 16.0) - 2.0;
      p.x += sin(uTime * 0.25 + aPhase) * 0.8;
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      float viewDist = max(1.0, -mvPosition.z);
      vFog = exp(-max(0.0, viewDist - 10.0) * 0.06);
      gl_PointSize = aSize * uScale / viewDist;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vFog;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
      float a = exp(-d * d * 3.0) * 0.28 * vFog;
      gl_FragColor = vec4(0.66, 0.8, 0.83, a);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const snow = new THREE.Points(snowGeometry, snowMaterial);
snow.frustumCulled = false;
scene.add(snow);
const setScale = () => {
  snowMaterial.uniforms.uScale.value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5) * 0.9;
};
setScale();

// Fish geometry: a blade-like cone body with a reversed cone tail merged behind it.
const body = new THREE.ConeGeometry(0.13, 0.46, 6);
body.rotateX(Math.PI / 2);
body.scale(0.55, 1.15, 1);
const tail = new THREE.ConeGeometry(0.1, 0.27, 4);
tail.rotateX(-Math.PI / 2);
tail.scale(0.55, 1.0, 1);
tail.translate(0, 0, -0.32);
const fishGeometry = mergeGeometries([body, tail]);
const fishMaterial = new THREE.MeshLambertMaterial({
  color: '#ffffff',
  side: THREE.DoubleSide,
  emissive: '#0d2830',
  emissiveIntensity: 0.5,
});
const school = new THREE.InstancedMesh(fishGeometry, fishMaterial, FISH_COUNT);
school.frustumCulled = false;
scene.add(school);

const px = new Float32Array(FISH_COUNT);
const py = new Float32Array(FISH_COUNT);
const pz = new Float32Array(FISH_COUNT);
const vx = new Float32Array(FISH_COUNT);
const vy = new Float32Array(FISH_COUNT);
const vz = new Float32Array(FISH_COUNT);
const rollPhase = new Float32Array(FISH_COUNT);
const tint = new THREE.Color();
const FISH_TONES = ['#d7e6ea', '#d7e6ea', '#aac8d2', '#8fb4be', '#c2dde2'];
for (let i = 0; i < FISH_COUNT; i++) {
  px[i] = (random() - 0.5) * 16;
  py[i] = 1.5 + random() * 4.5;
  pz[i] = -6 + random() * 9;
  const angle = random() * Math.PI * 2;
  const speed = 2 + random() * 1.5;
  vx[i] = Math.cos(angle) * speed;
  vy[i] = 0;
  vz[i] = Math.sin(angle) * speed;
  rollPhase[i] = random() * Math.PI * 2;
  tint.set(random() < 0.04 ? '#e8c890' : FISH_TONES[Math.floor(random() * FISH_TONES.length)]);
  school.setColorAt(i, tint);
}

// One boids step. The attractor rides a slow Lissajous path so the school keeps travelling.
const step = (t, dt) => {
  const ax = Math.sin(t * 0.13) * 5.5;
  const ay = 3.0 + Math.sin(t * 0.211) * 1.1;
  const az = -1.5 + Math.cos(t * 0.093) * 3.5;
  const p2 = PERCEPTION * PERCEPTION;
  const s2 = SEPARATION * SEPARATION;
  for (let i = 0; i < FISH_COUNT; i++) {
    let count = 0;
    let cx = 0, cy = 0, cz = 0;
    let lx = 0, ly = 0, lz = 0;
    let sx = 0, sy = 0, sz = 0;
    for (let j = 0; j < FISH_COUNT; j++) {
      if (j === i) continue;
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      const dz = pz[j] - pz[i];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= p2 || d2 < 0.000001) continue;
      count++;
      cx += px[j];
      cy += py[j];
      cz += pz[j];
      lx += vx[j];
      ly += vy[j];
      lz += vz[j];
      if (d2 < s2) {
        const inv = 1 / d2;
        sx -= dx * inv;
        sy -= dy * inv;
        sz -= dz * inv;
      }
    }
    let fx = 0;
    let fy = 0;
    let fz = 0;
    if (count > 0) {
      fx += (cx / count - px[i]) * COHESION + (lx / count - vx[i]) * ALIGNMENT;
      fy += (cy / count - py[i]) * COHESION + (ly / count - vy[i]) * ALIGNMENT;
      fz += (cz / count - pz[i]) * COHESION + (lz / count - vz[i]) * ALIGNMENT;
    }
    fx += sx * SEPARATION_FORCE;
    fy += sy * SEPARATION_FORCE;
    fz += sz * SEPARATION_FORCE;
    fx += (ax - px[i]) * ATTRACTOR_FORCE;
    fy += (ay - py[i]) * ATTRACTOR_FORCE;
    fz += (az - pz[i]) * ATTRACTOR_FORCE;
    const m = 2;
    if (px[i] < -9 + m) fx += (-9 + m - px[i]) * 2.5;
    if (px[i] > 9 - m) fx += (9 - m - px[i]) * 2.5;
    if (py[i] < 1.2 + m) fy += (1.2 + m - py[i]) * 2.5;
    if (py[i] > 7 - m) fy += (7 - m - py[i]) * 2.5;
    if (pz[i] < -9 + m) fz += (-9 + m - pz[i]) * 2.5;
    if (pz[i] > 5 - m) fz += (5 - m - pz[i]) * 2.5;
    vx[i] += fx * dt;
    vy[i] += fy * dt;
    vz[i] += fz * dt;
    vy[i] *= 1 - Math.min(0.5, 0.35 * dt);
    const sp = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]);
    if (sp > MAX_SPEED) {
      const f = MAX_SPEED / sp;
      vx[i] *= f;
      vy[i] *= f;
      vz[i] *= f;
    } else if (sp < MIN_SPEED && sp > 0.0001) {
      const f = MIN_SPEED / sp;
      vx[i] *= f;
      vy[i] *= f;
      vz[i] *= f;
    }
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
    pz[i] += vz[i] * dt;
  }
};

// Warm the simulation up so the school is formed on the very first frame.
for (let s = 0; s < 240; s++) step(s / 60, 1 / 60);

const dummy = new THREE.Object3D();
const look = new THREE.Vector3();
let lastMs = 0;
let frame = 0;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  // Integrate in wall-clock sub-steps so the school keeps its real pace even when the
  // renderer only manages a few frames per second.
  const rawDt = Math.min(0.25, Math.max(0.001, (timeMs - lastMs) / 1000));
  lastMs = timeMs;
  const subSteps = Math.max(1, Math.min(8, Math.round(rawDt / 0.033)));
  const dt = rawDt / subSteps;
  frame++;
  for (let s = 0; s < subSteps; s++) step(t, dt);
  let speedSum = 0;
  for (let i = 0; i < FISH_COUNT; i++) {
    dummy.position.set(px[i], py[i], pz[i]);
    look.set(px[i] + vx[i], py[i] + vy[i], pz[i] + vz[i]);
    dummy.lookAt(look);
    dummy.rotateZ(Math.sin(t * 2.6 + rollPhase[i]) * 0.14);
    dummy.updateMatrix();
    school.setMatrixAt(i, dummy.matrix);
    speedSum += Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]);
  }
  school.instanceMatrix.needsUpdate = true;
  snowMaterial.uniforms.uTime.value = t;
  rays.forEach((r, i) => {
    r.mesh.rotation.y = r.baseY + Math.sin(t * 0.1 + i * 1.7) * 0.07;
    r.mesh.rotation.z = r.baseZ;
    r.mesh.material.opacity = r.baseOpacity * (0.7 + 0.3 * Math.sin(t * 0.23 + i * 2.1));
  });
  if (frame % 12 === 0) {
    speedEl.textContent = (speedSum / FISH_COUNT).toFixed(1);
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
