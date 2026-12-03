/**
 * Holographic floor grid with GPU-instanced translucent data columns rising and collapsing
 * in synchronized radial and harmonic interference waves.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 26; // columns along X and Z (26x26 = 676 instanced data bars)
const CELL_SPACING = 0.88; // spacing between floor grid nodes
const MAX_HEIGHT = 4.6; // peak wave height of a data column
const WAVE_SPEED = 2.35; // travel speed of synced rising & collapsing waves
const RADIAL_FREQ = 0.56; // spatial frequency of concentric wave rings
const SCAN_DENSITY = 9.0; // horizontal holographic slice bands per vertical unit
const ORBIT_SPEED = 0.18; // gentle camera orbit speed around the matrix
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const peakEl = document.querySelector('[data-peak]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070e');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(14.5, 11.2, 16.0);
camera.lookAt(0, 1.4, 0);

const uTime = { value: 0 };

// 1. Anti-aliased holographic floor grid with synced radial scan rings and zero horizon seam.
const floorGeo = new THREE.PlaneGeometry(76, 76, 1, 1);
floorGeo.rotateX(-Math.PI / 2);
const floorMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime,
    uSpacing: { value: CELL_SPACING },
    uWaveSpeed: { value: WAVE_SPEED },
    uRadialFreq: { value: RADIAL_FREQ },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpacing;
    uniform float uWaveSpeed;
    uniform float uRadialFreq;
    varying vec3 vWorldPos;

    float gridLine(vec2 coord, float thickness) {
      vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
      float line = min(grid.x, grid.y);
      return 1.0 - min(line / thickness, 1.0);
    }

    void main() {
      vec2 p = vWorldPos.xz;
      float dist = length(p);
      float fade = exp(-dist * 0.068);

      // Fine node cells + major 4-cell coordinate axes
      float minor = gridLine(p / uSpacing, 1.15);
      float major = gridLine(p / (uSpacing * 4.0), 1.65);

      // Synced expanding radar wave ring traveling beneath the data columns
      float pulse = sin(dist * uRadialFreq - uTime * uWaveSpeed);
      float radarRing = smoothstep(0.76, 0.99, pulse) * smoothstep(24.0, 2.0, dist);

      // Subtle glowing intersections inside the active matrix footprint
      float inside = step(abs(p.x), 12.2) * step(abs(p.y), 12.2);

      vec3 bg = vec3(0.016, 0.027, 0.055);
      vec3 lineCol = vec3(0.08, 0.52, 0.82) * minor * 0.42 + vec3(0.22, 0.92, 1.0) * major * 0.62;
      vec3 scanCol = vec3(0.18, 0.95, 1.0) * radarRing * (0.28 + 0.55 * minor) * (0.4 + 0.6 * inside);

      vec3 col = bg + (lineCol + scanCol) * fade;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(floorGeo, floorMat));

// 2. GPU-instanced holographic data columns anchored at y = 0 rising and collapsing in synced waves.
const count = GRID_COLS * GRID_COLS;
const unitBox = new THREE.BoxGeometry(CELL_SPACING * 0.56, 1.0, CELL_SPACING * 0.56);
unitBox.translate(0, 0.5, 0); // anchor base strictly on the floor y = 0

const colGeo = new THREE.InstancedBufferGeometry();
colGeo.instanceCount = count;
colGeo.index = unitBox.index;
colGeo.setAttribute('position', unitBox.attributes.position);
colGeo.setAttribute('normal', unitBox.attributes.normal);
colGeo.setAttribute('uv', unitBox.attributes.uv);

const offsets = new Float32Array(count * 3);
const seeds = new Float32Array(count);
const halfSpan = (GRID_COLS - 1) * 0.5;
let idx = 0;
for (let gz = 0; gz < GRID_COLS; gz++) {
  for (let gx = 0; gx < GRID_COLS; gx++) {
    offsets[idx * 3 + 0] = (gx - halfSpan) * CELL_SPACING;
    offsets[idx * 3 + 1] = 0;
    offsets[idx * 3 + 2] = (gz - halfSpan) * CELL_SPACING;
    seeds[idx] = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1;
    idx++;
  }
}
colGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
colGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));

const colMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime,
    uMaxHeight: { value: MAX_HEIGHT },
    uWaveSpeed: { value: WAVE_SPEED },
    uRadialFreq: { value: RADIAL_FREQ },
    uScanDensity: { value: SCAN_DENSITY },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aOffset;
    attribute float aSeed;

    uniform float uTime;
    uniform float uMaxHeight;
    uniform float uWaveSpeed;
    uniform float uRadialFreq;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vHeightNorm;
    varying float vWorldY;

    void main() {
      vec2 xz = aOffset.xz;
      float dist = length(xz);

      // Synced radial surge + sweeping diagonal cross-wave + coherent collapse beat
      float wRadial = 0.5 + 0.5 * sin(dist * uRadialFreq - uTime * uWaveSpeed);
      float wSweep = 0.5 + 0.5 * sin((xz.x * 0.32 + xz.y * 0.24) - uTime * (uWaveSpeed * 0.72));
      float collapseEnv = 0.55 + 0.45 * sin(uTime * 1.15 - dist * 0.14);

      float rawH = pow(wRadial * 0.68 + wSweep * 0.32, 1.85) * collapseEnv;
      float radialMask = smoothstep(13.5, 3.0, dist);
      float hNorm = clamp(rawH * (0.38 + 0.62 * radialMask) + aSeed * 0.08 * wRadial, 0.03, 1.0);
      float colH = 0.14 + hNorm * uMaxHeight;

      vec3 scaled = vec3(position.x, position.y * colH, position.z);
      vec3 worldPos = scaled + aOffset;

      vUv = uv;
      vNormal = normal;
      vWorldPos = worldPos;
      vHeightNorm = hNorm;
      vWorldY = worldPos.y;

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uScanDensity;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying float vHeightNorm;
    varying float vWorldY;

    void main() {
      vec3 V = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.0);
      float isTop = step(0.65, vNormal.y);

      // Crisp holographic box edges & horizontal data slice scanlines
      vec2 edgeDist = min(vUv, 1.0 - vUv);
      float wireframe = 1.0 - smoothstep(0.02, 0.085, min(edgeDist.x, edgeDist.y));
      float scan = 0.52 + 0.48 * sin(vWorldY * uScanDensity * 6.28318 - uTime * 7.5);
      float vertGrad = smoothstep(0.0, 1.0, vUv.y);

      // Height-mapped telemetry spectrum: deep cobalt -> electric cyan -> hot coral-white crests
      vec3 lowCol = vec3(0.11, 0.36, 0.92);
      vec3 midCol = vec3(0.14, 0.92, 1.0);
      vec3 peakCol = vec3(1.0, 0.45, 0.30);

      vec3 baseCol = mix(lowCol, midCol, smoothstep(0.12, 0.66, vHeightNorm));
      baseCol = mix(baseCol, peakCol, smoothstep(0.68, 0.96, vHeightNorm));

      float bodyEnergy = (0.16 + 0.34 * vertGrad) * scan + wireframe * 0.55 + fresnel * 0.35;
      float topEnergy = isTop * (0.72 + 0.48 * vHeightNorm);
      vec3 col = baseCol * (bodyEnergy + topEnergy) + vec3(0.65, 0.95, 1.0) * isTop * wireframe * 0.6;

      float alpha = clamp((0.18 + 0.65 * vHeightNorm) * (0.45 + 0.55 * vertGrad) + isTop * 0.35, 0.0, 0.95);
      gl_FragColor = vec4(col * alpha * 0.85, 1.0);
    }
  `,
});

const columns = new THREE.Mesh(colGeo, colMat);
columns.frustumCulled = false;
scene.add(columns);

// 3. Instanced glowing floor base pads right under each column node that brighten on crests.
const padBase = new THREE.PlaneGeometry(CELL_SPACING * 0.78, CELL_SPACING * 0.78);
padBase.rotateX(-Math.PI / 2);
const padGeo = new THREE.InstancedBufferGeometry();
padGeo.instanceCount = count;
padGeo.index = padBase.index;
padGeo.setAttribute('position', padBase.attributes.position);
padGeo.setAttribute('uv', padBase.attributes.uv);
padGeo.setAttribute('aOffset', colGeo.attributes.aOffset);

const padMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime,
    uWaveSpeed: { value: WAVE_SPEED },
    uRadialFreq: { value: RADIAL_FREQ },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aOffset;
    uniform float uTime;
    uniform float uWaveSpeed;
    uniform float uRadialFreq;
    varying vec2 vUv;
    varying float vPulse;

    void main() {
      vec2 xz = aOffset.xz;
      float dist = length(xz);
      float wRadial = 0.5 + 0.5 * sin(dist * uRadialFreq - uTime * uWaveSpeed);
      float wSweep = 0.5 + 0.5 * sin((xz.x * 0.32 + xz.y * 0.24) - uTime * (uWaveSpeed * 0.72));
      vPulse = pow(wRadial * 0.68 + wSweep * 0.32, 2.0) * smoothstep(14.0, 2.5, dist);
      vUv = uv;
      vec3 worldPos = position + vec3(aOffset.x, 0.015, aOffset.z);
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying float vPulse;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float glow = exp(-r * r * 2.8) * vPulse;
      vec3 col = mix(vec3(0.12, 0.85, 1.0), vec3(1.0, 0.48, 0.32), smoothstep(0.65, 0.98, vPulse));
      gl_FragColor = vec4(col * glow * 0.42, 1.0);
    }
  `,
});
const pads = new THREE.Mesh(padGeo, padMat);
pads.frustumCulled = false;
scene.add(pads);

const updateScene = (sec) => {
  const t = sec + 1.1;
  uTime.value = t;

  const angle = 0.66 + sec * ORBIT_SPEED;
  const radius = 21.5;
  camera.position.set(Math.cos(angle) * radius, 10.6 + Math.sin(sec * 0.4) * 0.9, Math.sin(angle) * radius);
  camera.lookAt(0, 1.45, 0);

  phaseEl.textContent = `${(t * WAVE_SPEED % 62.83).toFixed(1).padStart(4, '0')} RAD`;
  const peak = 3.2 + Math.abs(Math.sin(t * 1.15)) * 1.4;
  peakEl.textContent = `${peak.toFixed(1)} m`;

  renderer.render(scene, camera);
};

updateScene(0);
renderer.setAnimationLoop((time) => {
  updateScene(time * 0.001);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
