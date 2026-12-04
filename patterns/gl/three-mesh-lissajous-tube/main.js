/**
 * Lissajous knot extruded as a glossy tube with a traveling light.
 *
 * The curve is the 3D Lissajous figure x = sin(3t + φ), y = sin(2t), z = sin(5t + ψ),
 * sampled into a closed Catmull-Rom curve and extruded with TubeGeometry. The scene is
 * deliberately dark: a small emissive bulb with a point light rides the curve, and the
 * metal of the tube catches a moving pool of light while a cool static fill keeps the
 * far side legible.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const FREQ = [3, 2, 5]; // Lissajous frequencies per axis
const PHASE = [Math.PI / 2, 0, Math.PI / 3]; // phase per axis
const AMP = [3.2, 2.3, 2.5]; // amplitude per axis
const CURVE_SAMPLES = 260;
const TUBE_SEGMENTS = 420;
const TUBE_RADIUS = 0.26;
const TUBE_RADIAL = 14;
const BULB_SPEED = 0.09; // laps per second along the curve
const BULB_INTENSITY = 260; // physical point-light intensity
const FILL_INTENSITY = 28;
const SPIN = 0.12; // group yaw, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const bulbReadout = document.querySelector('[data-bulb]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0a09');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.6, 9.8);
camera.lookAt(0, 0, 0);

scene.add(new THREE.AmbientLight(0xfff1e0, 0.06));
const coolFill = new THREE.PointLight(0x5a78ff, FILL_INTENSITY, 40, 2);
coolFill.position.set(-7, 5, -6);
scene.add(coolFill);

// Sample the Lissajous figure and close it into a smooth curve.
const points = [];
for (let i = 0; i < CURVE_SAMPLES; i++) {
  const t = (i / CURVE_SAMPLES) * Math.PI * 2;
  points.push(
    new THREE.Vector3(
      Math.sin(FREQ[0] * t + PHASE[0]) * AMP[0],
      Math.sin(FREQ[1] * t + PHASE[1]) * AMP[1],
      Math.sin(FREQ[2] * t + PHASE[2]) * AMP[2]
    )
  );
}
const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal', 0.5);
const knot = new THREE.Mesh(
  new THREE.TubeGeometry(curve, TUBE_SEGMENTS, TUBE_RADIUS, TUBE_RADIAL, true),
  new THREE.MeshStandardMaterial({
    color: 0xd6dae2,
    metalness: 1,
    roughness: 0.3,
    envMapIntensity: 0.1,
  })
);
const group = new THREE.Group();
group.add(knot);
scene.add(group);

// The traveling bulb: a visible emissive sphere carrying a point light just outside
// the tube, so the metal lights up as the bulb passes.
const lamp = new THREE.PointLight(0xffb46a, BULB_INTENSITY, 26, 2);
const bulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.13, 16, 16),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.7) })
);
group.add(lamp, bulb);

const bulbPos = new THREE.Vector3();
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shaders with one synchronous frame before the first capture.
curve.getPointAt(0, bulbPos);
bulb.position.copy(bulbPos);
lamp.position.copy(bulbPos).multiplyScalar(1.16);
renderer.render(scene, camera);

let lastDeg = -1;
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  group.rotation.y = time * SPIN;
  const u = (time * BULB_SPEED) % 1;
  curve.getPointAt(u, bulbPos);
  bulb.position.copy(bulbPos);
  lamp.position.copy(bulbPos).multiplyScalar(1.16);
  const deg = Math.floor(u * 360);
  if (deg !== lastDeg) {
    lastDeg = deg;
    bulbReadout.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  renderer.render(scene, camera);
});
