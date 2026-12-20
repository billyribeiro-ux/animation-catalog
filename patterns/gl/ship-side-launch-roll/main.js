/**
 * Side launch, scrubbed by scroll.
 *
 * A coaster sits on greened ways above a harbour basin. Scroll knocks the dog shores away,
 * and the whole launch is a pure function of scroll progress: she accelerates down the
 * inclined ways broadside, her bilge meets the water and a wall of spray particles stands
 * up along her run, buoyancy checks her and lifts her off the cradle, she rolls deep to
 * the side she launched toward, then damps back to an easy heel and bobs among fading
 * waves. An ambient wave loop keeps the basin alive at every stop.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;        // scroll track length, viewport heights
const TILT = 0.30;           // greased-ways slope: drop per unit of sideways slide
const WAYS_ANG = Math.atan(TILT); // ways declivity (about 17 deg): the WAYS chip names it while she rides the slip
const RELEASE_AT = 0.14;     // progress where the dog shores fall
const HIT_AT = 0.445;        // progress where the bilge meets the water
const FLOAT_AT = [0.575, 0.655]; // progress window where buoyancy lifts her off the cradle
const FLOAT_KEEL = -1.15;    // floating keel height (draft)
// Heel in degrees once she leaves the ways: level as buoyancy lifts her, deepest at the
// last scroll stop (0.82), then damped to an easy heel. While she rides the slip her tilt
// is the ways declivity (WAYS_ANG), not roll, so the HEEL chip reads 0 there.
const ROLL_KEYS = [[0.575, 0], [0.655, 13], [0.82, 36], [0.96, 5], [1, 5]];
const SLIDE_KEYS = [
  [0.14, -2], [0.26, 1.2], [0.44, 6.4], [0.58, 9.2], [0.7, 10.6], [0.82, 11.2], [1, 11.4],
];
const DISTURB_KEYS = [[0, 0.1], [0.42, 0.12], [0.52, 1], [0.62, 0.8], [0.72, 0.5], [0.82, 0.32], [1, 0.18]];
const WAKE_KEYS = [[0.26, 0], [0.42, 0.55], [0.54, 1], [0.68, 0.6], [0.82, 0.34], [1, 0.16]];
const SPLASH_KEYS = [[0.43, 0], [0.5, 1], [0.58, 0.85], [0.66, 0.4], [0.73, 0]];
const SPRAY_COUNT = 13000;   // particles in the spray wall
const SPRAY_RATE = 50;       // spray-clock seconds per unit of progress
const SPRAY_LIFE = 5.5;      // seconds a spray particle lives
const SPRAY_DELAY = 2.6;     // latest particle release after impact
const CAM_KEYS = [[0, -8.5, 12.5, 23.5], [0.5, -10, 12.2, 30], [1, -11, 11.6, 33.5]];
const LOOK_KEYS = [[0, -5.5, 2.2, 0.5], [0.5, -4, 0.2, 5.5], [1, -5, -0.2, 8]];
const FOV = 44;
// ---------------------------------------------------------------------------------------------

const DEG = Math.PI / 180;
const state = { p: 0, heel: 0 };

const stageEl = document.querySelector('[data-stage]');
const heelEl = document.querySelector('[data-heel]');
const speedEl = document.querySelector('[data-speed]');
const shoresEl = document.querySelector('[data-shores]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const track = (p, keys) => {
  if (p <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (p >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b[0]) {
      const t = (p - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t));
    }
  }
  return last[1];
};
const track3 = (p, keys) => {
  if (p <= keys[0][0]) return keys[0].slice(1);
  const last = keys[keys.length - 1];
  if (p >= last[0]) return last.slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b[0]) {
      const t = smooth(a[0], b[0], p);
      return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
    }
  }
  return last.slice(1);
};
const slideZ = (p) => track(p, SLIDE_KEYS);
const rampTopY = (z) => 1.7 - TILT * (z + 2);
const cradleZ = (p) =>
  p < FLOAT_AT[0] ? slideZ(p) : mix(slideZ(FLOAT_AT[0]), 11.0, smooth(FLOAT_AT[0], 0.84, p));

// --- Renderer and scene -----------------------------------------------------------------------
const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd7dbd9);
scene.fog = new THREE.Fog(0xd7dbd9, 55, 92);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 400);
camera.position.set(-8.5, 12.5, 23.5);
camera.lookAt(-5.5, 2.2, 0.5);

scene.add(new THREE.HemisphereLight(0xccd5d9, 0x33403f, 0.95));
const key = new THREE.DirectionalLight(0xffe9cf, 1.05);
key.position.set(-26, 34, 26);
scene.add(key);
const fillLight = new THREE.DirectionalLight(0xb8c8d2, 0.3);
fillLight.position.set(30, 18, -30);
scene.add(fillLight);

// Raw sRGB colours for the hand-written shaders (their output is not colour-managed).
const srgb = (hex) => {
  const c = new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
};

// --- Sky --------------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uZenith: { value: srgb(0x5d6b76) },
    uHorizon: { value: srgb(0xd7dbd9) },
    uWarm: { value: srgb(0xe3ddd2) },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uWarm;
    varying vec3 vDir;
    void main() {
      float h = normalize(vDir).y;
      vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.5, h), 0.75));
      col = mix(uWarm, col, smoothstep(-0.03, 0.05, h));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), skyMat);
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

// --- Water ------------------------------------------------------------------------------------
const waterUniforms = {
  uTime: { value: 0 },
  uDisturb: { value: 0.1 },
  uWake: { value: 0 },
  uSplash: { value: 0 },
  uHullZ: { value: -2 },
  uDeep: { value: srgb(0x1c3d44) },
  uLit: { value: srgb(0x2f5b62) },
  uSkyRef: { value: srgb(0xa9b8bc) },
  uFoam: { value: srgb(0xedf3f3) },
  uFogCol: { value: srgb(0xd7dbd9) },
  uFogNear: { value: 55 },
  uFogFar: { value: 92 },
};
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterUniforms,
  vertexShader: `
    uniform float uTime;
    uniform float uDisturb;
    varying vec3 vWorld;
    varying vec3 vN;
    varying float vH;
    varying float vAmp;
    void main() {
      vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
      float amp = 0.12 + 0.85 * uDisturb;
      float t = uTime;
      float p1 = wp.x * 0.30 + t * 0.85;
      float p2 = wp.x * 0.57 - wp.z * 0.40 + t * 1.25;
      float p3 = wp.z * 0.80 + t * 1.65;
      float p4 = (wp.x + wp.z) * 1.30 + t * 2.10;
      float c1 = cos(p1), c2 = cos(p2), c3 = cos(p3), c4 = cos(p4);
      float hh = (0.40 * sin(p1) + 0.26 * sin(p2) + 0.20 * sin(p3) + 0.07 * sin(p4)) * amp;
      float dhx = (0.40 * 0.30 * c1 + 0.26 * 0.57 * c2 + 0.07 * 1.30 * c4) * amp;
      float dhz = (-0.26 * 0.40 * c2 + 0.20 * 0.80 * c3 + 0.07 * 1.30 * c4) * amp;
      vN = normalize(vec3(-dhx, 1.0, -dhz));
      vH = hh;
      vAmp = amp;
      vec3 pos = vec3(wp.x, wp.y + hh, wp.z);
      vWorld = pos;
      gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uDeep;
    uniform vec3 uLit;
    uniform vec3 uSkyRef;
    uniform vec3 uFoam;
    uniform vec3 uFogCol;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uTime;
    uniform float uDisturb;
    uniform float uWake;
    uniform float uSplash;
    uniform float uHullZ;
    varying vec3 vWorld;
    varying vec3 vN;
    varying float vH;
    varying float vAmp;
    void main() {
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 N = normalize(vN);
      float fres = pow(1.0 - max(dot(V, N), 0.0), 3.0);
      vec3 col = mix(uDeep, uLit, smoothstep(-0.55, 0.6, vH / max(vAmp, 0.15)));
      col = mix(col, uSkyRef, clamp(fres * 0.72 + 0.06, 0.0, 1.0));
      float crest = smoothstep(0.42, 0.9, vH / max(vAmp, 0.15)) * (0.2 + 0.8 * uDisturb);
      float ripple = 0.7 + 0.3 * sin(vWorld.x * 1.9 + uTime * 1.4) * sin(vWorld.z * 2.3 - uTime * 1.1);
      float dwx = max(abs(vWorld.x) - 11.4, 0.0);
      float dwz = max(abs(vWorld.z - uHullZ) - 3.4, 0.0);
      float wake = (1.0 - smoothstep(0.25, 2.6, max(dwx, dwz))) * uWake;
      float bandz = smoothstep(3.9, 4.7, vWorld.z) * (1.0 - smoothstep(uHullZ + 2.4, uHullZ + 3.6, vWorld.z));
      float bandx = 1.0 - smoothstep(10.6, 12.8, abs(vWorld.x));
      float splash = bandz * bandx * uSplash;
      float foam = clamp((crest * 0.55 + wake * 0.8 + splash * 1.1) * ripple, 0.0, 1.0);
      col = mix(col, uFoam, foam);
      float fogF = smoothstep(uFogNear, uFogFar, distance(cameraPosition, vWorld));
      col = mix(col, uFogCol, fogF);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const waterGeo = new THREE.PlaneGeometry(220, 130, 150, 96);
waterGeo.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(waterGeo, waterMat);
water.position.set(0, -0.02, -20);
scene.add(water);

// --- Yard: quay arms, ways, trestles ----------------------------------------------------------
const stone = new THREE.MeshStandardMaterial({ color: 0x57524b, roughness: 0.9 });
const stoneTop = new THREE.MeshStandardMaterial({ color: 0x49453f, roughness: 0.95 });
const timber = new THREE.MeshStandardMaterial({ color: 0x4d3d2b, roughness: 0.85 });
const pileMat = new THREE.MeshStandardMaterial({ color: 0x3a2f24, roughness: 0.9 });
const shedMat = new THREE.MeshStandardMaterial({ color: 0x333e46, roughness: 0.85 });

const quayGeo = new THREE.BoxGeometry(25, 1.8, 31.2);
for (const x of [-29.5, 29.5]) {
  const quay = new THREE.Mesh(quayGeo, stone);
  quay.position.set(x, 0, -14.4);
  scene.add(quay);
  const top = new THREE.Mesh(new THREE.BoxGeometry(25, 0.12, 31.2), stoneTop);
  top.position.set(x, 0.86, -14.4);
  scene.add(top);
}
const shedGeoA = new THREE.BoxGeometry(16, 4, 8);
const shedGeoB = new THREE.BoxGeometry(20, 3.6, 9);
for (const [x, z, g] of [[-30, -38, shedGeoA], [-8, -42, shedGeoB], [14, -36, shedGeoA], [34, -40, shedGeoB]]) {
  const shed = new THREE.Mesh(g, shedMat);
  shed.position.set(x, g.parameters.height / 2, z);
  scene.add(shed);
}
const bollardMat = new THREE.MeshStandardMaterial({ color: 0x22272d, roughness: 0.7 });
for (const [x, z] of [[-19.5, 0.2], [-22.5, -1], [-26.5, -0.5]]) {
  const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.55, 10), bollardMat);
  bollard.position.set(x, 1.15, z);
  scene.add(bollard);
}

// The greased ways: an inclined deck on trestle piles, running out over the basin.
const ways = new THREE.Group();
ways.position.set(0, 0.84, 0);
ways.rotation.x = WAYS_ANG;
const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.65, 18), timber);
deck.position.set(0, -0.075, 3.85);
ways.add(deck);
for (const z of [-1.15, 1.15]) {
  const sill = new THREE.Mesh(new THREE.BoxGeometry(26, 0.24, 0.6), timber);
  sill.position.set(0, 0.37, z);
  ways.add(sill);
}
scene.add(ways);
const pileGeo = new THREE.CylinderGeometry(0.17, 0.19, 3.2, 8);
for (const x of [-13, -6.5, 0, 6.5, 13]) {
  for (const z of [-3, 0.5, 2.5]) {
    const pile = new THREE.Mesh(pileGeo, pileMat);
    pile.position.set(x, 0.1, z);
    scene.add(pile);
  }
}

// --- The Corriedale ---------------------------------------------------------------------------
const hullMat = new THREE.MeshStandardMaterial({ color: 0x323e4a, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.45 });
const bottomMat = new THREE.MeshStandardMaterial({ color: 0x7c2f23, roughness: 0.65, metalness: 0.1, envMapIntensity: 0.35 });
const deckMat = new THREE.MeshStandardMaterial({ color: 0x46525a, roughness: 0.8, metalness: 0.15 });
const houseMat = new THREE.MeshStandardMaterial({ color: 0xdde3e6, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.4 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.6, emissive: 0xffc896, emissiveIntensity: 0.55 });
const funnelMat = new THREE.MeshStandardMaterial({ color: 0x262d34, roughness: 0.5, metalness: 0.2 });
const capMat = new THREE.MeshStandardMaterial({ color: 0xb04a2c, roughness: 0.5 });
const sparMat = new THREE.MeshStandardMaterial({ color: 0x2a323a, roughness: 0.6, metalness: 0.2 });

// Waterplane outline: pointed bow at +x, rounded stern at -x.
function planShape(sx, sy) {
  const s = new THREE.Shape();
  s.moveTo(-10.5 * sx, -2.35 * sy);
  s.quadraticCurveTo(-9.2 * sx, -2.7 * sy, -7.4 * sx, -2.7 * sy);
  s.lineTo(6.4 * sx, -2.7 * sy);
  s.quadraticCurveTo(9.0 * sx, -2.55 * sy, 10.5 * sx, 0);
  s.quadraticCurveTo(9.0 * sx, 2.55 * sy, 6.4 * sx, 2.7 * sy);
  s.lineTo(-7.4 * sx, 2.7 * sy);
  s.quadraticCurveTo(-9.2 * sx, 2.7 * sy, -10.5 * sx, 2.35 * sy);
  s.lineTo(-10.5 * sx, -2.35 * sy);
  return s;
}

const ship = new THREE.Group();
scene.add(ship);

const bottomGeo = new THREE.ExtrudeGeometry(planShape(0.99, 1.03), { depth: 1.15, bevelEnabled: false, curveSegments: 10 });
bottomGeo.rotateX(-Math.PI / 2);
ship.add(new THREE.Mesh(bottomGeo, bottomMat));

const sideGeo = new THREE.ExtrudeGeometry(planShape(1, 1), {
  depth: 2.3, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.1, bevelSegments: 2, curveSegments: 10,
});
sideGeo.rotateX(-Math.PI / 2);
const sideMesh = new THREE.Mesh(sideGeo, hullMat);
sideMesh.position.y = 1.0;
ship.add(sideMesh);

const deckGeo = new THREE.ShapeGeometry(planShape(0.94, 0.94), 10);
deckGeo.rotateX(-Math.PI / 2);
const deckMesh = new THREE.Mesh(deckGeo, deckMat);
deckMesh.position.y = 3.615;
ship.add(deckMesh);

const hatch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 3.2), trimMat);
hatch.position.set(-5.5, 3.78, 0);
ship.add(hatch);

const tier1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.7, 4.4), houseMat);
tier1.position.set(3.4, 4.45, 0);
ship.add(tier1);
const tier2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 3.4), houseMat);
tier2.position.set(3.9, 5.75, 0);
ship.add(tier2);
const win1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 0.08), trimMat);
win1.position.set(3.4, 4.75, 2.23);
ship.add(win1);
const win2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 0.08), trimMat);
win2.position.set(3.9, 5.95, 1.73);
ship.add(win2);

const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.5, 14), funnelMat);
funnel.position.set(8.3, 6.95, 0.35);
ship.add(funnel);
const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.18, 14), capMat);
cap.position.set(8.3, 7.62, 0.35);
ship.add(cap);

const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 8), sparMat);
mast.position.set(-4.2, 5.7, 0.4);
ship.add(mast);
const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), sparMat);
yard.rotation.z = Math.PI / 2;
yard.position.set(-4.2, 7.0, 0.4);
ship.add(yard);

// Bow name, drawn to a canvas and used as a texture on both sides.
const nameCanvas = document.createElement('canvas');
nameCanvas.width = 512;
nameCanvas.height = 96;
const nameCtx = nameCanvas.getContext('2d');
function drawName() {
  nameCtx.clearRect(0, 0, 512, 96);
  nameCtx.fillStyle = '#e6ebee';
  nameCtx.textAlign = 'center';
  nameCtx.textBaseline = 'middle';
  try {
    nameCtx.letterSpacing = '6px';
  } catch (e) {
    /* older canvas: ignore */
  }
  nameCtx.font = '600 50px Inter, sans-serif';
  nameCtx.fillText('CORRIEDALE', 256, 50);
  nameTexture.needsUpdate = true;
}
const nameTexture = new THREE.CanvasTexture(nameCanvas);
nameTexture.colorSpace = THREE.SRGBColorSpace;
drawName();
const nameMat = new THREE.MeshBasicMaterial({ map: nameTexture, transparent: true });
const nameGeo = new THREE.PlaneGeometry(3.0, 0.56);
for (const side of [1, -1]) {
  const plate = new THREE.Mesh(nameGeo, nameMat);
  plate.position.set(6.5, 2.5, 2.76 * side);
  if (side < 0) plate.rotation.y = Math.PI;
  ship.add(plate);
}
const portholeGeo = new THREE.CircleGeometry(0.13, 12);
const portholeMat = new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.35 });
for (const x of [-4.5, -2.8, -1.1]) {
  const hole = new THREE.Mesh(portholeGeo, portholeMat);
  hole.position.set(x, 2.45, 2.77);
  ship.add(hole);
}

// Dog shores: two struts from the ways deck bracing the hull's near side.
const shoreGeo = new THREE.BoxGeometry(0.22, 4.9, 0.22);
shoreGeo.translate(0, 2.45, 0);
const shores = [];
for (const x of [-2.2, 2.6]) {
  const shore = new THREE.Mesh(shoreGeo, timber);
  shore.position.set(x, rampTopY(3.2), 3.2);
  shore.rotation.x = -0.513;
  scene.add(shore);
  shores.push(shore);
}

// Cradle: two skids and end stops riding the ways on the sills.
const cradle = new THREE.Group();
cradle.rotation.x = WAYS_ANG;
for (const z of [-1.15, 1.15]) {
  const skid = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 1.1), timber);
  skid.position.set(0, 0, z);
  cradle.add(skid);
}
for (const x of [-10.2, 10.2]) {
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 3.6), timber);
  stop.position.set(x, 0.42, 0);
  cradle.add(stop);
}
cradle.position.set(0, rampTopY(-2) + 0.54, -2);
scene.add(cradle);

// --- Spray wall -------------------------------------------------------------------------------
let seed = 987654321;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const origins = new Float32Array(SPRAY_COUNT * 3);
const seeds = new Float32Array(SPRAY_COUNT * 4);
const sizes = new Float32Array(SPRAY_COUNT);
for (let i = 0; i < SPRAY_COUNT; i++) {
  const r1 = rnd();
  const rz = rnd();
  const r5 = rnd();
  const delay = Math.pow(rnd(), 0.8) * SPRAY_DELAY;
  const emitP = Math.min(0.62, HIT_AT + delay / SPRAY_RATE);
  origins[i * 3] = -10.2 + 20.4 * r1;
  origins[i * 3 + 1] = 0.25 + rnd() * 0.55;
  origins[i * 3 + 2] = slideZ(emitP) + 2.55 + (r5 - 0.5) * 0.7;
  seeds[i * 4] = r1;
  seeds[i * 4 + 1] = delay;
  seeds[i * 4 + 2] = rz;
  seeds[i * 4 + 3] = rnd();
  sizes[i] = 0.09 + 0.15 * rnd();
}
const sprayGeo = new THREE.BufferGeometry();
sprayGeo.setAttribute('position', new THREE.BufferAttribute(origins, 3));
sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
sprayGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
const sprayMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uSprayT: { value: 0 },
    uLife: { value: SPRAY_LIFE },
    uScaleH: { value: 800 },
  },
  vertexShader: `
    attribute vec4 aSeed;
    attribute float aSize;
    uniform float uSprayT;
    uniform float uLife;
    uniform float uScaleH;
    varying float vA;
    varying float vTint;
    void main() {
      float age = uSprayT - aSeed.y;
      vA = 0.0;
      vTint = aSeed.z;
      if (age > 0.0 && age < uLife) {
        float inward = step(0.8, aSeed.w);
        vec3 vel = vec3(
          (aSeed.w - 0.5) * 3.6,
          7.0 + aSeed.z * 11.0,
          mix(0.8 + aSeed.z * 4.6, -(0.6 + aSeed.z * 2.4), inward)
        );
        vec3 p = position + vel * age + vec3(0.0, -5.5 * age * age, 0.0);
        vA = (1.0 - age / uLife) * smoothstep(0.0, 0.15, age);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aSize * (1.0 + 1.6 * age / uLife) * uScaleH / max(1.0, -mv.z), 0.0, 34.0);
        gl_Position = projectionMatrix * mv;
      } else {
        gl_PointSize = 0.0;
        gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }
    }
  `,
  fragmentShader: `
    varying float vA;
    varying float vTint;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = (1.0 - smoothstep(0.16, 0.5, d)) * vA * 0.85;
      if (a < 0.02) discard;
      vec3 col = mix(vec3(0.93, 0.96, 0.97), vec3(0.72, 0.80, 0.83), vTint * 0.7);
      gl_FragColor = vec4(col, a);
    }
  `,
});
const spray = new THREE.Points(sprayGeo, sprayMat);
spray.frustumCulled = false;
scene.add(spray);

// --- Layout and loop --------------------------------------------------------------------------
function layout() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  sprayMat.uniforms.uScaleH.value =
    renderer.domElement.height / (2 * Math.tan(((FOV * Math.PI) / 180) * 0.5));
}
window.addEventListener('resize', layout);
layout();

function pose(p, t) {
  const sz = slideZ(p);
  const ff = smooth(FLOAT_AT[0], FLOAT_AT[1], p);
  const bob = ff * 0.14 * Math.sin(t * 2.1);
  const kRamp = 1.94 - TILT * sz;
  const y = mix(kRamp, FLOAT_KEEL + bob, ff);
  const roll = track(p, ROLL_KEYS) + ff * 1.7 * Math.sin(t * 1.6 + 0.9);
  const pitch = ff * 0.9 * Math.sin(t * 1.25 + 2.0);
  ship.position.set(0, y, sz);
  ship.rotation.set(WAYS_ANG * (1 - ff) + roll * DEG, 0, pitch * DEG);
  state.heel = roll;

  const cz = cradleZ(p);
  cradle.position.set(0, rampTopY(cz) + 0.54, cz);

  const rel = smooth(RELEASE_AT, RELEASE_AT + 0.045, p);
  const swing = 1 - Math.pow(1 - rel, 3);
  for (const shore of shores) shore.rotation.x = -0.513 + 2.37 * swing;

  sprayMat.uniforms.uSprayT.value = Math.max(0, (p - HIT_AT) * SPRAY_RATE);
  waterUniforms.uTime.value = t;
  waterUniforms.uDisturb.value = track(p, DISTURB_KEYS);
  waterUniforms.uWake.value = track(p, WAKE_KEYS);
  waterUniforms.uSplash.value = track(p, SPLASH_KEYS);
  waterUniforms.uHullZ.value = sz;

  const cam = track3(p, CAM_KEYS);
  const lk = track3(p, LOOK_KEYS);
  camera.position.set(cam[0], cam[1], cam[2]);
  camera.lookAt(lk[0], lk[1], lk[2]);
}

function stageName(p) {
  if (p < RELEASE_AT) return 'ON THE WAYS';
  if (p < 0.45) return 'SLIDING';
  if (p < 0.6) return 'IMPACT';
  if (p < 0.87) return 'ROLLING';
  if (p < 0.96) return 'RIGHTING';
  return 'ALL EASED';
}

function hud() {
  const p = state.p;
  stageEl.textContent = stageName(p);
  heelEl.textContent = `${Math.round(state.heel)}°`;
  const slope = (slideZ(Math.min(1, p + 0.004)) - slideZ(Math.max(0, p - 0.004))) / 0.008;
  speedEl.textContent = `${Math.max(0, slope * 0.3).toFixed(1)} kn`;
  shoresEl.textContent = p < RELEASE_AT ? 'ARMED' : p < RELEASE_AT + 0.04 ? 'FALLING' : 'AWAY';
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillEl.style.transform = `scaleX(${p})`;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
  },
});

document.fonts.ready.then(() => drawName()).catch(() => {});

const clock = new THREE.Clock();
function frame() {
  const t = Math.max(0, clock.getElapsedTime());
  pose(state.p, t);
  hud();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
pose(0, 0);
hud();
renderer.render(scene, camera);
requestAnimationFrame(frame);
