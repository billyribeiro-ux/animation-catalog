/**
 * Particle fountain. Nineteen thousand droplets leave three jets on ballistic arcs, but no
 * per-frame simulation runs: each drop stores a launch velocity, a flight time (chosen so it
 * lands exactly when its arc reaches the water) and a phase, and the vertex shader solves
 * position = origin + v*t - g*t²/2 from the wall clock. Slow frames stretch nothing.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const DROPS = 19000; // droplets across all jets
const GRAVITY = 11.0; // downward acceleration, world units / s²
const SPREAD = 0.55; // fan-out of the launch cone
const DROP_SIZE = 0.085; // base droplet size, world units
const JETS = [
  { x: -1.75, power: 0.78 },
  { x: 0, power: 1.22 },
  { x: 1.75, power: 0.78 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a121c');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.25;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2, 11.5);

// Basin, water surface and plaza floor.
const stone = new THREE.MeshStandardMaterial({ color: 0x1a2531, roughness: 0.8, metalness: 0.1 });
const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.6, 0.55, 48), stone);
basin.position.y = -0.28;
scene.add(basin);
const rim = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.16, 10, 64), stone);
rim.rotation.x = -Math.PI / 2;
rim.position.y = 0.12;
scene.add(rim);
const water = new THREE.Mesh(
  new THREE.CircleGeometry(3.05, 48),
  new THREE.MeshStandardMaterial({ color: 0x0d2e42, roughness: 0.14, metalness: 0.9 })
);
water.rotation.x = -Math.PI / 2;
water.position.y = 0.05;
scene.add(water);
const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshBasicMaterial({ color: 0x080c12 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.56;
scene.add(floor);

scene.add(new THREE.DirectionalLight(0x8fa6bd, 0.55).translateX(6).translateY(9).translateZ(5));
const glowLight = new THREE.PointLight(0x6fd4ff, 40, 24, 2);
glowLight.position.set(0, 3.6, 1.6);
scene.add(glowLight);

// Droplet buffers: origin in `position`, launch velocity and (phase, flight time, size, jet mix)
// as custom attributes. Flight time is exactly the time the arc needs to come back to y = 0.
const positions = new Float32Array(DROPS * 3);
const velocities = new Float32Array(DROPS * 3);
const data = new Float32Array(DROPS * 4);
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (random() + random() + random() + random() - 2) * 0.5;
for (let i = 0; i < DROPS; i++) {
  const jet = JETS[i % JETS.length];
  const vy = (5.4 + random() * 3.6) * jet.power;
  positions[i * 3] = jet.x;
  positions[i * 3 + 1] = 0.15;
  positions[i * 3 + 2] = 0;
  velocities[i * 3] = gauss() * SPREAD * jet.power + jet.x * 0.42;
  velocities[i * 3 + 1] = vy;
  velocities[i * 3 + 2] = gauss() * SPREAD * jet.power;
  data[i * 4] = random() * 20;
  data[i * 4 + 1] = (2 * vy) / GRAVITY;
  data[i * 4 + 2] = DROP_SIZE * (0.7 + random() * 0.6);
  data[i * 4 + 3] = i % JETS.length / (JETS.length - 1);
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aVel', new THREE.BufferAttribute(velocities, 3));
geometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));

const uTime = { value: 0 };
const uPixel = { value: 1 };
const material = new THREE.ShaderMaterial({
  uniforms: { uTime, uPixel },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec3 aVel;
    attribute vec4 aData; // launch phase, flight time, drop size, jet mix
    varying vec3 vColor;
    varying float vFade;
    const float G = ${GRAVITY.toFixed(1)};
    void main() {
      float t = mod(uTime + aData.x, aData.y);
      vec3 p = position + aVel * t;
      p.y -= 0.5 * G * t * t;
      float n = t / aData.y;
      vFade = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.7, 1.0, n));
      vec3 rising = mix(vec3(0.85, 0.97, 1.0), vec3(0.45, 0.8, 1.0), aData.w);
      vColor = mix(rising * 1.25, vec3(0.08, 0.42, 0.6), n);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(aData.z * uPixel / -mv.z, 1.0, 16.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float a = exp(-dot(uv, uv) * 12.0) * vFade;
      gl_FragColor = vec4(vColor, a);
    }
  `,
});
const spray = new THREE.Points(geometry, material);
spray.frustumCulled = false;
scene.add(spray);

let last = performance.now();
function frame(now) {
  uTime.value = now / 1000;
  const t = uTime.value;
  camera.position.x = Math.sin(t * 0.06) * 0.7;
  camera.position.y = 2 + Math.sin(t * 0.09) * 0.15;
  camera.lookAt(0, 2.7, 0);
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
