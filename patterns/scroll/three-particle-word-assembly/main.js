/**
 * GPU particle word assembly. Twelve thousand points are sampled from words rasterised on an
 * offscreen canvas; every point carries a target position for each word, and scroll scrubs
 * between them — holding the formed headline, bursting the cloud apart mid-transition, then
 * settling into the next word with a per-word tint shift and a subtle ambient breathing.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the assembly lags behind the scroll
const COUNT = 12000; // particles per formation
const WORDS = ['MAKE', 'MOTION', 'MATTER'];
const WORD_W = 7.6; // world width each headline is fitted to
const POINT_SIZE = 2.4; // base point size in device pixels
const CAM_Z = 10; // camera distance
const FOV = 38;
const HOLD = 0.42; // fraction of each segment the word stays formed
const SAMPLE_STEP = 2; // pixel stride when scanning the rasterised type
const TINTS = ['#1b1712', '#b8451a', '#1b1712'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const formEl = document.querySelector('[data-form]');
const fill = document.querySelector('[data-fill]');

async function fontsReady() {
  try {
    await Promise.race([
      document.fonts.load('800 300px "Mona Sans Var"'),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 500))]);
  } catch {
    /* fall back to the generic family */
  }
}

function sampleWord(text) {
  const cw = 1600;
  const ch = 420;
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const c = off.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff';
  c.font = '800 300px "Mona Sans Var", "Inter Var", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, cw / 2, ch / 2);
  const px = c.getImageData(0, 0, cw, ch).data;
  const cands = [];
  for (let y = 0; y < ch; y += SAMPLE_STEP) {
    for (let x = 0; x < cw; x += SAMPLE_STEP) {
      if (px[(y * cw + x) * 4 + 3] > 120) cands.push(x, y);
    }
  }
  const scale = WORD_W / cw;
  const out = new Float32Array(COUNT * 3);
  const n = Math.max(1, cands.length / 2);
  for (let i = 0; i < COUNT; i++) {
    const j = ((Math.random() * n) | 0) * 2;
    const sx = cands.length ? cands[j] : cw / 2;
    const sy = cands.length ? cands[j + 1] : ch / 2;
    out[i * 3 + 0] = (sx - cw / 2) * scale + (Math.random() - 0.5) * 0.02;
    out[i * 3 + 1] = (ch / 2 - sy) * scale + (Math.random() - 0.5) * 0.02;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
  }
  return out;
}

let renderer;
let scene;
let camera;
let uniforms;

function buildScene(targets) {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0xf4efe7, 1);
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4efe7);
  camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 50);
  camera.position.set(0, 0, CAM_Z);

  const rand = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(2 * Math.random() - 1);
    rand[i * 4 + 0] = Math.sin(b) * Math.cos(a);
    rand[i * 4 + 1] = Math.sin(b) * Math.sin(a);
    rand[i * 4 + 2] = Math.cos(b);
    rand[i * 4 + 3] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(targets[0], 3));
  geometry.setAttribute('aTarget1', new THREE.BufferAttribute(targets[1], 3));
  geometry.setAttribute('aTarget2', new THREE.BufferAttribute(targets[2], 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

  uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uPoint: { value: POINT_SIZE * renderer.getPixelRatio() },
    uTintA: { value: new THREE.Color(TINTS[0]) },
    uTintB: { value: new THREE.Color(TINTS[1]) },
    uTintC: { value: new THREE.Color(TINTS[2]) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget1;
      attribute vec3 aTarget2;
      attribute vec4 aRand;
      uniform float uProgress;
      uniform float uTime;
      uniform float uPoint;
      uniform vec3 uTintA;
      uniform vec3 uTintB;
      uniform vec3 uTintC;
      varying vec3 vColor;

      void main() {
        float seg = clamp(uProgress * 3.0, 0.0, 2.9999);
        float k = floor(seg);
        float f = seg - k;

        vec3 formed = position;
        vec3 next = aTarget1;
        vec3 tint = uTintA;
        vec3 nextTint = uTintB;
        if (k > 0.5) { formed = aTarget1; next = aTarget2; tint = uTintB; nextTint = uTintC; }
        if (k > 1.5) { formed = aTarget2; next = aTarget2; tint = uTintC; nextTint = uTintC; }

        float t = smoothstep(${HOLD.toFixed(2)}, 0.95, f);
        vec3 pos = mix(formed, next, t);
        float burst = sin(t * 3.14159265);
        pos += aRand.xyz * (0.5 + aRand.w * 1.9) * burst * burst;
        pos.x += sin(uTime * 1.3 + aRand.w * 40.0) * 0.012;
        pos.y += cos(uTime * 1.1 + aRand.w * 31.0) * 0.012;

        vColor = mix(tint, nextTint, t);
        gl_PointSize = uPoint * (0.75 + aRand.w * 0.6);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.3, d);
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
}

await fontsReady();
buildScene([sampleWord(WORDS[0]), sampleWord(WORDS[1]), sampleWord(WORDS[2])]);

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      uniforms.uProgress.value = self.progress;
      formEl.textContent = `${Math.min(3, Math.floor(self.progress * 3) + 1)}/3`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  renderer.render(scene, camera);
});
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
