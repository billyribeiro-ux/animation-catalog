/**
 * Heat haze distortion shader.
 *
 * Rising multi-octave convective noise plumes advect vertically through a full-bleed
 * photograph, displacing UVs strongest along the heated ground and lower horizon while
 * adding subtle thermal chromatic dispersion and mirage shimmer highlights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-05.jpg';
const DISTORTION = 0.048; // peak UV refraction displacement from rising heat plumes
const RISE_SPEED = 0.96; // upward advection speed of the thermal waves
const WAVE_SCALE = 8.4; // spatial frequency of convective columns
const CHROMATIC_SHIFT = 0.42; // red-blue thermal dispersion factor along ridges
const HAZE_WARMTH = 0.30; // golden atmospheric glow along the heated lower band
const POINTER_HEAT = 0.55; // local thermal boost around the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const placeholder = new THREE.DataTexture(new Uint8Array([22, 16, 10, 255]), 1, 1);
placeholder.needsUpdate = true;

const uniforms = {
  uTex: { value: placeholder },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgSize: { value: new THREE.Vector2(1600, 1000) },
  uTime: { value: 0 },
  uDistortion: { value: DISTORTION },
  uRiseSpeed: { value: RISE_SPEED },
  uWaveScale: { value: WAVE_SCALE },
  uChromatic: { value: CHROMATIC_SHIFT },
  uWarmth: { value: HAZE_WARMTH },
  uPointer: { value: new THREE.Vector2(0.55, 0.45) },
  uPointerHeat: { value: 0 },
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
  uniform float uTime;
  uniform float uDistortion;
  uniform float uRiseSpeed;
  uniform float uWaveScale;
  uniform float uChromatic;
  uniform float uWarmth;
  uniform vec2 uPointer;
  uniform float uPointerHeat;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(1.0, res.y);
    float imgAspect = imgRes.x / max(1.0, imgRes.y);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmPlume(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 4; i++) {
      sum += amp * vnoise(p);
      p = p * vec2(2.04, 1.88) + vec2(13.4, -7.1);
      amp *= 0.5;
    }
    return sum;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 baseUv = coverUv(vUv, uResolution, uImgSize);

    // Thermal plumes stretch vertically into shimmering convective columns rising upward.
    vec2 plumeCoord = vec2(vUv.x * aspect * uWaveScale, vUv.y * uWaveScale * 0.58 - uTime * uRiseSpeed);
    float n1 = fbmPlume(plumeCoord);
    float n2 = fbmPlume(plumeCoord * vec2(2.1, 2.5) + vec2(4.2, -uTime * uRiseSpeed * 1.55));
    float rippleX = sin(vUv.y * 54.0 - uTime * 7.2 + n1 * 11.5);
    float rippleY = cos(vUv.x * aspect * 22.0 + vUv.y * 28.0 - uTime * 5.6 + n2 * 8.0);

    // Strongest convective shimmer across the sun-baked dune ridges and mid-air plumes.
    float bandMask = smoothstep(0.99, 0.22, vUv.y) * (0.45 + 0.55 * smoothstep(0.0, 0.16, vUv.y));
    float ptrDist = length((vUv - uPointer) * vec2(aspect, 1.0));
    float ptrBoost = exp(-ptrDist * ptrDist * 8.5) * uPointerHeat;
    float heat = clamp(bandMask + ptrBoost, 0.0, 1.45);

    vec2 disp = vec2(
      (n1 - 0.5) * 1.45 + rippleX * 0.44,
      (n2 - 0.5) * 1.15 + rippleY * 0.28 - abs(n1 - 0.5) * 0.42
    ) * uDistortion * heat;

    // Thermal chromatic refraction across the displaced rays.
    vec2 uvR = clamp(baseUv + disp * (1.0 + uChromatic), 0.001, 0.999);
    vec2 uvG = clamp(baseUv + disp, 0.001, 0.999);
    vec2 uvB = clamp(baseUv + disp * (1.0 - uChromatic), 0.001, 0.999);

    vec3 col = vec3(
      texture2D(uTex, uvR).r,
      texture2D(uTex, uvG).g,
      texture2D(uTex, uvB).b
    );

    // Shimmering convective caustic ribbons rising above the heated crests.
    float caustic = pow(smoothstep(0.50, 0.94, n1 * 0.55 + n2 * 0.55 + rippleX * 0.14), 1.6) * heat;
    col += vec3(1.0, 0.80, 0.48) * caustic * 0.22;

    // Warm sunlit horizon haze near the lower desert ridges.
    float horizonGlow = exp(-pow((vUv.y - 0.36) / 0.30, 2.0)) * uWarmth;
    col = mix(col, col + vec3(0.45, 0.24, 0.07), horizonGlow * (0.6 + 0.4 * n1));

    gl_FragColor = vec4(col, 1.0);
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

const pointer = { x: 0.55, y: 0.45, tx: 0.55, ty: 0.45, active: 0, targetActive: 0 };
const startTime = performance.now();

function renderAt(nowMs) {
  const elapsed = Math.max(0, (nowMs - startTime) / 1000);
  uniforms.uTime.value = elapsed;

  pointer.x += (pointer.tx - pointer.x) * 0.12;
  pointer.y += (pointer.ty - pointer.y) * 0.12;
  pointer.active += (pointer.targetActive - pointer.active) * 0.08;
  uniforms.uPointer.value.set(pointer.x, pointer.y);
  uniforms.uPointerHeat.value = pointer.active * POINTER_HEAT;

  const surfaceTemp = 54.0 + Math.sin(elapsed * 1.4) * 1.3 + Math.cos(elapsed * 2.7) * 0.5;
  const flux = 1.12 + Math.sin(elapsed * 2.1 + 0.7) * 0.24;
  tempEl.textContent = `${surfaceTemp.toFixed(1)} °C`;
  fluxEl.textContent = `${flux.toFixed(2)} m/s`;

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

window.addEventListener('pointermove', (event) => {
  pointer.tx = event.clientX / window.innerWidth;
  pointer.ty = 1 - event.clientY / window.innerHeight;
  pointer.targetActive = 1;
});

window.addEventListener('pointerleave', () => {
  pointer.targetActive = 0;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  renderAt(performance.now());
});

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}

renderAt(performance.now());
requestAnimationFrame(frame);
