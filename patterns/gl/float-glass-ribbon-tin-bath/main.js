/**
 * Float glass on a tin bath.
 *
 * Molten glass pours from a kiln spout onto a bath of liquid tin, spreads into a glowing
 * amber ribbon that floats the length of the bath, then grades from ember orange to a
 * mirror-flat clear sheet at the cold end while the bath readout cools. Every position,
 * material and readout is a pure function of the loop clock, so the page warm-starts,
 * holds and restarts without keeping state.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SPREAD_TIME = 2.9;  // seconds the ribbon takes to span the bath
const STREAM_END = 2.6;   // second the pour starts to thin out
const STREAM_GONE = 3.05; // second the pour has vanished
const COOL_START = 2.55;  // second the grade from ember to clear glass begins
const COOL_END = 3.45;    // second the sheet is fully cool and flat
const STAGE_FLOAT = 1.5;  // second the readout flips from Pour to Float
const STAGE_COOL = 2.85;  // second the readout flips from Float to Cool
const TEMP_HOT = 1100;    // degrees C the readout shows while the glass pours
const TEMP_COLD = 620;    // degrees C the readout settles on once the sheet sets
const HOLD = 3.3;         // seconds the finished sheet holds before the loop restarts
const FADE = 0.65;        // seconds of fade to black around the loop restart
const POUR_X = -7.9;      // x where the stream lands on the tin
const HEAD_X = 8.8;       // x where the front of the ribbon finishes
const SHEET_W = 5.4;      // ribbon width across the bath at full spread
const SHEET_T = 0.3;      // ribbon thickness once it has flattened
const LOOP = COOL_END + HOLD + FADE;
// ---------------------------------------------------------------------------------------------

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const fillEl = document.querySelector('[data-fill]');
const veilEl = document.querySelector('[data-veil]');
const stageEls = {
  pour: document.querySelector('[data-stage="pour"]'),
  float: document.querySelector('[data-stage="float"]'),
  cool: document.querySelector('[data-stage="cool"]'),
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

// Warm hall backdrop: a vertical gradient with a hot bloom behind the kiln end, matched to
// the floor colour at the horizon so floor and backdrop meet without a seam.
function backgroundTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#120e0b');
  grad.addColorStop(0.16, '#1b140e');
  grad.addColorStop(0.34, '#271a10');
  grad.addColorStop(0.6, '#170f0a');
  grad.addColorStop(1, '#0e0a08');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 512);
  const bloom = g.createRadialGradient(3, 190, 0, 3, 190, 200);
  bloom.addColorStop(0, 'rgba(255, 122, 42, 0.2)');
  bloom.addColorStop(1, 'rgba(255, 122, 42, 0)');
  g.fillStyle = bloom;
  g.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
scene.background = backgroundTexture();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 6.4, 16.2);
camera.lookAt(0, 1.7, 0);

function radialTexture(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Static structure: hall floor, tin bath, kiln, exit tunnel --------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshBasicMaterial({ color: '#1b140e' })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -1.1, 150);
scene.add(floor);

const tinMat = new THREE.MeshStandardMaterial({ color: '#c6cdd3', metalness: 1, roughness: 0.16, envMapIntensity: 0.9 });
const tin = new THREE.Mesh(new THREE.BoxGeometry(19, 1.1, 8.8), tinMat);
tin.position.set(0, -0.55, 0);
scene.add(tin);

const kerbMat = new THREE.MeshStandardMaterial({ color: '#2a221c', roughness: 0.9, metalness: 0.1, envMapIntensity: 0.25 });
for (const z of [-4.6, 4.6]) {
  const kerb = new THREE.Mesh(new THREE.BoxGeometry(20.4, 1.65, 0.8), kerbMat);
  kerb.position.set(0, -0.275, z);
  scene.add(kerb);
}
for (const x of [-9.85, 9.85]) {
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.65, 9.2), kerbMat);
  cap.position.set(x, -0.275, 0);
  scene.add(cap);
}

const kilnMat = new THREE.MeshStandardMaterial({ color: '#221a15', roughness: 0.95, metalness: 0.05, envMapIntensity: 0.15 });
const kiln = new THREE.Mesh(new THREE.BoxGeometry(2.7, 4.8, 7.2), kilnMat);
kiln.position.set(-11.5, 1.3, 0);
scene.add(kiln);

const mouthMat = new THREE.MeshStandardMaterial({ color: '#1a0d05', emissive: '#ff7b2a', emissiveIntensity: 2.2, roughness: 0.6 });
const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), mouthMat);
mouth.rotation.y = Math.PI / 2;
mouth.position.set(-10.14, 2.0, 0);
scene.add(mouth);

const tunnelMat = new THREE.MeshStandardMaterial({ color: '#191512', roughness: 0.9, metalness: 0.05, envMapIntensity: 0.15 });
const tunnel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 6.4), tunnelMat);
tunnel.position.set(11.2, -0.05, 0);
scene.add(tunnel);
const mouthCold = new THREE.Mesh(
  new THREE.PlaneGeometry(2.2, 0.95),
  new THREE.MeshStandardMaterial({ color: '#060505', roughness: 0.9 })
);
mouthCold.rotation.y = -Math.PI / 2;
mouthCold.position.set(9.91, 0.53, 0);
scene.add(mouthCold);

// --- The machine's moving parts: chute, stream, ribbon, head bulge, glow ----------------------
const chuteMat = new THREE.MeshStandardMaterial({ color: '#3d332c', metalness: 0.85, roughness: 0.35, envMapIntensity: 0.8 });
const chute = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 0.85), chuteMat);
chute.position.set(-8.9, 3.05, 0);
chute.rotation.z = -0.26;
scene.add(chute);
const lip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.8), chuteMat);
lip.position.set(-7.62, 2.62, 0);
lip.rotation.z = -0.26;
scene.add(lip);

const streamMat = new THREE.MeshStandardMaterial({
  color: '#200800', emissive: '#ff6a18', emissiveIntensity: 2.4, roughness: 0.5,
  transparent: true, opacity: 1, side: THREE.DoubleSide,
});
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 12, 1, true), streamMat);
stream.renderOrder = 3;
scene.add(stream);
const splash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), streamMat);
splash.renderOrder = 3;
scene.add(splash);

const C_EMBER = new THREE.Color('#ff4d00');
const C_BLACK = new THREE.Color('#000000');
const C_BODY_HOT = new THREE.Color('#ff7c1e');
const C_BODY_COLD = new THREE.Color('#c9e8e2');
const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#ff7c1e',
  emissive: '#ff4d00',
  emissiveIntensity: 2.6,
  roughness: 0.38,
  metalness: 0,
  transparent: true,
  opacity: 0.96,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  envMapIntensity: 0.35,
  depthWrite: false,
});
const ribbon = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glassMat);
ribbon.renderOrder = 2;
scene.add(ribbon);
const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), glassMat);
bulge.renderOrder = 2;
scene.add(bulge);

const glowMat = new THREE.MeshBasicMaterial({
  map: radialTexture(256, 'rgba(255,145,52,0.9)', 'rgba(255,145,52,0)'),
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const underglow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
underglow.rotation.x = -Math.PI / 2;
underglow.position.y = 0.045;
underglow.renderOrder = 1;
scene.add(underglow);

const glowSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture(128, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
    color: '#ff8a30',
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  })
);
glowSprite.scale.set(6.2, 3.4, 1);
glowSprite.position.set(-8.7, 1.6, 0.3);
glowSprite.renderOrder = 5;
scene.add(glowSprite);

// --- Lights -----------------------------------------------------------------------------------
const sun = new THREE.DirectionalLight('#ffe2c0', 1.1);
sun.position.set(6, 12, 9);
scene.add(sun);
scene.add(new THREE.HemisphereLight('#5a4636', '#120d0a', 0.55));
const hotLight = new THREE.PointLight('#ff7a2a', 60, 0, 2);
hotLight.position.set(-8.3, 2.2, 0.6);
scene.add(hotLight);
const coolLight = new THREE.PointLight('#8fc6d8', 20, 0, 2);
coolLight.position.set(10.6, 1.6, 1.5);
scene.add(coolLight);

// --- Grade and per-frame update ---------------------------------------------------------------
function grade(hot) {
  glassMat.emissive.lerpColors(C_EMBER, C_BLACK, 1 - hot);
  glassMat.emissiveIntensity = 0.06 + 2.6 * hot;
  glassMat.color.lerpColors(C_BODY_COLD, C_BODY_HOT, hot);
  glassMat.opacity = 0.96 - 0.46 * (1 - hot);
  glassMat.roughness = 0.38 - 0.33 * (1 - hot);
  glassMat.envMapIntensity = 0.35 + 1.25 * (1 - hot);
}

let lastStage = '';
function update(t) {
  const streamAmt = smooth(0.06, 0.5, t) * (1 - smooth(STREAM_END, STREAM_GONE, t));
  const p = clamp01(t / SPREAD_TIME);
  const len = Math.max(0.001, (HEAD_X - POUR_X) * Math.pow(p, 1.35));
  const w = 1.2 + (SHEET_W - 1.2) * smooth(0.04, 0.82, p);
  const thick = 0.55 + (SHEET_T - 0.55) * p;
  const hot = 1 - smooth(COOL_START, COOL_END, t);

  ribbon.visible = len > 0.02;
  ribbon.scale.set(len, thick, w);
  ribbon.position.set(POUR_X + len / 2, thick / 2, 0);

  bulge.visible = len > 0.3 && hot > 0.03;
  if (bulge.visible) {
    bulge.scale.set(2.4, thick * 1.3, w * 1.02);
    bulge.position.set(POUR_X + len - 0.2, thick * 0.5, 0);
  }

  underglow.visible = hot > 0.02 && len > 0.3;
  if (underglow.visible) {
    underglow.scale.set(len * 1.14, w * 1.4, 1);
    underglow.position.x = POUR_X + len / 2;
  }
  glowMat.opacity = 0.42 * hot;

  const sl = 2.3 * streamAmt;
  stream.visible = streamAmt > 0.01;
  if (stream.visible) {
    const thin = 0.55 + 0.45 * streamAmt;
    stream.scale.set(thin, Math.max(sl, 0.001), thin);
    stream.position.set(POUR_X, 2.5 - sl / 2, 0);
  }
  streamMat.opacity = Math.min(1, streamAmt * 1.5);
  splash.visible = streamAmt > 0.05;
  if (splash.visible) {
    const pulse = 0.8 + 0.3 * Math.sin(t * 9);
    splash.scale.set(1.5 * pulse, 0.5 * pulse, 1.2 * pulse);
    splash.position.set(POUR_X, 0.18, 0);
  }

  mouthMat.emissiveIntensity = 0.9 + 1.5 * hot + 0.6 * streamAmt;
  glowSprite.material.opacity = 0.2 + 0.55 * hot + 0.2 * streamAmt;
  hotLight.intensity = 18 + 120 * hot + 45 * streamAmt;

  grade(hot);

  // Readouts: the temperature tracks the colour grade, the bar tracks the whole pass.
  const coolP = smooth(1.2, COOL_END, t);
  tempEl.textContent = Math.round(TEMP_HOT + (TEMP_COLD - TEMP_HOT) * coolP).toLocaleString('en-US');
  fillEl.style.transform = `scaleX(${clamp01(t / COOL_END).toFixed(3)})`;
  const name = t < STAGE_FLOAT ? 'pour' : t < STAGE_COOL ? 'float' : 'cool';
  if (name !== lastStage) {
    for (const key of Object.keys(stageEls)) stageEls[key].classList.toggle('on', key === name);
    lastStage = name;
  }
  const veil = t > LOOP - FADE ? (t - (LOOP - FADE)) / FADE : 0;
  veilEl.style.opacity = veil.toFixed(3);
}

update(0);
renderer.render(scene, camera);

// Start the clock once the fonts are ready, so the loop time and the gate's clock agree.
let startAt = null;
let started = false;
function frame(now) {
  if (startAt === null) startAt = now;
  const t = ((now - startAt) / 1000) % LOOP;
  update(t);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  if (started) return;
  started = true;
  requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
