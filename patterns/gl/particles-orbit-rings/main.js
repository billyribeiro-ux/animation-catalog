/**
 * Ink beads flowing along orbit rings. Five tilted circles of particles spin rigidly about
 * their own axes at different speeds; per-ring density clumps make the flow legible, an accent
 * cluster at each ring's head reads as a comet, and a twinkle keeps the field alive. The whole
 * armillary precesses slowly. Light-theme plate: ink on paper, normal blending, no glow.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BEADS = 15000; // ink beads, split evenly across the rings
const RING_RADII = [1.55, 2.35, 3.15, 3.95, 4.75];
const RING_SPEEDS = [0.9, 0.68, 0.5, 0.35, 0.22]; // rad/s, inner to outer
const TILTS = [[0.45, 0.15], [1.02, 0.85], [0.22, 1.6], [0.8, 2.4], [1.32, 3.2]]; // [x, z] per ring
const ACCENTS_PER_RING = 90; // bright comet-head beads per ring
const PRECESSION = 0.07; // rad/s of the whole armillary
const TWINKLE_SPEED = 2.1; // rad/s of the per-bead brightness pulse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xece5d8, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xece5d8);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.8, 11.2);

scene.add(new THREE.HemisphereLight(0xfff6e4, 0x9a8f78, 0.95));
scene.add(new THREE.DirectionalLight(0xffffff, 0.5).translateX(4).translateY(7).translateZ(5));

const uTime = { value: 0 };
const uPixel = { value: 1 };
const ACCENT = new THREE.Color('#b5441d');

const root = new THREE.Group();
root.position.x = 2.2; // the armillary sits right of centre; the copy takes the left
scene.add(root);

// Nucleus: a small ink sphere with a soft paper halo.
const nucleus = new THREE.Mesh(
  new THREE.SphereGeometry(0.52, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.55, metalness: 0.15 })
);
root.add(nucleus);

function glowTexture(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 0.55)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.2)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('90, 84, 70'), transparent: true, opacity: 0.5, depthWrite: false }));
halo.scale.setScalar(4.4);
root.add(halo);

let seed = 71;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (random() + random() + random() + random() - 2) * 0.5;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;
  uniform vec3 uInk;
  uniform vec3 uAccent;
  attribute vec4 aData; // twinkle phase, size, accent flag, unused
  varying vec3 vColor;
  varying float vAlpha;
  const float TWINKLE = ${TWINKLE_SPEED.toFixed(2)};
  void main() {
    vColor = mix(uInk, uAccent, aData.z);
    float tw = 0.6 + 0.4 * sin(uTime * TWINKLE + aData.x * 6.2831);
    vAlpha = tw * mix(0.55, 1.0, aData.z);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aData.y * uPixel / -mv.z, 1.0, 9.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float a = smoothstep(1.0, 0.3, length(uv) * 2.0) * vAlpha;
    gl_FragColor = vec4(vColor, a);
  }
`;

// Each ring: a tilt group (fixed), inside it a spin group (animated), holding the beads and a
// hairline guide. Density is clumped twice around the circle so the spin reads as flow.
const spinGroups = [];
RING_RADII.forEach((radius, k) => {
  const total = Math.floor(BEADS / RING_RADII.length) + ACCENTS_PER_RING;
  const positions = new Float32Array(total * 3);
  const data = new Float32Array(total * 4);
  const clump = k * 1.7;
  let n = 0;
  for (let i = 0; i < total - ACCENTS_PER_RING; i++) {
    let theta = random() * Math.PI * 2;
    for (let attempt = 0; attempt < 24; attempt++) {
      theta = random() * Math.PI * 2;
      const s = 0.5 + 0.5 * Math.sin(2 * theta + clump);
      if (random() < 0.3 + 0.7 * s * s) break;
    }
    const r = radius * (1 + gauss() * 0.006);
    positions[n * 3] = Math.cos(theta) * r;
    positions[n * 3 + 1] = Math.sin(theta) * r;
    positions[n * 3 + 2] = gauss() * 0.012;
    data[n * 4] = random();
    data[n * 4 + 1] = 0.034 + random() * 0.03;
    data[n * 4 + 2] = 0;
    n++;
  }
  for (let i = 0; i < ACCENTS_PER_RING; i++) {
    const theta = (random() - 0.5) * 0.36;
    const r = radius * (1 + gauss() * 0.004);
    positions[n * 3] = Math.cos(theta) * r;
    positions[n * 3 + 1] = Math.sin(theta) * r;
    positions[n * 3 + 2] = gauss() * 0.01;
    data[n * 4] = random();
    data[n * 4 + 1] = 0.07 + random() * 0.05;
    data[n * 4 + 2] = 1;
    n++;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  const ink = new THREE.Color().setHSL(0.6, 0.14, 0.16 + k * 0.028);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime, uPixel, uInk: { value: ink }, uAccent: { value: ACCENT } },
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  const guide = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2).getPoints(160)),
    new THREE.LineBasicMaterial({ color: 0x2a3140, transparent: true, opacity: 0.28 })
  );

  const spin = new THREE.Group();
  spin.add(points, guide);
  const tilt = new THREE.Group();
  tilt.rotation.x = TILTS[k][0];
  tilt.rotation.z = TILTS[k][1];
  tilt.add(spin);
  root.add(tilt);
  spinGroups.push(spin);
});

let last = performance.now();
function frame(now) {
  uTime.value = now / 1000;
  const t = uTime.value;
  root.rotation.y = t * PRECESSION;
  root.rotation.x = 0.34 + Math.sin(t * 0.1) * 0.05;
  for (let k = 0; k < spinGroups.length; k++) spinGroups[k].rotation.z = t * RING_SPEEDS[k];
  camera.position.x = Math.sin(t * 0.05) * 0.4;
  camera.position.y = 0.8 + Math.sin(t * 0.08) * 0.15;
  camera.lookAt(2.2, 0.2, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uPixel.value = renderer.domElement.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
