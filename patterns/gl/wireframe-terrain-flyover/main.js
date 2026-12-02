/**
 * Endless procedural noise heightfield rendered as glowing neon-cyan wireframe ridges
 * gliding beneath a forward camera.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FLY_SPEED = 7.5; // forward world units per second
const RIDGE_HEIGHT = 4.6; // mountain elevation scale
const GRID_DENSITY = 1.15; // glowing wireframe lines per world unit
const FOG_DENSITY = 0.022; // distance falloff into horizon
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const distEl = document.querySelector('[data-dist]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04080f');

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.set(0, 4.4, 14);
camera.lookAt(0, 1.4, -22);

const uniforms = {
  uTime: { value: 0 },
  uFlySpeed: { value: FLY_SPEED },
  uRidgeHeight: { value: RIDGE_HEIGHT },
  uGridDensity: { value: GRID_DENSITY },
  uFogDensity: { value: FOG_DENSITY },
};

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uFlySpeed;
  uniform float uRidgeHeight;

  varying float vElevation;
  varying float vDepth;
  varying vec2 vWorldXZ;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 4; i++) {
      v += amp * valueNoise(p);
      p = p * 2.05 + vec2(17.1, 9.2);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 pos = position;
    vec2 sampleXZ = vec2(pos.x, pos.z - uTime * uFlySpeed);
    float n = fbm(sampleXZ * 0.085);

    // Carve a central flight corridor so mountains frame the camera
    float valley = smoothstep(2.2, 14.5, abs(pos.x));
    float elev = pow(n, 1.35) * uRidgeHeight * (0.22 + 1.15 * valley);

    pos.y += elev;
    vElevation = elev / max(uRidgeHeight, 0.001);
    vWorldXZ = sampleXZ;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uGridDensity;
  uniform float uFogDensity;

  varying float vElevation;
  varying float vDepth;
  varying vec2 vWorldXZ;

  void main() {
    // Crisp glowing wireframe grid in world space
    vec2 coord = vWorldXZ * uGridDensity;
    vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2(0.0001));
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    vec3 darkFill = vec3(0.015, 0.032, 0.062);
    vec3 lowCyan = vec3(0.04, 0.68, 0.86);
    vec3 peakCyan = vec3(0.45, 0.98, 1.0);
    vec3 wireCol = mix(lowCyan, peakCyan, clamp(vElevation * 1.15, 0.0, 1.0));

    // Subtle elevation glow on ridges
    vec3 col = darkFill + wireCol * (line * (0.85 + vElevation * 0.9) + vElevation * 0.12);

    // Exponential distance fog matching the dark horizon
    float fog = 1.0 - exp(-pow(vDepth * uFogDensity, 2.0));
    vec3 horizon = vec3(0.016, 0.031, 0.059);
    col = mix(col, horizon, clamp(fog, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const terrainGeo = new THREE.PlaneGeometry(76, 96, 96, 96);
terrainGeo.rotateX(-Math.PI / 2);
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
terrain.position.set(0, -1.2, -26);
scene.add(terrain);

function renderFrame(seconds) {
  uniforms.uTime.value = seconds;
  camera.position.x = Math.sin(seconds * 0.45) * 1.1;
  camera.lookAt(Math.sin(seconds * 0.45) * 0.4, 1.5, -24);
  const km = (seconds * FLY_SPEED * 0.32).toFixed(1).padStart(6, '0');
  distEl.innerHTML = `DIST ${km} KM · <b>MACH 1.4</b>`;
  renderer.render(scene, camera);
}

renderFrame(1.5);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.5);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
