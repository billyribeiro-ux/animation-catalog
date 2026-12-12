/**
 * Gyro precession gimbal swing. A brass gyroscope holds the right half of the frame
 * steady while the page swaps around it: on click the nested gimbals swing wide and
 * precess around the humming rotor, the old page sinks away beneath them and the new
 * page fades in, its copy arriving in the left column only after the rings have
 * settled dead level.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_PRECESS = 0.25;   // rad/s the outer gimbal precesses at rest
const IDLE_ROTOR = 6;        // rad/s the rotor spins at rest
const SWING_OUTER = 0.95;    // outer gimbal tilt at full swing (rad)
const SWING_MID = -0.75;     // middle gimbal tilt at full swing
const SWING_INNER = 0.55;    // inner gimbal tilt at full swing
const SWING_PRECESS = 2.4;   // precession rate while swinging (rad/s)
const SWING_ROTOR = 26;      // rotor speed while swinging
const SWING_AT = 0.25;       // seconds after the click the swing starts
const SWING_S = 0.75;        // seconds to reach full swing
const SETTLE_AT = 1.4;       // seconds after the click the rings settle
const SETTLE_S = 0.45;       // seconds to settle dead level
const COPY_AT = 1.72;        // the new page's copy arrives once the rings are level
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// Opaque warm-dark scene colour: the canvas is the page's backdrop, so the copy and
// the brass always sit on the same deep tone no matter how the GL buffer composites.
scene.background = new THREE.Color('#171310');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 6.4);

const brass = new THREE.MeshStandardMaterial({ color: 0xc99946, metalness: 1, roughness: 0.3 });
const brassDark = new THREE.MeshStandardMaterial({ color: 0x8a6428, metalness: 1, roughness: 0.42 });
const steel = new THREE.MeshStandardMaterial({ color: 0xd9d9df, metalness: 1, roughness: 0.16 });

// Nested gimbals: outer precesses about Y, middle tumbles about Z, inner about X, and
// the rotor spins inside the innermost ring about its own axis. Sized so the swinging
// rings never reach the copy columns on either side.
const gyro = new THREE.Group();
const outerPivot = new THREE.Group();
const outerTilt = new THREE.Group();
const outerMesh = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 24, 96), brass);
outerMesh.rotation.x = Math.PI / 2;
outerTilt.add(outerMesh);
outerPivot.add(outerTilt);
gyro.add(outerPivot);

const midPivot = new THREE.Group();
const midMesh = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.105, 24, 88), brass);
midMesh.rotation.y = Math.PI / 2;
midPivot.add(midMesh);
outerTilt.add(midPivot);

const innerPivot = new THREE.Group();
const innerMesh = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 20, 80), brassDark);
innerPivot.add(innerMesh);
midPivot.add(innerPivot);

const rotorSpin = new THREE.Group();
const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 48), steel);
disc.rotation.x = Math.PI / 2;
rotorSpin.add(disc);
const hub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 24), brass);
rotorSpin.add(hub);
const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 16), steel);
axle.rotation.x = Math.PI / 2;
rotorSpin.add(axle);
innerPivot.add(rotorSpin);
scene.add(gyro);

// The gyro lives on the right half of the frame, clear of the copy column on the left.
function placeGyro() {
  const visW = 2 * 6.4 * Math.tan((camera.fov / 2) * Math.PI / 180) * camera.aspect;
  gyro.position.x = visW * 0.18;
  gyro.position.y = 0.25;
}
placeGyro();

scene.add(new THREE.DirectionalLight(0xfff1dd, 2.0).translateX(6).translateY(10).translateZ(8));
const rim = new THREE.PointLight(0xffb066, 26, 30, 2);
rim.position.set(-6, 2, 6);
scene.add(rim);

// Angles accumulate so the rotor and precession never snap.
const proxy = { outer: 0, mid: 0, inner: 0, precess: IDLE_PRECESS, rotor: IDLE_ROTOR };
let yaw = 0;
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  yaw += proxy.precess * dt;
  outerPivot.rotation.y = yaw;
  outerTilt.rotation.z = proxy.outer + Math.sin(time * 0.7) * 0.02;
  midPivot.rotation.z = proxy.mid + Math.sin(time * 0.9 + 1.2) * 0.02;
  innerPivot.rotation.x = proxy.inner + Math.sin(time * 1.1 + 0.5) * 0.02;
  rotorSpin.rotation.z -= proxy.rotor * dt;
  renderer.render(scene, camera);
});

const pass = gsap.timeline({ paused: true });

// The gimbals take the shock: swing wide and precess hard.
pass.to(proxy, {
  outer: SWING_OUTER,
  mid: SWING_MID,
  inner: SWING_INNER,
  precess: SWING_PRECESS,
  rotor: SWING_ROTOR,
  duration: SWING_S,
  ease: 'power2.out',
}, SWING_AT);

// Under the swinging rings the page swaps.
pass.to('.view-a', { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, 0.5);
pass.to('.view-b', { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, 0.6);
pass.to('[data-glow]', { autoAlpha: 1, duration: 0.5, ease: 'power1.out' }, 0.4);

// The rings settle dead level, then the new page's copy arrives inside them.
pass.to(proxy, {
  outer: 0,
  mid: 0,
  inner: 0,
  precess: IDLE_PRECESS,
  rotor: 9,
  duration: SETTLE_S,
  ease: 'power3.inOut',
}, SETTLE_AT);
pass.to('[data-glow]', { autoAlpha: 0, duration: 0.35 }, 1.45);
pass.fromTo('.view-b .rise',
  { autoAlpha: 0, y: 18 },
  { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.05, ease: 'power3.out' }, COPY_AT);
pass.fromTo('.view-b .art',
  { autoAlpha: 0, y: 24 },
  { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power3.out' }, 0.85);

document.querySelector('.btn-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  placeGyro();
});
