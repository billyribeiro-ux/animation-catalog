/**
 * Sculpted torus knot shaded with a procedural studio matcap and subtle specular rim rotation.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SPEED = 0.55; // base knot rotation speed
const RIM_ORBIT_SPEED = 1.25; // orbiting specular rim speed
const SPECULAR_SHARPNESS = 36.0; // studio softbox highlight tightness
const KNOT_TUBE = 0.44; // tube cross-section radius
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 7.6);

const uniforms = {
  uTime: { value: 0 },
  uSpecSharpness: { value: SPECULAR_SHARPNESS },
};

const vertexShader = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewPos;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSpecSharpness;

  varying vec3 vViewNormal;
  varying vec3 vViewPos;

  // Procedural studio matcap evaluated in view-normal space
  vec3 evalStudioMatcap(vec3 n, float t) {
    vec2 mUv = n.xy * 0.5 + 0.5;

    // Base dark bronze-obsidian ceramic gradient
    vec3 shadowCol = vec3(0.08, 0.075, 0.07);
    vec3 midCol = vec3(0.24, 0.20, 0.17);
    vec3 topCol = vec3(0.42, 0.36, 0.31);
    vec3 col = mix(shadowCol, midCol, smoothstep(0.08, 0.65, mUv.y));
    col = mix(col, topCol, smoothstep(0.55, 0.98, mUv.y));

    // Primary overhead studio softbox
    vec2 keyCenter = vec2(0.36, 0.72);
    float keyBox = exp(-dot((mUv - keyCenter) * vec2(2.6, 3.8), (mUv - keyCenter) * vec2(2.6, 3.8)));
    col += vec3(0.98, 0.94, 0.88) * pow(keyBox, 1.6) * 0.85;

    // Secondary cool bounce card on lower-right
    vec2 fillCenter = vec2(0.74, 0.28);
    float fillCard = exp(-dot((mUv - fillCenter) * vec2(3.2, 2.4), (mUv - fillCenter) * vec2(3.2, 2.4)));
    col += vec3(0.58, 0.66, 0.74) * fillCard * 0.38;

    // Rotating warm copper specular rim light
    vec3 rimDir = normalize(vec3(cos(t) * 0.85, sin(t) * 0.65 + 0.2, 0.55));
    vec3 v = normalize(vViewPos);
    float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6);
    float rimSpec = pow(max(dot(n, normalize(rimDir + v)), 0.0), uSpecSharpness);

    col += vec3(0.96, 0.56, 0.30) * fresnel * (0.45 + 0.55 * max(dot(n, rimDir), 0.0));
    col += vec3(1.0, 0.86, 0.72) * rimSpec * 0.95;

    return col;
  }

  void main() {
    vec3 n = normalize(vViewNormal);
    vec3 col = evalStudioMatcap(n, uTime);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.42, KNOT_TUBE, 220, 44, 2, 3),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
knot.position.set(1.1, 0.05, 0);
scene.add(knot);

function renderFrame(seconds) {
  uniforms.uTime.value = seconds * RIM_ORBIT_SPEED;
  knot.rotation.y = seconds * SPIN_SPEED;
  knot.rotation.x = Math.sin(seconds * 0.42) * 0.35 + 0.22;
  knot.rotation.z = Math.cos(seconds * 0.3) * 0.14;
  renderer.render(scene, camera);
}

renderFrame(0.9);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 0.9);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
