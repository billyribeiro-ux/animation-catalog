/**
 * Portal Warp transition.
 *
 * A full-screen WebGL shader opens a swirling refractive portal at the center of the viewport,
 * bending the outgoing view into a vortex ring with chromatic aberration and a glowing plasma
 * event horizon while the incoming view expands and unwinds from inside the aperture.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.38; // transition duration in seconds
const SWIRL_STRENGTH = 3.6; // peak angular twist in radians around the portal rim
const WARP_STRENGTH = 0.3; // radial gravitational pinch near the event horizon
const CHROMA_SPLIT = 0.024; // RGB chromatic dispersion along the portal boundary
const RING_GLOW = 1.45; // luminous energy intensity on the portal rim
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const sector = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function makeFallbackTexture(hexA, hexB) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 64);
  grad.addColorStop(0, hexA);
  grad.addColorStop(1, hexB);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const texA = makeFallbackTexture('#0c1b36', '#163d5c');
const texB = makeFallbackTexture('#2c130a', '#6b2c12');

const uniforms = {
  uTexFrom: { value: texA },
  uTexTo: { value: texB },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uDirection: { value: 1 },
  uSwirl: { value: SWIRL_STRENGTH },
  uWarp: { value: WARP_STRENGTH },
  uChroma: { value: CHROMA_SPLIT },
  uGlow: { value: RING_GLOW },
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

  uniform sampler2D uTexFrom;
  uniform sampler2D uTexTo;
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uDirection;
  uniform float uSwirl;
  uniform float uWarp;
  uniform float uChroma;
  uniform float uGlow;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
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

  vec2 coverUv(vec2 uv) {
    float viewAspect = uRes.x / max(1.0, uRes.y);
    vec2 scale = vec2(1.0);
    if (viewAspect > uImgAspect) {
      scale.y = uImgAspect / viewAspect;
    } else {
      scale.x = viewAspect / uImgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  vec2 rotate2d(vec2 p, float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c) * p;
  }

  void main() {
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0);
    float dist = length(centered);
    float angle = atan(centered.y, centered.x);
    float maxRadius = length(vec2(aspect * 0.5, 0.5)) + 0.22;

    float p = clamp(uProgress, 0.0, 1.0);
    float mid = sin(p * 3.14159265);
    float eased = p * p * (3.0 - 2.0 * p);
    float portalR = mix(-0.08, maxRadius, eased);

    // Organic ripple along the portal event horizon.
    float rimNoise = vnoise(vec2(angle * 3.5 + p * 4.0, dist * 5.0 - p * 3.0)) - 0.5;
    float waveDist = dist + rimNoise * 0.045 * mid;
    float ringDelta = waveDist - portalR;
    float edgeMask = smoothstep(-0.045, 0.045, ringDelta);

    // Gravitational swirl and radial stretch peak right at the event horizon.
    float rimBell = exp(-(ringDelta * ringDelta) / 0.024) * mid;
    float swirlAngle = (uSwirl * rimBell + 0.95 * mid * (1.0 - smoothstep(0.0, maxRadius, dist))) * uDirection;
    vec2 warpedOut = rotate2d(centered, swirlAngle);
    warpedOut *= (1.0 - uWarp * rimBell);
    vec2 uvOut = coverUv(warpedOut / vec2(aspect, 1.0) + 0.5);

    // Incoming view expands from portal depth and unwinds its twist.
    float zoomIn = mix(1.55, 1.0, smoothstep(0.0, 1.0, p));
    vec2 warpedIn = rotate2d(centered, -swirlAngle * 0.55) * zoomIn;
    vec2 uvIn = coverUv(warpedIn / vec2(aspect, 1.0) + 0.5);

    // Radial chromatic aberration around the portal rim.
    vec2 dir = dist > 0.0001 ? centered / dist : vec2(1.0, 0.0);
    vec2 caOffset = dir * uChroma * rimBell;

    vec3 colFrom = vec3(
      texture2D(uTexFrom, clamp(uvOut + caOffset, 0.0, 1.0)).r,
      texture2D(uTexFrom, clamp(uvOut, 0.0, 1.0)).g,
      texture2D(uTexFrom, clamp(uvOut - caOffset, 0.0, 1.0)).b
    );

    vec3 colTo = vec3(
      texture2D(uTexTo, clamp(uvIn + caOffset * 0.8, 0.0, 1.0)).r,
      texture2D(uTexTo, clamp(uvIn, 0.0, 1.0)).g,
      texture2D(uTexTo, clamp(uvIn - caOffset * 0.8, 0.0, 1.0)).b
    );

    vec3 color = mix(colTo, colFrom, edgeMask);

    // Concentric lensing halos and streaks inside the event horizon.
    float sharpRing = exp(-(ringDelta * ringDelta) / 0.0016) * mid;
    float haloRing = exp(-(ringDelta * ringDelta) / 0.014) * mid;
    float streaks = pow(vnoise(vec2(angle * 10.0, dist * 16.0 - p * 12.0)), 2.5) * haloRing;

    vec3 rimCyan = vec3(0.45, 0.92, 1.0);
    vec3 rimSolar = vec3(1.0, 0.62, 0.30);
    vec3 rimCol = mix(rimCyan, rimSolar, smoothstep(0.15, 0.85, p));
    if (uDirection < 0.0) {
      rimCol = mix(rimSolar, rimCyan, smoothstep(0.15, 0.85, p));
    }

    color += rimCol * (sharpRing * 1.2 + haloRing * 0.42 + streaks * 0.68) * uGlow;
    color += vec3(1.0, 0.97, 0.94) * pow(sharpRing, 2.2) * 0.9;

    // Subtle dark vignette at the very edge of the horizon for depth contrast.
    color *= 1.0 - 0.3 * exp(-pow(ringDelta - 0.06, 2.0) / 0.004) * mid;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
);
scene.add(quad);

function renderOnce() {
  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
const loadedTextures = [texA, texB];

function loadArt(url, idx) {
  loader.load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    loadedTextures[idx] = tex;
    if (current === 0) {
      uniforms.uTexFrom.value = loadedTextures[0];
      uniforms.uTexTo.value = loadedTextures[1];
    } else {
      uniforms.uTexFrom.value = loadedTextures[1];
      uniforms.uTexTo.value = loadedTextures[0];
    }
    renderOnce();
  });
}

let current = 0;
let busy = false;
let startTime = 0;
let rafId = 0;

loadArt('/assets/abstract-02.jpg', 0);
loadArt('/assets/abstract-06.jpg', 1);
renderOnce();

function setViewStyle(el, opacity, scale, rotateDeg) {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
  el.style.transform = `scale(${scale.toFixed(4)}) rotate(${rotateDeg.toFixed(2)}deg)`;
}

function syncControls(index) {
  const solar = index === 1;
  trigger.classList.toggle('is-solar', solar);
  label.textContent = solar ? 'Warp Back to Meridian' : 'Open Portal Warp';
  sector.innerHTML = solar ? 'Sector 02 · <b>Solar Drift</b>' : 'Sector 01 · <b>Meridian</b>';
}

function step(now) {
  const elapsed = (now - startTime) / (DURATION * 1000);
  const t = Math.min(1, Math.max(0, elapsed));
  uniforms.uProgress.value = t;
  renderOnce();

  const fromView = views[current];
  const toView = views[1 - current];
  const dir = uniforms.uDirection.value;

  const outFade = Math.max(0, 1 - t * 2.15);
  const outScale = 1 - t * 0.16;
  setViewStyle(fromView, outFade, outScale, t * 5 * dir);

  const inT = Math.max(0, Math.min(1, (t - 0.45) / 0.55));
  const inEase = 1 - Math.pow(1 - inT, 3);
  setViewStyle(toView, inEase, 0.86 + 0.14 * inEase, (1 - inEase) * -4 * dir);

  if (t < 1) {
    rafId = requestAnimationFrame(step);
  } else {
    current = 1 - current;
    fromView.classList.add('is-hidden');
    fromView.setAttribute('aria-hidden', 'true');
    toView.classList.remove('is-hidden');
    toView.setAttribute('aria-hidden', 'false');
    setViewStyle(toView, 1, 1, 0);

    // Swap textures cleanly so progress resets to 0 on the new active view.
    uniforms.uTexFrom.value = loadedTextures[current];
    uniforms.uTexTo.value = loadedTextures[1 - current];
    uniforms.uProgress.value = 0;
    renderOnce();
    syncControls(current);
    busy = false;
  }
}

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  uniforms.uTexFrom.value = loadedTextures[current];
  uniforms.uTexTo.value = loadedTextures[1 - current];
  uniforms.uDirection.value = current === 0 ? 1 : -1;
  views[1 - current].classList.remove('is-hidden');
  startTime = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(step);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderOnce();
});
