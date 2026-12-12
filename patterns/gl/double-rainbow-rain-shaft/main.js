/**
 * Double rainbow over a retreating rain shaft.
 *
 * One full-screen fragment shader on a three.js ortho quad paints the whole hero: storm-grey
 * sky with drifting clouds, a heavy rain shaft hanging over a layered valley, widespread thin
 * drizzle, and the two bows as angular bands around the antisolar point. The primary bow runs
 * red-outside/violet-inside at ~42 degrees, the dimmer secondary runs reversed at ~52 degrees,
 * and Alexander's band darkens the sky between them. A wall-clock timeline retreats the shaft
 * (it slides away, narrows, catches the sunlight) and ignites the bows through the leftover
 * drizzle, holds the full double, then fades back to storm and loops.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12.0; // seconds for the full storm-to-clear story before it restarts
const RETREAT_START = 1.1; // second the rain shaft starts retreating
const RETREAT_END = 6.9; // second the shaft finishes retreating to a distant wisp
const PRIMARY_START = 1.7; // second the primary bow starts to ignite
const PRIMARY_FULL = 4.6; // second the primary bow reaches full saturation
const SECONDARY_START = 3.4; // second the reversed secondary bow starts to appear
const SECONDARY_FULL = 6.2; // second the secondary bow reaches full strength
const HOLD_END = 10.4; // second the cleared double-bow scene starts fading back to storm
const FADE_END = 11.3; // second the fade back to grey storm completes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shaftPct = document.querySelector('[data-shaft-pct]');
const shaftWord = document.querySelector('[data-shaft-word]');
const shaftFill = document.querySelector('[data-shaft-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uRetreat: { value: 0 }, // 0 shaft hangs heavy .. 1 shaft a distant wisp
  uPrimary: { value: 0 }, // primary bow ignition 0..1
  uSecondary: { value: 0 }, // secondary bow ignition 0..1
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

  uniform float uTime;
  uniform float uAspect;
  uniform float uRetreat;
  uniform float uPrimary;
  uniform float uSecondary;

  const float DEG = 0.017453292519943295;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.13 + vec2(19.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  // Rainbow hue ramp: t = 0 violet (inner) .. 1 red (outer).
  vec3 spectral(float t) {
    vec3 c = mix(vec3(0.32, 0.16, 0.72), vec3(0.12, 0.30, 0.88), smoothstep(0.00, 0.20, t));
    c = mix(c, vec3(0.05, 0.62, 0.86), smoothstep(0.18, 0.34, t));
    c = mix(c, vec3(0.15, 0.74, 0.34), smoothstep(0.32, 0.50, t));
    c = mix(c, vec3(0.92, 0.80, 0.16), smoothstep(0.48, 0.66, t));
    c = mix(c, vec3(0.95, 0.50, 0.10), smoothstep(0.64, 0.82, t));
    c = mix(c, vec3(0.88, 0.20, 0.12), smoothstep(0.80, 1.00, t));
    return c;
  }

  float ridgeLine(float x, float freq, float seed, float base, float amp) {
    float n = fbm(vec2(x * freq + seed * 7.3, seed * 3.1));
    return base + (n - 0.44) * amp;
  }

  void main() {
    vec2 p = vUv; // y up
    float horizon = 0.625;

    // View direction: a simple pinhole over a 68-degree vertical field.
    float elev = mix(-40.0, 24.0, p.y) * DEG;
    float azim = (p.x - 0.5) * 78.0 * DEG;
    vec3 dir = vec3(sin(azim) * cos(elev), sin(elev), cos(azim) * cos(elev));
    // Antisolar point sits below the horizon, slightly right of centre.
    float e0 = -27.0 * DEG;
    float a0 = 8.0 * DEG;
    vec3 anti = vec3(sin(a0) * cos(e0), sin(e0), cos(a0) * cos(e0));
    float deg = degrees(acos(clamp(dot(dir, anti), -1.0, 1.0)));

    float skyMask = smoothstep(horizon - 0.004, horizon + 0.004, p.y);

    // Bow bands: primary 40.2-42.8 deg (red outer), secondary 50.4-54.2 deg (reversed).
    float tP = (deg - 40.2) / 2.6;
    float wP = smoothstep(0.0, 0.16, tP) * (1.0 - smoothstep(0.84, 1.0, tP));
    float tS = (deg - 50.4) / 3.8;
    float wS = smoothstep(0.0, 0.18, tS) * (1.0 - smoothstep(0.82, 1.0, tS));
    // Alexander's band: the dark sky between the two bows.
    float alex = smoothstep(42.9, 43.8, deg) * (1.0 - smoothstep(49.3, 50.2, deg));

    // Storm sky, brightening as the shaft retreats.
    vec3 stormTop = vec3(0.145, 0.165, 0.20);
    vec3 clearTop = vec3(0.29, 0.345, 0.42);
    vec3 stormHor = vec3(0.545, 0.575, 0.62);
    vec3 clearHor = vec3(0.72, 0.75, 0.78);
    vec3 col = mix(
      mix(stormTop, clearTop, uRetreat * 0.9),
      mix(stormHor, clearHor, uRetreat * 0.9),
      1.0 - smoothstep(horizon, 0.98, p.y)
    );

    float cl = fbm(vec2(p.x * 2.3 + uTime * 0.012, p.y * 3.6 + 4.0));
    col *= 0.74 + 0.52 * cl;
    col *= 1.0 - 0.28 * smoothstep(0.80, 1.0, p.y) * smoothstep(0.35, 0.7, cl);

    // Warm light spills along the horizon as the sun breaks back in.
    float warm = uRetreat * skyMask * (1.0 - smoothstep(horizon, horizon + 0.30, p.y));
    col += vec3(0.50, 0.34, 0.18) * warm * 0.35 * (0.6 + 0.4 * cl);

    // Thin widespread drizzle: it spreads as the heavy shaft retreats and carries the bows.
    float drizCov = mix(0.16, 0.92, uRetreat);
    float patches = smoothstep(0.30, 0.62, fbm(vec2(p.x * 3.1 + 11.0, p.y * 2.6 + 5.0)));
    float drizzle = drizCov * patches;
    float fine = smoothstep(0.48, 0.80, fbm(vec2(p.x * 160.0, p.y * 10.0 + uTime * 3.2)));
    col += vec3(0.85, 0.88, 0.95) * (fine * drizzle * skyMask * 0.10);

    // Valley: three noise ridges far to near, peaks breaking the horizon, mist in the dips.
    float yF = ridgeLine(p.x, 5.0, 1.0, 0.600, 0.140);
    float yM = ridgeLine(p.x, 6.5, 2.0, 0.460, 0.100);
    float yN = ridgeLine(p.x, 8.0, 3.0, 0.305, 0.110);
    float belowHor = 1.0 - skyMask;
    float inF = step(p.y, yF);
    float inM = step(p.y, yM);
    float inN = step(p.y, yN);
    vec3 cF = vec3(0.360, 0.410, 0.470);
    vec3 cM = vec3(0.215, 0.255, 0.300);
    vec3 cN = vec3(0.075, 0.095, 0.125);
    vec3 valley = cN;
    valley = mix(valley, cM, inM);
    valley = mix(valley, cF, inF);
    // Aerial perspective lifts the lower slopes toward the mist; peaks stay crisp against sky.
    float mistLift = smoothstep(0.34, 0.615, p.y) * belowHor;
    valley = mix(valley, vec3(0.50, 0.55, 0.61), mistLift * 0.5);
    // Fog fills the dip between the far ridge line and the horizon.
    float gap = belowHor * (1.0 - inF);
    valley = mix(valley, vec3(0.53, 0.57, 0.62), gap * 0.85);
    float rimF = exp(-max(0.0, yF - p.y) * 60.0) * inF;
    float rimM = exp(-max(0.0, yM - p.y) * 60.0) * inM * (1.0 - inF);
    float rimN = exp(-max(0.0, yN - p.y) * 60.0) * inN * (1.0 - inM);
    float rim = (rimF * 0.5 + rimM * 0.35 + rimN * 0.25) * uRetreat;
    valley += vec3(0.95, 0.60, 0.32) * rim * 0.35;
    col = mix(col, valley, max(belowHor, inF));

    // The rain shaft: a curtain sliding away and narrowing as the storm retreats.
    float shaftCx = mix(0.50, 0.78, uRetreat);
    float shaftHw = mix(0.185, 0.055, uRetreat);
    float shaftDens = mix(1.0, 0.30, uRetreat);
    float lean = (0.5 - p.y) * 0.05;
    float shaft = (1.0 - smoothstep(shaftHw * 0.55, shaftHw, abs(p.x - shaftCx + lean))) * shaftDens;
    shaft *= smoothstep(0.14, 0.40, p.y) * (1.0 - smoothstep(0.96, 1.0, p.y));
    float streak = pow(smoothstep(0.42, 0.78, fbm(vec2(p.x * 130.0 + sin(p.y * 9.0) * 0.6, p.y * 8.0 + uTime * 2.4))), 1.3);
    vec3 veil = mix(vec3(0.36, 0.40, 0.46), vec3(0.88, 0.90, 0.94), uRetreat * 0.85);
    col = mix(col, veil, shaft * mix(0.74, 0.45, uRetreat));
    col += vec3(0.92, 0.95, 1.0) * (streak * shaft * mix(0.16, 0.38, uRetreat));

    // Alexander's band darkens the whole cone between the bows.
    float bowVis = max(uPrimary, uSecondary);
    col *= 1.0 - 0.30 * alex * (0.35 + 0.65 * bowVis);

    // The bows ignite through whatever rain lies along the line of sight.
    float rainHere = clamp(max(shaft * 1.15, drizzle), 0.0, 1.0);
    vec3 bowCol = spectral(clamp(tP, 0.0, 1.0)) * (uPrimary * wP * mix(0.25, 1.0, rainHere) * 0.9);
    bowCol += spectral(clamp(1.0 - tS, 0.0, 1.0)) * (uSecondary * wS * mix(0.15, 0.62, rainHere) * 0.55);
    col += bowCol * mix(0.55, 1.0, skyMask);
    // A faint brightening inside the primary cone, where rain glows back-lit.
    float within = (1.0 - smoothstep(39.5, 42.4, deg)) * uPrimary * rainHere;
    col += vec3(0.30, 0.34, 0.30) * within * skyMask * 0.10;

    col *= mix(0.85, 1.0, uRetreat);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function frame() {
  const t = (performance.now() / 1000) % LOOP;
  const fade = 1 - smooth(HOLD_END, FADE_END, t);
  const retreat = smooth(RETREAT_START, RETREAT_END, t) * fade;
  uniforms.uTime.value = t;
  uniforms.uRetreat.value = retreat;
  uniforms.uPrimary.value = smooth(PRIMARY_START, PRIMARY_FULL, t) * fade;
  uniforms.uSecondary.value = smooth(SECONDARY_START, SECONDARY_FULL, t) * fade;

  const pct = Math.round((1 - retreat) * 100);
  shaftPct.textContent = `${String(pct).padStart(3, '0')}%`;
  shaftWord.textContent = retreat < 0.06 ? 'hanging' : retreat > 0.94 ? 'cleared' : 'retreating';
  shaftFill.style.transform = `scaleX(${1 - retreat})`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});

frame(); // renders the first frame synchronously, then schedules itself
