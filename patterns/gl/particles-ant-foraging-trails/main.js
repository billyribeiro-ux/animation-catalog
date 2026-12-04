/**
 * Ant foraging trails.
 *
 * A colony of ants runs a pheromone construct: searching ants deposit home scent and steer
 * toward food scent, returning ants deposit food scent and steer toward home scent, and both
 * scents evaporate. Shorter routes keep more scent per unit time, so traffic converges on
 * them. The scent field lives on a CPU grid uploaded as a DataTexture on the ground; the ants
 * are one instanced mesh. The colony is warm-started synchronously so a converged trail
 * network is on screen from the first frame, and it keeps converging live.
 */
import * as THREE from 'three';

// --- Tunables --------------------------------------------------------------------------------
const ANTS = 640; // foragers in the colony
const GW = 200; // scent grid cells across
const GH = 110; // scent grid cells down
const WORLD_W = 44; // world width of the parchment
const WORLD_H = 26; // world height of the parchment
const SPEED = 3.1; // ant speed, world units per second
const SENSE_DIST = 1.1; // how far ahead a sample is taken
const SENSE_ANGLE = 0.6; // half-angle of the three probes
const TURN_RATE = 6.5; // rad/s a responding ant can turn
const WANDER = 4.5; // rad/s of random heading jitter
const DRIFT = 0.2; // scentless-search pull toward the crumb fields
const DRIFT_HAUL = 1.1; // constant pull toward the nest while hauling, kills loop trails
const DEPOSIT_HOME = 2.0; // home scent laid per second by a searching ant
const DEPOSIT_FOOD = 2.2; // food scent laid per second by a hauling ant
const EVAP_HOME = 0.06; // 1/s home scent evaporation
const EVAP_FOOD = 0.05; // 1/s food scent evaporation
const WARM_STEPS = 1500; // simulation steps run before the first frame
const WARM_DT = 1 / 20; // warm-start step length (~75 s of colony time)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const searchOut = document.querySelector('[data-search]');
const haulOut = document.querySelector('[data-haul]');
const crumbOut = document.querySelector('[data-crumb]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9dfc8');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 150);
camera.position.set(0, 30, 7);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight('#fff8ec', '#cdbf9f', 0.95));
const key = new THREE.DirectionalLight('#fff2da', 0.85);
key.position.set(5, 12, 4);
scene.add(key);

// --- Scent field -----------------------------------------------------------------------------
const NEST = { x: -9, z: 7.6, r: 1.4 };
const CRUMBS = [
  { x: 11, z: -5.5, amount: 130, left: 130, boxes: [] },
  { x: 14, z: 1, amount: 130, left: 130, boxes: [] },
  { x: 11.5, z: 6.5, amount: 130, left: 130, boxes: [] },
];
const CRUMB_MID = {
  x: (CRUMBS[0].x + CRUMBS[1].x + CRUMBS[2].x) / 3,
  z: (CRUMBS[0].z + CRUMBS[1].z + CRUMBS[2].z) / 3,
};
const phFood = new Float32Array(GW * GH);
const phHome = new Float32Array(GW * GH);
const scratch = new Float32Array(GW * GH);
const worldToCell = (x, z) => {
  const ix = Math.min(GW - 1, Math.max(0, Math.floor(((x + WORLD_W / 2) / WORLD_W) * GW)));
  const iz = Math.min(GH - 1, Math.max(0, Math.floor(((WORLD_H / 2 - z) / WORLD_H) * GH)));
  return iz * GW + ix;
};

for (const crumb of CRUMBS) {
  for (let dx = -6; dx <= 6; dx++) {
    for (let dz = -6; dz <= 6; dz++) {
      const d = Math.sqrt(dx * dx + dz * dz) * 0.18;
      if (d > 1.15) continue;
      const cell = worldToCell(crumb.x + dx * 0.18, crumb.z + dz * 0.18);
      phFood[cell] += 4.5;
    }
  }
}
CRUMBS.forEach((c) => { c.amount = 0; });
for (let i = 0; i < phFood.length; i++) {
  if (phFood[i] > 0) {
    // Count how much food sits on the grid, crumb by crumb, by proximity.
    const ix = i % GW;
    const iz = (i / GW) | 0;
    const x = (ix / GW) * WORLD_W - WORLD_W / 2;
    const z = WORLD_H / 2 - (iz / GH) * WORLD_H;
    for (const crumb of CRUMBS) {
      if (Math.hypot(x - crumb.x, z - crumb.z) < 1.3) crumb.amount += phFood[i];
    }
  }
}
CRUMBS.forEach((c) => { c.left = c.amount; });

const sampleField = (field, x, z) => field[worldToCell(x, z)];

function evaporate(dt, field, rate) {
  const f = Math.exp(-dt * rate);
  for (let i = 0; i < field.length; i++) {
    const v = field[i] * f;
    field[i] = v > 0.004 ? v : 0;
  }
}
function diffuse(field, mix) {
  scratch.set(field);
  for (let iz = 1; iz < GH - 1; iz++) {
    const row = iz * GW;
    for (let ix = 1; ix < GW - 1; ix++) {
      const i = row + ix;
      const avg = (scratch[i - 1] + scratch[i + 1] + scratch[i - GW] + scratch[i + GW]) * 0.25;
      field[i] = scratch[i] + (avg - scratch[i]) * mix;
    }
  }
}

// --- Ants ------------------------------------------------------------------------------------
const antX = new Float32Array(ANTS);
const antZ = new Float32Array(ANTS);
const antH = new Float32Array(ANTS); // heading, 0 = +x
const antState = new Uint8Array(ANTS); // 0 searching, 1 hauling
for (let i = 0; i < ANTS; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.random() * NEST.r * 0.8;
  antX[i] = NEST.x + Math.cos(a) * r;
  antZ[i] = NEST.z + Math.sin(a) * r;
  antH[i] = Math.random() * Math.PI * 2;
}

function step(dt) {
  for (let i = 0; i < ANTS; i++) {
    const searching = antState[i] === 0;
    const field = searching ? phFood : phHome;
    const hx = antX[i];
    const hz = antZ[i];
    let h = antH[i];
    // Three probes ahead; steer toward the strongest scent.
    let best = 0;
    let bestDir = h;
    for (let p = -1; p <= 1; p++) {
      const dir = h + p * SENSE_ANGLE;
      const s = sampleField(field, hx + Math.cos(dir) * SENSE_DIST, hz + Math.sin(dir) * SENSE_DIST);
      if (s > best) {
        best = s;
        bestDir = dir;
      }
    }
    if (best > 0.01) {
      let d = bestDir - h;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      h += Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, d));
      // Even on scent, a hauling ant keeps a gentle pull toward the nest so circular
      // self-reinforcing trails starve and the straight routes win.
      if (!searching) {
        let dn = Math.atan2(NEST.z - hz, NEST.x - hx) - h;
        while (dn > Math.PI) dn -= Math.PI * 2;
        while (dn < -Math.PI) dn += Math.PI * 2;
        h += Math.max(-2.5 * dt, Math.min(2.5 * dt, dn * DRIFT_HAUL * dt));
      }
    } else {
      h += (Math.random() - 0.5) * WANDER * dt;
      // Lost ants bias toward their goal — crumbs while searching, the nest while hauling.
      const goal = searching
        ? Math.atan2(CRUMB_MID.z - hz, CRUMB_MID.x - hx)
        : Math.atan2(NEST.z - hz, NEST.x - hx);
      let d = goal - h;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const gain = searching ? DRIFT : DRIFT_HAUL * 2.2;
      h += Math.max(-2.5 * dt, Math.min(2.5 * dt, d * gain * dt));
    }
    // Stay on the parchment.
    if (hx < -WORLD_W / 2 + 0.6 || hx > WORLD_W / 2 - 0.6 || hz < -WORLD_H / 2 + 0.6 || hz > WORLD_H / 2 - 0.6) {
      let d = Math.atan2(-hz, -hx) - h;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      h += Math.max(-TURN_RATE * 2 * dt, Math.min(TURN_RATE * 2 * dt, d * 3));
    }
    const speed = searching ? SPEED : SPEED * 0.82;
    antX[i] = Math.max(-WORLD_W / 2 + 0.3, Math.min(WORLD_W / 2 - 0.3, hx + Math.cos(h) * speed * dt));
    antZ[i] = Math.max(-WORLD_H / 2 + 0.3, Math.min(WORLD_H / 2 - 0.3, hz + Math.sin(h) * speed * dt));
    antH[i] = h;

    const cell = worldToCell(antX[i], antZ[i]);
    if (searching) {
      phHome[cell] = Math.min(3, phHome[cell] + DEPOSIT_HOME * dt);
      for (const crumb of CRUMBS) {
        if (crumb.left > 0 && Math.hypot(antX[i] - crumb.x, antZ[i] - crumb.z) < 1.2 && phFood[cell] > 0.5) {
          antState[i] = 1;
          crumb.left = Math.max(0, crumb.left - 0.02);
          phFood[cell] = Math.max(0, phFood[cell] - 1);
          antH[i] += Math.PI;
          break;
        }
      }
    } else {
      phFood[cell] = Math.min(3, phFood[cell] + DEPOSIT_FOOD * dt);
      if (Math.hypot(antX[i] - NEST.x, antZ[i] - NEST.z) < NEST.r) {
        antState[i] = 0;
        antH[i] += Math.PI;
      }
    }
  }
  evaporate(dt, phHome, EVAP_HOME);
  evaporate(dt, phFood, EVAP_FOOD);
}

// Warm-start: run the colony forward so the sheet's first frame already shows trails.
for (let s = 0; s < WARM_STEPS; s++) {
  step(WARM_DT);
  if (s % 2 === 0) {
    diffuse(phFood, 0.09);
    diffuse(phHome, 0.08);
  }
}

// --- Rendering -------------------------------------------------------------------------------
const texData = new Uint8Array(GW * GH * 4);
const scentTex = new THREE.DataTexture(texData, GW, GH, THREE.RGBAFormat);
scentTex.minFilter = THREE.LinearFilter;
scentTex.magFilter = THREE.LinearFilter;
scentTex.needsUpdate = true;
const updateTexture = () => {
  for (let i = 0; i < GW * GH; i++) {
    const f = phFood[i];
    const h = phHome[i];
    texData[i * 4] = Math.min(255, f * 120);
    texData[i * 4 + 1] = Math.min(255, h * 80);
    texData[i * 4 + 2] = Math.min(255, (f + h) * 30);
    texData[i * 4 + 3] = Math.min(255, f * 200 + h * 120);
  }
  scentTex.needsUpdate = true;
};
updateTexture();

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_W, WORLD_H),
  new THREE.ShaderMaterial({
    uniforms: { uMap: { value: scentTex } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      void main() {
        vec3 base = vec3(0.918, 0.868, 0.776);
        float fiber = fract(sin(dot(floor(vUv * vec2(220.0, 130.0)), vec2(12.9898, 78.233))) * 43758.5453);
        base *= 0.96 + fiber * 0.06;
        base *= 1.0 - smoothstep(0.32, 0.5, distance(vUv, vec2(0.5))) * 0.14;
        vec4 scent = texture2D(uMap, vUv);
        vec3 foodStain = vec3(0.62, 0.22, 0.10);
        vec3 homeStain = vec3(0.35, 0.36, 0.40);
        base += foodStain * scent.r * 0.016;
        base += homeStain * scent.g * 0.009;
        // Dense traffic also darkens the parchment slightly through alpha.
        base *= 1.0 - scent.a * 0.0018;
        gl_FragColor = vec4(base, 1.0);
      }
    `,
  })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Nest mound and sugar crumbs.
const nest = new THREE.Mesh(
  new THREE.ConeGeometry(1.35, 0.8, 26),
  new THREE.MeshStandardMaterial({ color: 0x57432c, roughness: 0.95 })
);
nest.position.set(NEST.x, 0.34, NEST.z);
nest.scale.y = 0.85;
scene.add(nest);
const nestHole = new THREE.Mesh(
  new THREE.CircleGeometry(0.28, 20),
  new THREE.MeshBasicMaterial({ color: 0x241a0e })
);
nestHole.rotation.x = -Math.PI / 2;
nestHole.position.set(NEST.x, 0.76, NEST.z);
scene.add(nestHole);
const sugarMat = new THREE.MeshStandardMaterial({ color: 0xfdfaf2, roughness: 0.5 });
for (const crumb of CRUMBS) {
  for (let b = 0; b < 10; b++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.22), sugarMat);
    box.position.set(crumb.x + (Math.random() - 0.5) * 1.0, 0.09, crumb.z + (Math.random() - 0.5) * 1.0);
    box.rotation.set(Math.random(), Math.random() * Math.PI, Math.random());
    scene.add(box);
    crumb.boxes.push(box);
  }
}

// The ants: one instanced mesh, tinted rust while hauling.
const antGeo = new THREE.BoxGeometry(0.12, 0.05, 0.38);
const ants = new THREE.InstancedMesh(antGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), ANTS);
ants.frustumCulled = false;
scene.add(ants);
const dummy = new THREE.Object3D();
const searchColor = new THREE.Color('#241a10');
const haulColor = new THREE.Color('#b4522a');
const tint = new THREE.Color();
for (let i = 0; i < ANTS; i++) ants.setColorAt(i, searchColor);

let tPrev = 0;
let tNow = 0;
let acc = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // Two substeps per frame keep the colony lively even when the shared gate runs slow.
  acc += dt;
  let steps = 0;
  while (acc >= 1 / 30 && steps < 3) {
    step(1 / 30);
    acc -= 1 / 30;
    steps++;
  }
  if (steps > 0) {
    diffuse(phFood, 0.09);
    diffuse(phHome, 0.08);
    updateTexture();
  }

  let searching = 0;
  let hauling = 0;
  for (let i = 0; i < ANTS; i++) {
    dummy.position.set(antX[i], 0.09 + Math.sin(tNow * 18 + i * 1.7) * 0.008, antZ[i]);
    dummy.rotation.set(0, Math.PI / 2 - antH[i], 0);
    dummy.updateMatrix();
    ants.setMatrixAt(i, dummy.matrix);
    if (antState[i] === 0) searching++;
    else hauling++;
    ants.setColorAt(i, antState[i] === 0 ? searchColor : haulColor);
  }
  ants.instanceMatrix.needsUpdate = true;
  if (ants.instanceColor) ants.instanceColor.needsUpdate = true;

  for (const crumb of CRUMBS) {
    const frac = crumb.amount > 0 ? Math.max(0.22, crumb.left / crumb.amount) : 0.22;
    for (const box of crumb.boxes) box.scale.setScalar(frac);
  }
  searchOut.textContent = String(searching);
  haulOut.textContent = String(hauling);
  crumbOut.textContent = Math.round((CRUMBS[0].left + CRUMBS[1].left + CRUMBS[2].left) / (CRUMBS[0].amount + CRUMBS[1].amount + CRUMBS[2].amount) * 100) + ' %';

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
