/**
 * Pleat, heat set, release.
 *
 * A cloth feeds through an accordion pleater on a sixteen-second line cycle: the flat bolt
 * glides into the fluted rollers, the hot platen presses the emerging knife pleats into a
 * permanent set, then the ribbon springs free and snaps into a held fan. The cloth is one
 * grid whose vertices are a pure function of the line clock, so the loop warm-starts,
 * seeks and repeats without state.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16.0;              // seconds for one full line cycle
const FEED_START = 4.6;         // the flat bolt starts feeding
const FEED_END = 5.8;           // fully through the rollers
const PLATEN_DOWN = [5.5, 5.95];// platen descends onto the bundle
const BAKE_END = 8.8;           // platen lifts off
const RELEASE_START = 9.1;      // the ribbon springs free
const RELEASE_DUR = 1.0;        // seconds for the snap to settle
const STAGGER = 0.22;           // release wave travels along the ribbon
const FADE_OUT = [14.5, 14.9];  // cloth leaves the stage
const WRAP_AT = 14.9;           // clock wraps to the fresh bolt
const FADE_IN = [15.4, 15.8];   // fresh bolt fades in flat
const PLEATS = 9;               // knife folds spun across the bolt
const PLEAT_H = 1.45;           // pleat height, scene units
const FAN_SPREAD = 2.1;         // radians the released fan opens: about a third of a circle
const FAN_BASE = 0.22;          // angle the wedge is aimed at, up and to the right
const FAN_HUB = 0.15;           // radius of the pivot hub the pleats spring from
const FAN_RADIUS = 1.75;        // length of the fan's longest ray
const CLOTH_LEN = 7;            // bolt length
const CLOTH_W = 1.3;            // bolt width
const NIP = 0.2;                // x of the roller nip
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stageEl = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f4ecdd');
scene.fog = new THREE.Fog('#f4ecdd', 17, 34);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(-0.5, 4.7, 11.2);
camera.lookAt(-0.5, 1.72, 0);

scene.add(new THREE.HemisphereLight(0xfff8ec, 0xb8a98e, 1.0));
const key = new THREE.DirectionalLight(0xffffff, 1.9);
key.position.set(-5, 8, 6);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffe2c4, 0.6);
fill.position.set(6, 5, 7);
scene.add(fill);

// Room: table slab, plinth and floor melt into the backdrop through the fog.
const tableMat = new THREE.MeshStandardMaterial({ color: 0xe4d9c4, roughness: 0.9, metalness: 0.02 });
const table = new THREE.Mesh(new THREE.BoxGeometry(30, 0.12, 16), tableMat);
table.position.set(0, 0.84, 0);
scene.add(table);
const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 0.75, 14), new THREE.MeshStandardMaterial({ color: 0xd3c5aa, roughness: 0.92 }));
plinth.position.set(0, 0.37, 0);
scene.add(plinth);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: 0xdccfb6, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// The pleater: base, side frames, fluted roller pair, glowing platen on arms.
const machine = new THREE.Group();
machine.position.set(0, 0.9, 0);
scene.add(machine);
const graphite = new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.6, roughness: 0.45 });
const rollerMat = new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: 0.3, flatShading: true });
const base = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 2.0), graphite);
base.position.set(0.4, 0.06, 0);
machine.add(base);
const frameGeo = new THREE.BoxGeometry(1.9, 0.72, 0.12);
const frameL = new THREE.Mesh(frameGeo, graphite);
frameL.position.set(0, 0.36, -0.92);
machine.add(frameL);
const frameR = new THREE.Mesh(frameGeo, graphite);
frameR.position.set(0, 0.36, 0.92);
machine.add(frameR);
const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.02), new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff8a3a, emissiveIntensity: 0.5 }));
stripe.position.set(0.4, 0.35, 1.0);
machine.add(stripe);
const lowerRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.85, 14), rollerMat);
lowerRoller.rotation.x = Math.PI / 2;
lowerRoller.position.set(0, 0.38, 0);
machine.add(lowerRoller);
const upperRoller = lowerRoller.clone();
upperRoller.position.set(0, 1.04, 0);
machine.add(upperRoller);

const platenGroup = new THREE.Group();
machine.add(platenGroup);
const platen = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.8), new THREE.MeshStandardMaterial({ color: 0x2c2f35, metalness: 0.5, roughness: 0.4, emissive: 0xff7a2e, emissiveIntensity: 0 }));
platen.position.set(1.6, 0, 0);
platenGroup.add(platen);
const rodGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.0, 10);
const rodL = new THREE.Mesh(rodGeo, rollerMat);
rodL.position.set(0.6, 1.66, -0.7);
machine.add(rodL);
const rodR = new THREE.Mesh(rodGeo, rollerMat);
rodR.position.set(2.6, 1.66, -0.7);
machine.add(rodR);
const glowLight = new THREE.PointLight(0xff8a3a, 0, 7, 2);
glowLight.position.set(1.6, -0.6, 0);
platenGroup.add(glowLight);

// Finished samples stacked on a trolley at the right of the table.
const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 1.5), new THREE.MeshStandardMaterial({ color: 0x8b8f98, metalness: 0.4, roughness: 0.5 }));
trolley.position.set(5.2, 1.11, 0.1);
scene.add(trolley);
function sampleRibbon(color, x, z, ry, lift) {
  const g = new THREE.PlaneGeometry(2.3, 0.5, 46, 4);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, tri01(((p.getX(i) + 1.15) / 2.3) * PLEATS * 2) * 0.32 + 0.18);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, flatShading: true }));
  mesh.position.set(x, 1.32 + lift, z);
  mesh.rotation.y = ry;
  scene.add(mesh);
}

// The bolt itself: one grid whose vertices are a pure function of the line clock.
const clothGeo = new THREE.PlaneGeometry(CLOTH_LEN, CLOTH_W, 130, 10);
clothGeo.rotateX(-Math.PI / 2);
const cpos = clothGeo.attributes.position;
const baseX = new Float32Array(cpos.count);
const baseZ = new Float32Array(cpos.count);
for (let i = 0; i < cpos.count; i++) {
  baseX[i] = cpos.getX(i);
  baseZ[i] = cpos.getZ(i);
}
const clothMat = new THREE.MeshStandardMaterial({ color: 0xb0502a, roughness: 0.8, metalness: 0.02, side: THREE.DoubleSide, flatShading: true, transparent: true });
const cloth = new THREE.Mesh(clothGeo, clothMat);
scene.add(cloth);

// Heat shimmer: faint warm wisps rising off the platen while it is hot.
const WISPS = 64;
const wispPos = new Float32Array(WISPS * 3);
const wispGeo = new THREE.BufferGeometry();
wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPos, 3));
const wispTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(205, 187, 160, 0.9)');
  gr.addColorStop(1, 'rgba(205, 187, 160, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const wispMat = new THREE.PointsMaterial({ map: wispTex, size: 0.55, transparent: true, opacity: 0, depthWrite: false });
const wispPts = new THREE.Points(wispGeo, wispMat);
wispPts.frustumCulled = false;
scene.add(wispPts);
const wisps = [];
for (let i = 0; i < WISPS; i++) wisps.push({ x: 1.6 + (Math.random() - 0.5) * 2.0, z: (Math.random() - 0.5) * 1.2, speed: 0.55 + Math.random() * 0.5, offset: Math.random() });

const seg = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const sm = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const tri01 = (x) => Math.abs((((x % 2) + 2) % 2) - 1);
const backOut = (x) => {
  const c1 = 1.70158;
  const u = x - 1;
  return 1 + (c1 + 1) * u * u * u + c1 * u * u;
};

sampleRibbon(0xb0502a, 5.0, 0.35, 0.5, 0);
sampleRibbon(0xefe4cf, 5.35, -0.15, -0.35, 0.5);

// The released fan comes to rest in the open air right of the pleater, clear of the lifted
// platen, the guide rods, the HUD chip and the copy.
const P0X = 4.4;
const P0Y = 1.75;

function heat(phase) {
  return sm(seg(phase, 3.5, 6.1)) * (1 - sm(seg(phase, 8.8, 12.5)));
}

function poseCloth(phase) {
  const front = CLOTH_LEN * seg(phase, FEED_START, FEED_END);
  const relT = seg(phase, RELEASE_START, RELEASE_START + RELEASE_DUR);
  const spread = FAN_SPREAD * (backOut(relT) + 0.03 * Math.exp(-4 * relT) * Math.sin(14 * relT));
  const hot = heat(phase);
  for (let i = 0; i < cpos.count; i++) {
    const bx = baseX[i];
    const z0 = baseZ[i];
    const s = bx + CLOTH_LEN / 2;
    const u = (CLOTH_LEN - s) / CLOTH_LEN;
    // Flat bolt on the table, lifting into the nip as it nears the rollers.
    const xf = NIP - 0.25 - (s - front);
    let yf = 0.95 + 0.014 * Math.sin(s * 2.4 - phase * 2.2);
    yf += 0.66 * sm((xf - (NIP - 2.5)) / 2.3);
    // Knife-pleated stack standing behind the rollers.
    const depth = Math.max(0, front - s);
    const xp = NIP + 0.25 + depth * 0.33;
    const yp = 0.95 + tri01((depth * PLEATS * 2) / CLOTH_LEN) * PLEAT_H;
    const m = sm(seg(front - s, 0, 0.6));
    let x = xf + (xp - xf) * m;
    let y = yf + (yp - yf) * m;
    // Released fan: the knife folds radiate from one pivot, each crease alternating between
    // the hub and the rim, so the ribbon opens into a pleated arc and holds there.
    const theta = FAN_BASE + u * spread;
    const fold = tri01(u * PLEATS * 2);
    const rr = FAN_HUB + (FAN_RADIUS - FAN_HUB) * fold;
    const fx = P0X + Math.cos(theta) * rr;
    const fy = P0Y + Math.sin(theta) * rr;
    const fr = sm(seg(phase - RELEASE_START - u * STAGGER, 0, 0.55));
    x += (fx - x) * fr;
    y += (fy - y) * fr;
    cpos.setX(i, x);
    cpos.setY(i, y);
    cpos.setZ(i, z0 + (fold - 0.5) * 0.22 * fr);
  }
  cpos.needsUpdate = true;
  clothGeo.computeVertexNormals();
  let opacity;
  if (phase < 0) opacity = sm(seg(phase, FADE_IN[0] - LOOP, FADE_IN[1] - LOOP));
  else if (phase < FADE_OUT[0]) opacity = 1;
  else opacity = 1 - sm(seg(phase, FADE_OUT[0], FADE_OUT[1]));
  clothMat.opacity = opacity;
}

function update(phase) {
  poseCloth(phase);
  lowerRoller.rotation.y = -phase * 5;
  upperRoller.rotation.y = phase * 5;
  const downW = sm(seg(phase, PLATEN_DOWN[0], PLATEN_DOWN[1])) * (1 - sm(seg(phase, BAKE_END, 9.1)));
  platenGroup.position.y = 3.3 - 0.81 * downW;
  const hot = heat(phase);
  platen.material.emissiveIntensity = 1.25 * hot;
  glowLight.intensity = 16 * hot;
  wispMat.opacity = 0.3 * hot;
  for (let i = 0; i < WISPS; i++) {
    const w = wisps[i];
    const cyc = ((phase * w.speed + w.offset) % 1 + 1) % 1;
    wispPos[i * 3] = w.x + Math.sin(phase * 1.7 + w.offset * 9) * 0.3;
    wispPos[i * 3 + 1] = 2.55 + cyc * 2.1;
    wispPos[i * 3 + 2] = w.z + Math.cos(phase * 1.3 + w.offset * 7) * 0.25;
  }
  wispGeo.attributes.position.needsUpdate = true;
  const temp = Math.round(23 + 162 * hot);
  let label;
  if (phase < FEED_START) label = '01 · CLOTH LOADED';
  else if (phase < FEED_END) label = '02 · FEEDING THE PLEATER';
  else if (phase < BAKE_END) label = '03 · HEAT SET';
  else if (phase < FADE_OUT[0]) label = '04 · RELEASED · PLEAT SET';
  else label = '05 · CLEARING THE LINE';
  stageEl.textContent = `${label} · ${temp} °C`;
}

function frame(nowMs) {
  const raw = (nowMs / 1000) % LOOP;
  update(raw >= WRAP_AT ? raw - LOOP : raw);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// Paint the composed opening state before any animation frame can be captured.
update(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
