/**
 * Ink Bleed transition.
 *
 * A transparent full-viewport WebGL shader simulates liquid ink bleeding across textured cotton
 * paper from multiple capillary absorption seeds, with branching fibrous tendrils, a translucent
 * wet halo, and a darker pigment tide-line edge. Once the ink saturates the viewport, the view
 * swaps beneath it and the wet sheen dries into the matching target ground.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.62; // total transition seconds
const BLEED_END = 0.8; // fraction of duration when ink reaches full viewport coverage
const FIBER_SCALE = 5.4; // paper-fiber frequency warping the ink tendrils
const HALO_WIDTH = 0.11; // width of the wet translucent capillary fringe
const TIDE_DARKEN = 0.52; // pigment pooling darkness right along the wet boundary
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const topbar = document.querySelector('[data-topbar]');
const folio = document.querySelector('[data-folio]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const note = document.querySelector('[data-note]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uSpread: { value: 0 }, // 0 -> 1 ink expansion over screen
  uDry: { value: 1 }, // 1 = opaque wet ink, 0 = dried/absorbed into target view
  uInkColor: { value: new THREE.Color('#0c1018') },
  uHaloColor: { value: new THREE.Color('#273552') },
  uRimColor: { value: new THREE.Color('#04060a') },
  uFiberScale: { value: FIBER_SCALE },
  uHaloWidth: { value: HALO_WIDTH },
  uTide: { value: TIDE_DARKEN },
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
  uniform float uSpread;
  uniform float uDry;
  uniform vec3 uInkColor;
  uniform vec3 uHaloColor;
  uniform vec3 uRimColor;
  uniform float uFiberScale;
  uniform float uHaloWidth;
  uniform float uTide;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm5(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      val += amp * vnoise(p);
      p = m * p * 2.08 + vec2(3.1, 5.7);
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    if (uSpread <= 0.001 || uDry <= 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

    // Coarse capillary lobes + fine paper-tooth fibers for unmistakable feathered ink tendrils.
    float macroWarp = fbm5(p * (uFiberScale * 0.42));
    float microFiber = fbm5(p * (uFiberScale * 2.1) + vec2(macroWarp * 1.4));
    float grain = vnoise(p * 42.0);

    // Four organic drop origins blooming at staggered radii across the sheet.
    float d1 = length(p - vec2(-0.16, 0.08));
    float d2 = length(p - vec2(0.36, -0.18)) * 1.12 + 0.14;
    float d3 = length(p - vec2(0.12, 0.34)) * 1.18 + 0.22;
    float d4 = length(p - vec2(-0.56, -0.28)) * 1.2 + 0.26;

    float minDist = min(min(d1, d2), min(d3, d4));

    // Combine distance with multi-scale capillary distortion.
    // minDist across a 16:9 viewport spans ~0.0 near seeds to ~0.78 at far corners,
    // so field spans roughly -0.40 to +0.54.
    float field = minDist - macroWarp * 0.34 - microFiber * 0.15 + (grain - 0.5) * 0.032;

    float radius = mix(-0.42, 0.62, uSpread);
    float delta = field - radius;

    // Dense ink core and wider wet capillary fringe.
    float coreAlpha = smoothstep(0.022, -0.016, delta);
    float haloAlpha = smoothstep(uHaloWidth, -0.012, delta) * 0.58;
    float alpha = max(coreAlpha, haloAlpha) * uDry;

    if (alpha <= 0.002) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Dark pigment pooling right inside the wet tide-line + visible indigo watercolor wash inside.
    float tideBand = exp(-pow((delta + 0.026) / 0.032, 2.0)) * coreAlpha;
    float innerWash = smoothstep(0.0, -0.26, delta);
    float mottle = (macroWarp * 0.6 + microFiber * 0.4 - 0.5) * 0.18;

    vec3 inkBody = mix(uHaloColor * 0.85, uInkColor, innerWash) + vec3(mottle);
    inkBody = mix(inkBody, uRimColor, tideBand * uTide);

    // Outer capillary fringe carries the diluted translucent pigment hue.
    vec3 color = mix(uHaloColor, inkBody, coreAlpha);

    gl_FragColor = vec4(color, alpha);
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
let swapped = false;
let startTime = 0;
let rafId = 0;

function syncViewUI(index) {
  const dark = index === 1;
  views.forEach((v, i) => {
    const active = i === index;
    v.classList.toggle('is-active', active);
    v.setAttribute('aria-hidden', active ? 'false' : 'true');
  });
  topbar.classList.toggle('is-dark', dark);
  trigger.classList.toggle('is-dark', dark);
  note.classList.toggle('is-dark', dark);
  folio.textContent = dark ? 'Sheet 02 · Saturated Indigo' : 'Sheet 01 · Uncoated Cotton';
  label.textContent = dark ? 'Wash Back to Cotton' : 'Bleed Sumi Ink';
}

function step(now) {
  const raw = Math.min(1, Math.max(0, (now - startTime) / (DURATION * 1000)));
  const next = 1 - current;

  if (raw <= BLEED_END) {
    const bleedT = raw / BLEED_END;
    const eased = bleedT * bleedT * (3 - 2 * bleedT);
    uniforms.uSpread.value = eased;
    uniforms.uDry.value = 1;
    note.textContent = `Absorbing · ${Math.round(bleedT * 100)}%`;
  } else {
    if (!swapped) {
      swapped = true;
      syncViewUI(next);
    }
    const dryT = (raw - BLEED_END) / (1 - BLEED_END);
    uniforms.uSpread.value = 1;
    uniforms.uDry.value = 1 - dryT * dryT * (3 - 2 * dryT);
    note.textContent = dryT < 0.95 ? 'Settling Pigment' : 'Capillary Absorption · 4 Seeds';
  }

  renderOnce();

  if (raw < 1) {
    rafId = requestAnimationFrame(step);
  } else {
    current = next;
    if (!swapped) syncViewUI(current);
    uniforms.uSpread.value = 0;
    uniforms.uDry.value = 0;
    renderOnce();
    note.textContent = 'Capillary Absorption · 4 Seeds';
    busy = false;
  }
}

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  swapped = false;

  if (current === 0) {
    // Bleeding dark sumi-indigo ink over cream cotton paper.
    uniforms.uInkColor.value.set('#0c1018');
    uniforms.uHaloColor.value.set('#2d3c5c');
    uniforms.uRimColor.value.set('#030509');
  } else {
    // Bleeding warm parchment wash over indigo paper.
    uniforms.uInkColor.value.set('#f3eee2');
    uniforms.uHaloColor.value.set('#cbbba0');
    uniforms.uRimColor.value.set('#d8c8ad');
  }

  startTime = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(step);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderOnce();
});
