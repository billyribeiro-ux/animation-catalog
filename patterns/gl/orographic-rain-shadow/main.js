/**
 * Orographic rain shadow.
 *
 * A mountain range runs left (windward, west) to right (lee, east) under a screen-space sky.
 * Scroll scrubs one progress value through three stages: stratified cloud sheets drift east in
 * uniform flow; they then pile into a dark convective wall against the windward slope and rain
 * streaks fall while the west wall turns lush teal; finally the lee side bakes straw-gold under
 * a rising sun with dust drifting in the rain shadow. Terrain colour is a shader mix between
 * baked dry and wet palettes driven by a wetness uniform; the greening peaks mid-scroll and holds.
 * Clock is seconds throughout.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PEAKS = [
  [-27, 8.4],
  [-13, 9.8],
  [1, 7.6],
  [15, 9.4],
  [28, 7.2],
];
const CLOUD_N = 44;
const RAIN_N = 360;
const DUST_N = 220;
const FOG_COLOR = '#d6c8a8';
const CAM_STOPS = [
  { x: -3, y: 7.5, z: 31, tx: 0, ty: 5.4 },
  { x: -7, y: 9.5, z: 28.5, tx: -5, ty: 6.2 },
  { x: 3, y: 8, z: 30.5, tx: 6, ty: 5.2 },
];
// ---------------------------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
function smooth(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const frac = (v) => v - Math.floor(v);
const hash2 = (x, z) => frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function ridge(x) {
  let h = 0.6;
  for (const pk of PEAKS) {
    const s = x < pk[0] ? 3.0 : 1.7; // gentle windward side, steeper lee
    h = Math.max(h, pk[1] * Math.exp(-((x - pk[0]) * (x - pk[0])) / (s * s)));
  }
  return h;
}
function terrainH(x, z) {
  const r = ridge(x);
  const n = 0.55 * Math.sin(x * 0.33 + z * 0.21) + 0.4 * Math.sin(x * 0.57 - z * 0.43) + 0.3 * Math.sin(z * 0.41 + x * 0.13);
  return Math.max(0.12, r * (1 + 0.18 * n) + 0.4 * Math.sin(x * 1.1) * Math.sin(z * 0.9));
}

// --- Renderer, scene, camera ------------------------------------------------------------------
THREE.ColorManagement.enabled = false;
const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);

// --- Sky backdrop (screen-space gradient + sun) ----------------------------------------------
const backdropMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: 0.18 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uSun;
    varying vec2 vUv;
    void main() {
      vec3 west = vec3(0.647, 0.706, 0.729);
      vec3 east = vec3(0.929, 0.800, 0.549);
      vec3 fog = vec3(0.839, 0.784, 0.658);
      float hm = smoothstep(0.06, 0.94, vUv.x);
      hm = mix(hm, 0.5, smoothstep(0.9, 0.55, vUv.y) * 0.85);
      vec3 sky = mix(west, east, hm);
      vec3 col = mix(fog, sky, smoothstep(0.44, 0.95, vUv.y));
      vec2 d = (vUv - vec2(0.80, 0.66)) * vec2(1.78, 1.0);
      float g = exp(-dot(d, d) * 26.0) * uSun;
      float disc = exp(-dot(d, d) * 420.0) * uSun;
      col += vec3(1.0, 0.85, 0.6) * g * 0.85 + vec3(1.0, 0.93, 0.72) * disc;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  depthTest: false,
  depthWrite: false,
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
backdrop.frustumCulled = false;
backdrop.renderOrder = -10;
scene.add(backdrop);

// --- Terrain with dry / wet palettes ----------------------------------------------------------
const terrGeo = new THREE.PlaneGeometry(96, 50, 128, 64);
terrGeo.rotateX(-Math.PI / 2);
{
  const pos = terrGeo.attributes.position;
  const arr = pos.array;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i + 1] = terrainH(arr[i], arr[i + 2]);
  }
  terrGeo.computeVertexNormals();
  const nrm = terrGeo.attributes.normal.array;
  const nVerts = arr.length / 3;
  const dryArr = new Float32Array(arr.length);
  const wetArr = new Float32Array(arr.length);
  const wet01 = new Float32Array(nVerts);
  const strawA = new THREE.Color('#c79e58');
  const strawB = new THREE.Color('#a3824c');
  const scrub = new THREE.Color('#8b7147');
  const mossA = new THREE.Color('#2d6b56');
  const mossB = new THREE.Color('#3c8266');
  const bog = new THREE.Color('#235247');
  const rock = new THREE.Color('#8d8578');
  const c = new THREE.Color();
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i];
    const z = arr[i + 2];
    const y = arr[i + 1];
    const n = hash2(x, z);
    const dry = c.copy(strawA).lerp(strawB, n).lerp(scrub, hash2(x * 2.1, z * 2.3) * 0.45).clone();
    const wet = c.copy(mossA).lerp(mossB, n).lerp(bog, smooth(2.2, 0.4, y) * 0.5).clone();
    const rockT = smooth(6.4, 8.2, y + (n - 0.5) * 1.5);
    dry.lerp(rock, rockT);
    wet.lerp(rock, rockT);
    const westBase = smooth(3, -14, x);
    const slopeWet = clamp01(-nrm[i] * 1.35);
    const w = clamp01(Math.max(slopeWet, westBase * 0.9) * smooth(8.6, 6.2, y));
    dryArr[i] = dry.r; dryArr[i + 1] = dry.g; dryArr[i + 2] = dry.b;
    wetArr[i] = wet.r; wetArr[i + 1] = wet.g; wetArr[i + 2] = wet.b;
    wet01[i / 3] = w;
  }
  terrGeo.setAttribute('colorDry', new THREE.BufferAttribute(dryArr, 3));
  terrGeo.setAttribute('colorWet', new THREE.BufferAttribute(wetArr, 3));
  terrGeo.setAttribute('aWet', new THREE.BufferAttribute(wet01, 1));
}
const terrainMat = new THREE.ShaderMaterial({
  uniforms: {
    uWet: { value: 0 },
    uSun: { value: 0.18 },
    uLightDir: { value: new THREE.Vector3(0.75, 0.5, 0.35).normalize() },
    uLightCol: { value: new THREE.Color('#fff3e0') },
    uAmbSky: { value: new THREE.Color('#c2ccd2') },
    uAmbGr: { value: new THREE.Color('#6e6a54') },
    uFogColor: { value: new THREE.Color(FOG_COLOR) },
    uFogNear: { value: 42 },
    uFogFar: { value: 125 },
  },
  vertexShader: `
    attribute vec3 colorDry;
    attribute vec3 colorWet;
    attribute float aWet;
    uniform float uWet;
    varying vec3 vCol;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vCol = mix(colorDry, colorWet, clamp(aWet * uWet, 0.0, 1.0));
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uLightDir;
    uniform vec3 uLightCol;
    uniform vec3 uAmbSky;
    uniform vec3 uAmbGr;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uSun;
    varying vec3 vCol;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vec3 n = normalize(vN);
      float diff = max(dot(n, uLightDir), 0.0);
      vec3 amb = mix(uAmbGr, uAmbSky, n.y * 0.5 + 0.5);
      vec3 col = vCol * (amb * 0.62 + uLightCol * diff * (0.42 + 0.5 * uSun));
      float f = smoothstep(uFogNear, uFogFar, vDepth);
      gl_FragColor = vec4(mix(col, uFogColor, f), 1.0);
    }
  `,
});
const terrain = new THREE.Mesh(terrGeo, terrainMat);
terrain.frustumCulled = false;
scene.add(terrain);

// --- Clouds (billboarded instanced quads) -----------------------------------------------------
function cloudTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d');
  const blob = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  blob(64, 74, 34, 0.9);
  blob(44, 62, 26, 0.8);
  blob(86, 60, 28, 0.85);
  blob(64, 52, 22, 0.75);
  blob(30, 74, 18, 0.6);
  blob(98, 74, 18, 0.6);
  return new THREE.CanvasTexture(cv);
}
const cloudGeo = new THREE.InstancedBufferGeometry();
const basePlane = new THREE.PlaneGeometry(1, 1);
cloudGeo.setIndex(basePlane.getIndex());
cloudGeo.setAttribute('position', basePlane.getAttribute('position'));
cloudGeo.setAttribute('uv', basePlane.getAttribute('uv'));
const cloudPos = new Float32Array(CLOUD_N * 3);
const cloudForm = new Float32Array(CLOUD_N * 3);
cloudGeo.setAttribute('iPos', new THREE.InstancedBufferAttribute(cloudPos, 3));
cloudGeo.setAttribute('iForm', new THREE.InstancedBufferAttribute(cloudForm, 3));
cloudGeo.instanceCount = CLOUD_N;
const cloudMat = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: cloudTexture() },
    uTint: { value: new THREE.Color('#ffffff') },
    uGlobal: { value: 0.78 },
    uTime: { value: 0 },
  },
  vertexShader: `
    attribute vec3 iPos;
    attribute vec3 iForm;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 c = iPos;
      c.y += sin(uTime * 0.4 + iForm.z * 19.0) * 0.22;
      vec4 mv = modelViewMatrix * vec4(c, 1.0);
      mv.xy += position.xy * vec2(iForm.x, iForm.y);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform vec3 uTint;
    uniform float uGlobal;
    varying vec2 vUv;
    void main() {
      float a = texture2D(uMap, vUv).a * uGlobal;
      gl_FragColor = vec4(uTint, a);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const clouds = new THREE.Mesh(cloudGeo, cloudMat);
clouds.frustumCulled = false;
clouds.renderOrder = 5;
scene.add(clouds);
const cloudData = [];
for (let i = 0; i < CLOUD_N; i++) {
  cloudData.push({
    ph: rnd(),
    sp: 1.6 + rnd() * 1.4,
    y0: 8.4 + rnd() * 3.4,
    z: (rnd() * 2 - 1) * 9,
    sx: 5.5 + rnd() * 6.5,
    slot: i % 11,
    jx: (rnd() - 0.5) * 2,
    jy: (rnd() - 0.5) * 1.6,
  });
}
function rainAmt(p) {
  return smooth(0.26, 0.5, p) * (1 - 0.3 * smooth(0.88, 1, p));
}
const stormTint = new THREE.Color('#6b7884');
function updateClouds(p, time) {
  const pile = smooth(0.14, 0.5, p);
  const rain = rainAmt(p);
  const span = 82;
  for (let i = 0; i < CLOUD_N; i++) {
    const d = cloudData[i];
    let x = ((d.ph * span + time * d.sp) % span) - 46;
    let y = d.y0;
    let sx = d.sx;
    let sy = d.sx * 0.4;
    if (pile > 0) {
      const px = -25 + d.slot * 2.15 + d.jx;
      const py = 4.6 + d.slot * 0.9 + d.jy;
      x = lerp(x, px, pile);
      y = lerp(y, py, pile);
      sx = lerp(sx, d.sx * 0.8, pile);
      sy = lerp(sy, d.sx * 0.95, pile);
    }
    cloudPos[i * 3] = x;
    cloudPos[i * 3 + 1] = y;
    cloudPos[i * 3 + 2] = d.z;
    cloudForm[i * 3] = sx;
    cloudForm[i * 3 + 1] = sy;
    cloudForm[i * 3 + 2] = d.ph * 10;
  }
  cloudGeo.attributes.iPos.needsUpdate = true;
  cloudGeo.attributes.iForm.needsUpdate = true;
  cloudMat.uniforms.uTime.value = time;
  cloudMat.uniforms.uGlobal.value = 0.66 + 0.2 * rain;
  cloudMat.uniforms.uTint.value.setRGB(lerp(1, 0.5, rain), lerp(1, 0.55, rain), lerp(1, 0.6, rain));
}

// --- Rain streaks -----------------------------------------------------------------------------
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_N * 6);
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const drops = [];
for (let i = 0; i < RAIN_N; i++) {
  drops.push({ x: -27 + rnd() * 24, y: 2 + rnd() * 13, z: (rnd() * 2 - 1) * 10, v: 14 + rnd() * 6 });
}
// Screen-space copy mask: streak alpha fades to zero toward the head panel's rectangle and
// toward whichever note is on screen, so rain never crosses the headline, the lede or a note.
const OFF_RECT = new THREE.Vector4(1e5, 1e5, 1e5 + 1, 1e5 + 1);
const rainMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: new THREE.Color(0xdfe9f0) },
    uOpacity: { value: 0 },
    uFeather: { value: 44 },
    uPx: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uHeadRect: { value: new THREE.Vector4() },
    uNoteRect: { value: OFF_RECT.clone() },
  },
  vertexShader: `
    uniform vec2 uPx;
    varying vec2 vPx;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vPx = vec2((clip.x / clip.w * 0.5 + 0.5) * uPx.x, (0.5 - clip.y / clip.w * 0.5) * uPx.y);
      gl_Position = clip;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uFeather;
    uniform vec4 uHeadRect;
    uniform vec4 uNoteRect;
    varying vec2 vPx;
    float rectFade(vec2 px, vec4 r) {
      float d = max(max(r.x - px.x, px.x - r.z), max(r.y - px.y, px.y - r.w));
      return clamp(d / uFeather, 0.0, 1.0);
    }
    void main() {
      float a = uOpacity * min(rectFade(vPx, uHeadRect), rectFade(vPx, uNoteRect));
      if (a < 0.004) discard;
      gl_FragColor = vec4(uColor, a);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
rain.renderOrder = 6;
scene.add(rain);
function updateRain(p, dt) {
  const r = rainAmt(p);
  rainMat.uniforms.uOpacity.value = 0.5 * r;
  rain.visible = r > 0.02;
  if (!rain.visible) return;
  for (let i = 0; i < RAIN_N; i++) {
    const d = drops[i];
    d.y -= d.v * dt;
    if (d.y < 1.2) d.y += 13.5;
    const o = i * 6;
    rainPos[o] = d.x; rainPos[o + 1] = d.y; rainPos[o + 2] = d.z;
    rainPos[o + 3] = d.x; rainPos[o + 4] = d.y - 1.05; rainPos[o + 5] = d.z;
  }
  rainGeo.attributes.position.needsUpdate = true;
  syncCopyMask();
}

// --- Dust motes in the rain shadow ------------------------------------------------------------
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_N * 3);
for (let i = 0; i < DUST_N; i++) {
  dustPos[i * 3] = 4 + rnd() * 30;
  dustPos[i * 3 + 1] = 0.4 + rnd() * 6.6;
  dustPos[i * 3 + 2] = (rnd() * 2 - 1) * 10;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({
  color: 0xe0b877,
  size: 0.09,
  sizeAttenuation: true,
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);
function updateDust(p, dt) {
  const d = smooth(0.6, 0.95, p);
  dustMat.opacity = 0.55 * d;
  dust.visible = d > 0.02;
  if (!dust.visible) return;
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] += dt * (0.9 + (i % 7) * 0.12);
    if (dustPos[i * 3] > 34) dustPos[i * 3] = 4;
  }
  dustGeo.attributes.position.needsUpdate = true;
}

// --- Scroll choreography ----------------------------------------------------------------------
const chipLine = document.querySelector('[data-chip-line]');
const chipVal = document.querySelector('[data-chip-val]');
const notes = [...document.querySelectorAll('[data-note]')];
const headEl = document.querySelector('.head');
function syncCopyMask() {
  const setTo = (el, out) => {
    const r = el.getBoundingClientRect();
    out.set(r.left, r.top, r.right, r.bottom);
  };
  setTo(headEl, rainMat.uniforms.uHeadRect.value);
  let noteEl = null;
  let best = 0.05;
  for (const n of notes) {
    const o = parseFloat(n.style.opacity || '0');
    if (o > best) {
      best = o;
      noteEl = n;
    }
  }
  if (noteEl) setTo(noteEl, rainMat.uniforms.uNoteRect.value);
  else rainMat.uniforms.uNoteRect.value.copy(OFF_RECT);
}
const page = { p: 0 };
function dwell(u) {
  const s = u * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  return (i + l * l * (3 - 2 * l)) / 2;
}
gsap.set(notes[0], { autoAlpha: 1 });
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      const p = self.progress;
      const pr = Math.round(46 * rainAmt(p));
      chipLine.textContent = p < 0.3 ? 'Phase 01 · Uniform flow' : p < 0.8 ? 'Phase 02 · Windward downpour' : 'Phase 03 · Rain-shadow desert';
      chipVal.textContent = `precip ${String(pr).padStart(3, '0')} mm/h`;
    },
  },
});
tl.to(page, { p: 1, duration: 1 }, 0);
tl.to(notes[0], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.18)
  .fromTo(notes[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.24)
  .to(notes[1], { autoAlpha: 0, y: -12, duration: 0.08 }, 0.6)
  .fromTo(notes[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.66);

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
function placeCamera(p) {
  const s = p * 2;
  const i = Math.min(1, Math.floor(s));
  const l = s - i;
  const a = CAM_STOPS[i];
  const b = CAM_STOPS[i + 1];
  camPos.set(lerp(a.x, b.x, l), lerp(a.y, b.y, l), lerp(a.z, b.z, l));
  camLook.set(lerp(a.tx, b.tx, l), lerp(a.ty, b.ty, l), 0);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rainMat.uniforms.uPx.value.set(window.innerWidth, window.innerHeight);
});

function applyUniforms(p) {
  terrainMat.uniforms.uWet.value = smooth(0.14, 0.5, p);
  const sun = 0.18 + 0.82 * smooth(0.55, 1, p);
  terrainMat.uniforms.uSun.value = sun;
  backdropMat.uniforms.uSun.value = sun;
  terrainMat.uniforms.uLightCol.value.setRGB(
    lerp(1.0, 1.0, sun),
    lerp(0.95, 0.85, sun),
    lerp(0.88, 0.63, sun)
  );
}

updateClouds(0, 0);
placeCamera(0);
applyUniforms(0);
renderer.render(scene, camera);

let lastT = -1;
renderer.setAnimationLoop((tms) => {
  const time = tms / 1000;
  const dt = lastT < 0 ? 0.016 : Math.min(0.05, Math.max(0.001, time - lastT));
  lastT = time;
  const p = dwell(page.p);
  applyUniforms(p);
  updateClouds(p, time);
  updateRain(p, dt);
  updateDust(p, dt);
  placeCamera(p);
  renderer.render(scene, camera);
});
