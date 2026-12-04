/**
 * GPU Conway's Game of Life with phosphor decay trails in a ping-pong FBO.
 * Channel R holds the binary live state (0 or 1); channel G holds the exponential phosphor trail.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 256; // horizontal simulation resolution
const GRID_H = 144; // vertical simulation resolution
const STEPS_PER_SEC = 14; // generations advanced per second
const TRAIL_DECAY = 0.92; // phosphor persistence per generation
const SEED_DENSITY = 0.34; // initial live cell probability
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const genReadout = document.querySelector('[data-gen]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

function makeTarget() {
  return new THREE.WebGLRenderTarget(GRID_W, GRID_H, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

let rtA = makeTarget();
let rtB = makeTarget();

// Deterministic initial state with dense clusters and glider-rich regions.
const initData = new Uint8Array(GRID_W * GRID_H * 4);
let rng = 1337;
const nextRand = () => {
  rng = (rng * 16807) % 2147483647;
  return rng / 2147483647;
};
for (let y = 0; y < GRID_H; y++) {
  for (let x = 0; x < GRID_W; x++) {
    const i = (y * GRID_W + x) * 4;
    const dx = (x / GRID_W - 0.62) * 1.4;
    const dy = (y / GRID_H - 0.5) * 1.4;
    const radial = Math.hypot(dx, dy);
    const localDensity = radial < 0.72 ? SEED_DENSITY : SEED_DENSITY * 0.45;
    const alive = nextRand() < localDensity ? 255 : 0;
    initData[i] = alive;
    initData[i + 1] = alive ? 220 : 0;
    initData[i + 2] = 0;
    initData[i + 3] = 255;
  }
}
const seedTex = new THREE.DataTexture(initData, GRID_W, GRID_H, THREE.RGBAFormat);
seedTex.needsUpdate = true;

const vertShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const simMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: seedTex },
    uTexel: { value: new THREE.Vector2(1 / GRID_W, 1 / GRID_H) },
    uDecay: { value: TRAIL_DECAY },
    uPointer: { value: new THREE.Vector3(-1, -1, 0) },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uDecay;
    uniform vec3 uPointer;

    void main() {
      vec4 cur = texture2D(uState, vUv);
      float alive = step(0.5, cur.r);

      float sum = 0.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          if (i == 0 && j == 0) continue;
          sum += step(0.5, texture2D(uState, vUv + vec2(float(i), float(j)) * uTexel).r);
        }
      }

      float nextAlive = (alive > 0.5)
        ? ((sum > 1.5 && sum < 3.5) ? 1.0 : 0.0)
        : ((sum > 2.5 && sum < 3.5) ? 1.0 : 0.0);

      if (uPointer.z > 0.5) {
        float d = distance(vUv, uPointer.xy);
        if (d < 0.025) {
          float h = fract(sin(dot(floor(vUv / uTexel), vec2(12.9898, 78.233))) * 43758.5453);
          if (h > 0.45) nextAlive = 1.0;
        }
      }

      float trail = max(nextAlive, cur.g * uDecay);
      float glow = clamp(cur.b * 0.96 + nextAlive * 0.25, 0.0, 1.0);
      gl_FragColor = vec4(nextAlive, trail, glow, 1.0);
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: rtA.texture },
    uGrid: { value: new THREE.Vector2(GRID_W, GRID_H) },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uState;
    uniform vec2 uGrid;
    uniform vec2 uResolution;

    void main() {
      vec2 cellUv = fract(vUv * uGrid);
      vec4 st = texture2D(uState, vUv);
      float alive = st.r;
      float trail = st.g;
      float heat = st.b;

      // Soft rounded cell mask so individual lattice pixels read cleanly.
      vec2 centered = abs(cellUv - 0.5);
      float cellMask = 1.0 - smoothstep(0.36, 0.49, max(centered.x, centered.y));

      // Subtle CRT scanline texture.
      float scan = 0.94 + 0.06 * sin(vUv.y * uResolution.y * 1.5);

      vec3 bg = vec3(0.012, 0.036, 0.028);
      vec3 trailCol = mix(vec3(0.02, 0.22, 0.16), vec3(0.10, 0.72, 0.48), pow(trail, 1.35));
      vec3 liveCol = mix(vec3(0.32, 0.98, 0.68), vec3(0.86, 1.0, 0.94), heat * 0.65);

      vec3 col = bg;
      col += trailCol * trail * (0.45 + 0.55 * cellMask);
      col = mix(col, liveCol, alive * (0.25 + 0.75 * cellMask));
      col += vec3(0.08, 0.45, 0.30) * pow(trail, 3.0) * 0.45;
      col *= scan;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const simScene = new THREE.Scene();
simScene.add(new THREE.Mesh(quadGeo, simMat));

const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

// Copy initial seed into rtA and warm up a few generations so trails exist on frame 0.
const copyMat = new THREE.MeshBasicMaterial({ map: seedTex });
const copyScene = new THREE.Scene();
copyScene.add(new THREE.Mesh(quadGeo, copyMat));
renderer.setRenderTarget(rtA);
renderer.render(copyScene, orthoCam);
renderer.setRenderTarget(null);

let generation = 0;
function stepSim() {
  simMat.uniforms.uState.value = rtA.texture;
  renderer.setRenderTarget(rtB);
  renderer.render(simScene, orthoCam);
  renderer.setRenderTarget(null);
  const tmp = rtA;
  rtA = rtB;
  rtB = tmp;
  generation++;
}

for (let i = 0; i < 18; i++) stepSim();
displayMat.uniforms.uState.value = rtA.texture;
genReadout.textContent = String(generation).padStart(4, '0');
renderer.render(displayScene, orthoCam);

window.addEventListener('pointermove', (e) => {
  simMat.uniforms.uPointer.value.set(
    e.clientX / window.innerWidth,
    1 - e.clientY / window.innerHeight,
    1
  );
});
window.addEventListener('pointerleave', () => {
  simMat.uniforms.uPointer.value.z = 0;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  displayMat.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let accum = 0;
const stepInterval = 1000 / STEPS_PER_SEC;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(250, now - lastTime);
  lastTime = now;
  accum += dt;

  let stepped = false;
  while (accum >= stepInterval) {
    stepSim();
    accum -= stepInterval;
    stepped = true;
  }
  if (stepped) {
    displayMat.uniforms.uState.value = rtA.texture;
    genReadout.textContent = String(generation).padStart(4, '0');
  }
  renderer.render(displayScene, orthoCam);
}
requestAnimationFrame(animate);
