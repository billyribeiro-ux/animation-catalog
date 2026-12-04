/**
 * Hyperbolic Poincare disk tessellation {5, 4} animated by smooth Mobius isometries.
 *
 * Every fragment inside the unit disk is mapped through a time-varying Mobius transform
 * M(z) = exp(i*theta) * (z - a) / (1 - conj(a) * z) and folded into a fundamental Wythoff
 * reflection triangle using circle inversion orthogonal to the horizon. Tracking the exact
 * conformal Jacobian keeps geodesic line weights uniform all the way to the boundary.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MOBIUS_RADIUS = 0.46; // hyperbolic drift amplitude inside the unit disk (< 0.85)
const DRIFT_SPEED = 0.72; // speed of the smooth Mobius translation path
const ROTATE_SPEED = 0.44; // angular velocity of conformal disk rotation
const FOLD_ITERS = 26; // reflection/inversion iterations into the fundamental triangle
const DPR_CAP = 1.0; // pixel ratio cap for smooth software WebGL rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const mobiusLabel = document.querySelector('[data-mobius]');
const angleLabel = document.querySelector('[data-angle]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const resolution = new THREE.Vector2();
const mobiusA = new THREE.Vector2();
const pointer = new THREE.Vector2();
const targetPointer = new THREE.Vector2();

// Exact Wythoff reflection geometry for Schlafli {5, 4} (right-angled hyperbolic pentagons).
const ALPHA = Math.PI / 5;
const BETA = Math.PI / 4;
const SIN_A = Math.sin(ALPHA);
const COS_B = Math.cos(BETA);
const DENOM = Math.sqrt(COS_B * COS_B - SIN_A * SIN_A);
const CIRCLE_CX = COS_B / DENOM;
const CIRCLE_R = SIN_A / DENOM;

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uMobiusA;
  uniform float uTheta;
  uniform float uCircleCx;
  uniform float uCircleR;

  vec2 cmul(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  }

  vec2 cdiv(vec2 a, vec2 b) {
    float denom = max(dot(b, b), 1e-8);
    return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / denom;
  }

  void main() {
    float minDim = min(uResolution.x, uResolution.y);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float px = 1.0 / minDim;

    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;

    // Place the Poincare disk to the right on wide layouts so the editorial column breathes.
    vec2 diskCenter = vec2(smoothstep(1.05, 1.7, aspect) * 0.25, 0.0);
    float diskRadius = 0.395;
    vec2 z = (p - diskCenter) / diskRadius;
    float rLen = length(z);

    // Warm archival parchment background with delicate studio vignette and fine compass ticks.
    vec3 paper = vec3(0.953, 0.929, 0.878);
    float paperShade = 1.0 - 0.055 * dot(p, p);
    vec3 bg = paper * paperShade;

    // Fine drafting ticks and brass astrolabe halo outside the horizon circle.
    float ang = atan(z.y, z.x);
    float outerRing = smoothstep(px * 3.0, px * 0.5, abs(rLen - 1.045) * diskRadius);
    float horizonBorder = smoothstep(px * 3.8, px * 0.6, abs(rLen - 1.0) * diskRadius);
    float tickWave = abs(sin(ang * 30.0));
    float tickBand = smoothstep(1.012, 1.016, rLen) * (1.0 - smoothstep(1.038, 1.042, rLen));
    float ticks = smoothstep(0.08, 0.01, tickWave) * tickBand;

    bg = mix(bg, vec3(0.58, 0.52, 0.42), outerRing * 0.38 + ticks * 0.45);
    // Soft plate shadow behind the disk.
    float dropShadow = exp(-max(rLen - 1.0, 0.0) * 18.0) * 0.14;
    bg *= 1.0 - dropShadow;

    if (rLen > 1.003) {
      bg = mix(bg, vec3(0.11, 0.14, 0.21), horizonBorder * 0.9);
      gl_FragColor = vec4(bg, 1.0);
      return;
    }

    // Apply conformal Mobius isometry M(z) = exp(i*theta) * (z - a) / (1 - conj(a) * z).
    vec2 rot = vec2(cos(uTheta), sin(uTheta));
    vec2 conjA = vec2(uMobiusA.x, -uMobiusA.y);
    vec2 denom = vec2(1.0, 0.0) - cmul(conjA, z);
    vec2 w = cmul(rot, cdiv(z - uMobiusA, denom));

    // Conformal derivative scale |M'(z)| = (1 - |a|^2) / |1 - conj(a)*z|^2.
    float scale = (1.0 - dot(uMobiusA, uMobiusA)) / max(dot(denom, denom), 1e-6);

    // Fold w into the {5, 4} Wythoff fundamental triangle.
    vec2 normalAlpha = vec2(-sin(0.62831853), cos(0.62831853)); // pi / 5
    vec2 cCenter = vec2(uCircleCx, 0.0);
    float r2 = uCircleR * uCircleR;

    float flips = 0.0;
    float inversions = 0.0;

    for (int i = 0; i < ${FOLD_ITERS}; i++) {
      bool changed = false;

      if (w.y < 0.0) {
        w.y = -w.y;
        flips += 1.0;
        changed = true;
      }

      float dLine = dot(w, normalAlpha);
      if (dLine > 0.0) {
        w -= 2.0 * dLine * normalAlpha;
        flips += 1.0;
        changed = true;
      }

      vec2 diff = w - cCenter;
      float d2 = dot(diff, diff);
      if (d2 < r2) {
        float invFactor = r2 / max(d2, 1e-8);
        w = cCenter + diff * invFactor;
        scale *= invFactor;
        flips += 1.0;
        inversions += 1.0;
        changed = true;
      }

      if (!changed) break;
    }

    // Distances in folded fundamental domain converted back to screen pixels via conformal scale.
    float pxWorld = (px / diskRadius) * scale;
    float dEdgeArc = abs(length(w - cCenter) - uCircleR);
    float dAxisX = abs(w.y);
    float dAxisA = abs(dot(w, normalAlpha));

    // Chiral tile parity + depth banding create an Escher-like interlocking ceramic print.
    float parity = mod(flips, 2.0);
    float tier = mod(inversions, 3.0);

    vec3 ivory = vec3(0.955, 0.935, 0.89);
    vec3 cobalt = vec3(0.115, 0.245, 0.445);
    vec3 terracotta = vec3(0.76, 0.31, 0.19);
    vec3 gold = vec3(0.76, 0.58, 0.24);
    vec3 ink = vec3(0.09, 0.11, 0.16);

    vec3 darkTile = tier < 1.5 ? cobalt : mix(cobalt, terracotta, 0.85);
    vec3 lightTile = mix(ivory, vec3(0.91, 0.86, 0.77), smoothstep(0.0, 0.32, length(w)));

    vec3 tileCol = mix(lightTile, darkTile, parity);

    // Subtle interior medallion concentric with each pentagon center (origin of fundamental domain).
    float dCenter = length(w);
    float rosette = smoothstep(pxWorld * 2.2, pxWorld * 0.5, abs(dCenter - 0.145));
    tileCol = mix(tileCol, mix(gold, ivory, parity * 0.45), rosette * 0.65);

    // Crisp geodesic edges (the inversion circle forms the true pentagon boundaries).
    float pentagonEdge = smoothstep(pxWorld * 2.8, pxWorld * 0.7, dEdgeArc);
    float symmetryHairline = smoothstep(pxWorld * 1.4, pxWorld * 0.3, min(dAxisX, dAxisA));

    tileCol = mix(tileCol, mix(gold, ink, 0.35), symmetryHairline * 0.28);
    tileCol = mix(tileCol, ink, pentagonEdge * 0.88);
    tileCol = mix(tileCol, gold, smoothstep(pxWorld * 1.1, pxWorld * 0.15, dEdgeArc) * 0.45);

    // Gentle shading toward the infinite horizon so microscopic tiles settle cleanly.
    float horizonMist = smoothstep(0.86, 1.0, rLen);
    tileCol = mix(tileCol, mix(cobalt * 0.7, ink, 0.5), horizonMist * 0.42);

    // Anti-aliased disk mask + crisp ink horizon ring.
    float inside = smoothstep(1.0 + px * 2.0 / diskRadius, 1.0 - px * 2.0 / diskRadius, rLen);
    vec3 col = mix(bg, tileCol, inside);
    col = mix(col, ink, horizonBorder * 0.92);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: 0 },
  uMobiusA: { value: mobiusA },
  uTheta: { value: 0 },
  uCircleCx: { value: CIRCLE_CX },
  uCircleR: { value: CIRCLE_R },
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

const fmt = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;
const startWall = performance.now();

function renderFrame(elapsedSeconds) {
  const scale = reduced ? 0.18 : 1.0;
  const t = elapsedSeconds * scale;
  pointer.lerp(targetPointer, 0.08);

  const ax = Math.cos(t * DRIFT_SPEED + 0.4) * MOBIUS_RADIUS + pointer.x * 0.14;
  const ay = Math.sin(t * DRIFT_SPEED * 1.27 + 0.8) * MOBIUS_RADIUS * 0.86 + pointer.y * 0.14;
  // Clamp strictly inside the unit disk so the Mobius transform never hits the horizon.
  const mag = Math.hypot(ax, ay);
  const clamped = mag > 0.72 ? 0.72 / mag : 1;
  mobiusA.set(ax * clamped, ay * clamped);

  const theta = t * ROTATE_SPEED;
  uniforms.uTime.value = t;
  uniforms.uTheta.value = theta;

  if (mobiusLabel) {
    mobiusLabel.textContent = `MÖBIUS a = ${fmt(mobiusA.x)} ${mobiusA.y >= 0 ? '+' : '−'} ${Math.abs(mobiusA.y).toFixed(2)}i`;
  }
  if (angleLabel) {
    const deg = (((theta * 180) / Math.PI) % 360 + 360) % 360;
    angleLabel.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
