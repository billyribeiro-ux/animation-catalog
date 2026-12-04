/**
 * Shallow depth-of-field bokeh on floating glass spheres.
 *
 * A BokehPass reads the depth buffer, compares each pixel's view-space distance against a
 * focal distance that racks from the front cluster to the back, and convolves the image with
 * a radius proportional to the defocus — clamped by maxblur — which renders as soft bokeh.
 * The readout tracks the focal distance as it travels.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const FOCUS_NEAR = 7.8; // near end of the rack focus, world units from the camera
const FOCUS_FAR = 13.2; // far end of the rack focus
const APERTURE = 0.0035; // defocus radius per world unit away from the focal plane
const MAXBLUR = 0.012; // clamp on the blur radius, in UV units
const RACK_PERIOD = 7.5; // seconds for one near-to-far-to-near rack focus loop
const FLOAT = 0.28; // amplitude of the spheres' idle drift, world units
const PIXEL_RATIO = 1; // software WebGL budget: depth blur runs at 1x
const SPHERES = [
  { x: 0.2, y: 1.05, z: 7.6, r: 0.95, tint: '#f6e7e9', bead: '#ff5d73' },
  { x: -2.7, y: 1.25, z: 9.9, r: 1.15, tint: '#e7ecf6', bead: '#4f8dff' },
  { x: 2.6, y: 1.0, z: 10.4, r: 1.0, tint: '#fdf1dd', bead: '#ffb347' },
  { x: -1.15, y: 1.5, z: 12.3, r: 1.35, tint: '#f1e5f4', bead: '#9a5cff' },
  { x: 1.5, y: 1.15, z: 12.9, r: 1.12, tint: '#e4f4ec', bead: '#2fbf8f' },
  { x: -3.5, y: 1.0, z: 14.7, r: 1.0, tint: '#f6ece0', bead: '#ff8a3d' },
  { x: 3.3, y: 1.35, z: 15.1, r: 1.2, tint: '#e8eff2', bead: '#3fc6d8' },
  { x: 0.7, y: 1.05, z: 16.8, r: 1.05, tint: '#f4e9ef', bead: '#ff4f9e' },
  { x: -1.7, y: 1.3, z: 17.4, r: 1.1, tint: '#ece9f6', bead: '#6a6cff' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const focusReadout = document.querySelector('[data-focus]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(PIXEL_RATIO);
renderer.setSize(width(), height());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, width() / height(), 0.5, 90);
camera.position.set(0, 1.7, 3.2);
camera.lookAt(0, 1.2, 12);

// A curved studio backdrop and a floor, both lit, so the blur has a warm field to fall on.
const backdrop = new THREE.Mesh(
  new THREE.SphereGeometry(75, 32, 24),
  new THREE.MeshStandardMaterial({ color: '#e6e0d3', roughness: 1, side: THREE.BackSide })
);
scene.add(backdrop);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(45, 48),
  new THREE.MeshStandardMaterial({ color: '#d8d2c3', roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.HemisphereLight(0xfff6ea, 0xcfc8b8, 1.0));
const key = new THREE.DirectionalLight(0xfff1de, 2.0);
key.position.set(7, 10, 5);
scene.add(key);
const warmFill = new THREE.PointLight(0xffd9b0, 40, 60, 2);
warmFill.position.set(-8, 5, 2);
scene.add(warmFill);
const coolRim = new THREE.PointLight(0xcfe2ff, 30, 60, 2);
coolRim.position.set(6, 4, 14);
scene.add(coolRim);

// Each sphere is a clearcoat glass shell with a small emissive bead inside it; the beads
// give the bokeh something luminous to blur.
const drifters = SPHERES.map((spec, index) => {
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(spec.r, 40, 32),
    new THREE.MeshPhysicalMaterial({
      color: spec.tint,
      metalness: 0,
      roughness: 0.07,
      transparent: true,
      opacity: 0.5,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    })
  );
  const bead = new THREE.Mesh(
    new THREE.SphereGeometry(spec.r * 0.4, 24, 20),
    new THREE.MeshStandardMaterial({
      color: '#14110c',
      emissive: spec.bead,
      emissiveIntensity: 2.0,
      roughness: 0.3,
    })
  );
  shell.add(bead);
  shell.position.set(spec.x, spec.y, spec.z);
  scene.add(shell);
  return { shell, spec, phase: index * 1.7 };
});

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokehPass = new BokehPass(scene, camera, {
  focus: FOCUS_NEAR,
  aperture: APERTURE,
  maxblur: MAXBLUR,
});
composer.addPass(bokehPass);
composer.addPass(new OutputPass());

function update(t) {
  drifters.forEach(({ shell, spec, phase }) => {
    shell.position.x = spec.x + Math.cos(t * 0.45 + phase) * FLOAT * 0.35;
    shell.position.y = spec.y + Math.sin(t * 0.6 + phase) * FLOAT * 0.5;
  });
  // The rack focus travels on a cosine so it dwells at each end and sweeps between them.
  const wave = 0.5 - 0.5 * Math.cos((t * Math.PI * 2) / RACK_PERIOD);
  const focus = FOCUS_NEAR + (FOCUS_FAR - FOCUS_NEAR) * wave;
  bokehPass.uniforms['focus'].value = focus;
  focusReadout.textContent = focus.toFixed(1);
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
