/**
 * Electroforming. Scroll scrubs the plating current: a bare copper cathode hung in an
 * electric-blue copper-sulphate bath grows first nodules, then a heavy rose-metal dendrite
 * coral. Every state on screen is a function of scrubbed progress, so the gate's stops land
 * on three plainly different states of the deposit.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the deposit lags behind the scroll
const GROWTH_KEYS = [0.01, 0.32, 1.0]; // coral growth at the three captured stops
const GRAMS_KEYS = [0, 2.4, 86]; // copper plated onto the cathode, grams
const CURRENT_LABEL = '12.4 A · 3.2 V';
const SEED_COUNT = 9; // nucleation points along the wire
const SEGMENT = 0.13; // world length of one growth step
const BRANCH_STEPS = 16; // steps in a primary dendrite branch
const MAX_NODES = 3200; // instance budget for the coral
const BUBBLE_COUNT = 170;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const gramsEl = document.querySelector('[data-grams]');
const stageEl = document.querySelector('[data-stage-name]');
const fillEl = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, keys) => {
  const t = clamp01(p) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(t));
  const l = t - i;
  const s = l * l * (3 - 2 * l);
  return keys[i] + (keys[i + 1] - keys[i]) * s;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06090e');
scene.fog = new THREE.FogExp2('#06090e', 0.026);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 1.4, 8.4);
camera.lookAt(-1.0, 0.1, 0);

const keyLight = new THREE.DirectionalLight(0xcfe2ff, 1.15);
keyLight.position.set(4, 7, 6);
scene.add(keyLight);
// The bath itself glows: a point light inside the liquid, physical falloff.
const bathLight = new THREE.PointLight(0x2a62ff, 70, 9, 2);
bathLight.position.set(0.4, -0.2, 0);
scene.add(bathLight);
scene.add(new THREE.AmbientLight(0x1a2230, 0.9));

// --- Tank, bath, table ------------------------------------------------------------------------
const TANK = { w: 4.4, h: 3.3, d: 3.2, x: 0.4, y: -0.35 };

const table = new THREE.Mesh(
  new THREE.BoxGeometry(13, 0.35, 8),
  new THREE.MeshStandardMaterial({ color: 0x10141b, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.25 })
);
table.position.set(TANK.x, -2.175, 0);
scene.add(table);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xcfe4ee, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.14,
  side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.7,
});
const tank = new THREE.Mesh(new THREE.BoxGeometry(TANK.w, TANK.h, TANK.d), glassMat);
tank.position.set(TANK.x, TANK.y, 0);
tank.renderOrder = 3;
scene.add(tank);
const tankEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(TANK.w, TANK.h, TANK.d)),
  new THREE.LineBasicMaterial({ color: 0x9fb4c4, transparent: true, opacity: 0.4 })
);
tankEdges.position.copy(tank.position);
tankEdges.renderOrder = 4;
scene.add(tankEdges);

const bath = new THREE.Mesh(
  new THREE.BoxGeometry(TANK.w - 0.4, TANK.h - 0.8, TANK.d - 0.4),
  new THREE.MeshPhysicalMaterial({ color: 0x1a49e0, metalness: 0, roughness: 0.14, transparent: true, opacity: 0.5, envMapIntensity: 0.5 })
);
bath.position.set(TANK.x, TANK.y, 0);
bath.renderOrder = 2;
scene.add(bath);

const waterline = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 0, -1),
    new THREE.Vector3(1, 0, 1), new THREE.Vector3(-1, 0, 1),
  ]),
  new THREE.LineBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0.75 })
);
waterline.scale.set((TANK.w - 0.4) / 2 - 0.005, 1, (TANK.d - 0.4) / 2 - 0.005);
waterline.position.set(TANK.x, TANK.y + (TANK.h - 0.8) / 2 + 0.002, 0);
scene.add(waterline);

// --- Anodes, cathode wire, lab stand ----------------------------------------------------------
const copperMat = new THREE.MeshStandardMaterial({ color: 0xc98a6e, metalness: 0.88, roughness: 0.34, envMapIntensity: 1.15 });
const wireMat = new THREE.MeshStandardMaterial({ color: 0x8a5c48, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.9 });
const rodMat = new THREE.MeshStandardMaterial({ color: 0x2a323e, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.6 });

const anodeGeo = new THREE.BoxGeometry(0.07, 2.0, 1.8);
[-1.75, 1.75].forEach((dx) => {
  const anode = new THREE.Mesh(anodeGeo, copperMat);
  anode.position.set(TANK.x + dx, -0.4, 0);
  scene.add(anode);
});

const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 10), wireMat);
wire.position.set(TANK.x, 0.9, 0);
scene.add(wire);

[-1.9, 1.9].forEach((dx) => {
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 10), rodMat);
  rod.position.set(TANK.x + dx, 0.3, -2.1);
  scene.add(rod);
});
const clampBar = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.1, 0.1), rodMat);
clampBar.position.set(TANK.x, 2.5, -2.1);
scene.add(clampBar);
const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), rodMat);
arm.position.set(TANK.x, 2.45, -1.0);
scene.add(arm);
const chuck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.18), rodMat);
chuck.position.set(TANK.x, 2.32, 0);
scene.add(chuck);

// --- The dendrite coral: a branching tree of instanced nodules --------------------------------
const coralNodes = [];
(function buildCoral() {
  const queue = [];
  for (let i = 0; i < SEED_COUNT; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    queue.push({
      pos: new THREE.Vector3(TANK.x + Math.cos(a) * 0.07, 0.5 - (i / (SEED_COUNT - 1)) * 1.0, Math.sin(a) * 0.07),
      dir: new THREE.Vector3(Math.cos(a), -0.3 - Math.random() * 0.25, Math.sin(a)).normalize(),
      d: 0,
      steps: BRANCH_STEPS,
      size: 0.07,
    });
  }
  let maxD = 0;
  while (queue.length && coralNodes.length < MAX_NODES) {
    const b = queue.shift();
    let steps = b.steps;
    while (steps-- > 0 && coralNodes.length < MAX_NODES) {
      b.dir.x += (Math.random() - 0.5) * 0.42;
      b.dir.y -= 0.05;
      b.dir.z += (Math.random() - 0.5) * 0.42;
      const rx = b.pos.x - TANK.x;
      const rz = b.pos.z;
      const r = Math.hypot(rx, rz);
      if (r > 1.45) {
        b.dir.x -= (rx / r) * 0.35;
        b.dir.z -= (rz / r) * 0.35;
      }
      if (b.pos.y < -1.3) b.dir.y = Math.abs(b.dir.y) * 0.4 + 0.15;
      if (b.pos.y > 0.8) b.dir.y -= 0.3;
      b.dir.normalize();
      b.pos.addScaledVector(b.dir, SEGMENT);
      b.d += SEGMENT;
      maxD = Math.max(maxD, b.d);
      coralNodes.push({ pos: b.pos.clone(), d: b.d, size: b.size * (0.6 + Math.random() * 0.75) });
      if (b.d > 0.28 && steps > 5 && Math.random() < 0.17) {
        queue.push({
          pos: b.pos.clone(),
          dir: new THREE.Vector3(
            b.dir.x + (Math.random() - 0.5) * 1.1,
            b.dir.y + (Math.random() - 0.35) * 0.7,
            b.dir.z + (Math.random() - 0.5) * 1.1
          ).normalize(),
          d: b.d,
          steps: Math.ceil(steps * 0.62),
          size: b.size * 0.74,
        });
        steps = Math.ceil(steps * 0.5);
      }
    }
  }
  coralNodes.forEach((n) => {
    n.birth = n.d / maxD;
  });
})();

const coral = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 0),
  new THREE.MeshStandardMaterial({ color: 0xcf7358, metalness: 0.86, roughness: 0.34, envMapIntensity: 1.25 }),
  coralNodes.length
);
coral.frustumCulled = false;
scene.add(coral);
const dummy = new THREE.Object3D();
function updateCoral(g) {
  for (let i = 0; i < coralNodes.length; i++) {
    const n = coralNodes[i];
    const t = clamp01((g - n.birth) / 0.16);
    const s = t > 0 ? n.size * t * (1.25 - 0.25 * t) : 0;
    dummy.position.copy(n.pos);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    coral.setMatrixAt(i, dummy.matrix);
  }
  coral.instanceMatrix.needsUpdate = true;
}

// --- Fizz: bubbles rising through the bath ----------------------------------------------------
const bubbleGeo = new THREE.BufferGeometry();
const bubblePos = new Float32Array(BUBBLE_COUNT * 3);
const bubbleSpeed = new Float32Array(BUBBLE_COUNT);
for (let i = 0; i < BUBBLE_COUNT; i++) {
  bubblePos[i * 3] = TANK.x + (Math.random() - 0.5) * (TANK.w - 0.9);
  bubblePos[i * 3 + 1] = -1.4 + Math.random() * 2.2;
  bubblePos[i * 3 + 2] = (Math.random() - 0.5) * (TANK.d - 0.9);
  bubbleSpeed[i] = 0.1 + Math.random() * 0.22;
}
bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
const bubbles = new THREE.Points(
  bubbleGeo,
  new THREE.PointsMaterial({ color: 0x9fc8ff, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false })
);
bubbles.renderOrder = 1;
scene.add(bubbles);

// --- Scrubbed timeline and captions -----------------------------------------------------------
const state = { p: 0 };
gsap.set(captions[0], { autoAlpha: 1 });
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, 0.3);
timeline.fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.38);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, 0.63);
timeline.fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.7);

// --- Frame loop: everything reads off scrubbed progress ---------------------------------------
let last = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
  last = time;
  const p = state.p;
  const g = ramp(p, GROWTH_KEYS);
  updateCoral(g);
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    let y = bubblePos[i * 3 + 1] + bubbleSpeed[i] * dt * (0.35 + g * 1.4);
    if (y > 0.84) y = -1.42 + Math.random() * 0.2;
    bubblePos[i * 3 + 1] = y;
  }
  bubbleGeo.attributes.position.needsUpdate = true;
  gramsEl.textContent = `${ramp(p, GRAMS_KEYS).toFixed(1).padStart(5, '0')} g`;
  stageEl.textContent = p < 0.34 ? 'BARE WIRE' : p < 0.71 ? 'FIRST NODULES' : 'HEAVY CORAL';
  fillEl.style.transform = `scaleX(${clamp01(p)})`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
