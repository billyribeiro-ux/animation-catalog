/**
 * A cinematic bronze sculpture graded with animated film grain and a soft vignette.
 *
 * The scene renders once, then a FilmPass adds animated multiplicative grain whose strength
 * is the knob; the vignette and letterbox live in CSS so the grade stays one post pass.
 * The grain animates by advancing the pass's `time` uniform every frame, which re-seeds the
 * noise the way real stock flickers.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FilmPass } from 'three/addons/postprocessing/FilmPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const GRAIN_INTENSITY = 0.38; // strength of the animated film grain
const TURN_SPEED = 0.18; // sculpture turntable speed, radians per second
const CAMERA_BREATH = 0.08; // amplitude of the camera breathing, world units
const PIXEL_RATIO = 1.25; // grain is cheap; a little extra sharpness is affordable
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setSize(width(), height());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101114');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, width() / height(), 0.1, 60);

// The subject: a bronze knot on a dark stone pedestal, floating in a void so no lit floor
// has to meet the background.
const bronze = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.9, 0.55, 220, 32),
  new THREE.MeshStandardMaterial({ color: 0x8a6a4a, metalness: 0.85, roughness: 0.35, envMapIntensity: 0.9 })
);
bronze.position.y = 2.7;
scene.add(bronze);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(1.7, 2.0, 1.1, 48),
  new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.8, metalness: 0.1 })
);
pedestal.position.y = 0.55;
scene.add(pedestal);

// One warm key, a cool rim from behind, a faint ember bounce below, and a whisper of fill.
const key = new THREE.DirectionalLight(0xffe2bd, 2.2);
key.position.set(6, 8, 4);
scene.add(key);
const rim = new THREE.PointLight(0x7fb2ff, 55, 40, 2);
rim.position.set(-7, 3.4, -6);
scene.add(rim);
const ember = new THREE.PointLight(0xff9a5c, 26, 30, 2);
ember.position.set(3, -1.5, 5);
scene.add(ember);
const fill = new THREE.AmbientLight(0x2a2c33, 1.4);
scene.add(fill);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const filmPass = new FilmPass(GRAIN_INTENSITY, false);
composer.addPass(filmPass);
composer.addPass(new OutputPass());

function update(t) {
  bronze.rotation.y = t * TURN_SPEED;
  bronze.rotation.x = Math.sin(t * 0.1) * 0.22;
  camera.position.set(Math.sin(t * 0.05) * 1.2, 2.6 + Math.sin(t * 0.09) * CAMERA_BREATH, 10.8);
  camera.lookAt(0, 2.3, 0);
  // Re-seed the grain every frame; the pass only advances its clock if handed a delta.
  filmPass.uniforms['time'].value = t % 64;
}

// Render one frame synchronously so the first capture never lands on a blank compile.
update(0);
composer.render();

renderer.setAnimationLoop((ms) => {
  update(ms / 1000);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = width() / height();
  camera.updateProjectionMatrix();
  renderer.setSize(width(), height());
  composer.setSize(width(), height());
});
