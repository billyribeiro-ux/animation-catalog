/**
 * Animated mesh gradient. A 4x3 grid of colour control points is interpolated with a
 * Catmull-Rom surface, so the field flows like a mesh gradient instead of a stack of radial
 * blobs. Each control point swings between two palette colours on its own phase and a noise
 * warp bends the surface, which keeps the background drifting on its own.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1.2; // radians per second for the colour swing
const SWING = 1; // how far each control point travels toward its second colour
const WARP = 0.2; // strength of the noise warp bending the mesh
const WARP_SCALE = 1.6; // spatial scale of that warp
const GRID = [4, 3]; // control points across, down
// One [from, to] pair per control point, read left to right and top to bottom. The two colours
// of a pair sit far enough apart that the swing reads clearly while the field stays pastel.
const COLORS = [
  ['#f6a8c6', '#ff9a73'], ['#fde2b8', '#f79cc6'], ['#cdb6f6', '#8fe0c4'], ['#a4d4f8', '#cdb2f9'],
  ['#ffd3bd', '#8cc9ef'], ['#fbf3e4', '#ffb78e'], ['#bfe9d9', '#f7b0d6'], ['#d6c3f8', '#93d6f4'],
  ['#f79c86', '#f8cf7f'], ['#fdeccd', '#98c6f0'], ['#aecdf3', '#f5a8d2'], ['#f7b4d2', '#93e6cd'],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const swatchHost = document.querySelector('[data-swatches]');
const count = GRID[0] * GRID[1];
const pairs = COLORS.slice(0, count);
const swatches = [0, GRID[0] - 1, count - GRID[0], count - 1].map(() => swatchHost.appendChild(document.createElement('i')));

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Display-referred colours: the shader blends and outputs them without a colour transform.
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const from = pairs.map(([a]) => new THREE.Vector3(...rgb(a)));
const to = pairs.map(([, b]) => new THREE.Vector3(...rgb(b)));
const phase = pairs.map((_, index) => (index * 2.399) % (Math.PI * 2));

const uniforms = {
  uTime: { value: 0 },
  uSpeed: { value: SPEED },
  uSwing: { value: SWING },
  uWarp: { value: WARP },
  uWarpScale: { value: WARP_SCALE },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uFrom: { value: from },
  uTo: { value: to },
  uPhase: { value: phase },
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
    uniform float uTime;
    uniform float uSpeed;
    uniform float uSwing;
    uniform float uWarp;
    uniform float uWarpScale;
    uniform float uAspect;
    uniform vec3 uFrom[12];
    uniform vec3 uTo[12];
    uniform float uPhase[12];
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
    }

    // Weights for the four samples either side of t in [0, 1].
    vec4 catmullRom(float t) {
      return vec4(-0.5, 1.5, -1.5, 0.5) * t * t * t + vec4(1.0, -2.5, 2.0, -0.5) * t * t + vec4(-0.5, 0.0, 0.5, 0.0) * t + vec4(0.0, 1.0, 0.0, 0.0);
    }

    // Control point colour: swung between its two palette entries on its own phase.
    vec3 control(int index) {
      float wave = 0.5 + 0.5 * sin(uTime * uSpeed + uPhase[index]);
      return mix(uFrom[index], uTo[index], wave * uSwing);
    }

    // Catmull-Rom surface through the grid: 4x4 samples weighted by row and column.
    vec3 mesh(vec2 p) {
      vec2 last = vec2(3.0, 2.0);
      vec2 cell = min(floor(p * last), last - 1.0);
      vec2 f = p * last - cell;
      vec4 wx = catmullRom(f.x);
      vec4 wy = catmullRom(f.y);
      vec3 colour = vec3(0.0);
      for (int j = 0; j < 4; j++) {
        int row = clamp(int(cell.y) + j - 1, 0, 2);
        for (int i = 0; i < 4; i++) {
          int col = clamp(int(cell.x) + i - 1, 0, 3);
          colour += control(row * 4 + col) * wx[i] * wy[j];
        }
      }
      return colour;
    }

    void main() {
      vec2 q = vUv * vec2(uAspect, 1.0) * uWarpScale + uTime * uSpeed * vec2(0.17, -0.11);
      vec2 warp = vec2(noise(q), noise(q + vec2(37.2, 11.8))) - 0.5;
      vec3 colour = clamp(mesh(vUv + warp * uWarp), 0.0, 1.0);
      // A little dither so the smooth field does not band on 8-bit screens.
      gl_FragColor = vec4(colour + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const swing = (index, time) => 0.5 + 0.5 * Math.sin(time * SPEED + phase[index]);

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  uniforms.uTime.value = seconds;
  // The readout mirrors the four corner control points exactly as the shader blends them.
  swatches.forEach((swatch, corner) => {
    const index = [0, GRID[0] - 1, count - GRID[0], count - 1][corner];
    const mix = swing(index, seconds) * SWING;
    const channels = from[index].toArray().map((value, channel) => Math.round(255 * (value * (1 - mix) + to[index].getComponent(channel) * mix)));
    swatch.style.background = `rgb(${channels.join(',')})`;
  });
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
