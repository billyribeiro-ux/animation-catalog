/**
 * Mobius ribbon with a luminous pulse traveling along its single edge.
 *
 * The band is a ParametricGeometry mobius surface; its boundary — one closed curve that
 * runs around the center hole twice — is sampled into a closed Catmull-Rom curve and
 * extruded as a thin tube. A small shader on the tube paints a gaussian window of light
 * at a position that loops through the tube's own u coordinate, so the pulse rides the
 * full edge and wraps seamlessly.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 2.5; // radius of the band's center circle
const HALF_WIDTH = 0.85; // half width of the band
const SURF_U = 260; // segments along the band
const SURF_V = 20; // segments across the band
const EDGE_SEGMENTS = 420; // samples of the boundary curve
const TUBE_SEGMENTS = 520;
const TUBE_RADIUS = 0.05;
const PULSE_SPEED = 0.13; // laps per second along the edge
const PULSE_WIDTH = 0.045; // gaussian width of the bright head
const TAIL_WIDTH = 0.17; // width of the softer glow behind the head
const SPIN = 0.15; // group yaw, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const dot = document.querySelector('[data-dot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050e10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 3.4, 9.4);
camera.lookAt(0, -0.2, 0);

scene.add(new THREE.AmbientLight(0x9fd8d0, 0.3));
scene.add(new THREE.DirectionalLight(0xd8fff5, 1.1).translateX(5).translateY(8).translateZ(6));

// Weld the normals of duplicated vertices (the parametric seam and the twist) so the
// band shades as one continuous surface.
function weldNormals(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const buckets = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const acc = buckets.get(key) || new THREE.Vector3();
    acc.x += nor.getX(i);
    acc.y += nor.getY(i);
    acc.z += nor.getZ(i);
    buckets.set(key, acc);
  }
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}|${pos.getY(i).toFixed(4)}|${pos.getZ(i).toFixed(4)}`;
    const acc = buckets.get(key).normalize();
    nor.setXYZ(i, acc.x, acc.y, acc.z);
  }
  nor.needsUpdate = true;
}

// Mobius band: mostly flat in the xz plane, twisting through y as u goes around once.
function mobiusPoint(u, v, target) {
  const angle = u * Math.PI * 2;
  const w = (v - 0.5) * 2 * HALF_WIDTH;
  const half = Math.cos(angle / 2);
  const lift = Math.sin(angle / 2);
  const r = RADIUS + w * half;
  target.set(r * Math.cos(angle), w * lift, r * Math.sin(angle));
}

const group = new THREE.Group();
const surfaceGeo = new ParametricGeometry(mobiusPoint, SURF_U, SURF_V);
weldNormals(surfaceGeo);
const surface = new THREE.Mesh(
  surfaceGeo,
  new THREE.MeshStandardMaterial({
    color: 0x16333a,
    metalness: 0.85,
    roughness: 0.38,
    side: THREE.DoubleSide,
    envMapIntensity: 0.9,
  })
);
group.add(surface);

// The boundary is a single closed curve: the v = +width edge followed for u in [0, 4π].
const edgePoints = [];
for (let i = 0; i < EDGE_SEGMENTS; i++) {
  const s = (i / EDGE_SEGMENTS) * Math.PI * 4;
  const half = Math.cos(s / 2);
  const lift = Math.sin(s / 2);
  const r = RADIUS + HALF_WIDTH * half;
  edgePoints.push(new THREE.Vector3(r * Math.cos(s), HALF_WIDTH * lift, r * Math.sin(s)));
}
const edgeCurve = new THREE.CatmullRomCurve3(edgePoints, true, 'catmullrom', 0.5);
const tubeGeo = new THREE.TubeGeometry(edgeCurve, TUBE_SEGMENTS, TUBE_RADIUS, 10, true);
const tubeMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uBase: { value: new THREE.Color(0x35606a) },
    uGlow: { value: new THREE.Color(0xa8fff2) },
    uSpeed: { value: PULSE_SPEED },
    uHead: { value: PULSE_WIDTH },
    uTail: { value: TAIL_WIDTH },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uBase;
    uniform vec3 uGlow;
    uniform float uSpeed;
    uniform float uHead;
    uniform float uTail;
    varying vec2 vUv;
    void main() {
      float headPos = fract(uTime * uSpeed);
      float d = abs(fract(vUv.x - headPos + 0.5) - 0.5);
      float head = exp(-(d * d) / (uHead * uHead));
      float dTail = abs(fract(vUv.x - headPos + 0.02 + 0.5) - 0.5);
      float tail = exp(-(dTail * dTail) / (uTail * uTail));
      vec3 col = uBase + uGlow * (head * 2.6 + tail * 0.5);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
group.add(new THREE.Mesh(tubeGeo, tubeMat));
scene.add(group);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shaders with one synchronous frame before the first capture.
renderer.render(scene, camera);

let lastDeg = -1;
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  tubeMat.uniforms.uTime.value = time;
  group.rotation.y = time * SPIN;
  group.rotation.x = Math.sin(time * 0.21) * 0.16 - 0.06;
  const deg = Math.floor(((time * PULSE_SPEED) % 1) * 360);
  if (deg !== lastDeg) {
    lastDeg = deg;
    readout.textContent = `${String(deg).padStart(3, '0')}° / 360°`;
    dot.style.left = `${(deg / 360) * 100}%`;
  }
  renderer.render(scene, camera);
});
