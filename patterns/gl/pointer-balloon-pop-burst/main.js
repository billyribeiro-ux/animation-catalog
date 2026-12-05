/**
 * Balloon pop burst.
 *
 * Balloons rise through the frame on sine sways; a click (handled on the stage, resolved to
 * the nearest balloon so a press near a cluster always lands) pops the closest one into a
 * ring flash plus a cloud of paper shreds. Shreds are one InstancedMesh whose instances
 * integrate gravity, air drag and a flutter force in wall-clock substeps, then shrink out.
 * Dead instances are written a zero-scale matrix so they never render.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BALLOON_COUNT = 11;
const SHRED_MAX = 420;
const SHREDS_PER_POP = 30;
const RISE_MIN = 0.5; // slowest rise speed, world units per second
const RISE_VAR = 0.55; // extra speed on top of the minimum
const SHRED_LIFE = 3.2; // seconds a shred stays in the air
const GRAVITY = 2.3;
const FLUTTER = 1.6; // sideways sway force on falling shreds
const RESPAWN_DELAY = 1.6; // seconds before a popped lane launches a fresh balloon
const PALETTE = ['#e0533d', '#f0a12f', '#2fa88c', '#4d6ee3', '#dd5c9b', '#8a63d2'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const countOut = document.querySelector('[data-count]');
const poppedOut = document.querySelector('[data-popped]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3ead9');
scene.fog = new THREE.Fog('#f3ead9', 11, 20);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 7.6);

scene.add(new THREE.HemisphereLight(0xfff3de, 0x9b8d75, 0.95));
const key = new THREE.DirectionalLight(0xffffff, 1.35);
key.position.set(3, 5, 4);
scene.add(key);

/* Backdrop: warm paper gradient with a baked sun bloom, far behind the balloons. */
{
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 256;
  const c = cv.getContext('2d');
  const grad = c.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f9f1e0');
  grad.addColorStop(0.55, '#f3e8d2');
  grad.addColorStop(1, '#e7d9bd');
  c.fillStyle = grad;
  c.fillRect(0, 0, 16, 256);
  const glow = c.createRadialGradient(12, 46, 2, 12, 46, 60);
  glow.addColorStop(0, 'rgba(255, 214, 150, 0.75)');
  glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(34, 20), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  backdrop.position.set(0, 0.5, -11);
  scene.add(backdrop);
}

const popRing = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.strokeStyle = '#ffffff';
  c.lineWidth = 9;
  c.beginPath();
  c.arc(64, 64, 50, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  c.lineWidth = 22;
  c.beginPath();
  c.arc(64, 64, 50, 0, Math.PI * 2);
  c.stroke();
  return new THREE.CanvasTexture(cv);
})();

/* Balloons: body + knot + string line, each with its own tinted material. */
const knotGeo = new THREE.ConeGeometry(0.07, 0.14, 10);
const bodyGeo = new THREE.SphereGeometry(0.5, 24, 18);
const balloons = [];
function makeBalloon(index) {
  const color = new THREE.Color(PALETTE[index % PALETTE.length]);
  const mat = new THREE.MeshPhongMaterial({ color, shininess: 65, specular: 0x555544 });
  const body = new THREE.Mesh(bodyGeo, mat);
  body.scale.set(1, 1.2, 1);
  const knot = new THREE.Mesh(knotGeo, mat);
  knot.rotation.x = Math.PI;
  knot.position.y = -0.62;
  const stringGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -0.68, 0),
    new THREE.Vector3(0.07, -1.05, 0),
    new THREE.Vector3(-0.05, -1.42, 0),
  ]);
  const string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0x6b6257, transparent: true, opacity: 0.65 }));
  const group = new THREE.Group();
  group.add(body, knot, string);
  scene.add(group);
  return {
    group, body, mat,
    baseX: 0, alive: true, respawn: 0,
    rise: 0, swayFreq: 0, swayAmp: 0, phase: 0,
  };
}
function launchBalloon(b, startY) {
  b.baseX = -4.6 + Math.random() * 9.2;
  if (Math.abs(b.baseX) < 1.1) b.baseX += b.baseX < 0 ? -1.6 : 1.6;
  b.rise = RISE_MIN + Math.random() * RISE_VAR;
  b.swayFreq = 0.6 + Math.random() * 0.7;
  b.swayAmp = 0.25 + Math.random() * 0.4;
  b.phase = Math.random() * Math.PI * 2;
  b.alive = true;
  b.group.visible = true;
  b.group.position.set(b.baseX, startY, (Math.random() - 0.5) * 1.6);
  b.mat.color.set(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
}
for (let i = 0; i < BALLOON_COUNT; i++) {
  const b = makeBalloon(i);
  balloons.push(b);
  launchBalloon(b, -4.6 + i * 1.05 + Math.random() * 0.6);
}

/* Shreds: one instanced mesh, round-robin slots, zero scale when dead. */
const shreds = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.1, 0.16),
  new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  SHRED_MAX
);
shreds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(shreds);
const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < SHRED_MAX; i++) {
  shreds.setMatrixAt(i, zeroMat);
  shreds.setColorAt(i, new THREE.Color(0xffffff));
}
const shred = {
  px: new Float32Array(SHRED_MAX), py: new Float32Array(SHRED_MAX), pz: new Float32Array(SHRED_MAX),
  vx: new Float32Array(SHRED_MAX), vy: new Float32Array(SHRED_MAX), vz: new Float32Array(SHRED_MAX),
  rx: new Float32Array(SHRED_MAX), ry: new Float32Array(SHRED_MAX), rz: new Float32Array(SHRED_MAX),
  wx: new Float32Array(SHRED_MAX), wy: new Float32Array(SHRED_MAX), wz: new Float32Array(SHRED_MAX),
  life: new Float32Array(SHRED_MAX), phase: new Float32Array(SHRED_MAX),
};
let shredCursor = 0;
const dummy = new THREE.Object3D();

/* Ring flashes and the little tracer that links a far click to the balloon it pops. */
const flashes = [];
for (let i = 0; i < 6; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: popRing, transparent: true, opacity: 0, depthWrite: false }));
  sprite.visible = false;
  scene.add(sprite);
  flashes.push({ sprite, t: 1, dur: 0.55 });
}
const tracers = [];
const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
for (let i = 0; i < 4; i++) {
  const mesh = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0x37312a, transparent: true, opacity: 0 }));
  mesh.visible = false;
  scene.add(mesh);
  tracers.push({ mesh, t: 1, dur: 0.35 });
}

let popped = 0;
const aloftCount = () => balloons.filter((b) => b.alive).length;

function spawnShreds(x, y, color) {
  for (let k = 0; k < SHREDS_PER_POP; k++) {
    const s = shredCursor;
    shredCursor = (shredCursor + 1) % SHRED_MAX;
    const ang = Math.random() * Math.PI * 2;
    const speed = 0.9 + Math.random() * 2.1;
    shred.px[s] = x + (Math.random() - 0.5) * 0.3;
    shred.py[s] = y + (Math.random() - 0.5) * 0.5;
    shred.pz[s] = (Math.random() - 0.5) * 0.3;
    shred.vx[s] = Math.cos(ang) * speed;
    shred.vy[s] = Math.sin(ang) * speed * 0.8 + 1.3;
    shred.vz[s] = (Math.random() - 0.5) * 0.6;
    shred.rx[s] = Math.random() * Math.PI * 2;
    shred.ry[s] = Math.random() * Math.PI * 2;
    shred.rz[s] = Math.random() * Math.PI * 2;
    shred.wx[s] = (Math.random() - 0.5) * 12;
    shred.wy[s] = (Math.random() - 0.5) * 12;
    shred.wz[s] = (Math.random() - 0.5) * 8;
    shred.life[s] = SHRED_LIFE * (0.75 + Math.random() * 0.5);
    shred.phase[s] = Math.random() * Math.PI * 2;
    const tint = color.clone().offsetHSL((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.4) * 0.24);
    shreds.setColorAt(s, tint);
  }
  if (shreds.instanceColor) shreds.instanceColor.needsUpdate = true;
}

function flash(x, y, color, scale) {
  const f = flashes.find((it) => it.t >= it.dur) || flashes[0];
  f.t = 0;
  f.sprite.visible = true;
  f.sprite.position.set(x, y, 0.2);
  f.sprite.scale.setScalar(scale);
  f.sprite.material.color.copy(color);
  f.sprite.material.opacity = 0.95;
}
function tracer(from, to) {
  const item = tracers.find((it) => it.t >= it.dur) || tracers[0];
  item.t = 0;
  const a = new THREE.Vector3(from.x, from.y, 0.15);
  const b = new THREE.Vector3(to.x, to.y, 0);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  item.mesh.visible = true;
  item.mesh.position.copy(mid);
  item.mesh.scale.set(1, a.distanceTo(b), 1);
  item.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  item.mesh.material.opacity = 0.5;
}

function pop(balloon) {
  if (!balloon.alive) return;
  balloon.alive = false;
  balloon.group.visible = false;
  balloon.respawn = RESPAWN_DELAY;
  const p = balloon.group.position;
  spawnShreds(p.x, p.y + 0.1, balloon.mat.color);
  flash(p.x, p.y, balloon.mat.color, 1.5);
  popped += 1;
  poppedOut.textContent = String(popped);
  countOut.textContent = String(aloftCount());
}

/* Click anywhere on the stage: resolve to the nearest balloon so the burst always lands. */
const raycaster = new THREE.Raycaster();
const clickPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hit = new THREE.Vector3();
window.addEventListener('pointerdown', (event) => {
  const ndc = new THREE.Vector2(
    (event.clientX / window.innerWidth) * 2 - 1,
    -(event.clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(clickPlane, hit)) return;
  let best = null;
  let bestDist = Infinity;
  for (const b of balloons) {
    if (!b.alive) continue;
    const d = (b.group.position.x - hit.x) ** 2 + (b.group.position.y - hit.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  if (!best) return;
  flash(hit.x, hit.y, new THREE.Color(0x37312a), 0.6);
  if (bestDist > 1.2) tracer(hit, best.group.position);
  pop(best);
});

let last = performance.now();
let simT = 0;
renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.08, (nowMs - last) / 1000);
  last = nowMs;
  simT += dt;

  for (const b of balloons) {
    if (!b.alive) {
      b.respawn -= dt;
      if (b.respawn <= 0) launchBalloon(b, -4.8 - Math.random());
      continue;
    }
    b.group.position.y += b.rise * dt;
    b.group.position.x = b.baseX + Math.sin(simT * b.swayFreq + b.phase) * b.swayAmp;
    b.group.rotation.z = Math.sin(simT * b.swayFreq + b.phase) * 0.09;
    if (b.group.position.y > 6.4) launchBalloon(b, -4.8 - Math.random());
  }

  /* Shreds integrate in wall-clock substeps so slow renderers still see real motion. */
  const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.033)));
  const h = dt / steps;
  for (let step = 0; step < steps; step++) {
    for (let s = 0; s < SHRED_MAX; s++) {
      if (shred.life[s] <= 0) continue;
      shred.vy[s] -= GRAVITY * h;
      const drag = Math.exp(-0.55 * h);
      shred.vx[s] *= drag;
      shred.vy[s] *= Math.exp(-0.18 * h);
      shred.vz[s] *= drag;
      shred.vx[s] += Math.sin(simT * 7 + shred.phase[s]) * FLUTTER * h;
      shred.px[s] += shred.vx[s] * h;
      shred.py[s] += shred.vy[s] * h;
      shred.pz[s] += shred.vz[s] * h;
      if (shred.py[s] < -4.2) {
        shred.py[s] = -4.2;
        shred.vy[s] = 0;
        shred.vx[s] *= 0.9;
      }
      shred.rx[s] += shred.wx[s] * h;
      shred.ry[s] += shred.wy[s] * h;
      shred.rz[s] += shred.wz[s] * h;
      shred.wx[s] *= 1 - 0.5 * h;
      shred.wz[s] *= 1 - 0.5 * h;
      shred.life[s] -= h;
    }
  }
  for (let s = 0; s < SHRED_MAX; s++) {
    if (shred.life[s] <= 0) {
      shreds.setMatrixAt(s, zeroMat);
      continue;
    }
    dummy.position.set(shred.px[s], shred.py[s], shred.pz[s]);
    dummy.rotation.set(shred.rx[s], shred.ry[s], shred.rz[s]);
    const shrink = Math.min(1, shred.life[s] / 0.7);
    dummy.scale.setScalar(shrink);
    dummy.updateMatrix();
    shreds.setMatrixAt(s, dummy.matrix);
  }
  shreds.instanceMatrix.needsUpdate = true;

  for (const f of flashes) {
    if (f.t >= f.dur) {
      f.sprite.visible = false;
      continue;
    }
    f.t += dt;
    const q = Math.min(1, f.t / f.dur);
    f.sprite.scale.setScalar(f.sprite.scale.x + dt * 3.4);
    f.sprite.material.opacity = 0.95 * (1 - q);
  }
  for (const item of tracers) {
    if (item.t >= item.dur) {
      item.mesh.visible = false;
      continue;
    }
    item.t += dt;
    item.mesh.material.opacity = 0.5 * (1 - item.t / item.dur);
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
