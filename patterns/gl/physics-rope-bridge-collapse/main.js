/**
 * Rope bridge collapse.
 *
 * A scripted loop: a boulder rolls in across the left cliff top, crosses the rope bridge and
 * snaps each plank as it passes, then launches off the broken far end into the gorge. Broken
 * planks fall as free rigid bodies (gravity, spin, one damped floor bounce). The four cables
 * are rebuilt every frame as parabolic dips between the remaining anchors, so the rails sag
 * deeper as planks disappear. Everything is a pure function of the loop time, so the cycle
 * fades out, resets and replays seamlessly.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.6; // seconds for one collapse-and-reset cycle
const SPEED = 2.6; // boulder rolling speed
const START_X = -7.5; // where the boulder enters, on the left cliff top
const TOWER_X = 5.75; // half the span; towers stand here
const PLANK_COUNT = 15; // planks in the deck
const GRAVITY = 9.0; // gravity pulling debris into the gorge
const FLOOR_Y = -8.6; // gorge floor
const BOULDER_R = 0.72; // boulder radius
const RAIL_Y = 1.05; // rail cable height at the towers
const RAIL_CLEAR = 1.05; // deck hangs this far below the rail cable
const MAX_SAG = 1.45; // deepest cable dip once the deck is gone
const CLIFF_FACE = 7.3; // x of the right cliff wall
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fadeEl = document.querySelector('[data-fade]');
const integrityOut = document.querySelector('[data-integrity]');
const speedOut = document.querySelector('[data-speed]');
const phaseOut = document.querySelector('[data-phase]');
const elapsedOut = document.querySelector('[data-elapsed]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#191527');
scene.fog = new THREE.FogExp2('#191527', 0.02);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.4, 11.5);
camera.lookAt(0, -1.6, 0);

scene.add(new THREE.HemisphereLight(0x5a6a9a, 0x241a30, 0.9));
const sun = new THREE.DirectionalLight(0xffb27a, 1.4);
sun.position.set(-8, 7, 6);
scene.add(sun);
const underglow = new THREE.PointLight(0xff6a3a, 60, 24, 2);
underglow.position.set(0, -7.5, 0);
scene.add(underglow);

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.35)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const glowMap = makeGlowTexture();

// Dusk sun low behind the gorge.
const sunSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: glowMap, color: 0xff9a5c, transparent: true, opacity: 0.55, depthWrite: false })
);
sunSprite.position.set(-15, 4.5, -26);
sunSprite.scale.setScalar(24);
scene.add(sunSprite);

// Distant mesas.
const mesaMaterial = new THREE.MeshStandardMaterial({ color: 0x251d38, roughness: 1 });
[[-14, 8, -26], [2, 12, -30], [16, 9, -27]].forEach(([x, w, z]) => {
  const mesa = new THREE.Mesh(new THREE.BoxGeometry(w, 6, 2.4), mesaMaterial);
  mesa.position.set(x, -1.2, z);
  scene.add(mesa);
});

// Cliff walls: jittered boxes with a flat rolling top.
function makeCliff(x) {
  const geometry = new THREE.BoxGeometry(6.5, 20, 13);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 9.9) {
      pos.setX(i, pos.getX(i) + (Math.random() - 0.5) * 0.7);
      pos.setY(i, pos.getY(i) + (Math.random() - 0.5) * 0.5);
      pos.setZ(i, pos.getZ(i) + (Math.random() - 0.5) * 0.7);
    }
  }
  geometry.computeVertexNormals();
  const cliff = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95, flatShading: true })
  );
  cliff.position.set(x, -10, 0);
  scene.add(cliff);
}
makeCliff(-10.55);
makeCliff(10.55);

// Gorge floor with a molten sheen from the underglow.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(15, 14),
  new THREE.MeshStandardMaterial({ color: 0x2b2238, roughness: 0.45, metalness: 0.2 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -9.0;
scene.add(floor);

// Towers.
const wood = new THREE.MeshStandardMaterial({ color: 0x5d422c, roughness: 0.85 });
[-TOWER_X, TOWER_X].forEach((x) => {
  const tower = new THREE.Group();
  [-0.9, 0.9].forEach((z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.6, 10), wood);
    post.position.set(0, 0.8, z);
    tower.add(post);
  });
  const crossTop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), wood);
  crossTop.rotation.x = Math.PI / 2;
  crossTop.position.y = 1.42;
  tower.add(crossTop);
  const crossMid = crossTop.clone();
  crossMid.position.y = 0.55;
  tower.add(crossMid);
  tower.position.x = x;
  scene.add(tower);
});

// Planks.
const plankGeometry = new THREE.BoxGeometry(0.74, 0.1, 1.9);
const plankMaterial = new THREE.MeshStandardMaterial({ color: 0x8a5c36, roughness: 0.8 });
const plankMaterialDark = new THREE.MeshStandardMaterial({ color: 0x74492a, roughness: 0.85 });
const planks = [];
for (let i = 0; i < PLANK_COUNT; i++) {
  const x = -5.6 + (i * 11.2) / (PLANK_COUNT - 1);
  const mesh = new THREE.Mesh(plankGeometry, i % 2 ? plankMaterial : plankMaterialDark);
  scene.add(mesh);
  planks.push({
    x,
    mesh,
    state: 'intact',
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    angVel: new THREE.Vector3(),
    rot: new THREE.Euler(),
    bounces: 0,
  });
}

// Boulder.
const boulderGeometry = new THREE.IcosahedronGeometry(BOULDER_R, 1);
{
  const pos = boulderGeometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) * (1 + (Math.random() - 0.5) * 0.12),
      pos.getY(i) * (1 + (Math.random() - 0.5) * 0.12),
      pos.getZ(i) * (1 + (Math.random() - 0.5) * 0.12)
    );
  }
  boulderGeometry.computeVertexNormals();
}
const boulderMesh = new THREE.Mesh(
  boulderGeometry,
  new THREE.MeshStandardMaterial({ color: 0x635b52, roughness: 0.9, flatShading: true })
);
scene.add(boulderMesh);
const boulder = { x: START_X, y: BOULDER_R, vx: 0, vy: 0, spin: 0, launched: false, resting: false };

// Cables: four polylines rebuilt per frame (two rails, two deck ropes).
const CABLE_POINTS = 240;
function makeCable(color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CABLE_POINTS * 3), 3));
  const line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })
  );
  line.frustumCulled = false;
  scene.add(line);
  return line;
}
const railL = makeCable(0xd9b98f);
const railR = makeCable(0xd9b98f);
const deckL = makeCable(0xa8875f);
const deckR = makeCable(0xa8875f);

// Rope hangers from the rail down to each intact plank.
const hangerGeometry = new THREE.BufferGeometry();
hangerGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PLANK_COUNT * 4 * 3), 3));
const hangers = new THREE.LineSegments(
  hangerGeometry,
  new THREE.LineBasicMaterial({ color: 0xcaa27a, transparent: true, opacity: 0.75 })
);
hangers.frustumCulled = false;
scene.add(hangers);

function intactXs() {
  return planks.filter((p) => p.state === 'intact').map((p) => p.x).sort((a, b) => a - b);
}

function railYAt(x, anchors) {
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (x >= a - 1e-4 && x <= b + 1e-4) {
      const span = b - a;
      const dip = Math.min(MAX_SAG, 0.1 + span * span * 0.075);
      const u = (x - a) / span;
      return RAIL_Y - dip * 4 * u * (1 - u);
    }
  }
  return RAIL_Y;
}

function writeCable(line, z, yShift, anchors) {
  const attr = line.geometry.attributes.position;
  let n = 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    const span = b - a;
    const dip = Math.min(MAX_SAG, 0.1 + span * span * 0.075);
    const steps = 12;
    for (let sIdx = 0; sIdx <= steps && n < CABLE_POINTS; sIdx++) {
      const u = sIdx / steps;
      const x = a + span * u;
      const y = RAIL_Y - dip * 4 * u * (1 - u) + yShift;
      attr.setXYZ(n++, x, y, z);
    }
  }
  line.geometry.setDrawRange(0, n);
  attr.needsUpdate = true;
}

function rebuildCables() {
  const anchors = [-TOWER_X, ...intactXs(), TOWER_X];
  writeCable(railL, -0.8, 0, anchors);
  writeCable(railR, 0.8, 0, anchors);
  writeCable(deckL, -0.8, -RAIL_CLEAR, anchors);
  writeCable(deckR, 0.8, -RAIL_CLEAR, anchors);

  const attr = hangerGeometry.attributes.position;
  let n = 0;
  for (const p of planks) {
    if (p.state !== 'intact') continue;
    const ry = railYAt(p.x, anchors);
    const top = p.pos.y + 0.05;
    if (ry > top + 0.03) {
      for (const z of [-0.8, 0.8]) {
        attr.setXYZ(n++, p.x, ry, z);
        attr.setXYZ(n++, p.x, top, z);
      }
    }
  }
  hangerGeometry.setDrawRange(0, n);
  attr.needsUpdate = true;
}

// --- Loop simulation --------------------------------------------------------------------------
const LIFT_T = (TOWER_X - START_X) / SPEED;

function resetScene() {
  boulder.x = START_X;
  boulder.y = BOULDER_R;
  boulder.vx = SPEED;
  boulder.vy = 0;
  boulder.spin = Math.random() * Math.PI;
  boulder.launched = false;
  boulder.resting = false;
  const anchors = [-TOWER_X, ...planks.map((p) => p.x).sort((a, b) => a - b), TOWER_X];
  for (const p of planks) {
    p.state = 'intact';
    p.bounces = 0;
    p.pos.set(p.x, railYAt(p.x, anchors) - RAIL_CLEAR + 0.05, 0);
    p.rot.set(0, 0, 0);
    p.vel.set(0, 0, 0);
    p.angVel.set(0, 0, 0);
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.set(0, 0, 0);
  }
}

function surfaceY(x) {
  if (x < -TOWER_X) return 0;
  const anchors = [-TOWER_X, ...intactXs(), TOWER_X];
  return railYAt(x, anchors) - RAIL_CLEAR + 0.1;
}

function updateScene(T, dt) {
  // Boulder.
  if (!boulder.launched) {
    boulder.x = START_X + SPEED * T;
    boulder.y = surfaceY(boulder.x) + BOULDER_R;
    boulder.spin -= (SPEED / BOULDER_R) * dt;
    if (T >= LIFT_T) {
      boulder.launched = true;
      boulder.vx = SPEED;
      boulder.vy = 0;
    }
  } else if (!boulder.resting) {
    boulder.vy -= GRAVITY * 0.85 * dt;
    boulder.x += boulder.vx * dt;
    boulder.y += boulder.vy * dt;
    boulder.spin -= (boulder.vx / BOULDER_R) * dt * 0.6;
    if (boulder.x > CLIFF_FACE - BOULDER_R - 0.02 && boulder.y < BOULDER_R + 0.2) {
      boulder.x = CLIFF_FACE - BOULDER_R - 0.02;
      boulder.vx *= -0.32;
    }
    if (boulder.y < FLOOR_Y + BOULDER_R) {
      boulder.y = FLOOR_Y + BOULDER_R;
      boulder.vy *= -0.34;
      boulder.vx *= 0.6;
      if (Math.abs(boulder.vx) < 0.15 && Math.abs(boulder.vy) < 0.4) boulder.resting = true;
    }
  }
  boulderMesh.position.set(boulder.x, boulder.y, 0);
  boulderMesh.rotation.z = boulder.spin;
  boulderMesh.rotation.x = boulder.spin * 0.35;

  // Plank snapping under the boulder.
  for (const p of planks) {
    if (p.state === 'intact' && boulder.x >= p.x - 0.15 && boulder.x <= TOWER_X + 0.3) {
      p.state = 'falling';
      p.vel.set(SPEED * 0.18 + (Math.random() - 0.5) * 0.3, -(0.3 + Math.random() * 0.5), (Math.random() - 0.5) * 0.5);
      p.angVel.set(2 + Math.random() * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3);
    }
  }

  // Falling and resting planks.
  for (const p of planks) {
    if (p.state === 'falling') {
      p.vel.y -= GRAVITY * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.angVel.x * dt;
      p.rot.y += p.angVel.y * dt;
      p.rot.z += p.angVel.z * dt;
      if (p.pos.y < FLOOR_Y + 0.1) {
        p.pos.y = FLOOR_Y + 0.1;
        p.vel.y *= -0.3;
        p.vel.x *= 0.55;
        p.vel.z *= 0.55;
        p.angVel.multiplyScalar(0.45);
        p.bounces += 1;
        if (p.bounces >= 2 && Math.abs(p.vel.y) < 0.6) p.state = 'rest';
      }
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.copy(p.rot);
    }
  }

  rebuildCables();

  // Loop fade at both ends of the cycle.
  let fade = 0;
  if (T < 0.45) fade = 1 - T / 0.45;
  if (T > LOOP - 0.6) fade = (T - (LOOP - 0.6)) / 0.6;
  fadeEl.style.opacity = fade.toFixed(3);

  const intact = planks.filter((p) => p.state === 'intact').length;
  integrityOut.textContent = `${intact} / ${PLANK_COUNT} planks`;
  speedOut.textContent = boulder.resting ? '0.0 m/s' : `${Math.hypot(boulder.vx, boulder.vy).toFixed(1)} m/s`;
  phaseOut.textContent = T < 0.7 ? 'approach' : T < LIFT_T ? 'crossing' : T < 7.2 ? 'breach' : 'aftermath';
  elapsedOut.textContent = `T+${T.toFixed(1)}s`;
}

resetScene();
updateScene(0, 1 / 60);
renderer.render(scene, camera);

let last = performance.now() / 1000;
let clock = 0;

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(1 / 30, now - last);
  last = now;
  clock = (clock + dt) % LOOP;
  updateScene(clock, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
