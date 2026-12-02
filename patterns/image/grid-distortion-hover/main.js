/**
 * Grid distortion hover: a Three.js DataTexture stores per-cell displacement vectors for a coarse
 * lattice over the photograph. Pointer motion injects directional velocity impulses into nearby
 * cells and relaxes them over time, warping UVs and adding chromatic separation per tile.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 24; // horizontal displacement cells
const GRID_ROWS = 16; // vertical displacement cells
const INFLUENCE_RADIUS = 0.24; // normalized radius of pointer disturbance
const DISTORT_STRENGTH = 0.085; // UV displacement scale from stored cell offsets
const RELAXATION = 0.91; // per-step damping of cell energy (closer to 1 = slower decay)
const CHROMATIC_SPLIT = 0.24; // RGB offset multiplier relative to cell displacement
const IMAGE_SRC = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-target]');
const stage = document.querySelector('[data-stage]');
const telemetry = document.querySelector('[data-telemetry]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const cellCount = GRID_COLS * GRID_ROWS;
const gridData = new Float32Array(cellCount * 4);
const dataTex = new THREE.DataTexture(gridData, GRID_COLS, GRID_ROWS, THREE.RGBAFormat, THREE.FloatType);
dataTex.minFilter = THREE.NearestFilter;
dataTex.magFilter = THREE.NearestFilter;
dataTex.needsUpdate = true;

const uniforms = {
  uTex: { value: null },
  uDataTex: { value: dataTex },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageAspect: { value: 1600 / 1000 },
  uStrength: { value: DISTORT_STRENGTH },
  uChroma: { value: CHROMATIC_SPLIT },
  uGrid: { value: new THREE.Vector2(GRID_COLS, GRID_ROWS) },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform sampler2D uTex;
  uniform sampler2D uDataTex;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform float uStrength;
  uniform float uChroma;
  uniform vec2 uGrid;
  varying vec2 vUv;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 outUv = uv - 0.5;
    if (viewAspect > imgAspect) {
      outUv.y *= imgAspect / viewAspect;
    } else {
      outUv.x *= viewAspect / imgAspect;
    }
    return outUv + 0.5;
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = coverUv(vUv, viewAspect, uImageAspect);

    vec4 offset = texture2D(uDataTex, vUv);
    vec2 disp = offset.rg * uStrength;

    vec2 uvR = clamp(uv - disp * (1.0 + uChroma), 0.001, 0.999);
    vec2 uvG = clamp(uv - disp, 0.001, 0.999);
    vec2 uvB = clamp(uv - disp * (1.0 - uChroma), 0.001, 0.999);

    vec3 col;
    col.r = texture2D(uTex, uvR).r;
    col.g = texture2D(uTex, uvG).g;
    col.b = texture2D(uTex, uvB).b;

    // Subtle luminous grid line highlight only on disturbed tiles
    float energy = clamp(length(offset.rg) * 1.15, 0.0, 1.0);
    vec2 cellUv = fract(vUv * uGrid);
    float edge = step(0.955, max(cellUv.x, cellUv.y)) + step(min(cellUv.x, cellUv.y), 0.045);
    col += vec3(0.55, 0.72, 1.0) * clamp(edge, 0.0, 1.0) * energy * 0.28;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

let hovered = false;
let pointer = { x: 0.5, y: 0.5, prevX: 0.5, prevY: 0.5, vx: 0, vy: 0 };
let hoverTime = 0;

function setPointer(e, isEnter = false) {
  const rect = shell.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
  const ny = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
  if (isEnter) {
    pointer.prevX = nx;
    pointer.prevY = ny;
    // Inject an immediate radial ripple on entry so first hover contact disturbs cells
    injectImpulse(nx, ny, 0.65, -0.45);
  }
  pointer.vx = (nx - pointer.x) * 18;
  pointer.vy = (ny - pointer.y) * 18;
  pointer.x = nx;
  pointer.y = ny;
}

shell.addEventListener('pointerenter', (e) => {
  hovered = true;
  setPointer(e, true);
});
shell.addEventListener('pointermove', (e) => {
  if (!hovered) {
    hovered = true;
    setPointer(e, true);
    return;
  }
  setPointer(e, false);
});
shell.addEventListener('pointerleave', () => {
  hovered = false;
  pointer.vx = 0;
  pointer.vy = 0;
});

function injectImpulse(cx, cy, fx, fy) {
  const aspect = GRID_COLS / GRID_ROWS;
  for (let row = 0; row < GRID_ROWS; row++) {
    const uy = (row + 0.5) / GRID_ROWS;
    for (let col = 0; col < GRID_COLS; col++) {
      const ux = (col + 0.5) / GRID_COLS;
      const dx = (ux - cx) * aspect;
      const dy = uy - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < INFLUENCE_RADIUS) {
        const power = Math.pow(1 - dist / INFLUENCE_RADIUS, 1.6);
        const idx = (row * GRID_COLS + col) * 4;
        gridData[idx] = Math.max(-2.2, Math.min(2.2, gridData[idx] + (fx + dx * 2.2) * power * 0.55));
        gridData[idx + 1] = Math.max(-2.2, Math.min(2.2, gridData[idx + 1] + (fy + dy * 2.2) * power * 0.55));
      }
    }
  }
}

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
  if (uniforms.uTex.value) renderer.render(scene, camera);
}

let lastTime = performance.now();

function tick(now) {
  const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Frame-rate independent relaxation
  const damp = Math.pow(RELAXATION, dt * 60);
  let peak = 0;
  for (let i = 0; i < gridData.length; i += 4) {
    gridData[i] *= damp;
    gridData[i + 1] *= damp;
    const mag = Math.hypot(gridData[i], gridData[i + 1]);
    if (mag > peak) peak = mag;
  }

  if (hovered) {
    hoverTime += dt;
    // Inject both pointer velocity and a gentle orbital ripple around the hovered point so
    // the mesh stays visibly alive if the pointer holds steady.
    const orbitX = pointer.x + Math.cos(hoverTime * 2.4) * 0.085;
    const orbitY = pointer.y + Math.sin(hoverTime * 2.4) * 0.085;
    const dirX = pointer.vx + -Math.sin(hoverTime * 2.4) * 0.95;
    const dirY = pointer.vy + Math.cos(hoverTime * 2.4) * 0.95;
    injectImpulse(orbitX, orbitY, dirX, dirY);
    pointer.vx *= 0.7;
    pointer.vy *= 0.7;
    telemetry.textContent = `Grid ${GRID_COLS}×${GRID_ROWS} · Peak ${peak.toFixed(2)}`;
  } else {
    telemetry.textContent = peak > 0.02
      ? `Grid ${GRID_COLS}×${GRID_ROWS} · Relaxing ${peak.toFixed(2)}`
      : `Grid ${GRID_COLS}×${GRID_ROWS} · Idle`;
  }

  dataTex.needsUpdate = true;
  if (uniforms.uTex.value) renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

new THREE.TextureLoader().loadAsync(IMAGE_SRC).then((tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  uniforms.uTex.value = tex;
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
  resize();
});

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(tick);
