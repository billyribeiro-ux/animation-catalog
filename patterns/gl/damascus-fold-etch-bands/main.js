/**
 * Damascus steel, forged by scroll. One shader-driven billet moves through three states:
 * a glowing stacked bar, a twisted draw under the hammer, and the acid-etched blade whose
 * layer lines become silver water bands. Heat, twist, draw and etch are pure functions of
 * scroll progress; the ember drift and hammer glow are ambient on top.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = true; // shader state is a pure function of progress
const LAYERS = 26; // visible layer bands in the etched steel
const TWIST_MAX = 3.4; // radians of twist at the middle stop
const DRAW_MAX = 0.85; // how much longer the billet draws out
const ETCH_START = 0.72; // scroll progress where the acid etch begins
const EMBER_COUNT = 620;
const CAMERA_STOPS = [
  [1.7, 1.0, 5.0],
  [-3.7, 1.8, 4.6],
  [0.5, 1.9, 6.0],
];
const TARGET_STOPS = [
  [0, 0.5, 0],
  [0.3, 0.45, 0],
  [0, 0.35, 0],
];
// ---------------------------------------------------------------------------------------------

const sm = (a, b, x) => {
  const t = gsap.utils.clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0a08');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 90);
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

// Backdrop: a warm forge glow that cools to slate when the etch begins.
const backdropU = { uWarm: { value: 1 }, uCool: { value: 0 } };
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 27),
  new THREE.ShaderMaterial({
    uniforms: backdropU,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uWarm;
      uniform float uCool;
      void main() {
        vec2 p = vUv - vec2(0.5, 0.44);
        float r = length(p * vec2(1.35, 1.85));
        vec3 coolBase = mix(vec3(0.052, 0.054, 0.064), vec3(0.020, 0.020, 0.026), smoothstep(0.0, 0.85, r));
        vec3 warmBase = mix(vec3(0.075, 0.055, 0.044), vec3(0.030, 0.022, 0.019), smoothstep(0.0, 0.8, r));
        vec3 base = mix(warmBase, coolBase, uCool);
        base += vec3(0.60, 0.20, 0.05) * exp(-r * r * 4.6) * uWarm * 0.5;
        gl_FragColor = vec4(base, 1.0);
      }`,
  })
);
backdrop.position.set(0, 1.5, -13);
scene.add(backdrop);

// The billet: a segmented box so the vertex shader can twist, draw and shape it into a blade.
const billetU = {
  uTwist: { value: 0 },
  uDraw: { value: 0 },
  uBlade: { value: 0 },
  uHeat: { value: 1 },
  uEtch: { value: 0 },
  uHammer: { value: 0.5 },
  uFold: { value: 1 },
};
const billet = new THREE.Mesh(
  new THREE.BoxGeometry(3.5, 0.8, 0.8, 64, 14, 14),
  new THREE.ShaderMaterial({
    uniforms: billetU,
    defines: { BAND_LAYERS: LAYERS.toFixed(1) },
    vertexShader: /* glsl */ `
      uniform float uTwist;
      uniform float uDraw;
      uniform float uBlade;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vec3 q = position;
        q.x *= 1.0 + uDraw;
        float barLen = 1.75 * (1.0 + uDraw);
        float ang = uTwist * clamp(q.x / barLen, -1.0, 1.0);
        float ca = cos(ang);
        float sa = sin(ang);
        q = vec3(q.x, ca * q.y - sa * q.z, sa * q.y + ca * q.z);
        float xn = clamp(q.x / barLen, -1.0, 1.0);
        float tipZone = smoothstep(-0.15, 1.0, xn);
        q.y *= mix(1.0, 0.22, uBlade * tipZone);
        q.z *= mix(1.0, 0.62 + 0.38 * (1.0 - tipZone), uBlade);
        float nose = smoothstep(0.82, 1.0, xn);
        q.yz *= 1.0 - nose * uBlade * 0.88;
        vLocal = q;
        vec3 n = normal;
        n = vec3(n.x, ca * n.y - sa * n.z, sa * n.y + ca * n.z);
        vNormal = normalMatrix * n;
        vec4 w = modelMatrix * vec4(q, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uHeat;
      uniform float uEtch;
      uniform float uHammer;
      uniform float uFold;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorld;
      float hashf(vec2 v) {
        return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        float barLen = 1.75 * 1.85;
        float xq = vLocal.x / barLen;
        float wave = sin(vLocal.x * 3.1 + vLocal.z * 2.2 + uFold * 2.4)
                   + 0.55 * sin(vLocal.x * 8.6 - vLocal.z * 3.4 + uFold * 1.1);
        float q = vLocal.y * BAND_LAYERS * (1.0 + uFold * 0.55) + wave * 1.35 + xq * 4.0;
        float band = fract(q);
        float line = smoothstep(0.0, 0.32, band) * smoothstep(1.0, 0.68, band);
        float grain = hashf(vec2(floor(q * 2.0), floor(vLocal.x * 55.0))) * 0.09;
        vec3 steel = mix(vec3(0.13, 0.13, 0.15), vec3(0.86, 0.88, 0.92), line) + grain * line;
        steel = mix(vec3(0.30, 0.30, 0.33) + vec3(0.32) * line, steel, clamp(uEtch * 1.25, 0.0, 1.0));
        float dx = (vLocal.x - 0.15) / 1.15;
        float spot = exp(-dx * dx);
        float dz = vLocal.z / 0.5;
        float core = exp(-dz * dz * 2.2);
        float heat = uHeat * (0.40 + 0.60 * spot * (0.45 + 0.55 * uHammer)) * (0.62 + 0.38 * core);
        heat = clamp(heat * 1.55, 0.0, 1.35);
        vec3 hot = mix(vec3(0.03, 0.006, 0.0), vec3(0.58, 0.10, 0.012), smoothstep(0.0, 0.5, heat));
        hot = mix(hot, vec3(1.0, 0.47, 0.09), smoothstep(0.5, 0.92, heat));
        hot = mix(hot, vec3(1.0, 0.86, 0.58), smoothstep(0.92, 1.3, heat));
        vec3 col = mix(steel, hot, smoothstep(0.05, 0.4, heat));
        vec3 n = normalize(vNormal);
        vec3 ldir = normalize(vec3(0.35, 0.85, 0.5));
        float diff = 0.5 + 0.5 * max(dot(n, ldir), 0.0);
        vec3 view = normalize(cameraPosition - vWorld);
        float rim = pow(clamp(1.0 - abs(dot(n, view)), 0.0, 1.0), 2.6);
        col *= diff;
        col += rim * mix(vec3(0.32, 0.15, 0.07), vec3(0.55, 0.62, 0.72), uEtch) * 0.75;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
billet.position.y = 0.62;
scene.add(billet);

// Anvil below the billet.
const iron = new THREE.MeshStandardMaterial({ color: 0x17181c, metalness: 0.35, roughness: 0.5 });
const anvil = new THREE.Group();
const slab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 1.05), iron);
slab.position.y = 0.02;
const waist = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.5, 0.85), iron);
waist.position.y = -0.38;
const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 1.2), iron);
base.position.y = -0.82;
const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 14), iron);
horn.rotation.z = Math.PI / 2;
horn.position.set(-1.6, 0.02, 0);
anvil.add(slab, waist, base, horn);
scene.add(anvil);

// Embers drifting up while the forge is hot.
const emberU = { uTime: { value: 0 }, uHeat: { value: 1 } };
{
  const pos = new Float32Array(EMBER_COUNT * 3);
  const seed = new Float32Array(EMBER_COUNT);
  let sr = 11;
  const rnd = () => {
    sr = (sr * 16807) % 2147483647;
    return sr / 2147483647;
  };
  for (let i = 0; i < EMBER_COUNT; i++) {
    pos[i * 3] = rnd() * 3.6 - 1.8;
    pos[i * 3 + 1] = rnd() * 3.2 - 0.3;
    pos[i * 3 + 2] = rnd() * 1.4 - 0.7;
    seed[i] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const embers = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: emberU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vA;
        void main() {
          vec3 p = position;
          float t = uTime * 0.001;
          p.y = mod(p.y + t * (0.3 + aSeed * 0.45) + aSeed * 4.0, 3.4) - 0.3;
          p.x += sin(t * (0.5 + aSeed * 0.8) + aSeed * 21.0) * 0.3;
          p.z += cos(t * 0.45 + aSeed * 17.0) * 0.25;
          vA = smoothstep(3.1, 2.2, p.y) * (0.35 + 0.65 * aSeed);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.0 + aSeed * 3.2) * (26.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uHeat;
        varying float vA;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float m = smoothstep(0.5, 0.08, length(d));
          vec3 c = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.8, 0.45), m);
          gl_FragColor = vec4(c, m * vA * uHeat * 0.85);
        }`,
    })
  );
  scene.add(embers);
}

scene.add(new THREE.HemisphereLight(0x2e2721, 0x0a0908, 0.55));
const keyLight = new THREE.DirectionalLight(0xffe3c4, 1.0).translateX(4).translateY(6).translateZ(5);
scene.add(keyLight);
const glowLight = new THREE.PointLight(0xff6a22, 0, 10, 2);
glowLight.position.set(0.3, 1.1, 1.3);
scene.add(glowLight);
const coolLight = new THREE.DirectionalLight(0x9fb4d8, 0);
coolLight.position.set(-5, 3, 4);
scene.add(coolLight);

// Scroll: one timeline scrubs a single progress value that everything reads from.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on a stop and crossfade while the scene travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: linger on each of the three framings.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop((timeMs) => {
  const pr = dwell(state.progress);
  const t = timeMs * 0.001;
  const heat = 1 - sm(0.2, 0.55, pr) * 0.34 - sm(0.6, 0.94, pr) * 0.66;
  const twist = TWIST_MAX * (sm(0.1, 0.42, pr) - sm(0.58, 0.84, pr));
  const draw = DRAW_MAX * sm(0.18, 0.6, pr);
  const blade = sm(0.68, 0.96, pr);
  const etch = sm(ETCH_START, ETCH_START + 0.16, pr);
  const hammer = (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.3))) * sm(0.0, 0.1, pr) * (1 - sm(0.5, 0.68, pr));

  billetU.uTwist.value = twist;
  billetU.uDraw.value = draw;
  billetU.uBlade.value = blade;
  billetU.uHeat.value = heat;
  billetU.uEtch.value = etch;
  billetU.uHammer.value = hammer;
  billetU.uFold.value = Math.min(4, 1 + Math.floor(pr * 4.4));
  backdropU.uWarm.value = heat;
  backdropU.uCool.value = etch;
  emberU.uTime.value = timeMs;
  emberU.uHeat.value = heat;
  glowLight.intensity = 90 * heat;
  coolLight.intensity = 1.1 * etch;
  billet.position.y = 0.62 + Math.sin(t * 0.8) * 0.015;

  cameraPath.getPointAt(pr, camPos);
  targetPath.getPointAt(pr, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  renderer.render(scene, camera);

  const text = `${String(Math.round(heat * 100)).padStart(3, '0')} · FOLD ${String(Math.min(4, Math.floor(pr * 4.4) + 1)).padStart(2, '0')}/4`;
  if (readout.textContent !== text) readout.textContent = text;
  fill.style.transform = `scaleX(${pr})`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
