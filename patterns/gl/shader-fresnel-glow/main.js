/**
 * Fresnel rim glow. A dark orb spends no light on faces turned toward the eye: brightness is
 * pow(1 - dot(normal, viewDir), power), so only the silhouette rim wakes. Hovering charges
 * the rim and the halo behind it; the pointer's x position shifts the rim between magenta
 * and cyan. Shimmer bands and drifting dust keep the idle state alive.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RIM_POWER = 3.0; // higher = thinner, sharper rim
const CHARGE_RISE = 1.8; // charge gained per second while hovered
const CHARGE_DECAY = 0.9; // charge lost per second after the pointer leaves
const SHIMMER_SPEED = 2.4; // rad/s of the shimmer bands crawling along the rim
const HUE_SHIFT_RANGE = 0.35; // how far pointer-x pulls the rim between magenta and cyan
const ORB_RADIUS = 1.32;
const IDLE_PULSE = 0.16; // ambient pulse floor so the rim never dies completely
const DUST_COUNT = 320;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const chargeEl = document.querySelector('[data-charge]');
const chargeBar = document.querySelector('[data-charge-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0913');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 5.2);

// The orb.
const orbUniforms = {
  uTime: { value: 0 },
  uCharge: { value: IDLE_PULSE },
  uHueShift: { value: 0 },
  uRimPower: { value: RIM_POWER },
  uShimmerSpeed: { value: SHIMMER_SPEED },
  uBody: { value: new THREE.Color('#221430') },
  uRimA: { value: new THREE.Color('#59d7ff') },
  uRimB: { value: new THREE.Color('#e26bff') },
};
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(ORB_RADIUS, 96, 64),
  new THREE.ShaderMaterial({
    uniforms: orbUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vObj = normalize(position);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCharge;
      uniform float uHueShift;
      uniform float uRimPower;
      uniform float uShimmerSpeed;
      uniform vec3 uBody;
      uniform vec3 uRimA;
      uniform vec3 uRimB;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vView);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = 1.0 - ndv;
        float rim = pow(fres, uRimPower);
        float shimmer = 0.5 + 0.5 * sin(vObj.y * 9.0 + uTime * uShimmerSpeed + fres * 7.0);
        vec3 rimCol = mix(uRimB, uRimA, clamp(fres * 1.5 - 0.2 + uHueShift, 0.0, 1.0));
        vec3 col = uBody * (0.2 + pow(ndv, 2.2) * 1.1);
        col += vec3(0.16, 0.13, 0.2) * pow(max(dot(N, normalize(vec3(0.4, 0.85, 0.35))), 0.0), 1.6);
        col += rimCol * rim * (0.55 + uCharge * 2.1);
        col += rimCol * shimmer * rim * 0.3 * (0.4 + uCharge * 0.8);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(orb);

// Halo billboard behind the orb, scaled by charge.
const haloUniforms = {
  uTime: { value: 0 },
  uCharge: { value: IDLE_PULSE },
  uColA: { value: new THREE.Color('#59d7ff') },
  uColB: { value: new THREE.Color('#e26bff') },
};
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(7.5, 7.5),
  new THREE.ShaderMaterial({
    uniforms: haloUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCharge;
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float fall = exp(-r * r * 3.4);
        float breathing = 0.92 + 0.08 * sin(uTime * 1.3);
        vec3 col = mix(uColA, uColB, clamp(r * 1.5, 0.0, 1.0));
        float a = fall * (0.14 + uCharge * 0.55) * breathing;
        gl_FragColor = vec4(col * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
halo.position.z = -1.5;
scene.add(halo);

// Drifting dust.
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustSpeeds = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 7;
  dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
  dustPositions[i * 3 + 2] = -2 + Math.random() * 3.4;
  dustSpeeds[i] = 0.1 + Math.random() * 0.22;
}
const dustGeometry = new THREE.BufferGeometry();
const dustAttribute = new THREE.BufferAttribute(dustPositions, 3);
dustGeometry.setAttribute('position', dustAttribute);
const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
  color: '#4b3f66',
  size: 0.02,
  transparent: true,
  opacity: 0.65,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
scene.add(dust);

// --- Pointer state -----------------------------------------------------------------------------
let charge = 0;
let charging = false;
let hueTarget = 0;
let hue = 0;
const pointer = new THREE.Vector2(0, 0); // -0.5..0.5
const eased = new THREE.Vector2(0, 0);

window.addEventListener('pointermove', (event) => {
  charging = true;
  const x = event.clientX / window.innerWidth;
  const y = event.clientY / window.innerHeight;
  pointer.set(x - 0.5, y - 0.5);
  hueTarget = (x - 0.5) * 2 * HUE_SHIFT_RANGE;
});
document.documentElement.addEventListener('mouseleave', () => {
  charging = false;
});

// --- Frame loop --------------------------------------------------------------------------------
let lastMs = performance.now();

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  charge = THREE.MathUtils.clamp(charge + (charging ? CHARGE_RISE : -CHARGE_DECAY) * dt, 0, 1);
  const shown = Math.max(charge, IDLE_PULSE * (1 + 0.4 * Math.sin(t * 0.9)));
  hue += (hueTarget - hue) * (1 - Math.exp(-dt * 3));

  eased.lerp(pointer, 1 - Math.exp(-dt * 4));
  camera.position.x = eased.x * 0.6;
  camera.position.y = -eased.y * 0.4;
  camera.lookAt(0, 0, 0);

  orb.rotation.y = t * 0.12;
  orbUniforms.uTime.value = t;
  orbUniforms.uCharge.value = shown;
  orbUniforms.uHueShift.value = hue;
  haloUniforms.uTime.value = t;
  haloUniforms.uCharge.value = shown;

  for (let i = 0; i < DUST_COUNT; i++) {
    let y = dustPositions[i * 3 + 1] + dustSpeeds[i] * dt;
    if (y > 2.4) y -= 4.8;
    dustPositions[i * 3 + 1] = y;
  }
  dustAttribute.needsUpdate = true;

  chargeEl.textContent = String(Math.round(shown * 100)).padStart(3, '0');
  chargeBar.style.transform = `scaleX(${shown.toFixed(3)})`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
