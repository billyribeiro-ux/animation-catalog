/**
 * Instanced hexagonal audio spectrum equalizer.
 *
 * Builds an axial hexagonal lattice of 331 prism columns paired with floating luminous peak-hold
 * caps across two InstancedMesh draw calls. A procedural multi-band rhythmic synthesizer drives
 * sub-bass pulses, sweeping mid-band formants and outer treble shimmer in real time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const HEX_RINGS = 10; // concentric hexagonal rings around the center (10 -> 331 columns)
const HEX_RADIUS = 0.45; // circumradius of each hexagonal prism column
const HEX_GAP = 1.14; // lattice spacing multiplier between adjacent hex centers
const BPM = 124; // rhythmic tempo driving bass kicks and harmonic sweeps
const MAX_HEIGHT = 6.2; // maximum prism height at 0 dBFS peak
const PEAK_DECAY = 2.6; // peak-hold gravity fall speed in world units per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const dbEls = [...document.querySelectorAll('[data-db]')];
const fillEls = [...document.querySelectorAll('[data-fill]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const bgColor = new THREE.Color('#0b0a0e');
scene.background = bgColor;
scene.fog = new THREE.FogExp2(bgColor, 0.022);

const camera = new THREE.PerspectiveCamera(35, stage.clientWidth / stage.clientHeight, 0.5, 120);
camera.position.set(16.5, 13.8, 19.5);
camera.lookAt(0, 1.4, 0);

// Warm-vs-cool studio lighting highlights the hexagonal bevels crisply.
scene.add(new THREE.HemisphereLight(0xffdcb8, 0x161224, 0.65));

const keyLight = new THREE.DirectionalLight(0xfff1e2, 2.1);
keyLight.position.set(14, 24, 12);
scene.add(keyLight);

const backLight = new THREE.DirectionalLight(0x3ad6ff, 1.2);
backLight.position.set(-18, 10, -16);
scene.add(backLight);

// Generate axial hexagonal lattice positions (q, r) with max(|q|, |r|, |q+r|) <= HEX_RINGS.
const SQRT3 = Math.sqrt(3);
const cells = [];
const maxDist = HEX_RINGS * HEX_RADIUS * HEX_GAP * SQRT3;

for (let q = -HEX_RINGS; q <= HEX_RINGS; q++) {
  const rMin = Math.max(-HEX_RINGS, -q - HEX_RINGS);
  const rMax = Math.min(HEX_RINGS, -q + HEX_RINGS);
  for (let r = rMin; r <= rMax; r++) {
    const x = HEX_RADIUS * HEX_GAP * (SQRT3 * q + (SQRT3 * 0.5) * r);
    const z = HEX_RADIUS * HEX_GAP * (1.5 * r);
    const dist = Math.hypot(x, z);
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    const bandNorm = ring / HEX_RINGS;
    const angle = Math.atan2(z, x);
    // Deterministic per-column micro-variation so adjacent columns feel organic.
    const seed = Math.abs(Math.sin(q * 12.9898 + r * 78.233) * 43758.5453) % 1;
    cells.push({ x, z, dist, bandNorm, angle, seed, level: 0.25, peak: 0.4 });
  }
}

const COUNT = cells.length;

// Anchored hexagonal prism geometry extending from y = 0 upward to y = 1.
const colGeo = new THREE.CylinderGeometry(HEX_RADIUS * 0.94, HEX_RADIUS * 0.97, 1.0, 6);
colGeo.translate(0, 0.5, 0);

const colMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  metalness: 0.35,
  roughness: 0.32,
});

const capGeo = new THREE.CylinderGeometry(HEX_RADIUS * 0.95, HEX_RADIUS * 0.95, 0.14, 6);
const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

const columns = new THREE.InstancedMesh(colGeo, colMat, COUNT);
const caps = new THREE.InstancedMesh(capGeo, capMat, COUNT);
columns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
caps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

const initMat = new THREE.Matrix4();
const initColor = new THREE.Color();
for (let i = 0; i < COUNT; i++) {
  initMat.makeTranslation(cells[i].x, 0, cells[i].z);
  columns.setMatrixAt(i, initMat);
  columns.setColorAt(i, initColor);
  caps.setMatrixAt(i, initMat);
  caps.setColorAt(i, initColor);
}
columns.instanceColor.setUsage(THREE.DynamicDrawUsage);
caps.instanceColor.setUsage(THREE.DynamicDrawUsage);
scene.add(columns, caps);

// Frequency-spectrum palette: crimson-ember sub-bass -> warm gold mids -> electric cyan treble.
const cBass = new THREE.Color('#ff4824');
const cMid = new THREE.Color('#ffb845');
const cTreble = new THREE.Color('#34e4ff');

function sampleSpectrumColor(bandNorm, energy, isCap, outArr, offset) {
  let r;
  let g;
  let b;
  if (bandNorm < 0.52) {
    const u = bandNorm / 0.52;
    r = cBass.r + (cMid.r - cBass.r) * u;
    g = cBass.g + (cMid.g - cBass.g) * u;
    b = cBass.b + (cMid.b - cBass.b) * u;
  } else {
    const u = (bandNorm - 0.52) / 0.48;
    r = cMid.r + (cTreble.r - cMid.r) * u;
    g = cMid.g + (cTreble.g - cMid.g) * u;
    b = cMid.b + (cTreble.b - cMid.b) * u;
  }

  if (isCap) {
    const glow = 0.68 + 0.38 * energy;
    outArr[offset] = Math.min(1, r * glow + 0.12 * energy);
    outArr[offset + 1] = Math.min(1, g * glow + 0.10 * energy);
    outArr[offset + 2] = Math.min(1, b * glow + 0.10 * energy);
  } else {
    // Rich dark metallic shaft brightening toward the top energy.
    const body = 0.16 + 0.62 * energy;
    outArr[offset] = r * body + 0.04;
    outArr[offset + 1] = g * body + 0.035;
    outArr[offset + 2] = b * body + 0.05;
  }
}

// Procedural rhythmic audio spectrum energy for a cell at wall-clock time t.
function evaluateAudioEnergy(cell, t) {
  const beat = (t * BPM) / 60;
  const beatFrac = beat - Math.floor(beat);
  const kick = Math.exp(-beatFrac * 5.2);
  const offbeat = Math.exp(-(((beat + 0.5) % 1) * 6.5));

  const b = cell.bandNorm;
  const a = cell.angle;

  // Sub-bass center kick pulse (inner rings).
  const subWeight = Math.exp(-((b / 0.34) ** 2));
  const sub = subWeight * (0.32 + 0.72 * kick);

  // Sweeping melodic mid-frequency ring travelling outward & rotating around the disc.
  const formantCenter = 0.38 + 0.26 * Math.sin(t * 1.65);
  const midWeight = Math.exp(-(((b - formantCenter) / 0.24) ** 2));
  const angularLobes = 0.5 + 0.5 * Math.cos(a * 3.0 - t * 2.5 + b * 4.5);
  const mid = midWeight * (0.28 + 0.66 * angularLobes * (0.55 + 0.45 * offbeat));

  // Crisp outer treble harmonics & hi-hat shimmer.
  const trebleWeight = Math.exp(-(((b - 0.84) / 0.22) ** 2));
  const shimmer = 0.5 + 0.5 * Math.sin(t * 9.0 + cell.seed * 24.0 + a * 5.0);
  const treble = trebleWeight * (0.14 + 0.54 * shimmer * (0.4 + 0.6 * offbeat));

  // Traveling radial shockwave on each downbeat.
  const wavePos = (beatFrac * 1.25) % 1.25;
  const ripple = Math.exp(-(((b - wavePos) / 0.13) ** 2)) * 0.34 * (1 - b * 0.45);

  return Math.max(0.05, Math.min(1.0, sub + mid + treble + ripple + cell.seed * 0.05));
}

const colMatArr = columns.instanceMatrix.array;
const colColArr = columns.instanceColor.array;
const capMatArr = caps.instanceMatrix.array;
const capColArr = caps.instanceColor.array;

const bandSums = new Float32Array(5);
const bandCounts = new Float32Array(5);

function renderFrame(seconds, dt) {
  bandSums.fill(0);
  bandCounts.fill(0);

  const smooth = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.2) * 18) : 1;

  for (let i = 0; i < COUNT; i++) {
    const cell = cells[i];
    const targetEnergy = evaluateAudioEnergy(cell, seconds);

    // Fast attack, smooth release like a real studio spectrum analyzer.
    if (dt === 0) {
      cell.level = targetEnergy;
      cell.peak = Math.min(1.0, targetEnergy + 0.08 + cell.seed * 0.06);
    } else {
      const rate = targetEnergy > cell.level ? Math.min(1, smooth * 1.4) : smooth * 0.55;
      cell.level += (targetEnergy - cell.level) * rate;
      const targetHeight = 0.25 + cell.level * MAX_HEIGHT;
      const peakHeight = Math.max(targetHeight + 0.22, cell.peak * MAX_HEIGHT - PEAK_DECAY * dt);
      cell.peak = peakHeight / MAX_HEIGHT;
    }

    const height = 0.24 + cell.level * MAX_HEIGHT;
    const capY = Math.max(height + 0.16, cell.peak * MAX_HEIGHT);

    // Update column matrix (scale Y + position).
    const m = i * 16;
    colMatArr[m] = 1;
    colMatArr[m + 5] = height;
    colMatArr[m + 10] = 1;
    colMatArr[m + 12] = cell.x;
    colMatArr[m + 13] = 0;
    colMatArr[m + 14] = cell.z;

    // Update floating luminous peak-hold cap matrix.
    capMatArr[m] = 1;
    capMatArr[m + 5] = 1;
    capMatArr[m + 10] = 1;
    capMatArr[m + 12] = cell.x;
    capMatArr[m + 13] = capY;
    capMatArr[m + 14] = cell.z;

    sampleSpectrumColor(cell.bandNorm, cell.level, false, colColArr, i * 3);
    sampleSpectrumColor(cell.bandNorm, Math.min(1, cell.peak), true, capColArr, i * 3);

    const bucket = Math.min(4, Math.floor(cell.bandNorm * 5));
    bandSums[bucket] += cell.level;
    bandCounts[bucket] += 1;
  }

  columns.instanceMatrix.needsUpdate = true;
  columns.instanceColor.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  caps.instanceColor.needsUpdate = true;

  // Update synchronized 5-band console meters.
  for (let b = 0; b < 5; b++) {
    const avg = bandCounts[b] > 0 ? bandSums[b] / bandCounts[b] : 0;
    const db = Math.round(-30 + avg * 30);
    dbEls[b].textContent = `${db >= 0 ? '0' : db} dB`;
    fillEls[b].style.transform = `scaleX(${Math.max(0.06, Math.min(1, avg * 1.25))})`;
  }

  // Smooth elevated studio camera orbit framed right-of-center so copy stays completely clear.
  const camAngle = 0.68 + seconds * 0.26;
  const camDist = maxDist * 2.95;
  const camX = Math.cos(camAngle) * camDist;
  const camY = 14.5 + Math.sin(seconds * 0.45) * 1.1;
  const camZ = Math.sin(camAngle) * camDist;
  // Offset look-at target along the camera's left vector (-right) so the hex array sits right-of-center.
  const rightX = Math.sin(camAngle);
  const rightZ = -Math.cos(camAngle);
  camera.position.set(camX, camY, camZ);
  camera.lookAt(-rightX * 5.4, 1.4, -rightZ * 5.4);

  renderer.render(scene, camera);
}

// Synchronous warm start at t = 0.85s so frame 0 lands mid-beat with rich relief.
renderFrame(0.85, 0);

let lastMs = performance.now();
const startMs = lastMs;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.max(0.001, (now - lastMs) * 0.001);
  lastMs = now;
  renderFrame(0.85 + (now - startMs) * 0.001, dt);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
