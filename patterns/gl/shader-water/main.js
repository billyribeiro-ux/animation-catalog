/**
 * Interactive water. A wave-equation simulation runs in two ping-pong render targets (height
 * in red, velocity in green). The pointer and a slow drip disturb the surface; the display
 * pass rebuilds normals from the height field and lights them: a tile floor refracted through
 * the surface, a sky reflection that strengthens with slope and a sun glint on wave fronts.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID = [320, 180]; // simulation cells across, down; 16:9 keeps the ripples round
const WAVE = 0.34; // squared wave speed per step; keep below 0.5 or the simulation diverges
const DAMPING = 0.996; // velocity kept each step; lower calms the water sooner
const STEPS_PER_SECOND = 160; // simulation steps per second, whatever the frame rate
const RELIEF = 14; // slope-to-normal strength
const REFRACTION = 0.22; // how far the floor shifts under a tilted normal
const REFLECTION = 0.75; // strength of the sky reflection on wave slopes
const TILES = 9; // floor tiles across the width
const POINTER_STRENGTH = 0.5; // drop height left by the pointer
const POINTER_RADIUS = 2; // drop radius in simulation cells
const DRIP_EVERY = 1.7; // seconds between ambient drips
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// Every pass draws the same full-viewport quad; only the material changes.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
scene.add(quad);
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const targetOptions = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
let state = new THREE.WebGLRenderTarget(...GRID, targetOptions);
let nextState = new THREE.WebGLRenderTarget(...GRID, targetOptions);
const texel = new THREE.Vector2(1 / GRID[0], 1 / GRID[1]);

const simulation = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: state.texture },
    uTexel: { value: texel },
    uWave: { value: WAVE },
    uDamping: { value: DAMPING },
    uDrops: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    uDropCount: { value: 0 },
  },
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uWave;
    uniform float uDamping;
    uniform vec4 uDrops[4];
    uniform int uDropCount;
    varying vec2 vUv;

    void main() {
      vec2 side = vec2(uTexel.x, 0.0);
      vec2 up = vec2(0.0, uTexel.y);
      vec2 field = texture2D(uState, vUv).rg;
      float around = texture2D(uState, vUv + side).r + texture2D(uState, vUv - side).r + texture2D(uState, vUv + up).r + texture2D(uState, vUv - up).r;
      // Explicit wave equation on a five-point stencil.
      field.y = (field.y + (around - 4.0 * field.x) * uWave) * uDamping;
      field.x += field.y;
      for (int i = 0; i < 4; i++) {
        if (i < uDropCount) {
          vec2 delta = (vUv - uDrops[i].xy) / uTexel;
          field.x += uDrops[i].w * exp(-dot(delta, delta) / (uDrops[i].z * uDrops[i].z));
        }
      }
      // Waves fade at the rim instead of bouncing back into the pool.
      field *= smoothstep(0.0, 0.07, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
      gl_FragColor = vec4(field, 0.0, 1.0);
    }
  `,
});

const water = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: state.texture },
    uTexel: { value: texel },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uRelief: { value: RELIEF },
    uRefraction: { value: REFRACTION },
    uReflection: { value: REFLECTION },
    uTiles: { value: TILES },
  },
  vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uAspect;
    uniform float uRelief;
    uniform float uRefraction;
    uniform float uReflection;
    uniform float uTiles;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      // Normal from the height field: central differences in x and y.
      vec2 side = vec2(uTexel.x, 0.0);
      vec2 up = vec2(0.0, uTexel.y);
      float left = texture2D(uState, vUv - side).r;
      float right = texture2D(uState, vUv + side).r;
      float below = texture2D(uState, vUv - up).r;
      float above = texture2D(uState, vUv + up).r;
      float here = texture2D(uState, vUv).r;
      vec3 normal = normalize(vec3((left - right) * uRelief, (below - above) * uRelief, 1.0));

      // Floor: a grid of tiles, shifted by the slope as light bends through the water.
      vec2 floorUv = vUv * vec2(uAspect, 1.0) * uTiles + normal.xy * uRefraction;
      vec2 cell = floor(floorUv);
      vec2 local = abs(fract(floorUv) - 0.5);
      float grout = smoothstep(0.465, 0.49, max(local.x, local.y));
      vec3 stone = mix(vec3(0.97, 0.94, 0.88), vec3(0.9, 0.87, 0.8), hash(cell) * 0.6);
      vec3 paving = mix(stone, vec3(0.6, 0.57, 0.5), grout);
      // Curvature focuses light: crests brighten, troughs darken.
      paving *= clamp(1.0 - (left + right + below + above - 4.0 * here) * 90.0, 0.45, 1.7);

      // Water body, then sky on the slopes (Fresnel) and a tight sun glint.
      vec3 colour = mix(paving, vec3(0.1, 0.66, 0.72), 0.4);
      vec3 sky = mix(vec3(1.0, 0.94, 0.82), vec3(0.55, 0.82, 0.96), normal.y * 1.5 + 0.5);
      float fresnel = pow(1.0 - normal.z, 0.8) * uReflection;
      colour = mix(colour, sky, clamp(fresnel, 0.0, 0.85));
      colour += vec3(1.0, 0.95, 0.82) * pow(max(dot(normal, normalize(vec3(-0.5, 0.6, 0.62))), 0.0), 220.0) * 2.2;

      vec2 vignette = vUv - 0.5;
      gl_FragColor = vec4(colour * (1.0 - dot(vignette, vignette) * 0.22), 1.0);
    }
  `,
});

// Disturbances wait in a queue; up to four are applied in the first step of each frame.
const queue = [];
let previous = null;
window.addEventListener('pointermove', (event) => {
  const point = { x: event.clientX / window.innerWidth, y: 1 - event.clientY / window.innerHeight };
  const travel = previous ? Math.hypot(point.x - previous.x, point.y - previous.y) : 0;
  if (previous && travel < 0.003) return;
  previous = point;
  // Faster strokes leave a deeper, wider drop, which keeps the wake smooth instead of fuzzy.
  const pace = THREE.MathUtils.clamp(travel / 0.03, 0.3, 1);
  queue.push({ ...point, radius: POINTER_RADIUS * (1 + travel * 10), strength: POINTER_STRENGTH * pace });
});

const step = (drops) => {
  simulation.uniforms.uState.value = state.texture;
  simulation.uniforms.uDropCount.value = drops.length;
  drops.forEach((drop, index) => simulation.uniforms.uDrops.value[index].set(drop.x, drop.y, drop.radius, drop.strength));
  quad.material = simulation;
  renderer.setRenderTarget(nextState);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  [state, nextState] = [nextState, state];
};

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let last = null;
let dripAt = 0;

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  // Fixed-rate simulation: slow frames take more steps so ripples travel at the same speed.
  const steps = last === null ? 1 : THREE.MathUtils.clamp(Math.round((seconds - last) * STEPS_PER_SECOND), 1, 10);
  last = seconds;
  if (seconds >= dripAt) {
    // A drip keeps the surface alive when nobody is moving over it.
    queue.push({ x: 0.12 + random() * 0.76, y: 0.14 + random() * 0.72, radius: POINTER_RADIUS * 1.3, strength: POINTER_STRENGTH * 0.9 });
    dripAt = seconds + DRIP_EVERY * (0.7 + random() * 0.6);
  }
  for (let index = 0; index < steps; index++) step(index === 0 ? queue.splice(0, 4) : []);
  quad.material = water;
  water.uniforms.uState.value = state.texture;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  water.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
