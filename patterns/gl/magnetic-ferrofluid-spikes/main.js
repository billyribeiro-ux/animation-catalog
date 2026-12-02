/**
 * Displaced 3D sphere forming glossy black ferrofluid spikes that pulse and migrate
 * across its surface.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPIKE_HEIGHT = 0.56; // maximum outward spike extrusion
const SPIKE_FREQ = 5.4; // spatial frequency of spikes
const PULSE_SPEED = 1.25; // migration and pulsing speed
const SPECULAR_POWER = 90.0; // wet obsidian gloss sharpness
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 6.2);

const uniforms = {
  uTime: { value: 0 },
  uSpikeHeight: { value: SPIKE_HEIGHT },
  uSpikeFreq: { value: SPIKE_FREQ },
  uSpecPower: { value: SPECULAR_POWER },
};

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSpikeHeight;
  uniform float uSpikeFreq;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vSpike;

  float ferroField(vec3 dir, float t) {
    // Rotating magnetic pole axis modulates where spikes erupt most strongly
    vec3 pole = normalize(vec3(sin(t * 0.7), cos(t * 0.55) * 0.8, cos(t * 0.7)));
    float poleMask = 0.35 + 0.65 * pow(0.5 + 0.5 * dot(dir, pole), 1.4);

    // Interference of 3D trigonometric waves sharpened into conical Rosensweig spikes
    vec3 p = dir * uSpikeFreq;
    float w1 = sin(p.x + t * 1.1) * cos(p.y - t * 0.9) * sin(p.z + t * 0.8);
    float w2 = cos(p.x * 1.35 - p.z * 1.15 - t * 1.3) * sin(p.y * 1.4 + p.x * 0.8 + t * 0.7);
    float raw = clamp(0.5 + 0.5 * (w1 * 0.65 + w2 * 0.55), 0.0, 1.0);
    return pow(raw, 3.2) * poleMask;
  }

  void main() {
    vec3 dir = normalize(position);
    float s = ferroField(dir, uTime);
    vec3 displaced = position + dir * (s * uSpikeHeight);

    // Finite-difference perturbed normal on the sphere tangent plane
    float eps = 0.035;
    vec3 up = abs(dir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, dir));
    vec3 t2 = cross(dir, t1);

    float s1 = ferroField(normalize(dir + t1 * eps), uTime) * uSpikeHeight;
    float s2 = ferroField(normalize(dir + t2 * eps), uTime) * uSpikeHeight;
    float s0 = s * uSpikeHeight;

    vec3 p0 = displaced;
    vec3 p1 = (position + t1 * eps) + normalize(dir + t1 * eps) * s1;
    vec3 p2 = (position + t2 * eps) + normalize(dir + t2 * eps) * s2;
    vec3 nLocal = normalize(cross(p2 - p0, p1 - p0));
    if (dot(nLocal, dir) < 0.0) nLocal = -nLocal;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * nLocal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    vSpike = s;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uSpecPower;

  varying vec3 vNormalWorld;
  varying vec3 vViewDir;
  varying float vSpike;

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(vViewDir);
    float ndotv = clamp(dot(n, v), 0.0, 1.0);

    // Glossy obsidian ferrofluid base
    vec3 baseCol = vec3(0.025, 0.028, 0.035);

    // Studio softboxes + crisp grazing Fresnel reflection
    vec3 l1 = normalize(vec3(0.75, 0.85, 0.65));
    vec3 l2 = normalize(vec3(-0.8, 0.25, 0.55));
    vec3 l3 = normalize(vec3(0.1, -0.85, 0.45));

    float spec1 = pow(max(dot(n, normalize(l1 + v)), 0.0), uSpecPower);
    float spec2 = pow(max(dot(n, normalize(l2 + v)), 0.0), 32.0);
    float spec3 = pow(max(dot(n, normalize(l3 + v)), 0.0), 22.0);
    float fresnel = pow(1.0 - ndotv, 3.0);

    vec3 col = baseCol;
    col += vec3(0.95, 0.97, 1.0) * spec1 * 1.45;
    col += vec3(0.55, 0.68, 0.86) * spec2 * 0.55;
    col += vec3(0.42, 0.46, 0.52) * spec3 * 0.35;
    col += vec3(0.72, 0.78, 0.86) * fresnel * 0.85;

    // Subtle metallic sheen at spike tips
    col += vec3(0.12, 0.15, 0.20) * smoothstep(0.35, 0.95, vSpike) * 0.4;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ferro = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.5, 40),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
ferro.position.set(1.05, 0.04, 0);
scene.add(ferro);

function renderFrame(seconds) {
  const t = seconds * PULSE_SPEED;
  uniforms.uTime.value = t;
  ferro.rotation.y = seconds * 0.38;
  ferro.rotation.x = Math.sin(seconds * 0.45) * 0.22;
  const mt = Math.round(380 + Math.sin(t * 1.1) * 75);
  fluxEl.textContent = `FLUX ${mt} MT`;
  renderer.render(scene, camera);
}

renderFrame(1.2);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.2);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
