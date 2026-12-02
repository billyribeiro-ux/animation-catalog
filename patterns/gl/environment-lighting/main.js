/**
 * Environment lighting. There are no lamps in this scene. A procedural room is rendered once
 * into a PMREM environment map, and every material on the plinth (chrome, brushed titanium,
 * glass, matte ceramic, an emissive ring) is shaded by that map alone. Turning the environment
 * map sweeps the room's softboxes across all five materials at once while nothing else moves.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const ENVIRONMENT_SPEED = 9; // degrees per second the environment map turns around the objects
const ENVIRONMENT_INTENSITY = 1; // how strongly the map lights the materials
const BACKGROUND_INTENSITY = 0.9; // how bright the map is when it is also the backdrop
const BLUR = 0.42; // how soft the map is as a backdrop; 0 shows the room itself
const FOV = 28;
const CAMERA = [0.25, 1.75, 6.3];
const LOOK_AT = [0, 0.55, 0];
const FRAME_SHIFT = 0.17; // share of the viewport the plinth sits right of centre, clear of the text
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const degreesOut = document.querySelector('[data-degrees]');
const marker = document.querySelector('[data-marker]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// Bake the room once. The same map is the light source and, blurred, the backdrop.
const pmrem = new THREE.PMREMGenerator(renderer);
const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
scene.environment = environment;
scene.environmentIntensity = ENVIRONMENT_INTENSITY;
scene.background = environment;
scene.backgroundBlurriness = BLUR;
scene.backgroundIntensity = BACKGROUND_INTENSITY;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA);
camera.lookAt(new THREE.Vector3(...LOOK_AT));

const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.04 });
const brushed = new THREE.MeshPhysicalMaterial({ color: '#cfd3d8', metalness: 1, roughness: 0.4, anisotropy: 1 });
const glass = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  metalness: 0,
  roughness: 0.04,
  transmission: 1,
  thickness: 0.5,
  ior: 1.5,
  attenuationColor: '#d6efe4',
  attenuationDistance: 2.2,
});
const matte = new THREE.MeshStandardMaterial({ color: '#c8613f', metalness: 0, roughness: 0.92 });
const emissive = new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#ffcf8f', emissiveIntensity: 3.4, roughness: 0.6 });
const slab = new THREE.MeshStandardMaterial({ color: '#e6e4df', roughness: 0.86 });

// The bottle is a lathe: a smooth profile swept a full turn.
const profile = new THREE.CatmullRomCurve3(
  [
    [0.001, 0],
    [0.3, 0],
    [0.36, 0.06],
    [0.37, 0.5],
    [0.3, 0.8],
    [0.14, 1.0],
    [0.12, 1.2],
    [0.13, 1.24],
    [0.001, 1.24],
  ].map(([radius, height]) => new THREE.Vector3(radius, height, 0)),
  false,
  'centripetal',
);
const bottle = new THREE.Mesh(new THREE.LatheGeometry(profile.getPoints(64), 96), glass);
bottle.position.set(0.35, 0, -0.75);

const cube = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 6, 0.1), matte);
cube.position.set(1.05, 0.31, -0.4);
cube.rotation.y = 0.5;

// Still life on the plinth, back to front.
const parts = [
  new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.19, 64, 128), chrome).translateX(-1.2).translateY(0.69).translateZ(-0.45),
  bottle,
  cube,
  new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 96), brushed).translateX(0.45).translateY(0.17).translateZ(0.25),
  new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 32, 128), emissive).translateX(-0.3).translateY(0.4).translateZ(0.75),
];
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 128), slab);
plinth.position.y = -0.06;

// Environment light casts no shadows, so the plinth gets a painted contact shadow.
const shadowCanvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
const shadowContext = shadowCanvas.getContext('2d');
const shadowGradient = shadowContext.createRadialGradient(128, 128, 30, 128, 128, 128);
shadowGradient.addColorStop(0, 'rgba(20, 22, 28, 0.5)');
shadowGradient.addColorStop(0.6, 'rgba(20, 22, 28, 0.2)');
shadowGradient.addColorStop(1, 'rgba(20, 22, 28, 0)');
shadowContext.fillStyle = shadowGradient;
shadowContext.fillRect(0, 0, 256, 256);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
contact.rotation.x = -Math.PI / 2;
contact.position.y = -0.125;

scene.add(...parts, plinth, contact);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width > 900;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? 0 : height * 0.16, width, height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const started = performance.now();
const spin = () => (((performance.now() - started) / 1000) * ENVIRONMENT_SPEED * DEG) % TAU;

renderer.setAnimationLoop(() => {
  const angle = spin();
  // The only thing that moves: the room turns around a still life.
  scene.environmentRotation.y = angle;
  scene.backgroundRotation.y = angle;
  degreesOut.textContent = `${String(Math.round(angle / DEG)).padStart(3, '0')}°`;
  marker.setAttribute('transform', `rotate(${(angle / DEG).toFixed(1)} 20 20)`);
  renderer.render(scene, camera);
});

// Draw the first frame before the module finishes, so the page never shows an empty stage.
renderer.render(scene, camera);
await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
