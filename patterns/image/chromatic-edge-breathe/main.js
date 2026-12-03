/**
 * Chromatic Edge Breathe: an edge-weighted RGB dispersion shader pulses red and cyan channel
 * fringes outward along high-contrast luminance gradients and pulls them back into crisp
 * optical alignment on a continuous breathing cycle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/sequence/frame-018.jpg';
const CYCLE_SECONDS = 5.6; // full breathe-out and re-align period
const MAX_FRINGE_UV = 0.026; // peak red/cyan UV separation at edges
const EDGE_GAIN = 3.8; // amplifies high-contrast contours over flat areas
const BASE_BLEED = 0.22; // slight global optical dispersion accompanying edge bloom
const BREATHE_SHARPNESS = 1.4; // exponent shaping the dwell near clean alignment
const START_PHASE = 0.0; // initial cycle offset so frame 0 opens near crisp alignment
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const offsetEl = document.querySelector('[data-offset]');
const stateEl = document.querySelector('[data-state]');
const channelsEl = document.querySelector('[data-channels]');
const barEl = document.querySelector('[data-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uAmount: { value: 0 },
  uEdgeGain: { value: EDGE_GAIN },
  uBaseBleed: { value: BASE_BLEED },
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
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform float uAmount;
  uniform float uEdgeGain;
  uniform float uBaseBleed;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = viewAspect > imgAspect
      ? vec2(1.0, imgAspect / viewAspect)
      : vec2(viewAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    vec2 uv = coverUv(vUv);
    vec2 texel = 1.6 / uImageSize;

    // Sobel luminance gradient finds high-contrast contours and their normal direction.
    float tl = luma(texture2D(uMap, uv + texel * vec2(-1.0,  1.0)).rgb);
    float tc = luma(texture2D(uMap, uv + texel * vec2( 0.0,  1.0)).rgb);
    float tr = luma(texture2D(uMap, uv + texel * vec2( 1.0,  1.0)).rgb);
    float ml = luma(texture2D(uMap, uv + texel * vec2(-1.0,  0.0)).rgb);
    float mr = luma(texture2D(uMap, uv + texel * vec2( 1.0,  0.0)).rgb);
    float bl = luma(texture2D(uMap, uv + texel * vec2(-1.0, -1.0)).rgb);
    float bc = luma(texture2D(uMap, uv + texel * vec2( 0.0, -1.0)).rgb);
    float br = luma(texture2D(uMap, uv + texel * vec2( 1.0, -1.0)).rgb);

    float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
    vec2 grad = vec2(gx, gy);
    float edgeMag = clamp(length(grad) * uEdgeGain, 0.0, 1.0);

    vec2 radial = vUv - 0.5;
    vec2 dir = normalize(radial + vec2(0.85, 0.18));
    vec2 edgeDir = length(grad) > 0.002 ? normalize(grad) : dir;
    vec2 shiftDir = normalize(mix(dir, edgeDir, 0.55));

    float weight = uBaseBleed + (1.0 - uBaseBleed) * smoothstep(0.08, 0.72, edgeMag);
    vec2 delta = shiftDir * uAmount * weight;

    vec3 baseCol = texture2D(uMap, uv).rgb;
    float rCh = texture2D(uMap, clamp(uv + delta, 0.001, 0.999)).r;
    float gCh = texture2D(uMap, clamp(uv - delta * 0.45, 0.001, 0.999)).g;
    float bCh = texture2D(uMap, clamp(uv - delta * 1.15, 0.001, 0.999)).b;

    vec3 dispersed = vec3(rCh, gCh, bCh);

    // Subtle luminous red/cyan fringe accent right along the sharpest edges.
    float fringeHalo = edgeMag * smoothstep(0.0, 0.016, uAmount);
    vec3 edgeTint = vec3(
      max(0.0, rCh - baseCol.r) * 0.65,
      max(0.0, gCh - baseCol.g) * 0.45,
      max(0.0, bCh - baseCol.b) * 0.75
    );
    vec3 color = dispersed + edgeTint * fringeHalo;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
}

const loader = new THREE.TextureLoader();
const texture = loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uImageSize.value.set(tex.image.width || 1600, tex.image.height || 1000);
  uniforms.uMap.value = tex;
  resize();
  drawAt(0);
});
uniforms.uMap.value = texture;

const startTime = performance.now();

function drawAt(elapsedSec) {
  const phase = (elapsedSec / CYCLE_SECONDS + START_PHASE) % 1;
  const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  const breath = Math.pow(wave, BREATHE_SHARPNESS);
  uniforms.uAmount.value = breath * MAX_FRINGE_UV;

  const px = breath * MAX_FRINGE_UV * Math.max(stage.clientWidth, 1);
  offsetEl.textContent = `${px.toFixed(1)} px`;
  channelsEl.textContent = `R +${px.toFixed(1)} · C -${(px * 1.15).toFixed(1)}`;
  barEl.style.transform = `scaleX(${breath.toFixed(4)})`;
  stateEl.textContent = breath < 0.14 ? 'ALIGNED' : breath > 0.72 ? 'PEAK FRINGE' : 'BREATHING';

  renderer.render(scene, camera);
}

resize();
drawAt(0);

new ResizeObserver(() => {
  resize();
  drawAt((performance.now() - startTime) / 1000);
}).observe(stage);

function tick(now) {
  drawAt((now - startTime) / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
