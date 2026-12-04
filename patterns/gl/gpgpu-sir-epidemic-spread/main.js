/**
 * SIR epidemic over a GPU grid of agents.
 *
 * One agent per texel of a 160x160 float texture: state (0 susceptible, 1 infectious,
 * 2 recovered), infection timer, personal seed. A ping-pong pass flips susceptible agents
 * next to infectious ones with probability BETA per step, counts down the infectious
 * period, and grants immunity on recovery - no one is infected twice. The point cloud
 * reads state, timer and seed straight from the texture in its vertex shader: susceptibles
 * drift calmly, the infectious pulse and agitate, the recovered cool to sage.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 160; // agents per side
const AGENTS = GRID * GRID;
const BETA = 0.03; // infection probability per infectious neighbour per step
const INFECTIOUS = 16.0; // sim seconds an agent stays infectious
const SIM_DT = 1 / 50; // seconds per simulation step
const SPEEDUP = 3; // sim seconds per real second
const WORLD_W = 3.6; // world width of the agent field
const WORLD_H = 2.35; // world height of the agent field
const POINT_SIZE = 2.1; // base point size at device pixel ratio 1
const PATIENT = [0.3, 0.32]; // uv of patient zero's cluster
const CLICK_R = 0.024; // radius of a seeded outbreak, in uv
const DAY_SECONDS = 1.6; // real seconds per displayed day
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dayEl = document.querySelector('[data-day]');
const courseEl = document.querySelector('[data-course]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1216');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 3.15);

// --- Survey backdrop --------------------------------------------------------------------------
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 6),
  new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vec2 g = abs(fract(vUv * vec2(24.0, 16.0)) - 0.5);
        float line = 1.0 - smoothstep(0.0, 0.04, min(g.x, g.y));
        float vig = 1.0 - smoothstep(0.35, 1.05, length(vUv - 0.5) * 1.4);
        vec3 col = vec3(0.051, 0.071, 0.086) + vec3(0.024, 0.033, 0.041) * line * vig;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.z = -0.4;
scene.add(backdrop);

// --- Simulation -------------------------------------------------------------------------------
const gpu = new GPUComputationRenderer(GRID, GRID, renderer);
const stateVar = gpu.addVariable(
  'textureState',
  /* glsl */ `
    uniform float uDt;
    uniform float uBeta;
    uniform float uInfectious;
    uniform float uFrame;
    uniform vec2 uClick;
    uniform float uClickOn;
    uniform float uClickR;

    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec4 me = texture2D(textureState, uv);
      float st = me.x;
      float tm = me.y;

      if (st < 0.5) {
        vec2 e = 1.0 / resolution;
        float inf = 0.0;
        inf += step(0.5, texture2D(textureState, uv + vec2(e.x, 0.0)).x);
        inf += step(0.5, texture2D(textureState, uv - vec2(e.x, 0.0)).x);
        inf += step(0.5, texture2D(textureState, uv + vec2(0.0, e.y)).x);
        inf += step(0.5, texture2D(textureState, uv - vec2(0.0, e.y)).x);
        inf += step(0.5, texture2D(textureState, uv + e).x);
        inf += step(0.5, texture2D(textureState, uv - e).x);
        inf += step(0.5, texture2D(textureState, uv + vec2(e.x, -e.y)).x);
        inf += step(0.5, texture2D(textureState, uv + vec2(-e.x, e.y)).x);
        if (uClickOn > 0.5 && length(uv - uClick) < uClickR) {
          st = 1.0;
          tm = 0.0;
        } else if (inf > 0.5 && hash01(uv * 713.0 + uFrame * 0.37) < uBeta * inf) {
          st = 1.0;
          tm = 0.0;
        }
      } else if (st < 1.5) {
        tm += uDt;
        if (tm > uInfectious) st = 2.0;
      }
      gl_FragColor = vec4(st, tm, me.z, 1.0);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    const data = texture.image.data;
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const o = (j * GRID + i) * 4;
        const d = Math.hypot(i / GRID - PATIENT[0], j / GRID - PATIENT[1]);
        const seeded = d < 2.5 / GRID;
        data[o + 0] = seeded ? 1 : 0;
        data[o + 1] = seeded ? Math.random() * 0.4 : 0;
        data[o + 2] = Math.random();
        data[o + 3] = 1;
      }
    }
    return texture;
  })()
);
gpu.setVariableDependencies(stateVar, [stateVar]);
stateVar.material.uniforms.uDt = { value: SIM_DT };
stateVar.material.uniforms.uBeta = { value: BETA };
stateVar.material.uniforms.uInfectious = { value: INFECTIOUS };
stateVar.material.uniforms.uFrame = { value: 0 };
stateVar.material.uniforms.uClick = { value: new THREE.Vector2(0.5, 0.5) };
stateVar.material.uniforms.uClickOn = { value: 0 };
stateVar.material.uniforms.uClickR = { value: CLICK_R };
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

// --- Agent point cloud ------------------------------------------------------------------------
const stateUniform = { value: null };
const positions = new Float32Array(AGENTS * 3);
const geo = new THREE.BufferGeometry();
for (let j = 0; j < GRID; j++) {
  for (let i = 0; i < GRID; i++) {
    const o = (j * GRID + i) * 3;
    positions[o + 0] = (i / (GRID - 1) - 0.5) * WORLD_W;
    positions[o + 1] = (j / (GRID - 1) - 0.5) * WORLD_H;
    positions[o + 2] = 0;
  }
}
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
const agentMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: stateUniform,
    uTime: { value: 0 },
    uGrid: { value: GRID },
    uWorld: { value: new THREE.Vector2(WORLD_W, WORLD_H) },
    uDpr: { value: Math.min(window.devicePixelRatio, 1.5) },
    uPointSize: { value: POINT_SIZE },
  },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform sampler2D uState;
    uniform float uTime;
    uniform float uGrid;
    uniform vec2 uWorld;
    uniform float uDpr;
    uniform float uPointSize;
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      vec2 uv0 = position.xy / uWorld + 0.5;
      vec4 st = texture2D(uState, uv0);
      float state = st.x;
      float timer = st.y;
      float seed = st.z;

      vec3 p = position;
      p.x += 0.016 * sin(uTime * 0.6 + seed * 40.0);
      p.y += 0.016 * cos(uTime * 0.5 + seed * 31.0);
      float agitation = step(0.5, state) * (1.0 - step(1.5, state));
      p.x += agitation * 0.013 * sin(uTime * 7.0 + seed * 90.0);
      p.y += agitation * 0.013 * cos(uTime * 8.0 + seed * 57.0);

      float pulse = 1.0 + agitation * (0.45 + 0.45 * sin(uTime * 6.0 + seed * 20.0));
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_PointSize = uPointSize * uDpr * pulse * (300.0 / -mv.z) * 0.011;
      gl_Position = projectionMatrix * mv;

      if (state < 0.5) {
        vCol = vec3(0.49, 0.58, 0.66);
        vAlpha = 0.5;
      } else if (state < 1.5) {
        float fresh = 1.0 - 0.35 * smoothstep(0.0, 1.2, timer);
        vCol = vec3(1.0, 0.32, 0.25) * fresh;
        vAlpha = 0.95;
      } else {
        vCol = vec3(0.44, 0.66, 0.55);
        vAlpha = 0.72;
      }
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = (1.0 - smoothstep(0.35, 0.5, d)) * vAlpha;
      if (a < 0.02) discard;
      gl_FragColor = vec4(vCol, a);
    }
  `,
});
const agents = new THREE.Points(geo, agentMat);
agents.frustumCulled = false;
scene.add(agents);

// --- Click to infect --------------------------------------------------------------------------
const clickUv = stateVar.material.uniforms.uClick.value;
let clickUntil = 0;
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const raycaster = new THREE.Raycaster();
const hit = new THREE.Vector3();
stage.addEventListener('pointerdown', (event) => {
  raycaster.setFromCamera(
    new THREE.Vector2((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1),
    camera
  );
  if (raycaster.ray.intersectPlane(planeZ, hit)) {
    clickUv.set(hit.x / WORLD_W + 0.5, hit.y / WORLD_H + 0.5);
    clickUntil = performance.now() / 1000 + 0.35;
  }
});

// --- Loop -------------------------------------------------------------------------------------
let lastNow = performance.now() / 1000;
let simTime = 0;
let simDebt = 0;
let frameNo = 0;

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt * SPEEDUP;
  frameNo++;

  stateVar.material.uniforms.uFrame.value = frameNo;
  stateVar.material.uniforms.uClickOn.value = now < clickUntil ? 1 : 0;
  simDebt += dt * SPEEDUP;
  let steps = 0;
  while (simDebt >= SIM_DT && steps < 8) {
    gpu.compute();
    simDebt -= SIM_DT;
    steps++;
  }
  stateUniform.value = gpu.getCurrentRenderTarget(stateVar).texture;

  agentMat.uniforms.uTime.value = now;
  renderer.render(scene, camera);

  dayEl.textContent = String(Math.floor(simTime / DAY_SECONDS));
  courseEl.textContent = simTime < DAY_SECONDS * 6 ? 'patient zero' : simTime < DAY_SECONDS * 30 ? 'sweeping' : 'burning out';
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
