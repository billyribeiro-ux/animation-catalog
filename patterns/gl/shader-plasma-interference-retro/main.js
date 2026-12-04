/**
 * Classic demoscene trigonometric plasma interference with continuous cosine palette cycling.
 *
 * Superposes four classic analytic wave terms — horizontal, rotating diagonal and two orbiting
 * radial emitters — folded through a nonlinear harmonic pass and mapped via a trigonometric
 * cosine color ramp (a + b * cos(tau * (c * t + d))) with subtle retro contour banding and
 * crisp CRT phosphor scanlines.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SCALE = 5.4; // spatial scale of the interfering trigonometric waves
const FLOW_SPEED = 1.35; // animation speed of the wave phase and orbiting radial emitters
const PALETTE_SPEED = 0.42; // palette cycling speed through the cosine color ramp
const SCANLINE_DEPTH = 0.085; // subtle CRT horizontal scanline modulation strength
const CONTOUR_MIX = 0.18; // retro 256-color contour quantization sheen blended into smooth gradients
const DPR_CAP = 1.25; // pixel ratio cap for smooth software WebGL rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cycleLabel = document.querySelector('[data-cycle]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const resolution = new THREE.Vector2();
const pointer = new THREE.Vector2();
const targetPointer = new THREE.Vector2();

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uWaveScale;
  uniform float uPaletteSpeed;
  uniform float uScanlineDepth;
  uniform float uContourMix;
  uniform vec2 uPointer;

  const float TAU = 6.28318530718;

  // Classic analytic cosine color palette: rich retro magenta, amber, cyan and ultraviolet.
  vec3 cosinePalette(float t) {
    vec3 a = vec3(0.46, 0.34, 0.52);
    vec3 b = vec3(0.46, 0.38, 0.44);
    vec3 c = vec3(1.00, 1.00, 0.92);
    vec3 d = vec3(0.02, 0.24, 0.56);
    return clamp(a + b * cos(TAU * (c * t + d)), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);

    // Subtle CRT barrel curvature toward the corners.
    float r2 = dot(uv, uv);
    vec2 crtUv = uv * (1.0 + 0.085 * r2);

    vec2 p = crtUv * uWaveScale;
    float t = uTime;

    // 1. Classic linear horizontal wave.
    float w1 = sin(p.x * 1.15 + t * 1.4);

    // 2. Rotating diagonal interference grating.
    float diagAng = t * 0.38;
    float w2 = sin((p.x * sin(diagAng) + p.y * cos(diagAng)) * 1.35 + t * 1.05);

    // 3. Orbiting radial plasma emitter A (gently nudged by pointer).
    vec2 c1 = vec2(sin(t * 0.62) * 2.1, cos(t * 0.49) * 1.7) + uPointer * 1.1;
    float w3 = sin(length(p - c1) * 2.25 - t * 2.15);

    // 4. Counter-orbiting radial plasma emitter B.
    vec2 c2 = vec2(cos(t * 0.53 + 1.8) * 2.4, sin(t * 0.71 - 0.6) * 1.5);
    float w4 = sin(length(p - c2) * 1.85 + t * 1.55);

    // 5. Secondary harmonic fold for classic liquid-mercury demoscene ribbons.
    float sum = (w1 + w2 + w3 + w4) * 0.25;
    float fold = sin((p.x * 0.55 - p.y * 0.45) + sum * 3.1 - t * 0.85);
    float field = 0.58 * sum + 0.42 * fold;

    // Combine smooth interference phase with subtle retro quantized palette-step contours.
    float smoothPhase = field * 0.72 + t * uPaletteSpeed;
    float quantPhase = floor(smoothPhase * 14.0) / 14.0;
    float phase = mix(smoothPhase, quantPhase, uContourMix);

    vec3 col = cosinePalette(phase);

    // Accentuate glowing phase crests with bright electric cyan/amber phosphor sheen.
    float crest = pow(0.5 + 0.5 * sin(field * TAU * 1.5 + t * 1.4), 5.0);
    col += cosinePalette(phase + 0.22) * crest * 0.36;

    // Subtle deep-violet troughs for dramatic visual contrast.
    float depth = smoothstep(-0.85, 0.85, field);
    col = mix(vec3(0.06, 0.025, 0.14), col, 0.26 + 0.74 * depth);

    // Crisp horizontal CRT phosphor scanlines + gentle vertical sub-phosphor shimmer.
    float scan = 1.0 - uScanlineDepth * (0.5 + 0.5 * sin(gl_FragCoord.y * 2.15));
    float mask = 1.0 - 0.03 * (0.5 + 0.5 * sin(gl_FragCoord.x * 2.15));
    col *= scan * mask;

    // Soft CRT tube edge falloff.
    float vig = 1.0 - 0.34 * r2;
    col *= clamp(vig, 0.46, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: 1.1 },
  uWaveScale: { value: WAVE_SCALE },
  uPaletteSpeed: { value: PALETTE_SPEED },
  uScanlineDepth: { value: SCANLINE_DEPTH },
  uContourMix: { value: CONTOUR_MIX },
  uPointer: { value: pointer },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(resolution);
}

window.addEventListener('resize', resize);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

resize();

const startWall = performance.now();
function renderFrame(elapsedSeconds) {
  const scale = reduced ? 0.18 : 1.0;
  const t = 1.1 + elapsedSeconds * FLOW_SPEED * scale;
  pointer.lerp(targetPointer, 0.08);
  uniforms.uTime.value = t;

  if (cycleLabel) {
    const cyc = ((t * PALETTE_SPEED) % 1).toFixed(2);
    cycleLabel.textContent = `${cyc} τ`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
