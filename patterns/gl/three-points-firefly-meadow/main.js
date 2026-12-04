/**
 * Firefly meadow. Two GPU point clouds — fireflies and far dust motes — drift along
 * curl-free sine paths computed entirely in the vertex shader, so the CPU only advances
 * one clock. Each sprite is a soft two-lobe radial falloff (a bright core inside a wide
 * halo) drawn additively, which gives the bokeh look. Dark trunks and a moonlit ground
 * give the swarm a place to live.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FIREFLY_COUNT = 760; // firefly sprites in the swarm
const MOTE_COUNT = 1800; // dim background dust motes
const FLICKER_SPEED = 1.4; // rad/s of the per-fly pulse
const DRIFT_SPEED = 0.55; // how fast a fly wanders its sine path
const FLY_SIZE = 1.0; // global sprite size multiplier
// ---------------------------------------------------------------------------------------------

const FIELD = { x: 16, yMin: 0.5, yMax: 5.4, zNear: 6, zFar: -21 };

const stage = document.querySelector('.stage');
const glowBar = document.querySelector('[data-glow]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060d08');
scene.fog = new THREE.FogExp2('#060d08', 0.035);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);
const LOOK = new THREE.Vector3(0, 2.1, -5);

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixel;
  uniform float uProj;
  uniform float uDrift;
  uniform float uFlicker;
  varying float vGlow;
  void main() {
    vec3 p = position;
    float w = uDrift * (0.6 + 0.8 * fract(aSeed * 5.73));
    p.x += sin(uTime * 0.90 * w + aSeed * 12.9) * 0.9 + sin(uTime * 0.41 * w + aSeed * 4.1) * 1.5;
    p.y += sin(uTime * 0.74 * w + aSeed * 27.0) * 0.5 + sin(uTime * 0.33 * w + aSeed * 9.7) * 0.9;
    p.z += cos(uTime * 0.82 * w + aSeed * 17.3) * 0.9 + cos(uTime * 0.47 * w + aSeed * 6.9) * 1.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float pulse = 0.5 + 0.5 * sin(uTime * uFlicker * (0.5 + fract(aSeed * 3.19)) + aSeed * 43.0);
    vGlow = mix(0.16, 1.0, smoothstep(0.22, 0.95, pulse));
    gl_PointSize = aSize * uPixel * uProj / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBoost;
  varying float vGlow;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r2 = dot(d, d) * 4.0;
    float core = exp(-r2 * 7.0);
    float halo = exp(-r2 * 1.9) * 0.55;
    float a = (core + halo) * vGlow * uBoost;
    if (a < 0.02) discard;
    gl_FragColor = vec4(uColor * (0.8 + 0.8 * core), a);
  }
`;

function makeCloud(count, sizeLo, sizeHi, bokehShare, color, boost, flicker, drift) {
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * FIELD.x;
    pos[i * 3 + 1] = FIELD.yMin + rnd() * (FIELD.yMax - FIELD.yMin);
    pos[i * 3 + 2] = FIELD.zFar + rnd() * (FIELD.zNear - FIELD.zFar);
    seeds[i] = rnd() * 100.0;
    sizes[i] = (rnd() < bokehShare ? sizeHi * 1.7 : sizeLo + rnd() * (sizeHi - sizeLo)) * FLY_SIZE;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: renderer.getPixelRatio() },
      uProj: { value: 1 },
      uDrift: { value: drift },
      uFlicker: { value: flicker },
      uColor: { value: new THREE.Color(color) },
      uBoost: { value: boost },
    },
  });
  return new THREE.Points(geo, mat);
}

const flies = makeCloud(FIREFLY_COUNT, 0.1, 0.3, 0.09, '#ffc76b', 1.0, FLICKER_SPEED, DRIFT_SPEED);
const motes = makeCloud(MOTE_COUNT, 0.05, 0.12, 0.02, '#8fae94', 0.32, 0.5, DRIFT_SPEED * 0.4);
scene.add(flies, motes);

// The glade: silhouetted trunks with low crowns and a faintly moonlit ground.
const bark = new THREE.MeshStandardMaterial({ color: '#0b140d', roughness: 1 });
for (let i = 0; i < 10; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 + rnd() * 0.2, 0.42 + rnd() * 0.25, 10 + rnd() * 6, 8),
    bark
  );
  trunk.position.set(side * (4.5 + rnd() * 12), 4.5 + rnd() * 2, -7 - rnd() * 16);
  trunk.rotation.z = (rnd() - 0.5) * 0.12;
  scene.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 + rnd() * 1.4, 1), bark);
  crown.scale.y = 0.65;
  crown.position.set(trunk.position.x + (rnd() - 0.5) * 2.4, trunk.position.y + 5.4, trunk.position.z);
  scene.add(crown);
}
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(70, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#0a1710', roughness: 1 })
);
scene.add(ground);
scene.add(new THREE.AmbientLight('#243c2a', 1.5));
const moon = new THREE.DirectionalLight('#9fb8d8', 0.7);
moon.position.set(-8, 14, 6);
scene.add(moon);

const projectScale = () =>
  (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
const applyProj = () => {
  const proj = projectScale();
  flies.material.uniforms.uProj.value = proj;
  motes.material.uniforms.uProj.value = proj;
};
applyProj();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  flies.material.uniforms.uTime.value = t;
  motes.material.uniforms.uTime.value = t;
  camera.position.set(Math.sin(t * 0.05) * 0.7, 2.4 + Math.sin(t * 0.08) * 0.15, 11);
  camera.lookAt(LOOK);
  glowBar.textContent = (0.55 + 0.25 * Math.sin(t * 0.7)).toFixed(2);
  renderer.render(scene, camera);
});
// One synchronous frame so the first capture never lands on a half-built scene.
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyProj();
  flies.material.uniforms.uPixel.value = renderer.getPixelRatio();
  motes.material.uniforms.uPixel.value = renderer.getPixelRatio();
});
