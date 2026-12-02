/**
 * Liquid Metal Morph transition.
 *
 * A transparent full-viewport WebGL shader evaluates a 2.5D smooth-min signed distance field
 * of liquid chrome. At rest it forms a sculpted chrome shape in the showcase bay; on click the
 * metal liquefies into surging mercury metaballs that sweep across the screen, revealing the
 * incoming view behind the wave before coalescing into a second sculpted shape.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // transition seconds
const SMOOTH_K = 0.25; // metaball smooth-union gooeyness radius
const WAVE_SPREAD = 0.78; // scale of the liquid metal surge across the viewport at midpoint
const IRIDESCENCE = 0.28; // subtle chromatic oil-slick sheen on grazing angles
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const darkView = document.querySelector('[data-view="1"]');
const topbar = document.querySelector('[data-topbar]');
const alloyCode = document.querySelector('[data-alloy-code]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const phase = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uMorph: { value: 0 }, // 0 = Form A (ring), 1 = Form B (prism)
  uSurge: { value: 0 }, // 0 at rest, peaks at 1 mid-transition
  uWaveX: { value: 1.4 }, // horizontal front sweep across screen
  uSmoothK: { value: SMOOTH_K },
  uSpread: { value: WAVE_SPREAD },
  uIridescence: { value: IRIDESCENCE },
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

  uniform vec2 uRes;
  uniform float uMorph;
  uniform float uSurge;
  uniform float uWaveX;
  uniform float uSmoothK;
  uniform float uSpread;
  uniform float uIridescence;

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / max(0.0001, k), 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float sdCircle(vec2 p, float r) {
    return length(p) - r;
  }

  float sdRing(vec2 p, float r, float thickness) {
    return abs(length(p) - r) - thickness;
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec2 rot2(vec2 p, float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c) * p;
  }

  float metalField(vec2 p) {
    // Resting anchor on right showcase bay.
    vec2 bay = vec2(0.46, 0.0);
    vec2 q = p - bay;

    // Form A: sculpted chrome ring with floating satellite droplet.
    float ring = sdRing(q, 0.20, 0.068);
    float coreDrop = sdCircle(q - vec2(-0.02, 0.02), 0.062);
    float formA = smin(ring, coreDrop, 0.08);

    // Form B: tilted diamond prism fused with vertical twin capsules.
    vec2 rq = rot2(q, 0.7854);
    float diamond = sdRoundBox(rq, vec2(0.19, 0.19), 0.055);
    float capTop = sdRoundBox(q - vec2(0.0, 0.17), vec2(0.065, 0.12), 0.055);
    float capBot = sdRoundBox(q + vec2(0.0, 0.17), vec2(0.065, 0.12), 0.055);
    float formB = smin(diamond, min(capTop, capBot), 0.09);

    float baseShape = mix(formA, formB, smoothstep(0.0, 1.0, uMorph));

    if (uSurge <= 0.001) {
      return baseShape;
    }

    // Surging liquid-metal metaball wave sweeping across the entire viewport.
    float wx = uWaveX;
    float s = uSurge * uSpread;

    float b1 = sdCircle(p - vec2(wx, 0.02 + sin(wx * 3.0) * 0.08), 0.34 * s);
    float b2 = sdCircle(p - vec2(wx - 0.18, 0.28), 0.27 * s);
    float b3 = sdCircle(p - vec2(wx + 0.16, -0.27), 0.29 * s);
    float b4 = sdCircle(p - vec2(wx + 0.32, 0.14), 0.22 * s);
    float b5 = sdCircle(p - vec2(wx - 0.30, -0.15), 0.24 * s);
    float b6 = sdCircle(p - vec2(wx - 0.04, 0.44), 0.22 * s);
    float b7 = sdCircle(p - vec2(wx + 0.06, -0.44), 0.22 * s);

    float wave = smin(b1, b2, uSmoothK);
    wave = smin(wave, b3, uSmoothK);
    wave = smin(wave, b4, uSmoothK * 0.9);
    wave = smin(wave, b5, uSmoothK * 0.9);
    wave = smin(wave, b6, uSmoothK * 0.85);
    wave = smin(wave, b7, uSmoothK * 0.85);

    // Subtle organic liquid ripple on the chrome surface.
    float ripple = sin(p.x * 11.0 + uMorph * 7.0) * cos(p.y * 9.0 - uMorph * 5.0) * 0.018 * uSurge;
    return smin(baseShape, wave, 0.18 + 0.12 * uSurge) + ripple;
  }

  vec3 studioEnv(vec3 r, float darkMode) {
    // Analytical studio softbox environment map for crisp liquid-chrome reflections.
    float up = r.y * 0.5 + 0.5;
    vec3 skyLight = mix(vec3(0.14, 0.16, 0.20), vec3(0.95, 0.96, 0.98), smoothstep(0.32, 0.72, up));
    vec3 skyDark = mix(vec3(0.05, 0.06, 0.09), vec3(0.84, 0.88, 0.96), smoothstep(0.38, 0.78, up));
    vec3 env = mix(skyLight, skyDark, darkMode);

    // Horizon dark reflection band gives unmistakable liquid mercury contrast.
    float horizonBand = exp(-pow((r.y + 0.08) * 6.5, 2.0));
    env = mix(env, vec3(0.04, 0.05, 0.07), horizonBand * 0.88);

    // Overhead key softbox & warm rim strip.
    float keyBox = smoothstep(0.68, 0.86, dot(r, normalize(vec3(-0.35, 0.72, 0.60))));
    float rimBox = smoothstep(0.75, 0.92, dot(r, normalize(vec3(0.75, -0.25, 0.58))));
    env += vec3(1.0, 0.99, 0.97) * keyBox * 0.95;
    env += vec3(0.76, 0.86, 1.0) * rimBox * 0.52;
    return env;
  }

  void main() {
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

    float d = metalField(p);

    // Soft cast shadow beneath the suspended liquid metal.
    float shadowD = metalField(p - vec2(0.018, -0.026));
    float shadow = smoothstep(0.09, -0.02, shadowD) * mix(0.24, 0.42, uMorph);

    if (d > 0.015) {
      gl_FragColor = vec4(0.03, 0.04, 0.06, shadow);
      return;
    }

    // Smooth dome height profile from negative SDF depth for 3D curved chrome normals.
    float depth = max(0.0, -d);
    float eps = 0.004;
    float gx = metalField(p + vec2(eps, 0.0)) - d;
    float gy = metalField(p + vec2(0.0, eps)) - d;
    vec2 grad = vec2(gx, gy) / eps;

    float bevel = exp(-depth * 7.5);
    vec3 normal = normalize(vec3(grad * (0.65 + 1.45 * bevel), 0.62 + depth * 2.2));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 refl = reflect(-viewDir, normal);

    vec3 chrome = studioEnv(refl, uMorph);

    // Fresnel rim and subtle metallic iridescence.
    float fresnel = pow(1.0 - max(0.0, dot(normal, viewDir)), 3.0);
    vec3 irid = vec3(
      0.5 + 0.5 * sin(fresnel * 6.5 + 0.4),
      0.5 + 0.5 * sin(fresnel * 6.5 + 2.2),
      0.5 + 0.5 * sin(fresnel * 6.5 + 4.1)
    );
    chrome = mix(chrome, chrome * (0.75 + 0.55 * irid), uIridescence * fresnel);
    chrome += vec3(0.95, 0.98, 1.0) * fresnel * 0.45;

    // Specular pinpoint glint.
    vec3 halfVec = normalize(normalize(vec3(-0.35, 0.55, 0.75)) + viewDir);
    float spec = pow(max(0.0, dot(normal, halfVec)), 48.0);
    chrome += vec3(1.0) * spec * 0.85;

    float alpha = smoothstep(0.008, -0.006, d);
    vec3 finalRgb = mix(vec3(0.03, 0.04, 0.06), chrome, alpha);
    float finalAlpha = max(alpha, shadow);

    gl_FragColor = vec4(finalRgb, finalAlpha);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
  }),
);
scene.add(quad);

function renderOnce() {
  renderer.render(scene, camera);
}

renderOnce();

let current = 0;
let busy = false;
let startTime = 0;
let rafId = 0;

function syncUI(targetIndex, activePhase) {
  const dark = targetIndex === 1;
  topbar.classList.toggle('is-dark', dark);
  trigger.classList.toggle('is-dark', dark);
  phase.classList.toggle('is-dark', dark);
  alloyCode.textContent = dark ? 'Form 02 / Twin Prism' : 'Form 01 / Torus Ring';
  label.textContent = dark ? 'Morph Back to Ring' : 'Morph Into Prism';
  phase.textContent = activePhase;
}

function step(now) {
  const raw = Math.min(1, Math.max(0, (now - startTime) / (DURATION * 1000)));
  const eased = raw * raw * (3 - 2 * raw);
  const target = 1 - current;

  const morphVal = current === 0 ? eased : 1 - eased;
  const surge = Math.pow(Math.sin(raw * Math.PI), 0.72);
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const span = aspect * 0.54 + 0.25;
  const waveX = current === 0 ? span - eased * span * 2 : -span + eased * span * 2;

  uniforms.uMorph.value = morphVal;
  uniforms.uSurge.value = surge;
  uniforms.uWaveX.value = waveX;

  // Clip the dark view cleanly behind the thick center of the liquid-metal wave.
  const clipPercent = Math.max(0, Math.min(100, (1 - morphVal) * 100));
  darkView.style.clipPath = `inset(0 0 0 ${clipPercent.toFixed(2)}%)`;

  if (raw > 0.48) {
    syncUI(target, raw < 0.98 ? 'State · Coalescing' : 'State · Equilibrium');
  } else {
    phase.textContent = 'State · Liquefying';
  }

  renderOnce();

  if (raw < 1) {
    rafId = requestAnimationFrame(step);
  } else {
    current = target;
    uniforms.uMorph.value = current;
    uniforms.uSurge.value = 0;
    darkView.style.clipPath = current === 1 ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
    darkView.setAttribute('aria-hidden', current === 1 ? 'false' : 'true');
    syncUI(current, 'State · Equilibrium');
    renderOnce();
    busy = false;
  }
}

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  startTime = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(step);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderOnce();
});
