/**
 * Dolly zoom. Scroll pulls the camera back along the aisle while the lens zooms in by the
 * matching amount, so the figure keeps her size on screen and only the room around her
 * changes: deep and splayed at the first stop, flat and stacked at the last.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FOV_RANGE = [88, 16]; // vertical field of view in degrees, from the first stop to the last
const FRAME_HEIGHT = 2.7; // world units the frame measures at the subject: the constant of the effect
const SCRUB = 1.2; // seconds the lens lags behind the scroll
const CAMERA_HEIGHT = 1.2;
const SKY = '#ece6da';
// ---------------------------------------------------------------------------------------------

const readout = Object.fromEntries(['fov', 'mm', 'dist'].map((name) => [name, document.querySelector(`[data-${name}]`)]));
const scale = document.querySelector('[data-scale]');
const notes = [...document.querySelectorAll('.note')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.querySelector('[data-stage]').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(SKY, 24, 120);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
// A backdrop sphere rather than a clear colour: it goes through the same tone mapping as
// the fogged architecture, so the far end of the hall melts into it.
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.MeshBasicMaterial({ color: SKY, side: THREE.BackSide, fog: false })));

const camera = new THREE.PerspectiveCamera(FOV_RANGE[0], window.innerWidth / window.innerHeight, 0.1, 600);
const stone = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

// Checker floor: two tiles per canvas, repeated once per metre.
const tiles = document.createElement('canvas');
tiles.width = tiles.height = 128;
const brush = tiles.getContext('2d');
brush.fillStyle = '#d6cdbb';
brush.fillRect(0, 0, 128, 128);
brush.fillStyle = '#c4baa6';
brush.fillRect(0, 0, 64, 64);
brush.fillRect(64, 64, 64, 64);
const floorMap = new THREE.CanvasTexture(tiles);
floorMap.colorSpace = THREE.SRGBColorSpace;
floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
floorMap.repeat.set(200, 200);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.75 }));
floor.position.z = -70;
floor.receiveShadow = true;
scene.add(floor);

// One instanced box builds the colonnade, its architraves and parapets, and three gateways.
const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stone('#ddd4c2'), 84);
const dummy = new THREE.Object3D();
let index = 0;
const block = (x, y, z, width, height, depth) => {
  dummy.position.set(x, y, z);
  dummy.scale.set(width, height, depth);
  dummy.updateMatrix();
  blocks.setMatrixAt(index++, dummy.matrix);
};
for (let z = 14; z > -126; z -= 4) {
  block(-4.6, 5, z, 0.9, 10, 0.9);
  block(4.6, 5, z, 0.9, 10, 0.9);
}
block(-4.6, 10.45, -56, 1.3, 0.9, 150);
block(4.6, 10.45, -56, 1.3, 0.9, 150);
block(-7.2, 0.55, -56, 0.5, 1.1, 150);
block(7.2, 0.55, -56, 0.5, 1.1, 150);
for (const z of [-16, -40, -68]) {
  block(-3.3, 2.2, z, 1.2, 4.4, 1.2);
  block(3.3, 2.2, z, 1.2, 4.4, 1.2);
  block(0, 4.7, z, 7.8, 0.6, 1.4);
}
blocks.castShadow = blocks.receiveShadow = true;
scene.add(blocks);

// The subject: a lacquered figure assembled from capsules and spheres, on a dark plinth.
const figure = new THREE.Group();
const lacquer = new THREE.MeshPhysicalMaterial({ color: '#c8321b', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
const part = (geometry, x, y, tilt = 0) => {
  const mesh = new THREE.Mesh(geometry, lacquer);
  mesh.position.set(x, y, 0);
  mesh.rotation.z = tilt;
  mesh.castShadow = true;
  figure.add(mesh);
};
part(new THREE.SphereGeometry(0.165, 32, 24), 0, 1.86);
part(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 12), 0, 1.7);
part(new THREE.CapsuleGeometry(0.27, 0.42, 6, 24), 0, 1.25);
part(new THREE.SphereGeometry(0.24, 24, 16).scale(1, 0.7, 0.8), 0, 0.92);
part(new THREE.CapsuleGeometry(0.095, 0.62, 6, 16), -0.13, 0.5);
part(new THREE.CapsuleGeometry(0.095, 0.62, 6, 16), 0.13, 0.5);
part(new THREE.CapsuleGeometry(0.065, 0.5, 6, 16), -0.37, 1.22, 0.1);
part(new THREE.CapsuleGeometry(0.065, 0.5, 6, 16), 0.37, 1.22, -0.1);
figure.position.y = 0.12;
scene.add(figure);
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 64), stone('#2a2724', 0.6));
plinth.position.y = 0.06;
plinth.castShadow = plinth.receiveShadow = true;
scene.add(plinth);

const key = new THREE.DirectionalLight(0xfff3e2, 3);
key.position.set(5, 10, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key, new THREE.HemisphereLight(0xfdf7ec, 0xa89a84, 0.9));

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap
  .timeline({ scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB } })
  .to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const fov = THREE.MathUtils.lerp(FOV_RANGE[0], FOV_RANGE[1], move.progress);
  const half = THREE.MathUtils.degToRad(fov) / 2;
  camera.fov = fov;
  // The dolly zoom: back the camera off by exactly what the narrower lens takes away.
  camera.position.set(0, CAMERA_HEIGHT, FRAME_HEIGHT / (2 * Math.tan(half)));
  camera.updateProjectionMatrix();

  readout.fov.textContent = Math.round(fov);
  readout.mm.textContent = Math.round(12 / Math.tan(half)); // the same lens as a 35 mm focal length
  readout.dist.textContent = camera.position.z.toFixed(1);
  scale.style.setProperty('--progress', move.progress.toFixed(4));
  notes.forEach((note, at) => {
    const alpha = THREE.MathUtils.clamp(1 - Math.abs(move.progress * 2 - at) * 2.4, 0, 1);
    gsap.set(note, { autoAlpha: alpha, y: (1 - alpha) * 10 });
  });
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
