/**
 * Marble tilt maze.
 *
 * The pointer position tilts a virtual plane; the marble accelerates downhill on that plane,
 * collides with wall boxes (circle vs AABB with restitution), and drops through any hole it
 * reaches before respawning at the start pad with a drop-in. Everything is simulated in 2D on
 * the floor plane and rendered in 3D; integration runs in wall-clock substeps so the roll
 * still reads on a slow software renderer.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 8.2; // acceleration at full tilt, world units per second squared
const TILT_REACH = 2.6; // pointer distance from floor centre at which tilt saturates
const ROLL_DAMP = 0.5; // per-second rolling friction
const RESTITUTION = 0.45; // wall bounce
const FLOOR_W = 10;
const FLOOR_D = 7.4;
const WALL_H = 0.34;
const WALL_T = 0.16;
const MARBLE_R = 0.23;
const HOLE_R = 0.34;
const START = [-4.1, 3.0];
const HOLES = [
  [0.0, -0.9],
  [-2.9, 1.3],
  [4.1, 3.0],
];
const WALLS = [
  [-5, -3.7, 5, -3.7], [-5, 3.7, 5, 3.7], [-5, -3.7, -5, 3.7], [5, -3.7, 5, 3.7],
  [-5, -1.9, -1.4, -1.9], [0.4, -1.9, 2.6, -1.9],
  [-1.4, -1.9, -1.4, -0.5], [2.6, -1.9, 2.6, -0.7],
  [-2.2, 0.1, 0.8, 0.1], [2.4, 0.1, 5, 0.1],
  [0.8, 0.1, 0.8, 1.5],
  [-5, 2.4, -3.0, 2.4], [-1.2, 2.4, 1.6, 2.4], [2.6, 2.4, 3.4, 2.4],
  [3.4, 2.4, 3.4, 3.7], [-1.2, 2.4, -1.2, 3.3],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tiltOut = document.querySelector('[data-tilt]');
const dropsOut = document.querySelector('[data-drops]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#14161a');
scene.fog = new THREE.Fog('#14161a', 12, 22);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 6.3, 5.5);
camera.lookAt(0, 0, -0.15);

scene.add(new THREE.HemisphereLight(0xf6ead2, 0x231a12, 0.85));
const key = new THREE.DirectionalLight(0xffe9c4, 1.5);
key.position.set(4, 7, 3);
scene.add(key);

/* Floor: slate board with a hairline grid, baked once to a canvas. */
function buildFloorTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 768;
  const c = cv.getContext('2d');
  c.fillStyle = '#2a3036';
  c.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    c.fillRect(Math.random() * 1024, Math.random() * 768, 2, 2);
  }
  c.strokeStyle = 'rgba(255,255,255,0.05)';
  c.lineWidth = 1;
  for (let x = 64; x < 1024; x += 64) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, 768);
    c.stroke();
  }
  for (let y = 64; y < 768; y += 64) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(1024, y);
    c.stroke();
  }
  c.strokeStyle = '#1d2227';
  c.lineWidth = 14;
  c.strokeRect(7, 7, 1010, 754);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const floor = new THREE.Mesh(
  new THREE.BoxGeometry(FLOOR_W, 0.3, FLOOR_D),
  new THREE.MeshStandardMaterial({ map: buildFloorTexture(), roughness: 0.92, metalness: 0.05 })
);
floor.position.y = -0.15;
scene.add(floor);

/* Walls as one instanced box mesh. */
const wallMat = new THREE.MeshStandardMaterial({ color: 0xddd2bc, roughness: 0.75, metalness: 0.04 });
const wallsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, WALLS.length);
{
  const dummy = new THREE.Object3D();
  WALLS.forEach(([x1, z1, x2, z2], i) => {
    const horizontal = Math.abs(z2 - z1) < Math.abs(x2 - x1);
    const len = horizontal ? x2 - x1 : z2 - z1;
    dummy.position.set((x1 + x2) / 2, WALL_H / 2, (z1 + z2) / 2);
    dummy.scale.set(horizontal ? len + WALL_T : WALL_T, WALL_H, horizontal ? WALL_T : len + WALL_T);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    wallsMesh.setMatrixAt(i, dummy.matrix);
  });
}
wallsMesh.instanceMatrix.needsUpdate = true;
scene.add(wallsMesh);

/* Holes: dark discs with a rim ring, plus a start pad marker. */
const holeDiscs = HOLES.map(([hx, hz]) => {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(HOLE_R, 32), new THREE.MeshBasicMaterial({ color: 0x0b0d10 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(hx, 0.006, hz);
  const rim = new THREE.Mesh(new THREE.RingGeometry(HOLE_R, HOLE_R + 0.07, 32), new THREE.MeshBasicMaterial({ color: 0x4a515a }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(hx, 0.005, hz);
  scene.add(disc, rim);
  return disc;
});
{
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 40), new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, opacity: 0.8 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(START[0], 0.005, START[1]);
  scene.add(pad);
}

/* Brass marble + a soft contact shadow that follows it. */
const marble = new THREE.Mesh(
  new THREE.SphereGeometry(MARBLE_R, 32, 24),
  new THREE.MeshPhongMaterial({ color: 0xc9973f, specular: 0xfff3d8, shininess: 95 })
);
scene.add(marble);
const shadowTex = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const shadow = new THREE.Sprite(new THREE.SpriteMaterial({ map: shadowTex, transparent: true, opacity: 0.32, depthWrite: false }));
shadow.scale.set(0.85, 0.85, 1);
scene.add(shadow);

/* Marble state. */
let mx = START[0];
let mz = START[1];
let my = MARBLE_R;
let vx = 0;
let vz = 0;
let vy = 0;
let mode = 'spawn'; // spawn (drop-in) | roll | drop (falling through a hole)
let bounces = 0;
let drops = 0;

/* Pointer tilt. */
const pointerNdc = new THREE.Vector2(0, 0);
let pointerActive = false;
let tiltX = 0; // smoothed signed tilt, -1..1
let tiltZ = 0;
const raycaster = new THREE.Raycaster();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const floorHit = new THREE.Vector3();

window.addEventListener('pointermove', (event) => {
  pointerNdc.set(
    (event.clientX / window.innerWidth) * 2 - 1,
    -(event.clientY / window.innerHeight) * 2 + 1
  );
  pointerActive = true;
});
window.addEventListener('pointerleave', () => {
  pointerActive = false;
});

function collideWalls() {
  for (const [x1, z1, x2, z2] of WALLS) {
    const horizontal = Math.abs(z2 - z1) < Math.abs(x2 - x1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const hx = (horizontal ? Math.abs(x2 - x1) : WALL_T) / 2;
    const hz = (horizontal ? WALL_T : Math.abs(z2 - z1)) / 2;
    const nearestX = Math.max(cx - hx, Math.min(mx, cx + hx));
    const nearestZ = Math.max(cz - hz, Math.min(mz, cz + hz));
    const dx = mx - nearestX;
    const dz = mz - nearestZ;
    const d2 = dx * dx + dz * dz;
    if (d2 >= MARBLE_R * MARBLE_R) continue;
    let nx, nz, pen;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      nx = dx / d;
      nz = dz / d;
      pen = MARBLE_R - d;
    } else {
      nx = horizontal ? 0 : Math.sign(mx - cx) || 1;
      nz = horizontal ? Math.sign(mz - cz) || 1 : 0;
      pen = MARBLE_R;
    }
    mx += nx * pen;
    mz += nz * pen;
    const into = vx * nx + vz * nz;
    if (into < 0) {
      vx -= (1 + RESTITUTION) * into * nx;
      vz -= (1 + RESTITUTION) * into * nz;
    }
  }
}

let last = performance.now();
let hudTick = 0;
renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.08, (nowMs - last) / 1000);
  last = nowMs;

  /* Tilt target from the pointer, raycast onto the floor plane. */
  let targetX = 0;
  let targetZ = 0;
  if (pointerActive) {
    raycaster.setFromCamera(pointerNdc, camera);
    if (raycaster.ray.intersectPlane(floorPlane, floorHit)) {
      targetX = Math.max(-1, Math.min(1, (floorHit.x - mx) / TILT_REACH + (floorHit.x - mx) * 0.18));
      targetZ = Math.max(-1, Math.min(1, (floorHit.z - mz) / TILT_REACH + (floorHit.z - mz) * 0.18));
      const len = Math.hypot(targetX, targetZ);
      if (len > 1) {
        targetX /= len;
        targetZ /= len;
      }
    }
  }
  const ease = Math.min(1, dt * 5.5);
  tiltX += (targetX - tiltX) * ease;
  tiltZ += (targetZ - tiltZ) * ease;

  /* Physics in substeps. */
  if (mode === 'roll') {
    const steps = Math.min(10, Math.max(1, Math.ceil(dt / 0.02)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      vx += tiltX * MAX_TILT * h;
      vz += tiltZ * MAX_TILT * h;
      const damp = Math.exp(-ROLL_DAMP * h);
      vx *= damp;
      vz *= damp;
      mx += vx * h;
      mz += vz * h;
      collideWalls();
      for (const [hx2, hz2] of HOLES) {
        const ddx = mx - hx2;
        const ddz = mz - hz2;
        if (ddx * ddx + ddz * ddz < (HOLE_R * 0.72) ** 2) {
          mode = 'drop';
          vy = 0;
          break;
        }
      }
      if (mode !== 'roll') break;
    }
  } else if (mode === 'spawn') {
    vy -= 16 * dt;
    my += vy * dt;
    if (my <= MARBLE_R) {
      my = MARBLE_R;
      vy = -vy * 0.35;
      bounces += 1;
      if (bounces >= 2) {
        mode = 'roll';
        vy = 0;
        bounces = 0;
      }
    }
  } else if (mode === 'drop') {
    vy -= 26 * dt;
    my += vy * dt;
    if (my < -1.9) {
      drops += 1;
      dropsOut.textContent = String(drops);
      mx = START[0];
      mz = START[1];
      vx = 0;
      vz = 0;
      vy = 0;
      my = 1.3;
      mode = 'spawn';
    }
  }

  /* Roll the sphere visually: spin about the axis perpendicular to travel. */
  const speed = Math.hypot(vx, vz);
  if (speed > 0.01) {
    const axis = new THREE.Vector3(vz / speed, 0, -vx / speed);
    marble.rotateOnWorldAxis(axis, (speed * dt) / MARBLE_R);
  }
  marble.position.set(mx, my, mz);
  shadow.position.set(mx, 0.012, mz);
  shadow.material.opacity = 0.32 * Math.max(0, Math.min(1, 1 - (my - MARBLE_R) / 0.9));

  holeDiscs.forEach((disc) => {
    const d = Math.hypot(mx - disc.position.x, mz - disc.position.z);
    disc.material.color.setScalar(mode === 'drop' && d < HOLE_R ? 0.05 : 0.043);
    disc.material.color.setRGB(0.043, 0.05, 0.062);
  });

  hudTick += dt;
  if (hudTick > 0.12) {
    hudTick = 0;
    const t = Math.hypot(tiltX, tiltZ);
    tiltOut.textContent = (t >= 0 ? '+' : '') + t.toFixed(2);
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
