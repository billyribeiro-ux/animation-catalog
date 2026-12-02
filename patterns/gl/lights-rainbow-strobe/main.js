/**
 * Rainbow strobing lights. Four point lights wash a white still life; each lamp cycles its
 * hue at its own rate while a shared strobe pulse gates their intensity on the beat. Hue
 * cycles and beats are whole numbers per loop, so the whole rig repeats exactly every 7.5 s.
 * Colour never touches a material — the wash comes entirely from the lights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.5; // seconds per loop; 16 beats at 128 BPM
const BEATS = 16; // beats per loop
const HUES_PER_LOOP = [5, 7, 8, 11]; // hue cycles per lamp per loop
const OFFSETS = [0, 0.25, 0.5, 0.75]; // starting hue of each lamp
const LAMP_POWER = [52, 46, 50, 44]; // candela at full strobe
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);

const stage = document.querySelector('[data-stage]');
const swatches = [...document.querySelectorAll('[data-swatch]')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eceae5');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.4, 8.8);
camera.lookAt(0, 1.0, 0);

// White cyclorama: floor and back wall, both ready to take any colour thrown at them.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#dfddd6', roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ color: '#eceae5', roughness: 0.95 }));
wall.position.set(0, 7, -12);
scene.add(wall);

const white = new THREE.MeshStandardMaterial({ color: '#f5f3ee', roughness: 0.8 });
const stillLife = [
  new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 32), white),
  new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), white),
  new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.2, 40), white),
];
stillLife[0].position.set(0, 1.05, 0);
stillLife[1].position.set(-2.3, 0.65, -0.8);
stillLife[1].rotation.y = 0.4;
stillLife[2].position.set(2.2, 1.1, -0.6);
stillLife.forEach((mesh) => scene.add(mesh));

// Soft contact shadows to seat the props.
const blobTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(70, 66, 58, 0.34)');
  gradient.addColorStop(1, 'rgba(70, 66, 58, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();
const seat = (x, z, size) => {
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.set(x, 0.012, z);
  scene.add(blob);
};
seat(0, 0, 3.4);
seat(-2.3, -0.8, 2.6);
seat(2.2, -0.6, 2.6);

// Lamps: stand, glowing bulb, and the point light that does the work.
const standMat = new THREE.MeshStandardMaterial({ color: '#3a3833', roughness: 0.6, metalness: 0.3 });
const LAMP_POSITIONS = [
  [-3.6, 2.3, 2.2],
  [3.6, 2.3, 2.2],
  [-2.8, 2.7, -2.8],
  [2.8, 2.7, -2.8],
];
const lamps = LAMP_POSITIONS.map(([x, y, z], index) => {
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, y, 8), standMat);
  stand.position.set(x, y / 2, z);
  scene.add(stand);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), bulbMat);
  bulb.position.set(x, y, z);
  scene.add(bulb);
  const light = new THREE.PointLight('#ffffff', LAMP_POWER[index], 20, 2);
  light.position.set(x, y, z);
  scene.add(light);
  seat(x, z, 1.2);
  return { bulbMat, light, color: new THREE.Color() };
});

// Neutral base so whites stay white wherever a lamp is between beats.
scene.add(new THREE.HemisphereLight('#ffffff', '#c9c5bc', 0.8));
const key = new THREE.DirectionalLight('#ffffff', 1.3);
key.position.set(4, 7, 5);
scene.add(key);

const clock = { last: performance.now() / 1000 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - clock.last);
  clock.last = now;
  const u = frac(now / LOOP);

  // Sharpened sine: a pulse that snaps on the beat and glides off it.
  const pulse = Math.pow(0.5 + 0.5 * Math.sin(TAU * BEATS * u), 0.7);
  const strobe = 0.55 + 0.45 * pulse;

  lamps.forEach((lamp, index) => {
    const hue = frac(HUES_PER_LOOP[index] * u + OFFSETS[index]);
    lamp.color.setHSL(hue, 0.82, 0.58);
    lamp.light.color.copy(lamp.color);
    lamp.light.intensity = LAMP_POWER[index] * strobe;
    lamp.bulbMat.color.copy(lamp.color).multiplyScalar(0.35 + 0.65 * strobe);
    const hex = `#${lamp.color.getHexString()}`;
    if (swatches[index].style.background !== hex) swatches[index].style.background = hex;
  });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
