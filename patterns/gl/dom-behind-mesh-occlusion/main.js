/**
 * DOM behind mesh — masked DOM occlusion.
 *
 * A live three.js form renders onto a transparent canvas layered above the page's running
 * text, so the real DOM copy is occluded exactly where the object passes over it. Nothing is
 * duplicated or clipped: the glyphs stay in the document and remain selectable wherever they
 * stay visible. The form turns on its own clock and drifts with the scroll.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 0.00023; // radians per millisecond of ambient turn
const DESCENT = 1.05; // how far the mass travels down over the full scroll
const CAMERA_Z = 6.4;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.15, CAMERA_Z);
camera.lookAt(0, 0.1, 0);

// The mass: one dark glass knot with two small satellites.
const glass = new THREE.MeshStandardMaterial({ color: '#141311', metalness: 0.94, roughness: 0.16 });
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.32, 0.4, 220, 40), glass);
scene.add(knot);
const rust = new THREE.MeshStandardMaterial({ color: '#96482c', metalness: 0.8, roughness: 0.3 });
const satelliteA = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), rust);
const satelliteB = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), glass);
scene.add(satelliteA);
scene.add(satelliteB);

// A soft grounded shadow behind the mass, so the occlusion reads as depth and not as a cutout.
const blobCanvas = document.createElement('canvas');
blobCanvas.width = 128;
blobCanvas.height = 128;
const blobCtx = blobCanvas.getContext('2d');
const blobGradient = blobCtx.createRadialGradient(64, 64, 8, 64, 64, 64);
blobGradient.addColorStop(0, 'rgba(25, 20, 12, 0.5)');
blobGradient.addColorStop(0.55, 'rgba(25, 20, 12, 0.2)');
blobGradient.addColorStop(1, 'rgba(25, 20, 12, 0)');
blobCtx.fillStyle = blobGradient;
blobCtx.fillRect(0, 0, 128, 128);
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(6.4, 6.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobCanvas), transparent: true, depthWrite: false })
);
blob.position.z = -1.6;
scene.add(blob);

const key = new THREE.DirectionalLight('#fff4e6', 1.6);
key.position.set(4, 6, 5);
scene.add(key);
const rim = new THREE.PointLight('#ff8a4a', 14, 30, 2);
rim.position.set(-5, 2, 3);
scene.add(rim);

const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

renderer.setAnimationLoop((time) => {
  const p = Math.min(1, Math.max(0, window.scrollY / maxScroll()));
  knot.rotation.y = time * SPIN + p * 2.4;
  knot.rotation.x = 0.5 + Math.sin(time * 0.00021) * 0.16;
  knot.position.y = 0.55 - p * DESCENT;
  satelliteA.position.set(
    Math.cos(time * 0.00042) * 2.35,
    0.6 + Math.sin(time * 0.0006) * 0.5 - p * DESCENT * 0.8,
    Math.sin(time * 0.00042) * 2.35
  );
  satelliteB.position.set(
    Math.cos(time * 0.00053 + 2.2) * 1.75,
    -0.2 + Math.sin(time * 0.00048 + 1.1) * 0.6 - p * DESCENT * 0.8,
    Math.sin(time * 0.00053 + 2.2) * 1.75
  );
  blob.position.y = knot.position.y - 2.15;
  blob.rotation.z = time * 0.00006;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
