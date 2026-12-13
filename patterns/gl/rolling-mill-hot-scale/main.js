/**
 * Rolling mill, hot scale. A scroll-scrubbed three.js scene: a cherry-hot bloom feeds into a
 * two-high rolling stand, squeezes from 62 mm to 26 mm at the bite while mill scale bursts off
 * the nip in sparks, and runs out the far side as a long strip cooling from cherry to gray.
 *
 * The slab is one deformed lattice whose stations stretch and cool as they cross the roll
 * plane; the spark pool is seeded so its flight is a pure function of scroll progress, which
 * lets every captured stop settle. The camera holds a fixed distance, drifts sideways through
 * the bite and swings past the stand to the exit side for the last stop, keeping the stand and
 * the workpiece composed with the hot end of the strip clear of the housing.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;        // seconds the scene lags behind the scroll
const SLAB_LENGTH = 6.5;  // bloom length in scene units
const HEAD_START = -3.6;  // where the bloom's nose sits at progress 0
const TRAVEL = 11.0;      // feed distance the scroll runs the bloom through
const STRETCH = 2.6;      // exit speed over entry speed; how far the strip runs past the stand
const PASS_LINE = -0.13;  // y of the slab's bottom face (the roll parting line)
const ENTRY_TH = 0.62;    // bloom thickness in scene units (62 mm on the readout)
const EXIT_TH = 0.26;     // strip thickness = the roll gap (26 mm on the readout)
const COOL_DIST = 6.0;    // distance past the nip over which cherry heat fades to gray
const SEG = 56;           // stations along the slab
const SPARKS = 1300;      // size of the mill-scale spark pool
const SPARK_TSCALE = 3.3; // seconds of spark flight per unit of scroll progress
const ROLL_R = 0.85;      // roll radius
// ---------------------------------------------------------------------------------------------

const BITE = -HEAD_START / TRAVEL;                    // progress where the nose reaches the rolls
const TAIL_OUT = (SLAB_LENGTH - HEAD_START) / TRAVEL; // progress where the tail clears the rolls

const stage = document.querySelector('.stage');
const statusEl = document.querySelector('[data-status]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0d10');
scene.fog = new THREE.FogExp2('#0b0d10', 0.02);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(-2.1, 2.5, 8.4);

// Lights. Directional + hemisphere stay low; the glow point light works in physical units and
// carries the cherry heat onto the rolls, the housing and the floor.
const key = new THREE.DirectionalLight('#ffd9b0', 1.05);
key.position.set(6, 9, 6);
scene.add(key);
const work = new THREE.DirectionalLight('#c8d8e8', 0.75);
work.position.set(-5, 10, 4);
scene.add(work);
const rim = new THREE.DirectionalLight('#3e5468', 0.9);
rim.position.set(-7, 3, -9);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#39434e', '#0a0b0d', 0.5));
const glow = new THREE.PointLight('#ff5a18', 62, 30, 2);
glow.position.set(HEAD_START, 0.6, 0);
scene.add(glow);

// --- Materials --------------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rollTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#3a3f46';
  g.fillRect(0, 0, 128, 512);
  const rand = mulberry32(77);
  for (let i = 0; i < 220; i++) {
    const y = rand() * 512;
    const l = 30 + rand() * 40;
    g.fillStyle = `rgba(${l + 18}, ${l + 20}, ${l + 26}, ${0.12 + rand() * 0.2})`;
    g.fillRect(0, y, 128, 1 + rand() * 4);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(12, 13, 15, ${0.2 + rand() * 0.25})`;
    g.fillRect(0, rand() * 512, 128, 2 + rand() * 7);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const steelDark = new THREE.MeshStandardMaterial({ color: '#191c21', metalness: 0.62, roughness: 0.42, envMapIntensity: 0.5 });
const steelMid = new THREE.MeshStandardMaterial({ color: '#22262c', metalness: 0.7, roughness: 0.5, envMapIntensity: 0.35 });
const floorMat = new THREE.MeshStandardMaterial({ color: '#121417', metalness: 0.25, roughness: 0.8, envMapIntensity: 0.15 });
const rollMat = new THREE.MeshStandardMaterial({ map: rollTexture(), color: '#b6bcc4', metalness: 0.88, roughness: 0.3, envMapIntensity: 0.9 });

// --- The mill ---------------------------------------------------------------------------------
const rollGeo = new THREE.CylinderGeometry(ROLL_R, ROLL_R, 3.2, 44);
rollGeo.rotateX(Math.PI / 2);
const rollTop = new THREE.Mesh(rollGeo, rollMat);
rollTop.position.set(0, ROLL_R + EXIT_TH / 2, 0);
const rollBottom = new THREE.Mesh(rollGeo, rollMat);
rollBottom.position.set(0, -(ROLL_R + EXIT_TH / 2), 0);
scene.add(rollTop, rollBottom);

const housing = new THREE.Group();
[-2.05, 2.05].forEach((z) => {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.8, 0.55), steelDark);
  frame.position.set(0, 0.3, z);
  housing.add(frame);
});
const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 4.3), steelDark);
beam.position.set(0, 2.55, 0);
housing.add(beam);
const screwGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.1, 14);
[[-0.45, 1.0], [0.45, 1.0], [-0.45, -1.0], [0.45, -1.0]].forEach(([x, z]) => {
  const screw = new THREE.Mesh(screwGeo, steelMid);
  screw.position.set(x, 2.1, z);
  housing.add(screw);
  const nut = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.44), steelMid);
  nut.position.set(x, 2.7, z);
  housing.add(nut);
});
const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 4.4), steelDark);
base.position.set(0, -1.95, 0);
housing.add(base);
scene.add(housing);

// Roller tables on both sides, one instanced mesh.
const rollerGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.55, 12);
rollerGeo.rotateX(Math.PI / 2);
const rollerMat = new THREE.MeshStandardMaterial({ color: '#2a2e34', metalness: 0.75, roughness: 0.45, envMapIntensity: 0.3 });
const rollerCount = 36;
const rollers = new THREE.InstancedMesh(rollerGeo, rollerMat, rollerCount);
{
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let x = -13.6; x <= -0.8 && i < rollerCount; x += 0.8) {
    dummy.position.set(x, PASS_LINE - 0.155, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    rollers.setMatrixAt(i++, dummy.matrix);
  }
  for (let x = 0.8; x <= 14 && i < rollerCount; x += 0.8) {
    dummy.position.set(x, PASS_LINE - 0.155, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    rollers.setMatrixAt(i++, dummy.matrix);
  }
  while (i < rollerCount) {
    dummy.position.set(0, -60, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    rollers.setMatrixAt(i++, dummy.matrix);
  }
  rollers.instanceMatrix.needsUpdate = true;
}
scene.add(rollers);

[-1.0, 1.0].forEach((z) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.1, 0.14), steelMid);
  rail.position.set(0.2, PASS_LINE - 0.34, z);
  scene.add(rail);
});
for (let x = -12; x <= 12; x += 4) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 2.0), steelMid);
  leg.position.set(x, -1.35, 0);
  scene.add(leg);
}

const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -2.2, -4);
scene.add(floor);

// Distant bay: columns, a girder and warm work lamps silhouetted in the fog.
const backdrop = new THREE.Group();
for (let x = -15; x <= 15; x += 6) {
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9, 0.55), steelMid);
  col.position.set(x + 1.3, 1.3, -10);
  backdrop.add(col);
}
const girder = new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 0.4), steelMid);
girder.position.set(1.3, 4.9, -10);
backdrop.add(girder);
const lampMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
for (let x = -13; x <= 13; x += 4.3) {
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampMat);
  lamp.position.set(x + 1.3, 4.45, -10);
  backdrop.add(lamp);
}
scene.add(backdrop);

// --- The slab: a deformed lattice with a per-station heat attribute ---------------------------
const STATIONS = SEG + 1;
const SLAB_W = 1.7;
const HW = SLAB_W / 2;
const capBase = 4 * STATIONS * 2;
const slabVertCount = capBase + 8;
const slabPos = new Float32Array(slabVertCount * 3);
const slabNrm = new Float32Array(slabVertCount * 3);
const slabHeat = new Float32Array(slabVertCount);

const stripN = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
for (let s = 0; s < 4; s++) {
  for (let j = 0; j < STATIONS; j++) {
    for (let k = 0; k < 2; k++) {
      const i = (s * STATIONS + j) * 2 + k;
      slabNrm[i * 3] = stripN[s][0];
      slabNrm[i * 3 + 1] = stripN[s][1];
      slabNrm[i * 3 + 2] = stripN[s][2];
    }
  }
}
for (let c = 0; c < 8; c++) {
  const i = capBase + c;
  slabNrm[i * 3] = c < 4 ? 1 : -1;
  slabNrm[i * 3 + 1] = 0;
  slabNrm[i * 3 + 2] = 0;
}
const slabIndices = [];
for (let s = 0; s < 4; s++) {
  for (let j = 0; j < SEG; j++) {
    const a = (s * STATIONS + j) * 2;
    slabIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}
slabIndices.push(capBase, capBase + 1, capBase + 2, capBase + 1, capBase + 3, capBase + 2);
slabIndices.push(capBase + 4, capBase + 6, capBase + 5, capBase + 5, capBase + 6, capBase + 7);

const slabGeo = new THREE.BufferGeometry();
slabGeo.setAttribute('position', new THREE.BufferAttribute(slabPos, 3).setUsage(THREE.DynamicDrawUsage));
slabGeo.setAttribute('heat', new THREE.BufferAttribute(slabHeat, 1).setUsage(THREE.DynamicDrawUsage));
slabGeo.setAttribute('normal', new THREE.BufferAttribute(slabNrm, 3));
slabGeo.setIndex(slabIndices);
slabGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);

const slabMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    keyDir: { value: new THREE.Vector3(0.55, 0.78, 0.5).normalize() },
    keyTint: { value: new THREE.Color('#ffd9b0') },
    fillTint: { value: new THREE.Color('#8fa2b5') },
    steelTint: { value: new THREE.Color('#767d86') },
  },
  vertexShader: `
    attribute float heat;
    varying float vHeat;
    varying vec3 vNormal;
    varying vec3 vWorld;
    void main() {
      vHeat = heat;
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 keyDir;
    uniform vec3 keyTint;
    uniform vec3 fillTint;
    uniform vec3 steelTint;
    varying float vHeat;
    varying vec3 vNormal;
    varying vec3 vWorld;

    // Display-referred ramp: dull ember -> cherry red -> bright orange -> yellow-white at the nip.
    vec3 heatRamp(float h) {
      vec3 c = mix(vec3(0.10, 0.02, 0.01), vec3(0.45, 0.06, 0.015), smoothstep(0.0, 0.35, h));
      c = mix(c, vec3(0.85, 0.22, 0.04), smoothstep(0.35, 0.7, h));
      c = mix(c, vec3(1.0, 0.45, 0.12), smoothstep(0.7, 1.0, h));
      c = mix(c, vec3(1.0, 0.78, 0.45), smoothstep(1.0, 1.3, h));
      return c;
    }

    vec3 filmCurve(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 n = normalize(vNormal);
      vec3 vdir = normalize(cameraPosition - vWorld);
      float ndl = max(dot(n, keyDir), 0.0);
      float back = max(dot(n, normalize(vec3(-0.6, 0.3, -0.7))), 0.0);
      float hemi = 0.5 + 0.5 * n.y;
      vec3 lit = steelTint * (keyTint * (0.25 + 1.05 * ndl) + fillTint * (0.28 + 0.4 * hemi) + vec3(0.26, 0.34, 0.42) * back);
      float spec = pow(max(dot(reflect(-keyDir, n), vdir), 0.0), 28.0);
      lit += keyTint * spec * 0.4;
      float h = vHeat;
      vec3 litD = pow(filmCurve(lit), vec3(0.4545));
      float glowMask = smoothstep(0.02, 0.3, h);
      vec3 col = mix(litD, heatRamp(h), glowMask * (0.55 + 0.45 * smoothstep(0.3, 1.0, h)));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const slab = new THREE.Mesh(slabGeo, slabMat);
scene.add(slab);

const smooth01 = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

// Material coordinate m (0 = tail, SLAB_LENGTH = nose): rigid before the roll plane, stretched
// by STRETCH once that station has passed through the bite.
function slabX(m, travel) {
  const te = SLAB_LENGTH - m - HEAD_START;
  if (travel <= te) return HEAD_START + travel - (SLAB_LENGTH - m);
  return STRETCH * (travel - te);
}

function heatAt(d) {
  if (d <= 0) return 1;
  const base = 1 - smooth01((d - 0.35) / (COOL_DIST - 0.35));
  const nip = 0.35 * Math.exp(-Math.pow((d - 0.45) / 0.85, 2));
  return Math.min(1.3, base + nip);
}

function updateSlab(travel) {
  for (let j = 0; j < STATIONS; j++) {
    const m = (j / SEG) * SLAB_LENGTH;
    const x = slabX(m, travel);
    const d = Math.max(0, x);
    const th = ENTRY_TH + (EXIT_TH - ENTRY_TH) * smooth01(d / 0.9);
    // Unexited material cools with distance from the furnace: the nose is hottest.
    const h = d > 0 ? heatAt(d) : 0.8 + 0.2 * (m / SLAB_LENGTH);
    const yB = PASS_LINE;
    const yT = PASS_LINE + th;
    const w0 = j * 6;
    slabPos[w0] = x; slabPos[w0 + 1] = yT; slabPos[w0 + 2] = -HW;
    slabPos[w0 + 3] = x; slabPos[w0 + 4] = yT; slabPos[w0 + 5] = HW;
    const b1 = (STATIONS + j) * 6;
    slabPos[b1] = x; slabPos[b1 + 1] = yB; slabPos[b1 + 2] = -HW;
    slabPos[b1 + 3] = x; slabPos[b1 + 4] = yB; slabPos[b1 + 5] = HW;
    const b2 = (2 * STATIONS + j) * 6;
    slabPos[b2] = x; slabPos[b2 + 1] = yB; slabPos[b2 + 2] = HW;
    slabPos[b2 + 3] = x; slabPos[b2 + 4] = yT; slabPos[b2 + 5] = HW;
    const b3 = (3 * STATIONS + j) * 6;
    slabPos[b3] = x; slabPos[b3 + 1] = yB; slabPos[b3 + 2] = -HW;
    slabPos[b3 + 3] = x; slabPos[b3 + 4] = yT; slabPos[b3 + 5] = -HW;
    for (let s = 0; s < 4; s++) {
      const b = (s * STATIONS + j) * 2;
      slabHeat[b] = h;
      slabHeat[b + 1] = h;
    }
    if (j === 0 || j === SEG) {
      const cb = capBase + (j === 0 ? 4 : 0);
      slabPos[cb * 3] = x; slabPos[cb * 3 + 1] = yB; slabPos[cb * 3 + 2] = -HW;
      slabPos[cb * 3 + 3] = x; slabPos[cb * 3 + 4] = yB; slabPos[cb * 3 + 5] = HW;
      slabPos[cb * 3 + 6] = x; slabPos[cb * 3 + 7] = yT; slabPos[cb * 3 + 8] = -HW;
      slabPos[cb * 3 + 9] = x; slabPos[cb * 3 + 10] = yT; slabPos[cb * 3 + 11] = HW;
      for (let c = 0; c < 4; c++) slabHeat[cb + c] = h;
    }
  }
  slabGeo.attributes.position.needsUpdate = true;
  slabGeo.attributes.heat.needsUpdate = true;
}

// --- Mill-scale sparks: a seeded pool whose flight is a pure function of progress -------------
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3);
const sparkCol = new Float32Array(SPARKS * 3);
const spawnP = new Float32Array(SPARKS);
const sparkLife = new Float32Array(SPARKS);
const sparkVel = new Float32Array(SPARKS * 3);
const sparkOrg = new Float32Array(SPARKS * 3);
const sparkTw = new Float32Array(SPARKS);
{
  const rand = mulberry32(20261212);
  for (let i = 0; i < SPARKS; i++) {
    spawnP[i] = BITE + rand() * (TAIL_OUT - BITE);
    sparkLife[i] = 0.4 + rand() * 0.35;
    // Most of the burst flies back and up, on the camera side of the top roll so the fan reads
    // from the upstream stop; the rest carries over the roll crest on the exit side.
    const backward = rand() < 0.55;
    sparkVel[i * 3] = backward ? -(1.5 + rand() * 3.5) : 1.2 + rand() * 3.0;
    sparkVel[i * 3 + 1] = 2.2 + rand() * 5.3;
    sparkVel[i * 3 + 2] = (rand() - 0.5) * 2.2;
    sparkOrg[i * 3] = -0.05 + rand() * 0.2;
    sparkOrg[i * 3 + 1] = 0.05 + rand() * 0.3;
    sparkOrg[i * 3 + 2] = (rand() - 0.5) * 1.5;
    sparkTw[i] = rand() * Math.PI * 2;
  }
}
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
sparkGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);

function sparkSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const sparkMat = new THREE.PointsMaterial({
  size: 0.24,
  map: sparkSprite(),
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  transparent: true,
  sizeAttenuation: true,
  fog: false,
});
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);

// Short streak behind each live spark: a one-segment line from the tip back along its launch
// velocity, additive so it reads as a trail and not a rail.
const trailGeo = new THREE.BufferGeometry();
const trailPos = new Float32Array(SPARKS * 2 * 3);
const trailCol = new Float32Array(SPARKS * 2 * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3).setUsage(THREE.DynamicDrawUsage));
trailGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);
const trailMat = new THREE.LineBasicMaterial({
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  transparent: true,
  depthWrite: false,
  fog: false,
});
const trailLines = new THREE.LineSegments(trailGeo, trailMat);
trailLines.frustumCulled = false;
scene.add(trailLines);

function updateSparks(p) {
  // The burst belongs to the bite: once the tail clears the rolls the spray dies out before the
  // final stop, so the settled run-out frame carries no stray sparks over the strip or the copy.
  const fade = 1 - smooth01((p - TAIL_OUT) / 0.06);
  for (let i = 0; i < SPARKS; i++) {
    const age = (p - spawnP[i]) * SPARK_TSCALE;
    const o = i * 3;
    const t = i * 6;
    if (age <= 0 || age >= sparkLife[i] || fade <= 0) {
      sparkCol[o] = 0;
      sparkCol[o + 1] = 0;
      sparkCol[o + 2] = 0;
      trailCol[t] = 0;
      trailCol[t + 1] = 0;
      trailCol[t + 2] = 0;
      trailCol[t + 3] = 0;
      trailCol[t + 4] = 0;
      trailCol[t + 5] = 0;
      continue;
    }
    const k = age / sparkLife[i];
    let py = sparkOrg[o + 1] + sparkVel[o + 1] * age - 4.8 * age * age;
    if (py < -0.24) py = -0.24;
    const px = sparkOrg[o] + sparkVel[o] * age;
    const pz = sparkOrg[o + 2] + sparkVel[o + 2] * age;
    sparkPos[o] = px;
    sparkPos[o + 1] = py;
    sparkPos[o + 2] = pz;
    const b = Math.pow(1 - k, 1.6) * (0.9 + 0.2 * Math.sin(age * 37 + sparkTw[i])) * fade;
    const r = b * 1.15;
    const g = b * (0.75 * (1 - k) + 0.08);
    const bl = b * (0.45 * (1 - k) + 0.02);
    sparkCol[o] = r;
    sparkCol[o + 1] = g;
    sparkCol[o + 2] = bl;
    const speed = Math.sqrt(sparkVel[o] * sparkVel[o] + sparkVel[o + 1] * sparkVel[o + 1] + sparkVel[o + 2] * sparkVel[o + 2]);
    const back = Math.min(0.3, 0.07 + speed * 0.045) / speed;
    trailPos[t] = px;
    trailPos[t + 1] = py;
    trailPos[t + 2] = pz;
    trailPos[t + 3] = px - sparkVel[o] * back;
    trailPos[t + 4] = py - sparkVel[o + 1] * back;
    trailPos[t + 5] = pz - sparkVel[o + 2] * back;
    trailCol[t] = r * 0.85;
    trailCol[t + 1] = g * 0.85;
    trailCol[t + 2] = bl * 0.85;
    trailCol[t + 3] = 0;
    trailCol[t + 4] = 0;
    trailCol[t + 5] = 0;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.color.needsUpdate = true;
}

// --- Scroll choreography ----------------------------------------------------------------------
const move = { p: 0 };
const captions = gsap.utils.toArray('[data-caption]');
gsap.set(captions, { autoAlpha: 0 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readoutEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
tl.to(move, { p: 1, ease: 'none', duration: 1 }, 0);
tl.fromTo(captions[0], { autoAlpha: 1, yPercent: 0 }, { autoAlpha: 0, yPercent: -6, duration: 0.07, ease: 'power1.in' }, 0.26);
tl.fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power1.out' }, 0.3);
tl.to(captions[1], { autoAlpha: 0, yPercent: -6, duration: 0.06, ease: 'power1.in' }, 0.83);
tl.fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power1.out' }, 0.88);

const STATUS_FEED = 'FEED — BLOOM ON THE TABLE';
const STATUS_BITE = 'THE BITE — REDUCTION 58%';
const STATUS_COOL = 'COOLING — STRIP ON THE RUN-OUT';
let lastStatus = '';

function render() {
  const p = move.p;
  const travel = p * TRAVEL;
  updateSlab(travel);
  updateSparks(p);
  rollTop.rotation.z = travel / ROLL_R;
  rollBottom.rotation.z = -travel / ROLL_R;

  const headX = HEAD_START + travel;
  const tailX = slabX(0, travel);
  if (p < BITE) {
    glow.position.set(headX, 0.6, 0);
    glow.intensity = 62;
  } else if (p < TAIL_OUT) {
    glow.position.set(0.4, 0.8, 0);
    glow.intensity = 150 * (1 + 0.2 * Math.sin(p * 80) + 0.1 * Math.sin(p * 211 + 1.3));
  } else {
    // Dying ember: the glow decays fully by the last stop so the housing face next to the copy
    // stays dark enough to seat the caption.
    const q = smooth01((p - TAIL_OUT) / (1 - TAIL_OUT));
    glow.position.set(Math.min(tailX, 4.5), 0.5, 0);
    glow.intensity = 150 - 120 * q;
  }

  // Crane arc: upstream oblique at the feed (the sight line to the nip passes left of the
  // housing posts, so the bite stays on screen), holding that side through the bite, then
  // swinging past the stand to the exit side by the last stop. From out there every sight line
  // to the run-out clears the front housing post (the post only covers the empty entry side),
  // so the strip reads unbroken: cherry at the tail where it left the rolls, cooling to steel
  // gray across the right half of the frame.
  if (p <= 0.5) {
    camera.position.set(-8.5 + 4.0 * p, 2.7 - 0.25 * p, 3.4 + 3.4 * p);
    camera.lookAt(-0.8 + 1.7 * p, -0.1 + 0.1 * p, 0);
  } else {
    const s = smooth01((p - 0.5) / 0.5);
    camera.position.set(-6.5 + 9.7 * s, 2.575 - 0.375 * s, 5.1 + 2.3 * s);
    camera.lookAt(0.05 + 2.35 * s, -0.05 - 0.15 * s, 0);
  }

  const status = p < BITE - 0.02 ? STATUS_FEED : p < TAIL_OUT ? STATUS_BITE : STATUS_COOL;
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  renderer.render(scene, camera);
}

render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
