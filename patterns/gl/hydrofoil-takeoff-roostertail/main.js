/**
 * Hydrofoil takeoff, scrubbed by scroll.
 *
 * One progress value drives hull draft, pitch, camera framing and the gains of three GPU
 * spray emitters (bow sheet, stern rooster tail, foil tips). The sea is a single
 * wave-displaced plane whose fragment shader paints the bow arc, the wake corridor and the
 * bright plume ridge; the sky is a gradient dome with a sun disc. The page keeps an ambient
 * loop (waves, spray), so the gate captures as soon as each scroll stop lands.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEG_A = 0.24;        // scroll progress where the climb starts
const SEG_B = 0.86;        // scroll progress where the climb completes
const START_DRAFT = -0.85; // hull centre height while ploughing (waterline at y = 0)
const FLY_HEIGHT = 1.25;   // hull centre height once flying
const PITCH_PEAK = 0.15;   // bow-up attitude at mid climb, radians
const GRAVITY = 9.8;       // spray acceleration
const TAIL_RISE = 7.0;     // rooster tail upward launch speed
const SPRAY_COUNT = 9000;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const keyed = (p, table) => {
  const seg = Math.min(table.length - 2, Math.floor(p * (table.length - 1)));
  const t = p * (table.length - 1) - seg;
  const s = t * t * (3 - 2 * t);
  const a = table[seg];
  const b = table[seg + 1];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
};

const stageEl = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];
const CAP_WINDOWS = [
  [-0.5, -0.4, 0.34, 0.44],
  [0.4, 0.5, 0.84, 0.94],
  [0.9, 1.0, 2.0, 3.0],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe9e2');
scene.fog = new THREE.Fog('#dfe9e2', 55, 190);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 900);

// Raw sRGB colour helper for hand-written shaders (kept out of colour management).
const raw = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

const SUN_DIR = new THREE.Vector3(-0.38, 0.24, -0.86).normalize();

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 28, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: raw(0x5f95a6) },
      uMid: { value: raw(0xaacfcd) },
      uHorizon: { value: raw(0xdfe9e2) },
      uSun: { value: SUN_DIR },
      uSunCol: { value: raw(0xfff0d0) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform vec3 uSunCol;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
        col = mix(col, uTop, smoothstep(0.14, 0.7, h));
        float sd = max(dot(normalize(vDir), normalize(uSun)), 0.0);
        col += uSunCol * (pow(sd, 420.0) * 0.9 + pow(sd, 14.0) * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

// --- Sea --------------------------------------------------------------------------------------
const waterUniforms = {
  uTime: { value: 0 },
  uHull: { value: new THREE.Vector3(0, START_DRAFT, 0) },
  uBow: { value: 0.9 },
  uWake: { value: 0.9 },
  uTail: { value: 0 },
  uDeep: { value: raw(0x0b4a52) },
  uShallow: { value: raw(0x187f78) },
  uHorizon: { value: raw(0xdfe9e2) },
  uSunCol: { value: raw(0xffe9c2) },
  uSunDir: { value: SUN_DIR },
  uCam: { value: new THREE.Vector3() },
};
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(380, 240, 110, 70).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vN;
      varying float vCrest;
      void main() {
        vec3 p = position;
        float t = uTime;
        float ph1 = p.x * 0.31 + t * 0.9;
        float ph2 = p.z * 0.53 - t * 0.6;
        float ph3 = (p.x + p.z) * 0.85 + t * 1.3;
        p.y += 0.2 * sin(ph1) + 0.12 * sin(ph2) + 0.07 * sin(ph3);
        float dx = 0.062 * cos(ph1) + 0.0595 * cos(ph3);
        float dz = 0.0636 * cos(ph2) + 0.0595 * cos(ph3);
        vN = normalize(vec3(-dx, 1.0, -dz));
        vCrest = p.y;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uHorizon;
      uniform vec3 uSunCol;
      uniform vec3 uSunDir;
      uniform vec3 uHull;
      uniform vec3 uCam;
      uniform float uBow;
      uniform float uWake;
      uniform float uTail;
      varying vec3 vWorld;
      varying vec3 vN;
      varying float vCrest;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(uCam - vWorld);
        float lam = max(dot(N, normalize(uSunDir)), 0.0);
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 120.0);
        float dist = distance(uCam.xz, vWorld.xz);
        vec3 col = mix(uShallow, uDeep, smoothstep(3.0, 30.0, dist));
        col += vec3(0.3, 0.28, 0.2) * lam * 0.35;
        col += uSunCol * spec * 0.9;
        col = mix(col, uHorizon, smoothstep(55.0, 160.0, dist));
        float dz = abs(vWorld.z - uHull.z);
        float behind = step(vWorld.x, uHull.x - 1.0) * smoothstep(1.0, 5.0, uHull.x - vWorld.x);
        float width = 0.9 + (uHull.x - vWorld.x) * 0.15;
        float wake = behind * (1.0 - smoothstep(width * 0.5, width, dz));
        wake *= smoothstep(50.0, 12.0, uHull.x - vWorld.x);
        vec2 toBow = vWorld.xz - (uHull.xz + vec2(4.25, 0.0));
        float bd = length(toBow);
        float bow = (1.0 - smoothstep(0.4, 1.1, abs(bd - 1.4))) * smoothstep(-0.3, 1.0, toBow.x);
        float crest = smoothstep(0.24, 0.4, vCrest) * 0.3;
        float foam = clamp(bow * uBow + wake * uWake + crest, 0.0, 1.0);
        col = mix(col, vec3(0.93, 0.97, 0.96), foam * 0.9);
        float ridge = 1.0 - smoothstep(0.3, 1.8, length(vWorld.xz - (uHull.xz - vec2(4.5, 0.0))));
        col = mix(col, vec3(0.96, 0.99, 0.98), clamp(ridge * uTail, 0.0, 1.0) * 0.95);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(water);

// --- Hull and foils ---------------------------------------------------------------------------
const chrome = new THREE.MeshStandardMaterial({ color: 0xeef2f6, metalness: 0.85, roughness: 0.28, envMapIntensity: 1.3 });
const glass = new THREE.MeshStandardMaterial({ color: 0x0d2b30, metalness: 0.6, roughness: 0.14, envMapIntensity: 1.1 });
const hull = new THREE.Group();
const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), chrome);
bodyMesh.scale.set(4.2, 0.72, 1.02);
hull.add(bodyMesh);
const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glass);
canopy.scale.set(1.5, 0.5, 0.78);
canopy.position.set(-0.2, 0.6, 0);
hull.add(canopy);
[[0.35, -0.24], [-0.35, 0.24]].forEach(([z, tilt]) => {
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 1.15), chrome);
  wing.position.set(1.45, -1.5, z);
  wing.rotation.x = tilt;
  hull.add(wing);
});
[[0.35], [-0.35]].forEach(([z]) => {
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.13), chrome);
  strut.position.set(1.45, -0.72, z);
  strut.rotation.z = 0.12;
  hull.add(strut);
});
[[0.42, -0.2], [-0.42, 0.2]].forEach(([z, tilt]) => {
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.8), chrome);
  wing.position.set(-1.7, -1.3, z);
  wing.rotation.x = tilt;
  hull.add(wing);
});
const rearStrut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.1), chrome);
rearStrut.position.set(-1.7, -0.62, 0);
hull.add(rearStrut);
const mast = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), chrome);
mast.position.set(-0.7, 0.95, 0);
hull.add(mast);
const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.6), chrome);
crossbar.position.set(-0.7, 1.15, 0);
hull.add(crossbar);
hull.position.y = START_DRAFT;
scene.add(hull);

// --- Spray (ballistic GPU points) --------------------------------------------------------------
const sprayGeo = new THREE.BufferGeometry();
const sprayPos = new Float32Array(SPRAY_COUNT * 3);
const sprayKind = new Float32Array(SPRAY_COUNT);
const spraySeed = new Float32Array(SPRAY_COUNT * 3);
let seedState = 7;
const rnd = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
for (let i = 0; i < SPRAY_COUNT; i++) {
  sprayKind[i] = i < 3200 ? 0 : i < 6600 ? 1 : 2;
  spraySeed[i * 3] = rnd();
  spraySeed[i * 3 + 1] = rnd();
  spraySeed[i * 3 + 2] = rnd();
}
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
sprayGeo.setAttribute('aKind', new THREE.BufferAttribute(sprayKind, 1));
sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(spraySeed, 3));
const sprayUniforms = {
  uTime: { value: 0 },
  uHull: { value: new THREE.Vector3(0, START_DRAFT, 0) },
  uBow: { value: 0.9 },
  uTail: { value: 0 },
  uFoil: { value: 0 },
  uGrav: { value: GRAVITY },
};
const spray = new THREE.Points(
  sprayGeo,
  new THREE.ShaderMaterial({
    uniforms: sprayUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aKind;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uBow;
      uniform float uTail;
      uniform float uFoil;
      uniform float uGrav;
      uniform vec3 uHull;
      varying float vA;
      void main() {
        float life = 0.55 + aSeed.x * 0.8;
        float t = mod(uTime * (0.85 + aSeed.y * 0.3) + aSeed.z * 9.0, life);
        vec3 sp = uHull;
        vec3 vel = vec3(0.0);
        float gain = 0.0;
        float sz = 1.0;
        if (aKind < 0.5) {
          sp += vec3(4.15, 0.05, (aSeed.x - 0.5) * 0.8);
          vel = vec3(1.6 + aSeed.y * 1.8, 3.0 + aSeed.z * 1.8, (aSeed.x - 0.5) * 2.8);
          gain = uBow;
          sz = 0.7 + aSeed.y * 0.8;
        } else if (aKind < 1.5) {
          sp += vec3(-4.3, 0.2, (aSeed.y - 0.5) * 0.5);
          vel = vec3(-(4.2 + aSeed.z * 4.8), ${TAIL_RISE.toFixed(1)} + aSeed.x * 3.4, (aSeed.y - 0.5) * 1.6);
          gain = uTail;
          sz = 1.0 + aSeed.z * 1.6;
        } else {
          sp += vec3(1.4, -1.5, (aSeed.z - 0.5) * 2.1);
          vel = vec3(1.0 + aSeed.x * 1.8, 2.0 + aSeed.y * 2.0, (aSeed.x - 0.5) * 2.8);
          gain = uFoil;
          sz = 0.7 + aSeed.y * 1.2;
        }
        vec3 p = sp + vel * t;
        p.y -= uGrav * t * t;
        float a = gain * smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(life * 0.5, life, t));
        vA = a;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(sz * (3.5 + t * 7.0) * (100.0 / max(1.0, -mv.z)), 90.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
        if (a < 0.02) discard;
        gl_FragColor = vec4(0.93, 0.97, 0.99, a);
      }`,
  })
);
spray.frustumCulled = false;
scene.add(spray);

// --- Lights -----------------------------------------------------------------------------------
const sunLight = new THREE.DirectionalLight(0xfff0d6, 1.9);
sunLight.position.copy(SUN_DIR).multiplyScalar(80);
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(0xd6ebe4, 0x0e3a40, 0.75));
const rimLight = new THREE.DirectionalLight(0xdfeef0, 0.55);
rimLight.position.set(6, 4, 9);
scene.add(rimLight);

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
tl.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

function setCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const [in0, in1, out0, out1] = CAP_WINDOWS[i];
    const ain = p >= 0 ? ramp(p, in0, in1) : 1;
    const aout = ramp(p, out0, out1);
    const alpha = ain * (1 - aout);
    const dy = (1 - ain) * 26 - aout * 18;
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    el.style.transform = el.classList.contains('bc') ? `translate(-50%, ${dy.toFixed(1)}px)` : `translateY(${dy.toFixed(1)}px)`;
  }
}

const CAM_POS = [
  [4.8, 1.8, 8.6],
  [6.4, 3.0, 10.6],
  [8.6, 4.2, 13.2],
];
const CAM_TGT = [
  [-0.6, 0.0, 0],
  [0.4, 0.9, 0],
  [-0.6, 1.2, 0],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;
  const climbT = clamp01((p - SEG_A) / (SEG_B - SEG_A));
  const climb = climbT * climbT * (3 - 2 * climbT);
  const hullY = START_DRAFT + (FLY_HEIGHT - START_DRAFT) * climb;

  hull.position.y = hullY;
  hull.rotation.z = PITCH_PEAK * Math.sin(climbT * Math.PI);

  const bowG = 0.85 * (1 - ramp(p, 0.36, 0.62)) + 0.1;
  const tailG = ramp(p, 0.4, 0.72);
  const foilG = ramp(p, 0.26, 0.52);

  waterUniforms.uTime.value = t;
  waterUniforms.uHull.value.set(0, hullY, 0);
  waterUniforms.uBow.value = bowG;
  waterUniforms.uWake.value = 0.55 + 0.45 * (1 - ramp(p, 0.5, 0.85));
  waterUniforms.uTail.value = tailG;
  waterUniforms.uCam.value.copy(camera.position);

  sprayUniforms.uTime.value = t;
  sprayUniforms.uHull.value.set(0, hullY, 0);
  sprayUniforms.uBow.value = bowG;
  sprayUniforms.uTail.value = tailG;
  sprayUniforms.uFoil.value = foilG;

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = (hullY - START_DRAFT).toFixed(1) + ' m';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
