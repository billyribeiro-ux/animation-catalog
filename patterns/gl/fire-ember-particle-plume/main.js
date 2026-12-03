/**
 * Fire ember particle plume.
 *
 * The CPU never touches a particle: every ember's position, size, colour and fade is a
 * pure function of the clock and a per-particle seed evaluated in the vertex shader, so
 * the simulation costs nothing per frame and the plume loops without state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 18000; // embers
const LIFE = 4.2; // seconds an ember is alive
const RISE_HEIGHT = 3.7; // world units the plume reaches
const TURBULENCE = 1.0; // scales the sideways churn
const FIRE_X = 1.5; // where the brazier sits in frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tempOut = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0908');
scene.fog = new THREE.FogExp2('#0e0908', 0.055);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.6, 7.4);

// Soft radial sprite drawn once on a canvas, used for the coal bed and its ground glow.
function glowTexture(inner, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.45, outer);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 40),
  new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.95, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const bronze = new THREE.MeshStandardMaterial({ color: '#4a382c', metalness: 0.75, roughness: 0.45 });
const brazier = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 14, 44), bronze);
brazier.rotation.x = Math.PI / 2;
brazier.position.set(FIRE_X, 0.9, 0);
scene.add(brazier);
for (let i = 0; i < 3; i++) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 8), bronze);
  const angle = (i / 3) * Math.PI * 2;
  leg.position.set(FIRE_X + Math.cos(angle) * 0.95, 0.45, Math.sin(angle) * 0.95);
  leg.rotation.z = Math.cos(angle) * 0.28;
  leg.rotation.x = -Math.sin(angle) * 0.28;
  scene.add(leg);
}

const coals = new THREE.Mesh(
  new THREE.CircleGeometry(1.0, 32),
  new THREE.MeshBasicMaterial({
    map: glowTexture('rgba(255,214,140,0.95)', 'rgba(255,110,32,0.55)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
coals.rotation.x = -Math.PI / 2;
coals.position.set(FIRE_X, 0.92, 0);
scene.add(coals);

const groundGlow = new THREE.Mesh(
  new THREE.CircleGeometry(4.5, 32),
  new THREE.MeshBasicMaterial({
    map: glowTexture('rgba(255,140,60,0.5)', 'rgba(180,60,20,0.22)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
groundGlow.rotation.x = -Math.PI / 2;
groundGlow.position.set(FIRE_X, 0.02, 0);
scene.add(groundGlow);

// --- The plume: one Points cloud, fully shader-driven --------------------------------------
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
const seeds = new Float32Array(COUNT * 4);
let seedState = 20260114;
const random = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
for (let i = 0; i < COUNT * 4; i++) seeds[i] = random();
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

const plumeMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSize: { value: 165 * (window.innerHeight / 720) },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uSize;
    attribute vec4 aSeed;
    varying vec3 vCol;
    varying float vFade;

    void main() {
      float t = mod(uTime + aSeed.x * ${LIFE.toFixed(2)}, ${LIFE.toFixed(2)});
      float lt = t / ${LIFE.toFixed(2)};
      float ang = aSeed.y * 6.2831853 + t * 0.55;
      float rad = mix(0.95, 0.26, lt) * sqrt(aSeed.z);
      vec3 p = vec3(
        cos(ang) * rad + ${(FIRE_X).toFixed(2)},
        0.95 + lt * ${RISE_HEIGHT.toFixed(2)} * (0.7 + 0.3 * aSeed.w),
        sin(ang) * rad
      );
      float turb = lt * lt * ${TURBULENCE.toFixed(2)};
      p.x += (sin(t * 2.3 + aSeed.w * 43.0) * 0.28 + sin(t * 0.9 + aSeed.x * 21.0) * 0.5) * turb;
      p.z += (cos(t * 1.9 + aSeed.y * 37.0) * 0.28 + cos(t * 0.7 + aSeed.z * 17.0) * 0.5) * turb;
      p.y += sin(t * 1.4 + aSeed.z * 29.0) * 0.16 * lt;
      float sw = sin(t * 0.8 + aSeed.x * 6.2831853) * 0.45 * turb;
      p.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * p.xz;

      vFade = smoothstep(0.0, 0.06, lt) * (1.0 - smoothstep(0.55, 1.0, lt));
      vFade *= 0.72 + 0.28 * sin(uTime * (5.0 + 8.0 * aSeed.y) + aSeed.z * 40.0);
      vec3 hot = vec3(1.0, 0.79, 0.32);
      vec3 mid = vec3(1.0, 0.42, 0.12);
      vec3 cold = vec3(0.62, 0.11, 0.08);
      vCol = lt < 0.45 ? mix(hot, mid, lt / 0.45) : mix(mid, cold, (lt - 0.45) / 0.55);

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float size = mix(0.7, 1.9, aSeed.w) * (1.0 - 0.55 * lt);
      gl_PointSize = min(34.0, size * uSize / max(0.1, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    varying float vFade;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.04, d);
      a *= a;
      gl_FragColor = vec4(vCol * (0.75 + 0.4 * smoothstep(0.28, 0.0, d)), a * vFade * 0.6);
    }
  `,
});

const plume = new THREE.Points(geometry, plumeMaterial);
plume.frustumCulled = false;
scene.add(plume);

const fireLight = new THREE.PointLight('#ff7a3d', 30, 11, 2);
fireLight.position.set(FIRE_X, 1.5, 0);
scene.add(fireLight);
scene.add(new THREE.HemisphereLight('#3a2c26', '#120c0a', 0.6));

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  plumeMaterial.uniforms.uSize.value = 165 * (window.innerHeight / 720);
}
window.addEventListener('resize', layout);

camera.lookAt(FIRE_X * 0.75, 1.7, 0);

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  plumeMaterial.uniforms.uTime.value = seconds;
  const flicker = Math.sin(seconds * 11) * 0.5 + Math.sin(seconds * 23 + 1.3) * 0.35 + Math.sin(seconds * 4.1) * 0.15;
  fireLight.intensity = 30 + flicker * 9;
  coals.material.opacity = 0.75 + flicker * 0.22;
  groundGlow.material.opacity = 0.8 + flicker * 0.2;
  tempOut.textContent = Math.round(660 + flicker * 42) + '°c';
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture already shows the lit scene.
plumeMaterial.uniforms.uTime.value = 1.1;
renderer.render(scene, camera);
