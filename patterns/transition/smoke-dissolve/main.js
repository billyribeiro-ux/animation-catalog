/**
 * Smoke Dissolve transition.
 *
 * A WebGL fragment shader uses domain-warped FBM turbulence to advect the outgoing view upward
 * into lit billowing smoke plumes along an organic erosion front, revealing the incoming view
 * behind the clearing wisps while the DOM typography disperses and rises in sync.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // transition duration in seconds
const TURBULENCE = 3.2; // base noise frequency of the smoke plumes
const RISE_SPEED = 0.72; // upward advection speed of the dissolving vapors
const SMOKE_OPACITY = 0.95; // peak brightness/density of the lit billowing smoke band
const ADVECT_AMOUNT = 0.18; // UV drift distorting the outgoing image as it vaporizes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const edition = document.querySelector('[data-edition]');
const statusText = document.querySelector('[data-status]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function makeFallback(hexA, hexB) {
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

const loaded = [makeFallback('#241812', '#4c2c1b'), makeFallback('#111c28', '#22384c')];

const uniforms = {
  uTexFrom: { value: loaded[0] },
  uTexTo: { value: loaded[1] },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uTint: { value: new THREE.Color('#d8cabd') },
  uTurbulence: { value: TURBULENCE },
  uRise: { value: RISE_SPEED },
  uSmokeOpacity: { value: SMOKE_OPACITY },
  uAdvect: { value: ADVECT_AMOUNT },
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
  uniform vec3 uTint;
  uniform float uTurbulence;
  uniform float uRise;
  uniform float uSmokeOpacity;
  uniform float uAdvect;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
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

  float fbm3(vec2 p) {
    float sum = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      sum += amp * vnoise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return sum;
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

  void main() {
    float aspect = uRes.x / max(1.0, uRes.y);
    float p = clamp(uProgress, 0.0, 1.0);
    float mid = sin(p * 3.14159265);

    vec2 np = (vUv - 0.5) * vec2(aspect, 1.0) * uTurbulence;
    float t = p * uRise * 2.2;

    // Fast single-warp FBM smoke density and finite-difference gradient.
    vec2 warp = vec2(
      fbm3(np + vec2(0.0, -t * 1.1)),
      fbm3(np + vec2(4.2, -t * 0.9 + 1.8))
    );
    vec2 sp = np + warp * 1.65 + vec2(0.0, -t * 1.5);
    float n0 = fbm3(sp);
    float nx = fbm3(sp + vec2(0.11, 0.0));
    float ny = fbm3(sp + vec2(0.0, 0.11));

    // Rising diagonal dissolve frontier warped heavily by billowing noise.
    float spatial = vUv.y * 0.48 + vUv.x * 0.28 + n0 * 0.72;
    float threshold = mix(-0.18, 1.48, p);
    float edge = spatial - threshold;

    // 0 = dissolved into View B, 1 = intact View A.
    float remain = smoothstep(-0.18, 0.22, edge);

    // Advect View A upward along curl-like smoke flow as it evaporates.
    vec2 curl = vec2(ny - n0, -(nx - n0)) * 5.2 + vec2(0.0, -0.38);
    vec2 uvFrom = coverUv(vUv + curl * uAdvect * smoothstep(-0.35, 0.25, edge) * mid);
    vec2 uvTo = coverUv(vUv - curl * (uAdvect * 0.22) * (1.0 - smoothstep(-0.45, 0.05, edge)) * mid);

    // Soften outgoing pixels slightly as they turn gaseous.
    vec3 colFrom = texture2D(uTexFrom, clamp(uvFrom, 0.0, 1.0)).rgb;
    vec3 colFromBlur = texture2D(uTexFrom, clamp(uvFrom + vec2(0.01, -0.016) * mid, 0.0, 1.0)).rgb;
    colFrom = mix(colFrom, colFromBlur, smoothstep(0.28, -0.1, edge) * 0.65 * mid);

    vec3 colTo = texture2D(uTexTo, clamp(uvTo, 0.0, 1.0)).rgb;
    vec3 base = mix(colTo, colFrom, remain);

    // Volumetric lit smoke plumes concentrated across the dissolving front.
    float band = exp(-(edge * edge) / 0.11) * mid;
    float wispDetail = smoothstep(0.22, 0.80, n0);
    float density = clamp(band * (0.62 + 0.95 * wispDetail) * uSmokeOpacity, 0.0, 0.96);

    // Directional key lighting on smoke billows for gaseous 3D depth.
    float ridgeLight = clamp((n0 - ny) * 4.2 + (nx - n0) * 2.4 + 0.56, 0.0, 1.0);
    vec3 smokeDark = vec3(0.11, 0.10, 0.12);
    vec3 smokeLit = mix(uTint, vec3(0.96, 0.94, 0.91), 0.42);
    vec3 smokeCol = mix(smokeDark, smokeLit, ridgeLight);

    // Subtle rim highlight where the solid surface sublimates.
    float rim = exp(-pow(edge - 0.04, 2.0) / 0.011) * mid * wispDetail;
    vec3 color = mix(base, smokeCol, density);
    color += uTint * rim * 0.38;

    // Trailing faint haze wisps drifting behind the clearing front.
    float trail = exp(-pow(edge + 0.24, 2.0) / 0.06) * wispDetail * mid * 0.32;
    color = mix(color, smokeLit * 0.78, trail);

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
let current = 0;
let busy = false;
let startTime = 0;
let rafId = 0;

function loadTexture(url, idx) {
  loader.load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    loaded[idx] = tex;
    uniforms.uTexFrom.value = loaded[current];
    uniforms.uTexTo.value = loaded[1 - current];
    renderOnce();
  });
}

loadTexture('/assets/abstract-05.jpg', 0);
loadTexture('/assets/abstract-04.jpg', 1);
renderOnce();

function syncUI(index) {
  const mist = index === 1;
  trigger.classList.toggle('is-mist', mist);
  label.textContent = mist ? 'Dissolve Back to Cedar' : 'Dissolve Into Smoke';
  edition.innerHTML = mist ? 'Edition 02 · <b>Glacier Air</b>' : 'Edition 01 · <b>Cedar Ash</b>';
  statusText.textContent = 'FBM Curl Plume';
}

function step(now) {
  const t = Math.min(1, Math.max(0, (now - startTime) / (DURATION * 1000)));
  uniforms.uProgress.value = t;
  renderOnce();

  const fromView = views[current];
  const toView = views[1 - current];

  // Outgoing DOM typography rises and blurs into vapor.
  const outT = Math.min(1, t / 0.56);
  const outEase = outT * outT;
  fromView.style.opacity = String(Math.max(0, 1 - outEase));
  fromView.style.transform = `translate3d(0, ${(-outEase * 46).toFixed(1)}px, 0) scale(${(1 + outEase * 0.04).toFixed(4)})`;
  fromView.style.filter = `blur(${(outEase * 12).toFixed(1)}px)`;

  // Incoming DOM typography condenses gently out of the clearing mist.
  const inT = Math.max(0, Math.min(1, (t - 0.42) / 0.58));
  const inEase = 1 - Math.pow(1 - inT, 3);
  toView.style.opacity = String(inEase);
  toView.style.visibility = inEase > 0.01 ? 'visible' : 'hidden';
  toView.style.transform = `translate3d(0, ${((1 - inEase) * 28).toFixed(1)}px, 0)`;
  toView.style.filter = `blur(${((1 - inEase) * 9).toFixed(1)}px)`;

  statusText.textContent = t < 0.98 ? `Vaporizing · ${Math.round(t * 100)}%` : 'FBM Curl Plume';

  if (t < 1) {
    rafId = requestAnimationFrame(step);
  } else {
    current = 1 - current;
    fromView.classList.add('is-hidden');
    fromView.setAttribute('aria-hidden', 'true');
    fromView.style.filter = '';
    fromView.style.transform = '';
    toView.classList.remove('is-hidden');
    toView.setAttribute('aria-hidden', 'false');
    toView.style.opacity = '1';
    toView.style.visibility = 'visible';
    toView.style.transform = 'none';
    toView.style.filter = 'none';

    uniforms.uTexFrom.value = loaded[current];
    uniforms.uTexTo.value = loaded[1 - current];
    uniforms.uProgress.value = 0;
    renderOnce();
    syncUI(current);
    busy = false;
  }
}

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  uniforms.uTexFrom.value = loaded[current];
  uniforms.uTexTo.value = loaded[1 - current];
  uniforms.uTint.value.set(current === 0 ? '#dec9b6' : '#b7d4e6');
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
