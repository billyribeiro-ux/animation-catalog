/**
 * Multi-octave domain-warped FBM veining like polished dark marble.
 *
 * Classic iq-style double domain warp: fbm(p + warp1(p + warp2(p))). The vein field is read as
 * narrow absolute-value iso-lines of the warped fbm, giving sinuous mineral veins that slowly
 * shear and flow across a polished near-black stone slab.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.85; // internal canvas resolution multiplier
const WARP_1 = 2.35; // first-order domain warp amplitude
const WARP_2 = 1.15; // second-order warp amplitude
const VEIN_FREQUENCY = 1.15; // base frequency of the vein field
const DRIFT_SPEED = 0.11; // slow shear speed of the stone flow
const GOLD_TINT = 0.78; // warm gold mineral tint mixed into primary veins
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const warpOut = document.querySelector('[data-warp]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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
  uniform vec2 uRes;
  uniform vec2 uPointer;
  uniform float uWarp1;
  uniform float uWarp2;
  uniform float uVeinFreq;
  uniform float uDrift;
  uniform float uGold;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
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

  // Five-octave value-noise fbm with an anisotropic rotation between octaves.
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 m = rot2(0.82);
    for (int i = 0; i < 5; i++) {
      v += amp * vnoise(p);
      p = m * p * 2.02 + vec2(3.7, 1.3);
      amp *= 0.52;
    }
    return v;
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    p *= uVeinFreq * 2.1;

    // Slow diagonal shear drift makes the stone appear to flow.
    float t = uTime * uDrift;
    vec2 drift = vec2(t * 0.75, -t * 0.48);
    p += drift;

    // Second-order warp: organic mineral swirls.
    vec2 q = vec2(
      fbm(p + vec2(0.0, 0.0)),
      fbm(p + vec2(5.2, 1.3))
    );
    // First-order warp: sweeping tectonic folds with gentle pointer parallax.
    vec2 r = vec2(
      fbm(p + uWarp2 * q + vec2(1.7 + uPointer.x * 0.35 + t * 0.45, 9.2 + uPointer.y * 0.25)),
      fbm(p + uWarp2 * q + vec2(8.3 - t * 0.35, 2.8 - uPointer.y * 0.3))
    );
    float f = fbm(p + uWarp1 * r);

    // Sinuous diagonal marble vein bands folded by the warped FBM field.
    float strata = (p.x * 0.72 + p.y * 0.48) + f * 3.8 + r.x * 1.45;
    float primaryVein = pow(1.0 - abs(sin(strata * 1.65)), 14.0);
    float goldFilament = pow(1.0 - abs(sin(strata * 1.65 + 0.14)), 28.0);
    float secondaryVein = pow(1.0 - abs(sin(strata * 3.2 - r.y * 2.4)), 18.0);

    // Deep glossy Nero Portoro obsidian-charcoal stone base.
    vec3 obsidian = vec3(0.018, 0.017, 0.022);
    vec3 slate = vec3(0.058, 0.056, 0.068);
    vec3 smoky = vec3(0.115, 0.106, 0.114);
    vec3 col = mix(obsidian, slate, smoothstep(0.22, 0.78, f));
    col = mix(col, smoky, smoothstep(0.45, 0.88, q.y) * 0.45);

    // Warm ivory calcite haze + crisp luminous gold mineral inlays.
    float foldMask = smoothstep(0.32, 0.84, r.x);
    vec3 calcite = vec3(0.86, 0.81, 0.72);
    vec3 gold = vec3(1.18, 0.84, 0.36);

    col = mix(col, calcite * 0.62, secondaryVein * 0.48);
    col = mix(col, mix(calcite, gold, foldMask * uGold), primaryVein * (0.45 + 0.55 * foldMask));
    col += gold * goldFilament * (0.4 + 0.75 * foldMask) * uGold;

    // Polished marble specular sheen sweeping smoothly across the dark slab.
    float sheen = pow(max(0.0, sin((p.x * 0.55 - p.y * 0.35) + uTime * 0.28 + f * 1.4)), 10.0);
    col += vec3(0.42, 0.38, 0.34) * sheen * 0.16;

    col = acesTone(col * 1.06);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 2.0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uWarp1: { value: WARP_1 },
  uWarp2: { value: WARP_2 },
  uVeinFreq: { value: VEIN_FREQUENCY },
  uDrift: { value: DRIFT_SPEED },
  uGold: { value: GOLD_TINT },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointerTarget = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  uniforms.uRes.value.set(width, height);
}

window.addEventListener('resize', resize);
resize();

const startTime = performance.now() * 0.001;
renderer.render(scene, camera);

function frame() {
  const elapsed = performance.now() * 0.001 - startTime;
  uniforms.uTime.value = 2.0 + elapsed;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.05;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.05;
  warpOut.textContent = (WARP_1 + WARP_2 + Math.sin(elapsed * 0.7) * 0.02).toFixed(2);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
