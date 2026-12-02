/**
 * WebGL curl-noise velocity field advecting luminous dye ribbons in a continuous swirl.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FLOW_SPEED = 0.48; // temporal speed of the curl field
const ADVECTION_STRENGTH = 0.42; // per-step advection displacement
const RIBBON_FREQ = 5.2; // spatial frequency of luminous dye ribbons
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uAdvect: { value: ADVECTION_STRENGTH },
  uRibbonFreq: { value: RIBBON_FREQ },
};

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uAdvect;
  uniform float uRibbonFreq;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float gradNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
          dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
      mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
          dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Potential field psi(p, t)
  float potential(vec2 p, float t) {
    float n = 0.0;
    n += 0.55 * gradNoise(p * 1.15 + vec2(t * 0.35, -t * 0.25));
    n += 0.30 * gradNoise(p * 2.35 + vec2(-t * 0.45, t * 0.32));
    n += 0.15 * gradNoise(p * 4.5 + vec2(t * 0.25, t * 0.5));
    return n;
  }

  // 2D divergence-free curl: (dPsi/dy, -dPsi/dx)
  vec2 curlVelocity(vec2 p, float t) {
    float e = 0.025;
    float dPsiDy = (potential(p + vec2(0.0, e), t) - potential(p - vec2(0.0, e), t)) / (2.0 * e);
    float dPsiDx = (potential(p + vec2(e, 0.0), t) - potential(p - vec2(e, 0.0), t)) / (2.0 * e);
    return vec2(dPsiDy, -dPsiDx);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    vec2 p = uv * 1.75;
    float t = uTime;

    // Iterative semi-Lagrangian advection through the curl field
    float speedAccum = 0.0;
    for (int i = 0; i < 5; i++) {
      vec2 vel = curlVelocity(p, t + float(i) * 0.18);
      speedAccum += length(vel);
      p += vel * (uAdvect * 0.32);
    }

    // Luminous dye ribbons carved from advected coordinates
    float waveA = sin(p.x * uRibbonFreq + p.y * 2.6 - t * 1.4);
    float waveB = cos(p.y * (uRibbonFreq * 0.85) - p.x * 2.1 + t * 1.1);
    float ribbon1 = smoothstep(0.58, 0.98, abs(waveA));
    float ribbon2 = smoothstep(0.62, 0.99, abs(waveB));
    float filament = pow(clamp(speedAccum * 0.18, 0.0, 1.0), 1.6);

    vec3 deepBg = vec3(0.02, 0.025, 0.055);
    vec3 cyanDye = vec3(0.10, 0.82, 0.96);
    vec3 magentaDye = vec3(0.92, 0.24, 0.62);
    vec3 goldDye = vec3(1.0, 0.78, 0.36);

    vec3 col = deepBg;
    col += cyanDye * ribbon1 * (0.55 + 0.65 * filament);
    col += magentaDye * ribbon2 * (0.48 + 0.6 * filament);
    col += goldDye * (ribbon1 * ribbon2) * 0.72;

    // Soft vignette so text in lower-left stays crisp
    float vig = 1.0 - 0.38 * dot(uv, uv);
    col *= clamp(vig, 0.45, 1.05);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

function renderFrame(seconds) {
  uniforms.uTime.value = seconds * FLOW_SPEED;
  renderer.render(scene, camera);
}

renderFrame(1.6);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.6);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
