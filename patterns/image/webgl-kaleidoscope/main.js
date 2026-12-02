/**
 * WebGL kaleidoscope shader. Converts aspect-corrected UVs to polar coordinates, folds
 * the angle across N mirror wedges with triangular mirror-repeat sampling, and drives
 * outer spin, inner counter-rotation and radial zoom from wall-clock time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 8; // initial number of mirror symmetry wedges
const OUTER_SPEED = 0.58; // radians per second of kaleidoscope barrel rotation
const INNER_SPEED = -0.44; // radians per second of counter-rotating artwork inside the prism
const BASE_ZOOM = 1.15; // optical magnification of the sampled artwork
const CHROMA_EDGE = 0.014; // radial chromatic dispersion near the outer lens rim
const SEAM_SHEEN = 0.16; // subtle glass highlight along mirror wedge seams
const IMAGE_URL = '/assets/abstract-07.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const segButtons = [...document.querySelectorAll('[data-seg]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexture: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uSegments: { value: SEGMENTS },
  uRotation: { value: 0 },
  uInnerSpin: { value: 0 },
  uZoom: { value: BASE_ZOOM },
  uDrift: { value: new THREE.Vector2(0, 0) },
  uOffset: { value: new THREE.Vector2(0, 0) },
  uChroma: { value: CHROMA_EDGE },
  uSeam: { value: SEAM_SHEEN },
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
  uniform float uSegments;
  uniform float uRotation;
  uniform float uInnerSpin;
  uniform float uZoom;
  uniform vec2 uDrift;
  uniform vec2 uOffset;
  uniform float uChroma;
  uniform float uSeam;
  uniform float uReady;

  const float TWO_PI = 6.28318530718;

  vec2 mirrorRepeat(vec2 uv) {
    return abs(fract(uv * 0.5 + 0.5) * 2.0 - 1.0);
  }

  vec2 foldPolar(vec2 p, float zoomScale, out float seamGlow) {
    float r = length(p);
    float angle = atan(p.y, p.x) + uRotation;
    float sector = TWO_PI / max(2.0, uSegments);
    float folded = mod(angle, sector);
    folded = abs(folded - sector * 0.5);

    // Subtle glass prism sheen along each mirror seam.
    float seamA = smoothstep(0.018, 0.0, folded);
    float seamB = smoothstep(0.018, 0.0, abs(folded - sector * 0.5));
    seamGlow = (seamA + seamB) * smoothstep(0.03, 0.18, r);

    float a = folded + uInnerSpin;
    vec2 kUv = vec2(cos(a), sin(a)) * r * zoomScale;
    return mirrorRepeat(kUv * 0.62 + 0.5 + uDrift);
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.04, 0.03, 0.06, 1.0);
      return;
    }
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 p = (vUv - 0.5 - uOffset) * vec2(aspect, 1.0);
    float r = length(p);

    float seam = 0.0;
    float unusedA = 0.0;
    float unusedB = 0.0;
    float dispersion = uChroma * smoothstep(0.12, 0.9, r);

    vec2 uvR = foldPolar(p, uZoom * (1.0 + dispersion * 2.2), unusedA);
    vec2 uvG = foldPolar(p, uZoom, seam);
    vec2 uvB = foldPolar(p, uZoom * (1.0 - dispersion * 2.2), unusedB);

    vec3 col;
    col.r = texture2D(uTexture, uvR).r;
    col.g = texture2D(uTexture, uvG).g;
    col.b = texture2D(uTexture, uvB).b;

    // Warm brass-tinted prism seam highlight and luminous glass contrast.
    col = pow(max(col, vec3(0.0)), vec3(0.84)) * 1.18;
    col += vec3(0.95, 0.78, 0.54) * seam * uSeam;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);
resize();

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uTexture.value = tex;
  uniforms.uReady.value = 1;
  renderer.render(scene, camera);
});

let currentSegs = SEGMENTS;
let targetOffset = { x: 0, y: 0 };
let currentOffset = { x: 0, y: 0 };

segButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentSegs = Number(btn.dataset.seg);
    uniforms.uSegments.value = currentSegs;
    segButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

window.addEventListener('pointermove', (e) => {
  targetOffset.x = (e.clientX / window.innerWidth - 0.5) * 0.08;
  targetOffset.y = (0.5 - e.clientY / window.innerHeight) * 0.08;
});

const startMs = performance.now();
let lastMs = startMs;

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const elapsed = (now - startMs) / 1000;

  const follow = 1 - Math.exp(-dt * 5);
  currentOffset.x += (targetOffset.x - currentOffset.x) * follow;
  currentOffset.y += (targetOffset.y - currentOffset.y) * follow;

  const phase = elapsed + 2.4;
  const rot = phase * OUTER_SPEED;
  const spin = phase * INNER_SPEED;
  const zoom = BASE_ZOOM + 0.22 * Math.sin(phase * 0.95);

  uniforms.uRotation.value = rot;
  uniforms.uInnerSpin.value = spin;
  uniforms.uZoom.value = zoom;
  uniforms.uDrift.value.set(Math.cos(phase * 0.48) * 0.16, Math.sin(phase * 0.42) * 0.16);
  uniforms.uOffset.value.set(currentOffset.x, currentOffset.y);

  const deg = Math.round(((rot * 180) / Math.PI) % 360);
  readout.textContent = `N = ${String(currentSegs).padStart(2, '0')} · θ = ${String(deg).padStart(3, '0')}°`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
