/**
 * Sand Dissolve transition.
 *
 * A WebGL scene combines a full-screen granular erosion backdrop with a 21,000-particle
 * THREE.Points sand cloud whose kinematics are evaluated purely in the vertex shader as a closed-
 * form function of wall-clock progress. As the noisy wind front sweeps across the viewport, grains
 * sampled from the outgoing texture detach, sparkle in warm sunlight, and stream downwind while
 * the incoming view reveals cleanly behind the crumbling edge.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // total dissolve duration in seconds
const GRID_COLS = 210; // horizontal grain grid resolution (210 * 100 = 21,000 grains)
const GRID_ROWS = 100; // vertical grain grid resolution
const WIND_DRIFT = 0.78; // horizontal wind carry distance in clip-space units
const GRAVITY_DROP = 0.24; // downward gravitational fall while airborne
const GRAIN_SIZE = 4.6; // peak point size in CSS pixels
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const duneView = document.querySelector('[data-view="0"]');
const oasisView = document.querySelector('[data-view="1"]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const basin = document.querySelector('[data-basin]');
const windReadout = document.querySelector('[data-wind]');

const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
camera.position.z = 5;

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

const loaded = [makeFallback('#3a2314', '#8f5529'), makeFallback('#0c1e2e', '#1e4a66')];

const sharedUniforms = {
  uTexFrom: { value: loaded[0] },
  uTexTo: { value: loaded[1] },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uDirection: { value: 1 },
  uDpr: { value: dpr },
  uWindDrift: { value: WIND_DRIFT },
  uGravity: { value: GRAVITY_DROP },
  uGrainSize: { value: GRAIN_SIZE },
  uSandTint: { value: new THREE.Color('#f2bc7c') },
};

// 1. Backdrop erosion plane.
const bgVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const bgFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uTexFrom;
  uniform sampler2D uTexTo;
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uDirection;
  uniform vec3 uSandTint;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 43.17);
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

  void main() {
    vec2 uv = coverUv(vUv);
    vec3 colFrom = texture2D(uTexFrom, uv).rgb;
    vec3 colTo = texture2D(uTexTo, uv).rgb;

    float p = clamp(uProgress, 0.0, 1.0);
    if (p <= 0.001) {
      gl_FragColor = vec4(colFrom, 1.0);
      return;
    }
    if (p >= 0.999) {
      gl_FragColor = vec4(colTo, 1.0);
      return;
    }

    float sweepX = uDirection > 0.0 ? vUv.x : (1.0 - vUv.x);
    float macro = vnoise(vUv * vec2(7.0, 4.5));
    float grit = hash21(floor(vUv * uRes * 0.45));
    float threshold = sweepX * 0.72 + (1.0 - vUv.y) * 0.12 + macro * 0.16 + grit * 0.06;

    float front = p * 1.18 - 0.06;
    float eroded = smoothstep(front - 0.035, front + 0.035, threshold);

    vec3 color = mix(colTo, colFrom, eroded);

    // Sunlit crumbling sand crust right along the detachment front.
    float crust = exp(-pow((threshold - front) / 0.026, 2.0)) * sin(p * 3.14159265);
    color = mix(color, uSandTint, crust * (0.35 + 0.45 * grit));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const bgQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    vertexShader: bgVert,
    fragmentShader: bgFrag,
    uniforms: sharedUniforms,
    depthTest: false,
    depthWrite: false,
  }),
);
bgQuad.renderOrder = 0;
scene.add(bgQuad);

// 2. GPU sand particle cloud (21,000 grains).
const count = GRID_COLS * GRID_ROWS;
const positions = new Float32Array(count * 3);
const uvs = new Float32Array(count * 2);
const seeds = new Float32Array(count * 3);

let rng = 1337;
const nextRand = () => {
  rng = (rng * 16807) % 2147483647;
  return rng / 2147483647;
};

let ptr3 = 0;
let ptr2 = 0;
for (let r = 0; r < GRID_ROWS; r++) {
  for (let c = 0; c < GRID_COLS; c++) {
    const jx = (nextRand() - 0.5) / GRID_COLS;
    const jy = (nextRand() - 0.5) / GRID_ROWS;
    const u = Math.min(0.999, Math.max(0.001, (c + 0.5) / GRID_COLS + jx));
    const v = Math.min(0.999, Math.max(0.001, (r + 0.5) / GRID_ROWS + jy));
    positions[ptr3] = u * 2 - 1;
    positions[ptr3 + 1] = v * 2 - 1;
    positions[ptr3 + 2] = 0.2;

    uvs[ptr2] = u;
    uvs[ptr2 + 1] = v;

    seeds[ptr3] = nextRand(); // delay jitter
    seeds[ptr3 + 1] = nextRand(); // wind gust speed variance
    seeds[ptr3 + 2] = nextRand(); // vertical swirl phase & size variance

    ptr3 += 3;
    ptr2 += 2;
  }
}

const grainGeo = new THREE.BufferGeometry();
grainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
grainGeo.setAttribute('aUv', new THREE.BufferAttribute(uvs, 2));
grainGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

const grainVert = /* glsl */ `
  attribute vec2 aUv;
  attribute vec3 aSeed;

  uniform sampler2D uTexFrom;
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uDirection;
  uniform float uDpr;
  uniform float uWindDrift;
  uniform float uGravity;
  uniform float uGrainSize;
  uniform vec3 uSandTint;

  varying vec3 vColor;
  varying float vAlpha;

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
    float p = clamp(uProgress, 0.0, 1.0);
    float sweepX = uDirection > 0.0 ? aUv.x : (1.0 - aUv.x);

    // Match the noisy diagonal erosion front of the backdrop.
    float macroWave = sin(aUv.y * 9.0 + aUv.x * 5.0) * 0.05 + cos(aUv.y * 17.0 - aUv.x * 8.0) * 0.03;
    float threshold = sweepX * 0.72 + (1.0 - aUv.y) * 0.12 + macroWave + aSeed.x * 0.14;

    float front = p * 1.24 - 0.04;
    float life = (front - threshold) / 0.44;

    if (p <= 0.001 || p >= 0.999 || life <= 0.0 || life >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = vec3(0.0);
      return;
    }

    float accel = life * life;
    float gust = 0.55 + aSeed.y * 1.15;
    float driftX = uWindDrift * gust * accel * uDirection;
    float eddyY = sin(life * 7.5 + aSeed.z * 6.2831) * 0.065 * life - uGravity * (0.45 + aSeed.x) * accel;

    vec2 pos = position.xy + vec2(driftX, eddyY);
    gl_Position = vec4(pos, 0.1, 1.0);

    float envelope = sin(life * 3.14159265);
    float sizeFactor = 0.55 + aSeed.z * 0.95;
    gl_PointSize = uGrainSize * uDpr * sizeFactor * (0.45 + 0.85 * envelope);

    vec3 sampled = texture2D(uTexFrom, coverUv(aUv)).rgb;
    float sparkle = pow(aSeed.y, 3.0) * envelope * 0.65;
    vColor = mix(sampled, uSandTint, 0.38 + 0.35 * aSeed.z) + vec3(sparkle);
    vAlpha = clamp(envelope * 1.35, 0.0, 0.95);
  }
`;

const grainFrag = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float grainMask = smoothstep(0.25, 0.04, d);
    gl_FragColor = vec4(vColor, vAlpha * grainMask);
  }
`;

const sandCloud = new THREE.Points(
  grainGeo,
  new THREE.ShaderMaterial({
    vertexShader: grainVert,
    fragmentShader: grainFrag,
    uniforms: sharedUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }),
);
sandCloud.renderOrder = 1;
scene.add(sandCloud);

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
    sharedUniforms.uTexFrom.value = loaded[current];
    sharedUniforms.uTexTo.value = loaded[1 - current];
    renderOnce();
  });
}

loadTexture('/assets/abstract-03.jpg', 0);
loadTexture('/assets/abstract-02.jpg', 1);
renderOnce();

function syncUI(index) {
  const oasis = index === 1;
  trigger.classList.toggle('is-oasis', oasis);
  label.textContent = oasis ? 'Dissolve Back to Dunes' : 'Dissolve Into Sand';
  basin.innerHTML = oasis ? 'Basin 02 · <b>Caldera Rings</b>' : 'Basin 01 · <b>Erg Silica</b>';
  windReadout.textContent = '21k GPU Sand Grains';
}

function step(now) {
  const t = Math.min(1, Math.max(0, (now - startTime) / (DURATION * 1000)));
  sharedUniforms.uProgress.value = t;
  renderOnce();

  // Clip the outgoing and incoming DOM overlays in lockstep with the sweeping erosion front.
  const pct = Math.min(100, Math.max(0, t * 112 - 4));
  if (current === 0) {
    duneView.style.clipPath = `inset(0 0 0 ${pct.toFixed(2)}%)`;
    oasisView.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
  } else {
    oasisView.style.clipPath = `inset(0 ${pct.toFixed(2)}% 0 0)`;
    duneView.style.clipPath = `inset(0 0 0 ${(100 - pct).toFixed(2)}%)`;
  }

  windReadout.textContent = t < 0.98 ? `Eroding · ${Math.round(t * 100)}%` : '21k GPU Sand Grains';

  if (t < 1) {
    rafId = requestAnimationFrame(step);
  } else {
    current = 1 - current;
    duneView.style.clipPath = current === 0 ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
    oasisView.style.clipPath = current === 1 ? 'inset(0 0 0 0%)' : 'inset(0 100% 0 0)';
    duneView.setAttribute('aria-hidden', current === 0 ? 'false' : 'true');
    oasisView.setAttribute('aria-hidden', current === 1 ? 'false' : 'true');

    sharedUniforms.uTexFrom.value = loaded[current];
    sharedUniforms.uTexTo.value = loaded[1 - current];
    sharedUniforms.uProgress.value = 0;
    renderOnce();
    syncUI(current);
    busy = false;
  }
}

trigger.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  sharedUniforms.uTexFrom.value = loaded[current];
  sharedUniforms.uTexTo.value = loaded[1 - current];
  sharedUniforms.uDirection.value = current === 0 ? 1 : -1;
  sharedUniforms.uSandTint.value.set(current === 0 ? '#f2bc7c' : '#9ed4e8');
  startTime = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(step);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  sharedUniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderOnce();
});
