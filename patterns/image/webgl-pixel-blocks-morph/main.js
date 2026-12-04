/**
 * Pixel blocks morph. The frame is quantised into square cells whose size breathes over a
 * loop: fine at the ends, coarse at the middle. While the grid is coarse a per-cell hash
 * decides when each block flips from the first photograph to the second, and each block
 * flashes lime as the flip front passes its threshold. A posterising pass sells the
 * quantisation. The loop ping-pongs, swapping the two plates every cycle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 5.6; // seconds for one pixelate -> resolve pass
const FINE = 110; // cells across at the finest
const COARSE = 11; // cells across at the coarsest
const LEVELS = 6; // brightness steps while quantised
const FLASH_W = 0.1; // width of the flip flash in hash space
const IMG_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0e1210, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([14, 18, 16, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tA: { value: blank() },
  tB: { value: blank() },
  uPix: { value: 0 },
  uSwap: { value: 0 },
  uSeed: { value: 0 },
  uCover: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tA;
    uniform sampler2D tB;
    uniform float uPix;
    uniform float uSwap;
    uniform float uSeed;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float FINE = ${FINE.toFixed(1)};
    const float COARSE = ${COARSE.toFixed(1)};
    const float LEVELS = ${LEVELS.toFixed(1)};
    const float FLASH_W = ${FLASH_W.toFixed(2)};

    float hash(vec2 v) {
      return fract(sin(dot(v, vec2(127.1, 311.7)) + uSeed * 37.7) * 43758.5453);
    }

    void main() {
      float cells = mix(FINE, COARSE, uPix);
      vec2 cell = floor(vUv * cells);
      vec2 cellUv = (cell + 0.5) / cells;
      vec2 jitter = (vec2(hash(cell + 0.13), hash(cell + 7.71)) - 0.5) * 0.014 * uPix;
      vec3 ca = texture2D(tA, 0.5 + (cellUv + jitter - 0.5) * uCover).rgb;
      vec3 cb = texture2D(tB, 0.5 + (cellUv - 0.5) * uCover).rgb;
      float h = hash(cell * 1.618 + 3.1);
      vec3 col = mix(ca, cb, step(h, uSwap));
      float flash = smoothstep(FLASH_W, 0.0, abs(h - uSwap)) * step(0.002, uSwap) * (1.0 - step(0.998, uSwap));
      col += vec3(0.72, 0.95, 0.30) * flash * 0.4;
      vec3 quant = floor(col * LEVELS) / LEVELS;
      col = mix(col, quant, uPix * 0.85);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function setCover() {
  const va = window.innerWidth / window.innerHeight;
  uniforms.uCover.value.set(Math.min(1, va / IMG_ASPECT), Math.min(1, IMG_ASPECT / va));
}
setCover();

const loader = new THREE.TextureLoader();
Promise.all(
  ['/assets/abstract-06.jpg', '/assets/abstract-03.jpg'].map(
    (file) =>
      new Promise((resolve) => {
        loader.load(file, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        });
      })
  )
).then(([a, b]) => {
  uniforms.tA.value = a;
  uniforms.tB.value = b;
});

const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

let start = null;
let cycleIndex = 0;
const pad = (v, n) => String(v).padStart(n, '0');

function frame(nowMs) {
  const t = nowMs / 1000;
  if (start === null) start = t;
  const elapsed = t - start;
  const phase = (elapsed % CYCLE) / CYCLE;
  const index = Math.floor(elapsed / CYCLE);
  if (index !== cycleIndex) {
    cycleIndex = index;
    const hold = uniforms.tA.value;
    uniforms.tA.value = uniforms.tB.value;
    uniforms.tB.value = hold;
  }
  const pix = smooth(0.02, 0.42, phase) * (1 - smooth(0.58, 0.98, phase));
  uniforms.uPix.value = pix;
  uniforms.uSwap.value = smooth(0.34, 0.52, phase);
  uniforms.uSeed.value = cycleIndex % 7;
  renderer.render(scene, camera);
  readout.innerHTML = `cells <b>${pad(Math.round(FINE + (COARSE - FINE) * pix), 3)}</b> · pass ${pad(cycleIndex, 2)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
