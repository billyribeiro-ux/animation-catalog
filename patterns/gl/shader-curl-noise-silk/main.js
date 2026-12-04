/**
 * 2D curl-noise field advected into luminous flowing silk filaments.
 *
 * A scalar stream-function potential is differentiated by finite differences to yield a
 * divergence-free 2D curl velocity field. Repeatedly advecting screen coordinates through this
 * field weaves incompressible vortex ribbons shaded with anisotropic satin highlights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.78; // internal resolution multiplier
const ADVECT_STEPS = 7; // iterative curl advection passes
const CURL_STRENGTH = 0.19; // advection step length along the curl velocity
const FLOW_SPEED = 0.42; // temporal evolution speed of the curl potential
const FILAMENT_DENSITY = 14.0; // spatial frequency of fine silk threads
const SHEEN_INTENSITY = 1.25; // anisotropic satin specular highlight strength
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const vortOut = document.querySelector('[data-vort]');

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
  uniform float uCurlStrength;
  uniform float uFlowSpeed;
  uniform float uFilamentDensity;
  uniform float uSheen;

  const int STEPS = ${ADVECT_STEPS};

  // 2D Simplex-style gradient noise for smooth, artifact-free curl derivatives.
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return -1.0 + 2.0 * fract((p3.xx + p3.yz) * p3.zy);
  }

  float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float a = dot(hash22(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Scalar stream function psi(p, t) whose curl gives incompressible eddies.
  float potential(vec2 p, float t) {
    float v = 0.0;
    float amp = 0.62;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    vec2 drift = vec2(t * 0.28, -t * 0.19);
    for (int i = 0; i < 3; i++) {
      v += amp * gnoise(p + drift);
      p = m * p * 1.92 + vec2(2.4, -1.7);
      drift *= 1.35;
      amp *= 0.5;
    }
    return v;
  }

  // Divergence-free 2D curl: (dPsi/dy, -dPsi/dx).
  vec2 curlField(vec2 p, float t) {
    float eps = 0.018;
    float dPsiDy = (potential(p + vec2(0.0, eps), t) - potential(p - vec2(0.0, eps), t)) / (2.0 * eps);
    float dPsiDx = (potential(p + vec2(eps, 0.0), t) - potential(p - vec2(eps, 0.0), t)) / (2.0 * eps);
    return vec2(dPsiDy, -dPsiDx);
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    float t = uTime * uFlowSpeed;

    // Gentle diagonal silk drape coordinates + subtle pointer swirl influence.
    vec2 p = uv * 1.65;
    vec2 pPtr = p - uPointer * 0.45;
    float ptrDist = length(pPtr);
    p += vec2(-pPtr.y, pPtr.x) * exp(-ptrDist * 2.2) * 0.25;

    // Advect sample coordinates along the curl field with midpoint (RK2) steps.
    vec2 adv = p;
    vec2 velSum = vec2(0.0);
    float ribbonAccum = 0.0;

    for (int i = 0; i < STEPS; i++) {
      float fi = float(i) / float(STEPS);
      vec2 v1 = curlField(adv, t + fi * 0.35);
      vec2 v2 = curlField(adv + v1 * (uCurlStrength * 0.5), t + fi * 0.35);
      adv += v2 * uCurlStrength;
      velSum += v2;

      // Accumulate filament crests at intermediate advection stages for depth layering.
      float wave = sin(adv.x * uFilamentDensity * 0.42 + adv.y * uFilamentDensity * 0.28 - t * 1.4);
      ribbonAccum += pow(1.0 - abs(wave), 3.6) * (0.28 + 0.72 * fi);
    }

    vec2 avgVel = velSum / float(STEPS);
    float speed = length(avgVel);
    vec2 tangent = normalize(avgVel + vec2(1e-4));

    // Primary silk folds and fine luminous woven threads.
    float broadFold = sin(adv.x * 3.4 - adv.y * 2.2 + t * 0.9) * 0.5 + 0.5;
    float fineThread = pow(abs(sin(adv.x * uFilamentDensity + adv.y * uFilamentDensity * 0.65 - t * 1.8)), 6.0);
    float microThread = pow(1.0 - abs(sin(adv.y * uFilamentDensity * 1.45 - adv.x * uFilamentDensity * 0.8 + t * 2.2)), 5.0);

    // Anisotropic satin highlight aligned perpendicular to filament flow tangent.
    vec2 lightDir = normalize(vec2(0.62, 0.78));
    float aniso = 1.0 - abs(dot(tangent, lightDir));
    float satin = pow(clamp(aniso, 0.0, 1.0), 4.0) * smoothstep(0.15, 0.95, broadFold);
    float shimmer = pow(clamp(aniso, 0.0, 1.0), 12.0) * (0.4 + 0.6 * fineThread);

    // Couture silk palette: deep midnight plum -> twilight mauve -> rose champagne -> pearl ivory.
    vec3 abyss = vec3(0.042, 0.025, 0.068);
    vec3 plum = vec3(0.21, 0.09, 0.25);
    vec3 rose = vec3(0.76, 0.36, 0.44);
    vec3 champagne = vec3(1.0, 0.81, 0.67);
    vec3 pearl = vec3(1.18, 1.06, 0.98);

    vec3 col = mix(abyss, plum, smoothstep(0.08, 0.75, broadFold));
    col = mix(col, rose, smoothstep(0.35, 1.15, ribbonAccum * 0.55) * 0.72);
    col += champagne * (satin * 0.55 + microThread * 0.36) * uSheen;
    col += pearl * (shimmer * 0.85 + pow(clamp(ribbonAccum * 0.24, 0.0, 1.0), 2.2) * 0.55) * uSheen;

    // Subtle iridescent blue-violet grazing sheen in faster eddies.
    col += vec3(0.24, 0.32, 0.78) * smoothstep(0.9, 2.4, speed) * 0.24;

    // Soft radial vignette to anchor the composition.
    float vig = 1.0 - 0.32 * dot(uv * vec2(0.75, 1.0), uv * vec2(0.75, 1.0));
    col *= clamp(vig, 0.55, 1.05);

    col = acesTone(col * 1.05);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 1.6 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uCurlStrength: { value: CURL_STRENGTH },
  uFlowSpeed: { value: FLOW_SPEED },
  uFilamentDensity: { value: FILAMENT_DENSITY },
  uSheen: { value: SHEEN_INTENSITY },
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
  pointerTarget.y = -(event.clientY / window.innerHeight - 0.5) * 2;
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
  const t = 1.6 + elapsed;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.06;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.06;

  vortOut.textContent = `${(0.78 + Math.sin(t * 1.3) * 0.16).toFixed(2)} RAD/S`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
