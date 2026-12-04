/**
 * A fish school that flees a pointer-driven predator.
 *
 * 560 fish run a classic boids loop (cohesion, alignment, separation, bounds, wander) in a
 * tank volume. The hunter darts toward the pointer; any fish inside its fear radius gets a
 * strong flee impulse, a speed boost and a warm panic tint, then relaxes back as the fear
 * decays and the school re-forms.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables --------------------------------------------------------------------------------
const FISH = 560; // instanced fish
const TANK = { x: 15, yLow: 1.6, yHigh: 10.5, z: 8 }; // swim volume, half extents on x and z
const SPEED_CALM = 2.3; // cruising speed
const SPEED_FAST = 8.4; // panicked speed
const VIEW_COHESION = 3.4; // neighbour radii
const VIEW_ALIGN = 2.6;
const VIEW_SEP = 1.25;
const W_COHESION = 0.55;
const W_ALIGN = 1.05;
const W_SEP = 2.4;
const W_BOUNDS = 3.0;
const W_WANDER = 0.5;
const FLEE_RADIUS = 8.5; // how close the hunter must be to panic a fish
const W_FLEE = 34;
const FEAR_DECAY = 1.3; // 1/s how fast panic fades once clear of the hunter
const DART_RATE = 3.4; // how fast the hunter chases the pointer
const IDLE_AFTER = 2.5; // seconds without pointer movement before the hunter cruises again
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const panicOut = document.querySelector('[data-panic]');
const hunterOut = document.querySelector('[data-hunter]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06181e');
scene.fog = new THREE.FogExp2('#06181e', 0.032);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 7.5, 27);
camera.lookAt(0, 5.4, 0);

scene.add(new THREE.HemisphereLight('#9fd4e0', '#06262e', 0.85));
const key = new THREE.DirectionalLight('#dff4ff', 1.15);
key.position.set(6, 14, 9);
scene.add(key);

// The school.
const px = new Float32Array(FISH);
const py = new Float32Array(FISH);
const pz = new Float32Array(FISH);
const vx = new Float32Array(FISH);
const vy = new Float32Array(FISH);
const vz = new Float32Array(FISH);
const fear = new Float32Array(FISH);
const size = new Float32Array(FISH);
for (let i = 0; i < FISH; i++) {
  px[i] = (Math.random() * 2 - 1) * TANK.x * 0.9;
  py[i] = TANK.yLow + Math.random() * (TANK.yHigh - TANK.yLow);
  pz[i] = (Math.random() * 2 - 1) * TANK.z * 0.9;
  const a = Math.random() * Math.PI * 2;
  vx[i] = Math.cos(a) * SPEED_CALM;
  vy[i] = (Math.random() - 0.5) * 0.4;
  vz[i] = Math.sin(a) * SPEED_CALM * 0.7;
  size[i] = 0.7 + Math.random() * 0.6;
}

const fishGeo = new THREE.OctahedronGeometry(0.5, 0); // 8 triangles, stretched into a fish body
const fishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.15, flatShading: true });
const school = new THREE.InstancedMesh(fishGeo, fishMat, FISH);
school.frustumCulled = false;
scene.add(school);
const calmColor = new THREE.Color('#b8ccd6');
const panicColor = new THREE.Color('#ff9d5c');
const tint = new THREE.Color();
const dummy = new THREE.Object3D();
const look = new THREE.Vector3();
for (let i = 0; i < FISH; i++) school.setColorAt(i, calmColor);

// The hunter: a small dark dart with a sonar ring that pulses while it is moving fast.
const pred = new THREE.Group();
const dart = new THREE.Mesh(
  new THREE.ConeGeometry(0.34, 1.8, 6),
  new THREE.MeshStandardMaterial({ color: 0x2a4c5c, roughness: 0.25, metalness: 0.6, emissive: 0x0d2b36, emissiveIntensity: 0.7 })
);
dart.geometry.rotateX(Math.PI / 2); // tip forward on +z
pred.add(dart);
const ringMat = new THREE.MeshBasicMaterial({
  color: '#ff9d6e',
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40), ringMat);
ring.rotation.x = -Math.PI / 2;
pred.add(ring);
scene.add(pred);
const predPos = new THREE.Vector3(0, 6, 0);
const predGoal = new THREE.Vector3();
let predActive = false;

// Pointer into the tank: ray from the camera onto the z = 0 plane.
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
let lastMove = -10;
let tNow = 0;
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(planeZ, hit)) {
    predGoal.set(
      THREE.MathUtils.clamp(hit.x, -TANK.x + 1, TANK.x - 1),
      THREE.MathUtils.clamp(hit.y, TANK.yLow + 0.8, TANK.yHigh - 0.8),
      0
    );
    lastMove = tNow;
  }
});

const cohR2 = VIEW_COHESION * VIEW_COHESION;
const aliR2 = VIEW_ALIGN * VIEW_ALIGN;
const sepR2 = VIEW_SEP * VIEW_SEP;
const fleeR2 = FLEE_RADIUS * FLEE_RADIUS;
let tPrev = 0;
let panicMean = 0;

renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // The hunter darts at the pointer, or cruises a slow ellipse when the pointer rests.
  predActive = tNow - lastMove < IDLE_AFTER;
  if (!predActive) {
    predGoal.set(Math.sin(tNow * 0.42) * 9.5, 6.2 + Math.sin(tNow * 0.8) * 1.8, Math.cos(tNow * 0.31) * 5);
  }
  const chase = 1 - Math.exp(-dt * DART_RATE);
  const before = predPos.clone();
  predPos.lerp(predGoal, chase);
  const dartSpeed = before.distanceTo(predPos) / dt;
  pred.position.copy(predPos);
  look.copy(predPos).addScaledVector(predGoal.clone().sub(predPos).normalize(), 2);
  pred.lookAt(look);
  const pulse = THREE.MathUtils.clamp((dartSpeed - 1.6) / 5, 0, 1);
  const phase = (tNow * 1.4) % 1;
  ring.scale.setScalar(0.6 + phase * 2.6);
  ringMat.opacity = (1 - phase) * pulse * 0.85;

  // Boids pass: neighbours within the small radii, flee within the fear radius.
  let panicSum = 0;
  for (let i = 0; i < FISH; i++) {
    const xi = px[i];
    const yi = py[i];
    const zi = pz[i];
    let cxs = 0;
    let cys = 0;
    let czs = 0;
    let axs = 0;
    let ays = 0;
    let azs = 0;
    let sxs = 0;
    let sys = 0;
    let szs = 0;
    let n = 0;
    for (let j = 0; j < FISH; j++) {
      if (j === i) continue;
      const dx = px[j] - xi;
      const dy = py[j] - yi;
      const dz = pz[j] - zi;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < cohR2) {
        n++;
        cxs += px[j];
        cys += py[j];
        czs += pz[j];
        axs += vx[j];
        ays += vy[j];
        azs += vz[j];
        if (d2 < sepR2 && d2 > 1e-4) {
          const inv = 1 / d2;
          sxs -= dx * inv;
          sys -= dy * inv;
          szs -= dz * inv;
        }
      }
    }
    let ax = 0;
    let ay = 0;
    let az = 0;
    if (n > 0) {
      ax += (cxs / n - xi) * W_COHESION;
      ay += (cys / n - yi) * W_COHESION;
      az += (czs / n - zi) * W_COHESION;
      ax += (axs / n - vx[i]) * W_ALIGN;
      ay += (ays / n - vy[i]) * W_ALIGN;
      az += (azs / n - vz[i]) * W_ALIGN;
    }
    ax += sxs * W_SEP;
    ay += sys * W_SEP;
    az += szs * W_SEP;
    ax += Math.sin(tNow * 0.9 + i * 1.7) * W_WANDER;
    ay += Math.sin(tNow * 1.3 + i * 2.3) * W_WANDER * 0.6;
    az += Math.cos(tNow * 0.7 + i * 3.1) * W_WANDER;
    if (xi > TANK.x - 1.5) ax -= (xi - (TANK.x - 1.5)) * W_BOUNDS;
    if (xi < -TANK.x + 1.5) ax += (-TANK.x + 1.5 - xi) * W_BOUNDS;
    if (yi > TANK.yHigh - 1.2) ay -= (yi - (TANK.yHigh - 1.2)) * W_BOUNDS;
    if (yi < TANK.yLow + 1.2) ay += (TANK.yLow + 1.2 - yi) * W_BOUNDS;
    if (zi > TANK.z - 1.2) az -= (zi - (TANK.z - 1.2)) * W_BOUNDS;
    if (zi < -TANK.z + 1.2) az += (-TANK.z + 1.2 - zi) * W_BOUNDS;

    const fdx = xi - predPos.x;
    const fdy = yi - predPos.y;
    const fdz = zi - predPos.z;
    const fd2 = fdx * fdx + fdy * fdy + fdz * fdz;
    let panic = 0;
    if (fd2 < fleeR2) {
      const fd = Math.sqrt(fd2) + 0.001;
      panic = 1 - fd / FLEE_RADIUS;
      const push = (W_FLEE * panic) / fd;
      ax += fdx * push;
      ay += fdy * push;
      az += fdz * push;
    }
    fear[i] = Math.max(panic, fear[i] * Math.exp(-dt * FEAR_DECAY));
    panicSum += fear[i];

    vx[i] += ax * dt;
    vy[i] += ay * dt;
    vz[i] += az * dt;
    const sp2 = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i];
    const maxS = SPEED_CALM + (SPEED_FAST - SPEED_CALM) * Math.min(1, fear[i] * 1.6);
    if (sp2 > maxS * maxS) {
      const s = maxS / Math.sqrt(sp2);
      vx[i] *= s;
      vy[i] *= s;
      vz[i] *= s;
    }
    if (sp2 < 0.81) {
      const s = 0.9 / (Math.sqrt(sp2) + 0.001);
      vx[i] *= s;
      vy[i] *= s;
      vz[i] *= s;
    }
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
    pz[i] += vz[i] * dt;
    px[i] = THREE.MathUtils.clamp(px[i], -TANK.x, TANK.x);
    py[i] = THREE.MathUtils.clamp(py[i], TANK.yLow, TANK.yHigh);
    pz[i] = THREE.MathUtils.clamp(pz[i], -TANK.z, TANK.z);
  }
  panicMean = panicSum / FISH;

  for (let i = 0; i < FISH; i++) {
    dummy.position.set(px[i], py[i], pz[i]);
    look.set(px[i] + vx[i], py[i] + vy[i] + (Math.abs(vy[i]) > 0.97 ? 0.05 : 0), pz[i] + vz[i]);
    dummy.lookAt(look);
    const s = size[i];
    dummy.scale.set(0.3 * s, 0.42 * s, 1.35 * s);
    dummy.updateMatrix();
    school.setMatrixAt(i, dummy.matrix);
    tint.copy(calmColor).lerp(panicColor, Math.min(1, fear[i] * 2.4));
    school.setColorAt(i, tint);
  }
  school.instanceMatrix.needsUpdate = true;
  if (school.instanceColor) school.instanceColor.needsUpdate = true;

  panicOut.textContent = Math.round(panicMean * 100) + ' %';
  hunterOut.textContent = predActive ? 'on the pointer' : 'cruising';

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
