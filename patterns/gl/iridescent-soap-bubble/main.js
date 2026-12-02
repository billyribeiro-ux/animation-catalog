/**
 * Three.js sphere with thin-film interference iridescence and subtle vertex noise wobble.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WOBBLE_AMP = 0.085; // vertex displacement amplitude
const WOBBLE_SPEED = 1.15; // oscillation speed
const FILM_THICKNESS = 4.6; // base optical thickness factor
const FRESNEL_BIAS = 0.06; // center reflectivity floor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const filmEl = document.querySelector('[data-film]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 6.2);

const uniforms = {
  uTime: { value: 0 },
  uWobbleAmp: { value: WOBBLE_AMP },
  uFilmThickness: { value: FILM_THICKNESS },
  uFresnelBias: { value: FRESNEL_BIAS },
};

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWobbleAmp;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  float waveField(vec3 p, float t) {
    float w1 = sin(p.x * 2.4 + t * 1.3) * cos(p.y * 2.1 - t * 1.1);
    float w2 = sin(p.z * 2.7 + t * 0.9) * cos(p.x * 1.9 + p.y * 1.7 + t * 0.7);
    return (w1 * 0.6 + w2 * 0.4);
  }

  void main() {
    float disp = waveField(position, uTime) * uWobbleAmp;
    vec3 displaced = position + normal * disp;

    // Approximate perturbed normal via finite differences along tangent directions
    float eps = 0.05;
    vec3 up = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, normal));
    vec3 t2 = cross(normal, t1);
    float d1 = waveField(position + t1 * eps, uTime) * uWobbleAmp;
    float d2 = waveField(position + t2 * eps, uTime) * uWobbleAmp;
    vec3 perturbedNormal = normalize(normal - t1 * ((d1 - disp) / eps) * 0.55 - t2 * ((d2 - disp) / eps) * 0.55);

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * perturbedNormal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    vLocalPos = displaced;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uFilmThickness;
  uniform float uFresnelBias;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  // Spectral thin-film interference approximation
  vec3 thinFilmColor(float opd) {
    vec3 wavelengths = vec3(0.65, 0.53, 0.44);
    vec3 phase = (opd / wavelengths) * 6.2831853;
    return 0.5 + 0.5 * cos(phase + vec3(0.0, 0.4, 0.8));
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    float ndotv = clamp(dot(n, v), 0.0, 1.0);

    // Slowly swirling film thickness variations across the sphere
    float swirl = sin(vLocalPos.y * 3.1 - uTime * 0.8 + sin(vLocalPos.x * 2.4 + uTime * 0.5)) * 0.55
                + cos(vLocalPos.z * 2.6 + uTime * 0.65) * 0.35;
    float opd = uFilmThickness * (0.42 + 0.58 * ndotv) + swirl * 0.72;
    vec3 irid = thinFilmColor(opd);

    float fresnel = uFresnelBias + (1.0 - uFresnelBias) * pow(1.0 - ndotv, 2.8);

    // Crisp studio softbox reflections
    vec3 l1 = normalize(vec3(0.65, 0.85, 0.7));
    vec3 l2 = normalize(vec3(-0.75, -0.35, 0.6));
    float spec1 = pow(max(dot(n, normalize(l1 + v)), 0.0), 140.0);
    float spec2 = pow(max(dot(n, normalize(l2 + v)), 0.0), 42.0);

    vec3 col = irid * (0.35 + 1.15 * fresnel);
    col += vec3(1.0, 0.98, 1.0) * spec1 * 1.45;
    col += vec3(0.65, 0.88, 1.0) * spec2 * 0.42;

    float alpha = clamp(0.18 + fresnel * 0.82 + spec1 * 0.8, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const bubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.75, 96, 96),
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
  })
);
bubble.position.set(1.15, 0.02, 0);
scene.add(bubble);

function renderFrame(seconds) {
  const t = seconds * WOBBLE_SPEED;
  uniforms.uTime.value = t;
  bubble.rotation.y = t * 0.22;
  bubble.rotation.x = Math.sin(t * 0.35) * 0.14;
  bubble.position.y = Math.sin(t * 0.8) * 0.12;
  const nm = Math.round(460 + Math.sin(t * 0.9) * 85);
  filmEl.textContent = `${nm} NM`;
  renderer.render(scene, camera);
}

renderFrame(1.1);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.1);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
