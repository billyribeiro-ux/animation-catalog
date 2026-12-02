/**
 * Water drop refraction shader.
 *
 * Scheduled and interactive water drops radiate damped concentric wave packets across a
 * liquid surface. Analytic surface gradients drive Snell-like UV refraction, subtle spectral
 * dispersion, and crisp overhead specular glints across each expanding ring.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/depth-color.jpg';
const WAVE_SPEED = 0.28; // radial wavefront speed in normalized UV units per second
const WAVE_FREQ = 58.0; // spatial frequency of concentric ripples
const WAVE_WIDTH = 0.11; // width of each expanding ripple packet
const REFRACT_STRENGTH = 0.055; // UV bend amplitude from the surface normal
const DISPERSION = 0.22; // chromatic spread between R, G and B refracted rays
const DAMPING = 0.72; // exponential decay rate per second
const CYCLE_SECONDS = 4.2; // loop duration for the autonomous drop sequence
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dropsEl = document.querySelector('[data-drops]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const placeholder = new THREE.DataTexture(new Uint8Array([216, 223, 224, 255]), 1, 1);
placeholder.needsUpdate = true;

const MAX_DROPS = 6;
const dropUniforms = Array.from({ length: MAX_DROPS }, () => new THREE.Vector4(-10, -10, 99, 0));

const uniforms = {
  uTex: { value: placeholder },
  uResolution: { value: new THREE.Vector2(stage.clientWidth, stage.clientHeight) },
  uImgSize: { value: new THREE.Vector2(1600, 1000) },
  uDrops: { value: dropUniforms },
  uWaveSpeed: { value: WAVE_SPEED },
  uWaveFreq: { value: WAVE_FREQ },
  uWaveWidth: { value: WAVE_WIDTH },
  uRefract: { value: REFRACT_STRENGTH },
  uDispersion: { value: DISPERSION },
  uDamping: { value: DAMPING },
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

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImgSize;
  uniform vec4 uDrops[6];
  uniform float uWaveSpeed;
  uniform float uWaveFreq;
  uniform float uWaveWidth;
  uniform float uRefract;
  uniform float uDispersion;
  uniform float uDamping;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(1.0, res.y);
    float imgAspect = imgRes.x / max(1.0, imgRes.y);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float waveField(vec2 uv, float aspect) {
    float h = 0.0;
    for (int i = 0; i < 6; i++) {
      vec4 drop = uDrops[i];
      float age = drop.z;
      float amp = drop.w;
      if (amp <= 0.001 || age < 0.0 || age > 4.5) continue;

      vec2 diff = (uv - drop.xy) * vec2(aspect, 1.0);
      float dist = length(diff);
      float front = age * uWaveSpeed;
      float delta = dist - front;

      // Expanding circular wave packet with clean leading edge and trailing oscillations.
      float ringEnv = exp(-pow(delta / uWaveWidth, 2.0) * 1.45);
      float radialDecay = exp(-dist * 1.45);
      float timeDecay = exp(-age * uDamping);
      float causal = smoothstep(0.06, -0.02, delta);
      float ring = sin(delta * uWaveFreq) * ringEnv * causal;

      // Central splash crown right after impact.
      float crown = exp(-dist * dist * 165.0) * exp(-age * 4.5) * cos(age * 24.0) * 0.7;

      h += (ring + crown) * radialDecay * timeDecay * amp;
    }
    return h;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 eps = vec2(0.0022, 0.0022);

    float hL = waveField(vUv - vec2(eps.x, 0.0), aspect);
    float hR = waveField(vUv + vec2(eps.x, 0.0), aspect);
    float hD = waveField(vUv - vec2(0.0, eps.y), aspect);
    float hU = waveField(vUv + vec2(0.0, eps.y), aspect);

    vec2 grad = vec2(hR - hL, hU - hD) / (2.0 * eps.x);
    vec2 offset = clamp(grad * uRefract * 0.14, vec2(-0.085), vec2(0.085));

    vec2 baseUv = coverUv(vUv, uResolution, uImgSize);
    vec2 uvR = clamp(baseUv + offset * (1.0 + uDispersion), 0.001, 0.999);
    vec2 uvG = clamp(baseUv + offset, 0.001, 0.999);
    vec2 uvB = clamp(baseUv + offset * (1.0 - uDispersion), 0.001, 0.999);

    vec3 color = vec3(
      texture2D(uTex, uvR).r,
      texture2D(uTex, uvG).g,
      texture2D(uTex, uvB).b
    );

    // Surface normal lighting for glossy wet highlights and subtle caustic sheen.
    vec3 normal = normalize(vec3(-grad.x * 0.11, -grad.y * 0.11, 1.0));
    vec3 lightDir = normalize(vec3(-0.36, 0.62, 0.78));
    vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));

    float spec = pow(max(dot(normal, halfVec), 0.0), 48.0);
    float sheen = clamp((dot(normal, lightDir) - 0.78) * 1.4, -0.12, 0.24);
    float slopeMask = clamp(length(grad) * 0.09, 0.0, 1.0);

    color += vec3(0.92, 0.97, 1.0) * spec * 0.85 * slopeMask;
    color += vec3(0.76, 0.89, 0.95) * sheen * slopeMask;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Choreographed autonomous drops (x, y, triggerTimeSec, amplitude) so frames always show active ripples.
const AUTO_DROPS = [
  { x: 0.53, y: 0.48, at: 0.0, amp: 1.0 },
  { x: 0.30, y: 0.60, at: 0.85, amp: 0.92 },
  { x: 0.74, y: 0.35, at: 1.65, amp: 0.95 },
];

const userDrops = [];
const startTime = performance.now();

function renderAt(nowMs) {
  const elapsed = Math.max(0, (nowMs - startTime) / 1000);
  const cycleTime = elapsed % CYCLE_SECONDS;

  let slot = 0;
  let activeCount = 0;

  for (let i = 0; i < AUTO_DROPS.length && slot < MAX_DROPS; i++) {
    const drop = AUTO_DROPS[i];
    // Handle wrap-around cleanly so older ripples finish decaying seamlessly across loop boundaries.
    let age = cycleTime - drop.at;
    if (age < 0 && elapsed >= CYCLE_SECONDS) age += CYCLE_SECONDS;
    if (age >= 0 && age < 3.6) {
      dropUniforms[slot].set(drop.x, drop.y, age, drop.amp);
      activeCount++;
      slot++;
    }
  }

  for (let i = userDrops.length - 1; i >= 0 && slot < MAX_DROPS; i--) {
    const age = (nowMs - userDrops[i].time) / 1000;
    if (age >= 0 && age < 3.6) {
      dropUniforms[slot].set(userDrops[i].x, userDrops[i].y, age, 1.05);
      activeCount++;
      slot++;
    }
  }

  while (slot < MAX_DROPS) {
    dropUniforms[slot].set(-10, -10, 99, 0);
    slot++;
  }

  dropsEl.textContent = `${String(activeCount).padStart(2, '0')} ACTIVE`;
  renderer.render(scene, camera);
}

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  uniforms.uImgSize.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
  renderAt(performance.now());
});

stage.addEventListener('pointerdown', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = 1 - (event.clientY - rect.top) / rect.height;
  userDrops.push({ x, y, time: performance.now() });
  if (userDrops.length > 3) userDrops.shift();
});

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  renderAt(performance.now());
}

new ResizeObserver(resize).observe(stage);

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}

renderAt(performance.now());
requestAnimationFrame(frame);
