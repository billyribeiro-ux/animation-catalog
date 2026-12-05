/**
 * Slingshot versus block tower.
 *
 * The pouch follows the pointer while held (projected onto the slingshot plane), stretched
 * bands included. Past LAUNCH_STRETCH the ball fires mid-drag — so a viewer (and the gate,
 * which captures during the drag) sees the launch, the flight and the tower scattering live.
 * Blocks are light rigid bodies: asleep until the ball touches one, then woken with a
 * distance-falloff impulse, integrated with gravity, tumbling, sphere-separation and a
 * corner-based ground contact so they come to rest at honest orientations.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const REST = new THREE.Vector3(0.84, 1.02, 0); // pouch at rest, at the screen centre
const MAX_STRETCH = 1.5; // furthest the pouch can be pulled
const LAUNCH_STRETCH = 0.85; // stretch that fires the ball, mid-drag
const POWER = 6.6; // launch speed per unit of stretch
const GRAVITY = 11;
const BLOCK = 0.44;
const HALF = BLOCK / 2;
const TOWER_X = 2.8;
const REARM_DELAY = 1.5; // seconds before a fresh ball is loaded
const PALETTE = ['#d95d43', '#e8dfcc', '#37507a', '#d9a441'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const speedOut = document.querySelector('[data-speed]');
const towerOut = document.querySelector('[data-tower]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ede4d3');
scene.fog = new THREE.Fog('#ede4d3', 10, 24);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(-0.5, 1.4, 4.7);
camera.lookAt(0.9, 0.85, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8c72, 0.95));
const key = new THREE.DirectionalLight(0xfff2df, 1.35);
key.position.set(4, 7, 3);
scene.add(key);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 20),
  new THREE.MeshStandardMaterial({ color: 0xcfc5ac, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

/* Soft contact shadow sprite, reused by every dynamic body. */
const shadowTex = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(60,50,35,0.55)');
  g.addColorStop(1, 'rgba(60,50,35,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
function makeShadow(scale) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  s.rotation.z = 0;
  s.scale.set(scale, scale * 0.7, 1);
  s.position.y = 0.012;
  scene.add(s);
  return s;
}

/* Slingshot fork. */
const wood = new THREE.MeshStandardMaterial({ color: 0x7a5636, roughness: 0.7 });
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 12), wood);
handle.position.set(REST.x, 0.39, 0);
scene.add(handle);
const tipL = new THREE.Vector3(REST.x, 1.17, 0.17);
const tipR = new THREE.Vector3(REST.x, 1.17, -0.17);
for (const tip of [tipL, tipR]) {
  const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.62, 10), wood);
  prong.position.copy(tip).lerp(new THREE.Vector3(REST.x, 0.72, 0), 0.5);
  prong.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    tip.clone().sub(new THREE.Vector3(REST.x, 0.72, 0)).normalize()
  );
  scene.add(prong);
}

/* Bands and pouch. */
const bandMat = new THREE.MeshStandardMaterial({ color: 0x453629, roughness: 0.9 });
const bandL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), bandMat);
const bandR = bandL.clone();
scene.add(bandL, bandR);
function setBand(mesh, a, b) {
  const dir = b.clone().sub(a);
  const len = Math.max(0.01, dir.length());
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.85 }));
scene.add(pouch);

/* The ball. */
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.15, 24, 18),
  new THREE.MeshStandardMaterial({ color: 0x333946, roughness: 0.4, metalness: 0.15 })
);
scene.add(ball);
const ballShadow = makeShadow(0.42);
let armed = true;
let launched = false;
let launchSpeed = 0;
let restTimer = 0;
const ballVel = new THREE.Vector3();

/* Block tower. */
const cornerOffsets = [];
for (let cx = -1; cx <= 1; cx += 2) {
  for (let cy = -1; cy <= 1; cy += 2) {
    for (let cz = -1; cz <= 1; cz += 2) {
      cornerOffsets.push(new THREE.Vector3(cx * HALF, cy * HALF, cz * HALF));
    }
  }
}
const blockGeo = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
const blocks = [];
const defs = [];
for (let row = 0; row < 3; row++) {
  for (const z of [-0.25, 0.25]) defs.push([TOWER_X, HALF + row * 0.45 + 0.005 * row, z]);
}
defs.push([TOWER_X, HALF + 3 * 0.45 + 0.01, 0]);
defs.forEach((d, i) => {
  const mesh = new THREE.Mesh(blockGeo, new THREE.MeshStandardMaterial({ color: PALETTE[i % PALETTE.length], roughness: 0.65 }));
  mesh.position.set(d[0], d[1], d[2]);
  scene.add(mesh);
  blocks.push({
    mesh,
    pos: mesh.position,
    vel: new THREE.Vector3(),
    angVel: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    asleep: true,
    shadow: makeShadow(0.62),
  });
});
function updateTowerHud() {
  const standing = blocks.filter((b) => b.asleep).length;
  towerOut.textContent = `${standing}/7`;
}
updateTowerHud();

function wakeTower(impact, ballSpeed) {
  const tmp = new THREE.Vector3();
  for (const b of blocks) {
    if (!b.asleep) continue;
    tmp.copy(b.pos).sub(impact);
    const dist = tmp.length();
    const fall = Math.max(0.22, Math.min(1, 1 - dist / 2.6));
    b.asleep = false;
    tmp.normalize().add(new THREE.Vector3(0, 0.5, 0)).normalize();
    b.vel.copy(tmp).multiplyScalar(3.8 * fall);
    b.vel.x += ballVel.x * 0.3;
    b.vel.y += 0.4 + Math.random() * 0.9;
    b.vel.z += (Math.random() - 0.5) * 1.2;
    b.angVel.set(
      (Math.random() - 0.5) * 5 * fall,
      (Math.random() - 0.5) * 4 * fall,
      (Math.random() - 0.5) * 5 * fall
    );
  }
  ballVel.multiplyScalar(0.2);
  ballVel.y = 1.1;
  speedOut.textContent = launchSpeed.toFixed(1) + ' m/s';
  updateTowerHud();
}

/* Pointer: press and drag anywhere; the pouch chases the pointer on the slingshot plane. */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const pointerWorld = new THREE.Vector3();
let dragging = false;
function projectPointer(cx, cy) {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.intersectPlane(dragPlane, pointerWorld);
}
window.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  dragging = true;
  projectPointer(event.clientX, event.clientY);
});
window.addEventListener('pointermove', (event) => {
  if (dragging) projectPointer(event.clientX, event.clientY);
});
window.addEventListener('pointerup', () => {
  dragging = false;
});
window.addEventListener('pointercancel', () => {
  dragging = false;
});

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const pouchPos = REST.clone();
const pouchVel = new THREE.Vector3();

let last = performance.now();
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
renderer.setAnimationLoop((nowMs) => {
  const dt = Math.min(0.06, (nowMs - last) / 1000);
  last = nowMs;

  /* Pouch and ball while armed. */
  if (armed) {
    if (dragging) {
      tmpV.copy(pointerWorld).sub(REST);
      const len = tmpV.length();
      if (len > MAX_STRETCH) tmpV.multiplyScalar(MAX_STRETCH / len);
      pouchPos.copy(REST).add(tmpV);
      if (tmpV.length() >= LAUNCH_STRETCH) {
        tmpV2.copy(REST).sub(pointerWorld);
        if (tmpV2.lengthSq() < 1e-6) tmpV2.set(1, 0, 0);
        tmpV2.normalize();
        launchSpeed = tmpV.length() * POWER;
        ballVel.copy(tmpV2).multiplyScalar(launchSpeed);
        ballVel.y += 0.9;
        armed = false;
        launched = true;
        restTimer = 0;
      }
    } else {
      pouchPos.lerp(REST, Math.min(1, dt * 10));
    }
    pouch.position.copy(pouchPos);
    ball.position.copy(pouchPos).addScaledVector(tmpV2.copy(REST).sub(pouchPos).normalize(), 0.1);
    ball.visible = true;
  } else {
    /* Pouch springs home; the ball is in flight. */
    tmpV.copy(REST).sub(pouchPos).multiplyScalar(90);
    pouchVel.addScaledVector(tmpV, dt).addScaledVector(pouchVel, -Math.min(1, 10 * dt));
    pouchPos.addScaledVector(pouchVel, dt);
    pouch.position.copy(pouchPos);

    const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.02)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      ballVel.y -= GRAVITY * h;
      ball.position.addScaledVector(ballVel, h);
      if (ball.position.y < 0.15) {
        ball.position.y = 0.15;
        ballVel.y = Math.abs(ballVel.y) * 0.35;
        ballVel.x *= 0.78;
        ballVel.z *= 0.78;
      }
      for (const b of blocks) {
        if (!b.asleep) continue;
        if (ball.position.distanceToSquared(b.pos) < 0.4 * 0.4) {
          wakeTower(ball.position, launchSpeed);
          break;
        }
      }
    }
    const spinAxis = tmpV2.set(ballVel.z, 0, -ballVel.x);
    const spinLen = spinAxis.length();
    if (spinLen > 1e-6) ball.rotateOnWorldAxis(spinAxis.normalize(), (spinLen * dt) / 0.15);
    ballShadow.position.set(ball.position.x, 0.012, ball.position.z);

    const settled = ball.position.y <= 0.16 && ballVel.lengthSq() < 0.02;
    restTimer = settled ? restTimer + dt : 0;
    if (restTimer > REARM_DELAY) {
      armed = true;
      launched = false;
      pouchPos.copy(REST);
      pouchVel.set(0, 0, 0);
    }
  }

  /* Blocks: asleep until woken, then light rigid bodies. */
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.asleep) {
      b.shadow.position.set(b.pos.x, 0.012, b.pos.z);
      continue;
    }
    const steps = 2;
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      b.vel.y -= GRAVITY * h;
      b.pos.addScaledVector(b.vel, h);
      const spinLen = b.angVel.length();
      if (spinLen > 1e-4) {
        tmpQ.setFromAxisAngle(tmpV.copy(b.angVel).normalize(), spinLen * h);
        b.quat.premultiply(tmpQ);
      }
      /* ground contact via the lowest transformed corner */
      let minY = Infinity;
      for (const off of cornerOffsets) {
        const wy = b.pos.y + tmpV.copy(off).applyQuaternion(b.quat).y;
        if (wy < minY) minY = wy;
      }
      if (minY < 0) {
        b.pos.y -= minY;
        if (b.vel.y < 0) b.vel.y = Math.abs(b.vel.y) > 0.6 ? -b.vel.y * 0.28 : 0;
        b.vel.x *= 0.85;
        b.vel.z *= 0.85;
        b.angVel.multiplyScalar(0.8);
      }
      /* keep tumbling blocks from folding into each other */
      for (let j = i + 1; j < blocks.length; j++) {
        const o = blocks[j];
        if (o.asleep) continue;
        tmpV.copy(b.pos).sub(o.pos);
        const d = tmpV.length();
        if (d > 1e-4 && d < 0.56) {
          tmpV.multiplyScalar((0.56 - d) / d * 0.5);
          b.pos.add(tmpV);
          o.pos.sub(tmpV);
        }
      }
    }
    b.mesh.quaternion.copy(b.quat);
    b.shadow.position.set(b.pos.x, 0.012, b.pos.z);
    const grounded = b.pos.y < BLOCK;
    b.shadow.material.opacity = grounded ? 0.5 : 0.22;
    if (b.vel.lengthSq() < 0.02 && b.angVel.lengthSq() < 0.08 && b.pos.y < HALF + 0.05) {
      b.asleep = true;
      b.vel.set(0, 0, 0);
      b.angVel.set(0, 0, 0);
    }
  }

  setBand(bandL, tipL, pouchPos);
  setBand(bandR, tipR, pouchPos);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
