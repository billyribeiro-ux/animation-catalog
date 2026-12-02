/**
 * WebGL hover twist distortion shader. Moving the pointer onto the image winds a polar
 * vortex around the cursor with quadratic radial falloff and shear-proportional RGB split.
 * Wall-clock timing guarantees crisp ramp-up across frame rates.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ANGLE = 5.4; // peak twist angle in radians at the vortex core
const TWIST_RADIUS = 0.56; // normalized radius of the swirl region
const WIND_SECONDS = 1.45; // seconds to wind from rest to full torque on hover
const UNWIND_SECONDS = 0.85; // seconds to relax back to zero after pointer leaves
const CHROMA_STRENGTH = 0.014; // RGB dispersion along the spiral shear
const IMAGE_URL = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const angleEl = document.querySelector('[data-angle]');
const centerEl = document.querySelector('[data-center]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexture: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageAspect: { value: 1.6 },
  uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  uAngle: { value: 0 },
  uRadius: { value: TWIST_RADIUS },
  uChroma: { value: CHROMA_STRENGTH },
  uReady: { value: 0 },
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

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform vec2 uCenter;
  uniform float uAngle;
  uniform float uRadius;
  uniform float uChroma;
  uniform float uReady;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 s = vec2(1.0);
    if (viewAspect > imgAspect) {
      s.y = imgAspect / viewAspect;
    } else {
      s.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * s + 0.5;
  }

  vec2 twistUv(vec2 uv, float viewAspect, float angleAmount) {
    vec2 delta = uv - uCenter;
    delta.x *= viewAspect;
    float dist = length(delta);
    float falloff = smoothstep(uRadius, 0.0, dist);
    float theta = angleAmount * falloff * falloff;
    float c = cos(theta);
    float s = sin(theta);
    vec2 rotated = vec2(delta.x * c - delta.y * s, delta.x * s + delta.y * c);
    rotated.x /= viewAspect;
    return uCenter + rotated;
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.07, 0.08, 0.11, 1.0);
      return;
    }
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 base = twistUv(vUv, viewAspect, uAngle);
    vec2 uvR = coverUv(twistUv(vUv, viewAspect, uAngle * (1.0 + uChroma * 8.0)), viewAspect, uImageAspect);
    vec2 uvG = coverUv(base, viewAspect, uImageAspect);
    vec2 uvB = coverUv(twistUv(vUv, viewAspect, uAngle * (1.0 - uChroma * 8.0)), viewAspect, uImageAspect);

    // Mirror-clamp edges so extreme swirls never streak pixels.
    uvR = abs(fract(uvR * 0.5 + 0.5) * 2.0 - 1.0);
    uvG = abs(fract(uvG * 0.5 + 0.5) * 2.0 - 1.0);
    uvB = abs(fract(uvB * 0.5 + 0.5) * 2.0 - 1.0);

    vec3 col;
    col.r = texture2D(uTexture, uvR).r;
    col.g = texture2D(uTexture, uvG).g;
    col.b = texture2D(uTexture, uvB).b;

    // Subtle specular ring around the active vortex core.
    vec2 d = (vUv - uCenter) * vec2(viewAspect, 1.0);
    float ring = exp(-pow((length(d) - uRadius * 0.42) * 9.0, 2.0));
    col += vec3(0.12, 0.05, 0.03) * ring * smoothstep(0.2, 3.0, abs(uAngle));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);
resize();

const loader = new THREE.TextureLoader();
loader.load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uTexture.value = tex;
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
  uniforms.uReady.value = 1;
  renderer.render(scene, camera);
});

let hovered = false;
let hoverStart = 0;
let leaveStart = 0;
let angleAtTransition = 0;
let targetCenter = { x: 0.5, y: 0.5 };
let currentCenter = { x: 0.5, y: 0.5 };
let lastNow = performance.now();

function updatePointer(e) {
  const rect = stage.getBoundingClientRect();
  targetCenter.x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
  targetCenter.y = Math.max(0.05, Math.min(0.95, 1 - (e.clientY - rect.top) / rect.height));
}

stage.addEventListener('pointerenter', (e) => {
  updatePointer(e);
  hovered = true;
  hoverStart = performance.now();
  angleAtTransition = uniforms.uAngle.value;
});

stage.addEventListener('pointermove', (e) => {
  updatePointer(e);
  if (!hovered) {
    hovered = true;
    hoverStart = performance.now();
    angleAtTransition = uniforms.uAngle.value;
  }
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  leaveStart = performance.now();
  angleAtTransition = uniforms.uAngle.value;
  targetCenter = { x: 0.5, y: 0.5 };
});

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  let angle = 0;
  if (hovered) {
    const elapsed = Math.max(0, (now - hoverStart) / 1000);
    const ramp = Math.min(1, elapsed / WIND_SECONDS);
    const eased = 1 - Math.pow(1 - ramp, 2.2);
    const breathe = Math.sin(elapsed * 2.4) * 0.35 * ramp;
    angle = angleAtTransition + (MAX_ANGLE - angleAtTransition) * eased + breathe;
    uniforms.uRadius.value = TWIST_RADIUS * (0.78 + 0.28 * eased);
  } else if (leaveStart > 0) {
    const elapsed = Math.max(0, (now - leaveStart) / 1000);
    const t = Math.min(1, elapsed / UNWIND_SECONDS);
    angle = angleAtTransition * Math.pow(1 - t, 2.4);
    uniforms.uRadius.value = TWIST_RADIUS * (0.78 + 0.28 * (1 - t));
  }

  const follow = 1 - Math.exp(-dt * 9);
  currentCenter.x += (targetCenter.x - currentCenter.x) * follow;
  currentCenter.y += (targetCenter.y - currentCenter.y) * follow;

  uniforms.uAngle.value = angle;
  uniforms.uCenter.value.set(currentCenter.x, currentCenter.y);

  angleEl.textContent = `${angle.toFixed(2)} rad`;
  centerEl.textContent = `${currentCenter.x.toFixed(2)}, ${currentCenter.y.toFixed(2)}`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
