/**
 * Wrecking ball versus brick wall. The ball swings off a crane jib as a pendulum; the moment
 * it reaches the wall face, bricks inside the impact radius switch from a static InstancedMesh
 * to free bodies with a velocity off the ball, gravity, tumbling spin, ground bounces and
 * friction, while a burst of dust sprites expands from the hit and the camera kicks. Clicking
 again re-racks the wall and releases the ball in one move.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWING_OMEGA = 2.6; // rad/s of the powered swing (sets time-to-impact)
const THETA0 = 1.396; // release angle from vertical, radians (~80 degrees)
const CABLE_L = 3.6; // cable length
const BALL_R = 0.55;
const GRAVITY = 9.6;
const DAMAGE_R = 1.62; // radius within which bricks break loose
const REST_GROUND = 0.22; // vertical speed kept on a ground bounce
const BRICK_COLS = 13; // bricks across the wall
const BRICK_ROWS = 14; // courses of the wall
const DUST_COUNT = 420; // dust sprites per burst
// ---------------------------------------------------------------------------------------------

const PIVOT = new THREE.Vector3(3.4, 5.2, 0);
const WALL_FRONT = 0.13; // front face of the wall (bricks centred on x = 0)
const CONTACT_X = WALL_FRONT + BALL_R;
const THETA_C = Math.asin((CONTACT_X - PIVOT.x) / CABLE_L); // contact angle, negative
const H_STEP = 1 / 120;

const stage = document.querySelector('.stage');
const releaseBtn = document.querySelector('.release-btn');
const integrityEl = document.querySelector('[data-integrity]');
const bricksEl = document.querySelector('[data-bricks]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#191b20');
scene.fog = new THREE.FogExp2(0x191b20, 0.02);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
const CAM_BASE = new THREE.Vector3(-3.2, 3.2, 9.8);
const CAM_LOOK = new THREE.Vector3(1.5, 2.5, 0);
camera.position.copy(CAM_BASE);
camera.lookAt(CAM_LOOK);

scene.add(new THREE.HemisphereLight(0x6a7890, 0x2a2620, 0.6));
const key = new THREE.DirectionalLight(0xbcd0e8, 1.6);
key.position.set(-5, 9, 6);
scene.add(key);
const hazard = new THREE.PointLight(0xffa04a, 4, 5, 2);
hazard.position.set(5.6, 5.8, 0.5);
scene.add(hazard);
const flash = new THREE.PointLight(0xffb46a, 0, 10, 2);
flash.position.set(0.9, 2.6, 0.6);
scene.add(flash);

// --- Environment ------------------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const silhouette = new THREE.Mesh(
  new THREE.BoxGeometry(9, 6.5, 4),
  new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 1 })
);
silhouette.position.set(-13, 3.2, -7);
scene.add(silhouette);
for (const z of [-2.6, 2.6]) {
  const barrier = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.55, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x6a6f76, roughness: 0.8 })
  );
  barrier.position.set(-4.2, 0.28, z);
  barrier.rotation.y = z > 0 ? 0.3 : -0.3;
  scene.add(barrier);
}

// Crane: mast, jib, counterweight, hazard lamp.
const steel = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.5 });
const mast = new THREE.Mesh(new THREE.BoxGeometry(0.52, 5.7, 0.52), steel);
mast.position.set(5.6, 2.85, 0);
scene.add(mast);
const jib = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.34, 0.4), steel);
jib.position.set(4.35, 5.42, 0);
scene.add(jib);
const counterJib = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 0.4), steel);
counterJib.position.set(6.5, 5.42, 0);
scene.add(counterJib);
const counterweight = new THREE.Mesh(
  new THREE.BoxGeometry(0.7, 0.6, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.7 })
);
counterweight.position.set(6.9, 5.0, 0);
scene.add(counterweight);
const lampGlass = new THREE.Mesh(
  new THREE.SphereGeometry(0.09, 10, 8),
  new THREE.MeshStandardMaterial({ color: 0xffa04a, emissive: 0xffa04a, emissiveIntensity: 2 })
);
lampGlass.position.set(5.6, 5.78, 0.35);
scene.add(lampGlass);

// Cable and ball.
const cable = new THREE.Mesh(
  new THREE.CylinderGeometry(0.02, 0.02, 1, 6),
  new THREE.MeshBasicMaterial({ color: 0x101114 })
);
cable.geometry.translate(0, -0.5, 0); // hang the cable from its top vertex
scene.add(cable);
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_R, 26, 18),
  new THREE.MeshStandardMaterial({ color: 0x565b63, roughness: 0.42, metalness: 0.45 })
);
scene.add(ball);

const cableDir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// --- Wall of bricks ---------------------------------------------------------------------------
const BRICK = { x: 0.24, y: 0.24, z: 0.46 };
const brickCount = BRICK_COLS * BRICK_ROWS;
const brickGeo = new THREE.BoxGeometry(BRICK.x, BRICK.y, BRICK.z);
const brickMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
const bricks = new THREE.InstancedMesh(brickGeo, brickMat, brickCount);
scene.add(bricks);
const brickState = [];
{
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let i = 0;
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      const z = -((BRICK_COLS * BRICK.z) / 2) + (c + (row % 2) * 0.5) * BRICK.z;
      const y = BRICK.y / 2 + row * BRICK.y;
      const base = new THREE.Vector3(0, y, z);
      brickState.push({
        base,
        pos: base.clone(),
        quat: new THREE.Quaternion(),
        vel: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        dynamic: false,
        asleep: true,
      });
      dummy.position.copy(base);
      dummy.quaternion.identity();
      dummy.updateMatrix();
      bricks.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.03 + rnd() * 0.015, 0.52, 0.32 + rnd() * 0.1);
      bricks.setColorAt(i, col);
      i++;
    }
  }
  bricks.instanceMatrix.needsUpdate = true;
  if (bricks.instanceColor) bricks.instanceColor.needsUpdate = true;
}
bricksEl.textContent = String(brickCount);

const brickDummy = new THREE.Object3D();

function writeBrick(i) {
  const s = brickState[i];
  brickDummy.position.copy(s.pos);
  brickDummy.quaternion.copy(s.quat);
  brickDummy.updateMatrix();
  bricks.setMatrixAt(i, brickDummy.matrix);
}

// --- Dust -------------------------------------------------------------------------------------
const dustGeo = new THREE.BufferGeometry();
const dPos = new Float32Array(DUST_COUNT * 3);
const dSize = new Float32Array(DUST_COUNT);
const dAlpha = new Float32Array(DUST_COUNT);
const dVel = new Float32Array(DUST_COUNT * 3);
const dLife = new Float32Array(DUST_COUNT);
const dMaxLife = new Float32Array(DUST_COUNT);
const dSize0 = new Float32Array(DUST_COUNT);
dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage));
dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1).setUsage(THREE.DynamicDrawUsage));
dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1).setUsage(THREE.DynamicDrawUsage));
const dustMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aAlpha;
    varying float vA;
    void main() {
      vA = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.1, d) * vA;
      gl_FragColor = vec4(0.72, 0.66, 0.57, a);
    }
  `,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);

function burstDust(center) {
  for (let i = 0; i < DUST_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.25 + Math.random() * 0.5;
    dPos[i * 3] = center.x + (Math.random() - 0.5) * 0.7;
    dPos[i * 3 + 1] = center.y + (Math.random() - 0.5) * 0.7;
    dPos[i * 3 + 2] = center.z + Math.sin(a) * r;
    dVel[i * 3] = Math.cos(a) * (0.5 + Math.random() * 1.7);
    dVel[i * 3 + 1] = 0.25 + Math.random() * 0.6;
    dVel[i * 3 + 2] = Math.sin(a) * (0.5 + Math.random() * 1.7);
    dLife[i] = 1.5 + Math.random() * 1.2;
    dMaxLife[i] = dLife[i];
    dSize0[i] = 0.45 + Math.random() * 0.5;
    dSize[i] = dSize0[i];
    dAlpha[i] = 0;
  }
}

function updateDust(dt) {
  let any = false;
  for (let i = 0; i < DUST_COUNT; i++) {
    if (dLife[i] <= 0) {
      dAlpha[i] = 0;
      continue;
    }
    any = true;
    dLife[i] -= dt;
    const age = 1 - Math.max(0, dLife[i]) / dMaxLife[i];
    const drag = Math.exp(-0.9 * dt);
    dVel[i * 3] *= drag;
    dVel[i * 3 + 1] *= drag;
    dVel[i * 3 + 2] *= drag;
    dPos[i * 3] += dVel[i * 3] * dt;
    dPos[i * 3 + 1] += dVel[i * 3 + 1] * dt;
    dPos[i * 3 + 2] += dVel[i * 3 + 2] * dt;
    dAlpha[i] = (1 - age) * 0.42;
    dSize[i] = dSize0[i] * (1 + age * 2.2);
  }
  if (any) {
    dustGeo.attributes.position.needsUpdate = true;
    dustGeo.attributes.aSize.needsUpdate = true;
    dustGeo.attributes.aAlpha.needsUpdate = true;
  }
}

// --- Ball and pendulum ------------------------------------------------------------------------
let state = 'held'; // held | swinging | aftermath
let releaseT = 0;
let theta = THETA0;
let omegaAfter = 0;
let shake = 0;
const ballPos = new THREE.Vector3();

function placeBall(angle) {
  ballPos.set(PIVOT.x + Math.sin(angle) * CABLE_L, PIVOT.y - Math.cos(angle) * CABLE_L, 0);
  ball.position.copy(ballPos);
  cable.position.set(PIVOT.x, PIVOT.y + 0.28, 0);
  cableDir.copy(ballPos).sub(cable.position);
  const len = cableDir.length();
  cable.scale.set(1, len, 1);
  cable.quaternion.setFromUnitVectors(UP, cableDir.normalize());
}

let dynamicCount = 0;

function impact() {
  state = 'aftermath';
  theta = THETA_C;
  const hit = new THREE.Vector3(CONTACT_X, PIVOT.y - Math.cos(THETA_C) * CABLE_L, 0);
  for (let i = 0; i < brickCount; i++) {
    const s = brickState[i];
    const dist = s.pos.distanceTo(hit);
    if (dist < DAMAGE_R) {
      const falloff = 1 - dist / DAMAGE_R;
      s.dynamic = true;
      s.asleep = false;
      dynamicCount++;
      s.vel.set(
        -1.6 - Math.random() * 1.6 + (s.pos.x - hit.x) * 1.2,
        (0.8 + Math.random() * 2.4) * (0.5 + falloff),
        (s.pos.z - hit.z) * (1.6 + Math.random() * 1.6)
      );
      s.spin.set(
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 11
      );
    }
  }
  burstDust(hit);
  flash.intensity = 130;
  shake = 0.22;
  integrityEl.textContent = `${Math.round((100 * (brickCount - dynamicCount)) / brickCount)}%`;
}

function resetScene() {
  for (let i = 0; i < brickCount; i++) {
    const s = brickState[i];
    s.dynamic = false;
    s.asleep = true;
    s.pos.copy(s.base);
    s.quat.identity();
    s.vel.set(0, 0, 0);
    s.spin.set(0, 0, 0);
    writeBrick(i);
  }
  bricks.instanceMatrix.needsUpdate = true;
  dynamicCount = 0;
  dLife.fill(0);
  flash.intensity = 0;
  shake = 0;
  integrityEl.textContent = '100%';
  theta = THETA0;
  omegaAfter = 0;
  placeBall(theta);
}

function stepSwing(elapsed) {
  theta = THETA0 * Math.cos(SWING_OMEGA * elapsed);
  if (PIVOT.x + Math.sin(theta) * CABLE_L <= CONTACT_X) {
    impact();
    omegaAfter = -THETA0 * SWING_OMEGA * Math.sin(SWING_OMEGA * elapsed) * 0.6;
    return;
  }
  placeBall(theta);
}

function stepAftermath(h) {
  const alpha = -(GRAVITY / CABLE_L) * Math.sin(theta) - 2.6 * omegaAfter;
  omegaAfter += alpha * h;
  theta += omegaAfter * h;
  const limit = THETA_C - 0.06;
  if (theta < limit) {
    theta = limit;
    omegaAfter *= -0.12;
  }
  placeBall(theta);
}

function stepBricks(h) {
  let dirty = false;
  for (let i = 0; i < brickCount; i++) {
    const s = brickState[i];
    if (!s.dynamic || s.asleep) continue;
    dirty = true;
    s.vel.y -= GRAVITY * h;
    s.pos.addScaledVector(s.vel, h);
    const wLen = s.spin.length();
    if (wLen > 1e-4) {
      const dq = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(s.spin.x / wLen, s.spin.y / wLen, s.spin.z / wLen),
        wLen * h
      );
      s.quat.premultiply(dq);
    }
    if (s.pos.y < BRICK.y / 2 && s.vel.y < 0) {
      s.pos.y = BRICK.y / 2;
      s.vel.y *= -REST_GROUND;
      s.vel.x *= 0.62;
      s.vel.z *= 0.62;
      s.spin.multiplyScalar(0.55);
    }
    if (s.pos.y <= BRICK.y / 2 + 0.005) {
      const drag = Math.exp(-2.4 * h);
      s.vel.x *= drag;
      s.vel.z *= drag;
      s.spin.multiplyScalar(Math.exp(-2.0 * h));
    }
    if (
      s.pos.y <= BRICK.y / 2 + 0.01 &&
      s.vel.lengthSq() < 0.01 &&
      s.spin.lengthSq() < 0.25
    ) {
      s.asleep = true;
      s.vel.set(0, 0, 0);
      s.spin.set(0, 0, 0);
    }
    writeBrick(i);
  }
  if (dirty) bricks.instanceMatrix.needsUpdate = true;
}

resetScene();

// --- Loop -------------------------------------------------------------------------------------
let prev = performance.now() / 1000;
let acc = 0;
let swingClock = 0;
function frameLoop() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - prev);
  prev = now;
  acc += dt;
  let steps = 0;
  while (acc >= H_STEP && steps < 12) {
    if (state === 'swinging') {
      swingClock += H_STEP;
      stepSwing(swingClock);
    } else if (state === 'aftermath') {
      stepAftermath(H_STEP);
    }
    stepBricks(H_STEP);
    acc -= H_STEP;
    steps++;
  }
  if (steps === 12) acc = 0;
  updateDust(dt);
  flash.intensity *= Math.exp(-4.2 * dt);
  hazard.intensity = 3.2 + 3.0 * Math.sin(now * 4.2);
  lampGlass.material.emissiveIntensity = 1.2 + 1.6 * Math.max(0, Math.sin(now * 4.2));
  shake *= Math.exp(-3.4 * dt);
  camera.position.set(
    CAM_BASE.x + (Math.random() - 0.5) * shake,
    CAM_BASE.y + (Math.random() - 0.5) * shake,
    CAM_BASE.z
  );
  camera.lookAt(CAM_LOOK);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
renderer.render(scene, camera);
requestAnimationFrame(frameLoop);

releaseBtn.addEventListener('click', () => {
  if (state === 'swinging') return;
  resetScene();
  swingClock = 0;
  state = 'swinging';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
