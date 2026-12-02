/**
 * An ice material with refraction, built on MeshPhysicalMaterial transmission: roughness
 * near zero, IOR 1.31 and blue attenuation bend a canvas-textured lettering wall behind the
 * gem, clearcoat gives the wet sheen, and a frosted inner core keeps it mineral. Shards of
 * the same material sit on a pale stone slab; the gem turns so the refracted word sweeps.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const IOR = 1.31; // index of refraction of water ice
const THICKNESS = 1.9; // apparent depth of the gem; drives how far the backdrop bends
const SURFACE_ROUGHNESS = 0.04; // micro-roughness of the ice surface
const ATTENUATION = 1.6; // distance over which light turns glacial blue inside the gem
const SPIN = 0.22; // radians per second the gem turns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1)); // transmission renders the scene twice
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe9ee');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.6, 4.8);

const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(5, 8, 4);
scene.add(key);
scene.add(new THREE.HemisphereLight(0xf2fbff, 0xc9d4d6, 0.55));

// Lettering wall: a canvas texture the gem refracts. Redrawn once the display fonts land.
const wallCanvas = document.createElement('canvas');
wallCanvas.width = 2048;
wallCanvas.height = 1024;
function drawWall() {
  const g = wallCanvas.getContext('2d');
  g.fillStyle = '#dfe9ee';
  g.fillRect(0, 0, 2048, 1024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#2b4856';
  g.font = '900 380px "Mona Sans", "Inter", sans-serif';
  g.letterSpacing = '30px';
  g.fillText('KRYO', 1024, 400);
  g.fillStyle = '#62808e';
  g.font = '500 58px "Inter", sans-serif';
  g.letterSpacing = '26px';
  g.fillText('COLD STUDIO — OSLO', 1024, 720);
}
drawWall();
const wallTexture = new THREE.CanvasTexture(wallCanvas);
wallTexture.colorSpace = THREE.SRGBColorSpace;
document.fonts.ready.then(() => {
  drawWall();
  wallTexture.needsUpdate = true;
});
const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({ map: wallTexture, toneMapped: false }));
wall.position.set(0, 3.2, -8.8);
scene.add(wall);

// Pale stone slab that fills the lower frame and carries the ice.
const slab = new THREE.Mesh(
  new THREE.BoxGeometry(30, 0.24, 14),
  new THREE.MeshStandardMaterial({ color: 0xe7e6e1, roughness: 0.55, metalness: 0 })
);
slab.position.set(0, 0.12, -1.6);
scene.add(slab);

// Soft contact shadow under the gem.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 256;
const sg = shadowCanvas.getContext('2d');
const sgrad = sg.createRadialGradient(128, 128, 8, 128, 128, 128);
sgrad.addColorStop(0, 'rgba(40, 60, 70, 0.55)');
sgrad.addColorStop(0.6, 'rgba(40, 60, 70, 0.2)');
sgrad.addColorStop(1, 'rgba(40, 60, 70, 0)');
sg.fillStyle = sgrad;
sg.fillRect(0, 0, 256, 256);
const shadowTex = new THREE.CanvasTexture(shadowCanvas);
shadowTex.colorSpace = THREE.SRGBColorSpace;
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(3, 3),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
contact.rotation.x = -Math.PI / 2;
contact.position.y = 0.245;
scene.add(contact);

const iceMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xd9f2fb,
  metalness: 0,
  roughness: SURFACE_ROUGHNESS,
  transmission: 1,
  thickness: THICKNESS,
  ior: IOR,
  attenuationColor: new THREE.Color('#a5d9e8'),
  attenuationDistance: ATTENUATION,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.1,
  flatShading: true,
});

const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), iceMaterial);
gem.position.y = 1.29;
scene.add(gem);

// A frosted inner core so the crystal reads as mineral, not glass.
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.6, 1),
  new THREE.MeshPhysicalMaterial({
    color: 0xeaf7fc,
    metalness: 0,
    roughness: 0.7,
    transmission: 1,
    thickness: 0.7,
    ior: IOR,
    attenuationColor: new THREE.Color('#d6eef7'),
    attenuationDistance: 1.1,
    flatShading: true,
  })
);
core.position.set(0, 1.19, 0);
scene.add(core);

// Shards of the same ice around the gem.
[[2.2, 1.2, 0.26], [-2.4, 0.4, 0.2], [1.4, -1.8, 0.16], [-1.5, -2.0, 0.3], [3.1, -0.8, 0.14], [-3.2, -1.4, 0.18]]
  .forEach(([x, z, r], i) => {
    const shard = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), iceMaterial);
    shard.position.set(x, 0.24 + r * 0.7, z);
    shard.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    scene.add(shard);
  });

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  gem.rotation.y = t * SPIN;
  gem.rotation.x = Math.sin(t * 0.13) * 0.15;
  core.rotation.y = t * SPIN * 0.6 + 0.7;
  core.rotation.x = Math.sin(t * 0.11 + 1.0) * 0.2;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
