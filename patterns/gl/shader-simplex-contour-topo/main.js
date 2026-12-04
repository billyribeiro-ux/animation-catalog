/**
 * Animated simplex noise rendered as glowing topographic elevation contours.
 *
 * A 2D simplex FBM heightfield morphs continuously in time. Analytic finite-difference gradients
 * normalize the distance to each elevation isoline, keeping minor and index contours crisp and
 * uniformly thick across steep cliffs and gentle plateaus alike.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.85; // internal resolution multiplier for crisp contour strokes
const CONTOUR_LEVELS = 18.0; // number of elevation isoline bands
const MORPH_SPEED = 0.32; // speed of simplex terrain evolution
const TERRAIN_SCALE = 1.65; // spatial frequency of simplex mountain ridges
const GLOW_INTENSITY = 1.35; // luminous bloom along elevation contours
const POINTER_PEAK = 0.22; // local elevation boost beneath the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const peakOut = document.querySelector('[data-peak]');
const driftOut = document.querySelector('[data-drift]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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

  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uPointer;
  uniform float uLevels;
  uniform float uMorphSpeed;
  uniform float uTerrainScale;
  uniform float uGlow;
  uniform float uPointerPeak;

  // 2D Simplex Noise (Ashima-style permutation without colliding identifiers).
  vec3 mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute3(vec3 x) { return mod289v3(((x * 34.0) + 1.0) * x); }

  float snoise2(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
      -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;

    i = mod289v2(i);
    vec3 p = permute3(permute3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;

    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float elevation(vec2 p, float t) {
    vec2 q = p * uTerrainScale;
    float h = 0.0;
    float amp = 0.56;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);

    // Multi-octave simplex terrain with opposing slow tectonic drift for organic morphing.
    h += amp * snoise2(q + vec2(t * 0.24, -t * 0.16));
    q = m * q * 1.98 + vec2(3.1, -2.2);
    amp *= 0.48;
    h += amp * snoise2(q + vec2(-t * 0.34, t * 0.22));
    q = m * q * 2.04 + vec2(-1.8, 4.7);
    amp *= 0.46;
    h += amp * snoise2(q + vec2(t * 0.42, t * 0.29));
    q = m * q * 2.08 + vec2(5.4, 1.9);
    amp *= 0.44;
    h += amp * snoise2(q - vec2(t * 0.5, -t * 0.38));

    // Gently elevate the right-center massif and respond to pointer hover.
    float massif = exp(-dot(p - vec2(0.24, -0.04), p - vec2(0.24, -0.04)) * 1.4) * 0.36;
    float ptrMound = exp(-dot(p - uPointer, p - uPointer) * 5.2) * uPointerPeak;

    return h * 0.5 + 0.48 + massif + ptrMound;
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    float t = uTime * uMorphSpeed;
    float px = 1.0 / uRes.y;

    float h = elevation(uv, t);
    float eps = px * 1.6;
    float hx = (elevation(uv + vec2(eps, 0.0), t) - elevation(uv - vec2(eps, 0.0), t)) / (2.0 * eps);
    float hy = (elevation(uv + vec2(0.0, eps), t) - elevation(uv - vec2(0.0, eps), t)) / (2.0 * eps);
    float grad = max(length(vec2(hx, hy)), 0.001);

    // Distance in screen pixels to nearest minor contour and nearest major (every 5th) index contour.
    float scaledMinor = h * uLevels;
    float distMinorPx = abs(fract(scaledMinor + 0.5) - 0.5) / (grad * uLevels * px);

    float scaledMajor = h * (uLevels * 0.2);
    float distMajorPx = abs(fract(scaledMajor + 0.5) - 0.5) / (grad * (uLevels * 0.2) * px);

    // Crisp anti-aliased strokes + luminous topographic halo glow.
    float minorLine = 1.0 - smoothstep(0.65, 1.65, distMinorPx);
    float minorGlow = exp(-distMinorPx * 0.28) * 0.28;

    float majorLine = 1.0 - smoothstep(1.05, 2.35, distMajorPx);
    float majorGlow = exp(-distMajorPx * 0.14) * 0.58;

    // Hypsometric relief base shading + subtle directional hillshade.
    vec3 surfN = normalize(vec3(-hx, -hy, 2.4));
    float hillshade = clamp(dot(surfN, normalize(vec3(0.55, 0.65, 0.52))), 0.0, 1.0);

    vec3 basin = vec3(0.018, 0.052, 0.072);
    vec3 midSlope = vec3(0.032, 0.115, 0.135);
    vec3 alpine = vec3(0.11, 0.22, 0.21);
    vec3 col = mix(basin, midSlope, smoothstep(0.15, 0.65, h));
    col = mix(col, alpine, smoothstep(0.62, 1.08, h));
    col *= 0.72 + 0.52 * hillshade;

    // Color contours by altitude: cool cyan-mint in valleys, warm golden-amber on high crests.
    float highMask = smoothstep(0.54, 0.96, h);
    vec3 minorCol = mix(vec3(0.14, 0.86, 0.72), vec3(0.45, 0.96, 0.84), highMask);
    vec3 majorCol = mix(vec3(0.32, 0.98, 0.82), vec3(1.15, 0.78, 0.34), highMask);

    // Travelling radar/lidar elevation pulse scanning across altitudes.
    float pulseBand = exp(-pow(abs(fract(h * 1.4 - uTime * 0.18) - 0.5) * 9.0, 2.0));

    col += minorCol * (minorLine * 0.82 + minorGlow * uGlow);
    col += majorCol * (majorLine * 1.35 + majorGlow * uGlow);
    col += vec3(0.36, 1.0, 0.85) * pulseBand * (minorLine * 0.5 + majorLine * 0.85 + 0.08);

    // Faint cartographic survey grid & intersection crosses.
    vec2 gridUv = uv * 6.0;
    vec2 gCell = abs(fract(gridUv + 0.5) - 0.5);
    float gridLine = 1.0 - smoothstep(0.0, px * 9.5, min(gCell.x, gCell.y));
    float crossMark = (1.0 - smoothstep(0.0, px * 10.0, min(gCell.x, gCell.y))) *
                      step(max(gCell.x, gCell.y), 0.045);
    col += vec3(0.28, 0.68, 0.62) * (gridLine * 0.035 + crossMark * 0.22);

    col = acesTone(col * 1.06);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 2.4 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0.24, -0.04) },
  uLevels: { value: CONTOUR_LEVELS },
  uMorphSpeed: { value: MORPH_SPEED },
  uTerrainScale: { value: TERRAIN_SCALE },
  uGlow: { value: GLOW_INTENSITY },
  uPointerPeak: { value: POINTER_PEAK },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointerTarget = { x: 0.24, y: -0.04 };
window.addEventListener('pointermove', (event) => {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * aspect;
  pointerTarget.y = -(event.clientY / window.innerHeight - 0.5);
});

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  const dpr = renderer.getPixelRatio();
  uniforms.uRes.value.set(width * dpr, height * dpr);
}

window.addEventListener('resize', resize);
resize();

const startTime = performance.now() * 0.001;
renderer.render(scene, camera);

function frame() {
  const elapsed = performance.now() * 0.001 - startTime;
  const t = 2.4 + elapsed;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.08;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.08;

  const peak = Math.round(2810 + Math.sin(t * 0.85) * 95 + Math.cos(t * 1.4) * 32);
  const rate = (Math.cos(t * 0.85) * 1.45).toFixed(2);
  peakOut.textContent = `${peak.toLocaleString('en-US')} M`;
  driftOut.textContent = `${Number(rate) >= 0 ? '+' : ''}${rate} M/S`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
