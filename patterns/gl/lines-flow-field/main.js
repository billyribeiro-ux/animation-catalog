/**
 * 3D lines following a flow field. Twelve hundred streamlines are integrated once on
 * the CPU through an ABC (Arnold-Beltrami-Childress) flow — a divergence-free field of
 * smooth loops — and drawn as one LineSegments cloud. In the vertex shader a brightness
 * pulse travels along every line, and the pointer position (unprojected onto the
 * field's plane) pushes nearby lines aside, so the field visibly parts around the
 * cursor and closes again as it leaves.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LINES = 1200;         // streamline count
const STEPS = 26;           // points per line; segments = STEPS - 1
const STEP = 0.26;          // arc length per integration step
const FREQ = 0.42;          // field frequency scale
const ABC = [1.15, 0.9, 0.75]; // A, B, C strengths of the flow
const PULLBACK = 0.05;      // gentle inward bend so lines stay in the volume
const PUSH_RADIUS = 2.6;    // how far the pointer's influence reaches
const PUSH = 2.2;           // how far lines are shoved aside at the pointer
const ORBIT_R = 12.5;       // camera orbit radius
const ORBIT_S = 0.06;       // camera orbit speed, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const coordsEl = document.querySelector('[data-coords]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#070b12', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);

// --- Integrate the streamlines -------------------------------------------------------------------
let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function velocity(x, y, z) {
  const [A, B, C] = ABC;
  return [
    A * Math.sin(FREQ * z) + C * Math.cos(FREQ * y) - PULLBACK * x,
    B * Math.sin(FREQ * x) + A * Math.cos(FREQ * z) - PULLBACK * y,
    C * Math.sin(FREQ * y) + B * Math.cos(FREQ * x) - PULLBACK * z,
  ];
}

const SEGMENTS = LINES * (STEPS - 1);
const positions = new Float32Array(SEGMENTS * 2 * 3);
const lineT = new Float32Array(SEGMENTS * 2);
const lineSeed = new Float32Array(SEGMENTS * 2);
let p = 0;
for (let l = 0; l < LINES; l++) {
  const lineSeedValue = l / LINES;
  let x = (rnd() - 0.5) * 9.4;
  let y = (rnd() - 0.5) * 6.6;
  let z = (rnd() - 0.5) * 9.4;
  for (let s = 0; s < STEPS - 1; s++) {
    const [vx, vy, vz] = velocity(x, y, z);
    const m1 = Math.hypot(vx, vy, vz) || 1e-5;
    const [wx, wy, wz] = velocity(x + (vx / m1) * STEP * 0.5, y + (vy / m1) * STEP * 0.5, z + (vz / m1) * STEP * 0.5);
    const m2 = Math.hypot(wx, wy, wz) || 1e-5;
    const nx = x + (wx / m2) * STEP;
    const ny = y + (wy / m2) * STEP;
    const nz = z + (wz / m2) * STEP;

    positions[p * 3] = x;
    positions[p * 3 + 1] = y;
    positions[p * 3 + 2] = z;
    positions[p * 3 + 3] = nx;
    positions[p * 3 + 4] = ny;
    positions[p * 3 + 5] = nz;
    lineT[p * 2] = s / (STEPS - 1);
    lineT[p * 2 + 1] = (s + 1) / (STEPS - 1);
    lineSeed[p * 2] = lineSeedValue;
    lineSeed[p * 2 + 1] = lineSeedValue;
    p++;

    x = nx;
    y = ny;
    z = nz;
  }
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geo.setAttribute('aT', new THREE.BufferAttribute(lineT, 1));
geo.setAttribute('aSeed', new THREE.BufferAttribute(lineSeed, 1));

const uniforms = {
  uTime: { value: 0 },
  uPointer: { value: new THREE.Vector3(30, 30, 0) },
  uDim: { value: new THREE.Color(0.13, 0.3, 0.4) },
  uHot: { value: new THREE.Color(0.42, 0.95, 1.0) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    attribute float aT;
    attribute float aSeed;
    uniform float uTime;
    uniform vec3 uPointer;
    varying float vT;
    varying float vSeed;
    varying float vPush;
    void main() {
      vec3 pos = position;
      vec3 d = pos - uPointer;
      float dist = length(d);
      float push = smoothstep(PUSH_RADIUS, 0.0, dist);
      pos += (d / max(dist, 0.001)) * (push * PUSH);
      pos += 0.1 * vec3(
        sin(uTime * 0.5 + pos.y * 1.3),
        cos(uTime * 0.4 + pos.x * 1.1),
        sin(uTime * 0.3 + pos.z)
      ) * sin(aT * 6.2832);
      vPush = push;
      vT = aT;
      vSeed = aSeed;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uDim;
    uniform vec3 uHot;
    varying float vT;
    varying float vSeed;
    varying float vPush;
    void main() {
      float pulse = 0.5 + 0.5 * sin((vT * 2.2 - uTime * 0.55 + vSeed * 3.1) * 6.2832);
      vec3 col = mix(uDim, uHot, clamp(pulse * 0.8 + vPush, 0.0, 1.0));
      float a = 0.10 + 0.45 * pulse + vPush * 0.35;
      gl_FragColor = vec4(col, a);
    }
  `,
  defines: {
    PUSH_RADIUS: PUSH_RADIUS.toFixed(1),
    PUSH: PUSH.toFixed(1),
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const lines = new THREE.LineSegments(geo, material);
lines.frustumCulled = false;
scene.add(lines);

// --- Pointer -------------------------------------------------------------------------------------
const ndc = new THREE.Vector3();
const dir = new THREE.Vector3();
const pointerTarget = new THREE.Vector3(30, 30, 0);

function onMove(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, 0.5);
  ndc.unproject(camera);
  dir.copy(ndc).sub(camera.position).normalize();
  const planeT = -camera.position.z / dir.z;
  pointerTarget.copy(camera.position).addScaledVector(dir, planeT);
  coordsEl.textContent = `x ${String(e.clientX).padStart(4, '0')} · y ${String(e.clientY).padStart(4, '0')}`;
}
window.addEventListener('pointermove', onMove);
window.addEventListener('mousemove', onMove);

// --- Loop ----------------------------------------------------------------------------------------
function frame(ms) {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.lerp(pointerTarget, 0.12);
  const az = Math.sin(t * ORBIT_S) * 0.42;
  camera.position.set(Math.sin(az) * ORBIT_R, 2.0, Math.cos(az) * ORBIT_R);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
