/**
 * Stamp press emboss. The sheet is a flat plane shaded from a baked height canvas: brushed
 * steel, each stamped letter's dark impression, the raised rim the blow displaces around it,
 * and a hot-orange flash channel that cools after impact. Scroll drives the press: each
 * segment slides the carriage to the next slot, drops the ram, deepens the impression and
 * lifts again — one hammered character per scroll segment.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the press lags behind the scroll
const WORD = 'STRIKE';
const SHEET_W = 14; // world width of the sheet
const SHEET_D = 8; // world depth of the sheet
const DEPTH = 0.085; // world height of the baked relief
const REST_Y = 3.1; // ram height at rest, in world units above the sheet
const SLIDE_END = 0.16; // fraction of a segment spent sliding to the next slot
const DROP_START = 0.2; // fraction where the ram starts to fall
const IMPACT = 0.4; // fraction where the ram lands
const HOLD_END = 0.52; // fraction where the ram starts to lift
const LIFT_END = 0.88; // fraction where the ram is fully up again
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const wordOut = document.querySelector('[data-word]');

// --- Baked height and flash canvases -----------------------------------------------------------
const HW = 1024;
const HH = 512;
const baseC = document.createElement('canvas');
const heightC = document.createElement('canvas');
const flashC = document.createElement('canvas');
[baseC, heightC, flashC].forEach((c) => {
  c.width = HW;
  c.height = HH;
});
const baseG = baseC.getContext('2d');
const hG = heightC.getContext('2d');
const fG = flashC.getContext('2d');

for (let i = 0; i < 1400; i++) {
  const y = Math.random() * HH;
  const x = Math.random() * HW;
  const w = 40 + Math.random() * 260;
  const v = Math.floor(96 + Math.random() * 64);
  baseG.strokeStyle = `rgba(${v},${v},${v},0.1)`;
  baseG.lineWidth = 1;
  baseG.beginPath();
  baseG.moveTo(x, y);
  baseG.lineTo(x + w, y + (Math.random() - 0.5) * 2);
  baseG.stroke();
}
for (let i = 0; i < 26; i++) {
  const v = Math.floor(104 + Math.random() * 48);
  baseG.fillStyle = `rgba(${v},${v},${v},0.08)`;
  baseG.beginPath();
  baseG.ellipse(Math.random() * HW, Math.random() * HH, 60 + Math.random() * 180, 30 + Math.random() * 90, Math.random() * 3.14, 0, 6.29);
  baseG.fill();
}
baseG.fillStyle = '#808080';
baseG.globalAlpha = 0.55;
baseG.fillRect(0, 0, HW, HH);
baseG.globalAlpha = 1;

let stampSize = 150;
function fitStampFont() {
  hG.font = `900 ${stampSize}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  let maxW = 0;
  for (const ch of WORD) maxW = Math.max(maxW, hG.measureText(ch).width);
  if (maxW > 152) stampSize = Math.max(60, Math.floor(stampSize * (152 / maxW)));
}
const stamp = new Array(WORD.length).fill(0);
const flash = new Array(WORD.length).fill(0);

function drawHeights() {
  hG.globalCompositeOperation = 'source-over';
  hG.globalAlpha = 1;
  hG.filter = 'none';
  hG.drawImage(baseC, 0, 0);
  hG.textAlign = 'center';
  hG.textBaseline = 'middle';
  hG.font = `900 ${stampSize}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  for (let i = 0; i < WORD.length; i++) {
    const s = stamp[i];
    if (s <= 0.004) continue;
    const x = ((i + 0.5) / WORD.length) * HW;
    const y = HH * 0.5 + 6;
    hG.fillStyle = '#ffffff';
    hG.filter = 'blur(18px)';
    hG.globalAlpha = 0.16 * s;
    hG.fillText(WORD[i], x, y);
    hG.filter = 'blur(8px)';
    hG.globalAlpha = 0.42 * s;
    hG.fillText(WORD[i], x, y);
    hG.filter = 'blur(2px)';
    hG.globalAlpha = s;
    hG.fillStyle = '#161616';
    hG.fillText(WORD[i], x, y);
  }
  hG.filter = 'none';
  hG.globalAlpha = 1;
  heightTex.needsUpdate = true;
}

function drawFlash() {
  fG.globalAlpha = 1;
  fG.filter = 'none';
  fG.fillStyle = '#000';
  fG.fillRect(0, 0, HW, HH);
  fG.textAlign = 'center';
  fG.textBaseline = 'middle';
  fG.font = `900 ${stampSize}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  fG.fillStyle = '#ffffff';
  for (let i = 0; i < WORD.length; i++) {
    const fa = flash[i];
    if (fa <= 0.012) continue;
    const x = ((i + 0.5) / WORD.length) * HW;
    fG.filter = 'blur(7px)';
    fG.globalAlpha = Math.min(1, fa);
    fG.fillText(WORD[i], x, HH * 0.5 + 6);
  }
  fG.filter = 'none';
  fG.globalAlpha = 1;
  flashTex.needsUpdate = true;
}

const heightTex = new THREE.CanvasTexture(heightC);
const flashTex = new THREE.CanvasTexture(flashC);
[heightTex, flashTex].forEach((t) => {
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
});

// --- Scene -------------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b0d');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 7.0, 11.8);
camera.lookAt(0, 0.2, 0);

const sheetGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_D);
sheetGeo.rotateX(-Math.PI / 2);
const sheetMat = new THREE.ShaderMaterial({
  uniforms: {
    uHeight: { value: heightTex },
    uFlash: { value: flashTex },
    uTexel: { value: new THREE.Vector2(1 / HW, 1 / HH) },
    uSlope: { value: new THREE.Vector2(DEPTH / (SHEET_W / HW), DEPTH / (SHEET_D / HH)) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vW;
    void main() {
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    varying vec3 vW;
    uniform sampler2D uHeight;
    uniform sampler2D uFlash;
    uniform vec2 uTexel;
    uniform vec2 uSlope;

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    void main() {
      float h0 = texture2D(uHeight, vUv).r - 0.5;
      float hx = texture2D(uHeight, vUv + vec2(uTexel.x, 0.0)).r - 0.5;
      float hy = texture2D(uHeight, vUv + vec2(0.0, uTexel.y)).r - 0.5;
      // uv.y runs toward world -z on this rotated plane, hence the sign flip on z
      vec3 n = normalize(vec3(-(hx - h0) * uSlope.x, 1.0, (hy - h0) * uSlope.y));
      float brushed = 0.5 + 0.5 * vnoise(vec2(vUv.x * 240.0, vUv.y * 9.0));
      brushed = mix(brushed, 0.5 + 0.5 * vnoise(vec2(vUv.x * 70.0, vUv.y * 4.0)), 0.35);
      float core = smoothstep(0.045, 0.16, -h0);
      vec3 albedo = mix(vec3(0.40, 0.43, 0.47), vec3(0.64, 0.68, 0.73), brushed);
      albedo *= mix(1.0, 0.55, core);
      vec3 l1 = normalize(vec3(0.32, 0.85, 0.4));
      vec3 l2 = normalize(vec3(-0.6, 0.45, -0.4));
      float dif = max(dot(n, l1), 0.0) * 1.2 + max(dot(n, l2), 0.0) * 0.4 + 0.16;
      vec3 v = normalize(cameraPosition - vW);
      vec3 hv = normalize(l1 + v);
      float sp = pow(max(dot(n, hv), 0.0), mix(90.0, 300.0, core)) * (0.55 + 0.7 * brushed);
      vec3 col = albedo * dif * vec3(1.0, 0.96, 0.9) + vec3(1.0, 0.93, 0.83) * sp * 0.85;
      float fl = texture2D(uFlash, vUv).r;
      col += vec3(1.0, 0.42, 0.12) * fl * 0.85;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sheet = new THREE.Mesh(sheetGeo, sheetMat);
scene.add(sheet);

const table = new THREE.Mesh(
  new THREE.BoxGeometry(22, 0.8, 12),
  new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.4, roughness: 0.6 })
);
table.position.y = -0.42;
scene.add(table);

const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x3f444b, metalness: 0.85, roughness: 0.45 });
const press = new THREE.Group();
const ram = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.0, 2.9), steel);
ram.position.y = 1.1;
const die = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 2.3), darkSteel);
die.position.y = 0.3;
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.4, 24), steel);
shaft.position.y = 2.9;
press.add(ram, die, shaft);
scene.add(press);

const key = new THREE.DirectionalLight(0xfff0dc, 2.0);
key.position.set(4, 9, 6);
scene.add(key);
const spark = new THREE.PointLight(0xff7a2a, 0, 9, 2);
scene.add(spark);

// --- Press pose from scroll progress -----------------------------------------------------------
const slotX = (k) => ((k + 0.5) / WORD.length - 0.5) * SHEET_W;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
let hadFlash = false;

function updatePress(p) {
  const L = WORD.length;
  const i = Math.min(L - 1, Math.floor(p * L));
  const f = Math.min(1, p * L - i);

  const slideT = i === 0 ? 1 : clamp01(f / SLIDE_END);
  const slide = slideT * slideT * (3 - 2 * slideT);
  const fromX = slotX(Math.max(0, i - 1));
  press.position.x = fromX + (slotX(i) - fromX) * slide;

  let drop = 0;
  if (f > DROP_START && f <= IMPACT) {
    const t = (f - DROP_START) / (IMPACT - DROP_START);
    drop = t * t * t;
  } else if (f > IMPACT && f <= HOLD_END) {
    drop = 1;
  } else if (f > HOLD_END && f <= LIFT_END) {
    const t = (f - HOLD_END) / (LIFT_END - HOLD_END);
    drop = 1 - t * t * (3 - 2 * t);
  }
  press.position.y = REST_Y - drop * REST_Y;

  let anyStamp = false;
  let maxFlash = 0;
  for (let k = 0; k < L; k++) {
    let s = 0;
    if (k < i) s = 1;
    else if (k === i) {
      s = clamp01((f - IMPACT) / 0.15);
      s = s * s * (3 - 2 * s);
    }
    if (Math.abs(s - stamp[k]) > 0.004) {
      stamp[k] = s;
      anyStamp = true;
    }
    let fa = 0;
    if (k === i && f > IMPACT) fa = Math.exp(-(f - IMPACT) * 5.0);
    flash[k] = fa;
    maxFlash = Math.max(maxFlash, fa);
  }
  if (anyStamp) drawHeights();
  if (maxFlash > 0.012 || hadFlash) drawFlash();
  hadFlash = maxFlash > 0.012;

  spark.position.set(press.position.x, 0.7, 0);
  spark.intensity = maxFlash * 140;
}

const move = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const struck = Math.min(WORD.length, Math.floor(self.progress * WORD.length) + 1);
      readout.innerHTML = `blow 0${struck} / 0${WORD.length}`;
      wordOut.textContent = WORD.slice(0, struck).split('').join(' ');
    },
  },
}).to(move, { progress: 1, ease: 'none' }, 0);

document.fonts.ready.then(() => {
  fitStampFont();
  drawHeights();
  drawFlash();
  updatePress(0);
  renderer.render(scene, camera);
});

renderer.setAnimationLoop(() => {
  updatePress(move.progress);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
