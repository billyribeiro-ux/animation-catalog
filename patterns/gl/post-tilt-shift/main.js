/**
 * Tilt-shift post.
 *
 * The miniature city renders plainly, then two ShaderPasses blur it: a horizontal and a
 * vertical Gaussian whose kernel width grows with distance from a focus line. Scroll moves
 * that line from the skyline down to the streets, so the sharp plane racks like a macro
 * lens pointed at a scale model.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the focus racks behind the scroll
const STRENGTH = 9.5; // blur reach at the frame edges; the focus band itself stays sharp
const BAND_START = 0.72; // screen height of the focus line at the top of the scroll (skyline)
const BAND_END = 0.3; // screen height of the focus line at the bottom (streets)
const FOCUS_METERS = [240, 45]; // what the readout reports at each end of the rack
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-read]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe9ee');
scene.fog = new THREE.Fog(0xdfe9ee, 62, 150);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 2, 260);
camera.position.set(0, 34, 33);

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Ground and the road grid. Every fourth line is a road; blocks fill the rest.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 130),
  new THREE.MeshLambertMaterial({ color: 0xb7c1a4 }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const N = 13;
const SPACING = 3.6;
const HALF = (N - 1) / 2;
const roadLines = [];
for (let i = 2; i < N - 1; i += 4) roadLines.push((i - HALF) * SPACING);
const roadMat = new THREE.MeshLambertMaterial({ color: 0xa39a8c });
roadLines.forEach((line) => {
  const row = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, N * SPACING + 4), roadMat);
  row.position.set(line, 0.03, 0);
  scene.add(row);
  const column = new THREE.Mesh(new THREE.BoxGeometry(N * SPACING + 4, 0.06, 2.2), roadMat);
  column.position.set(0, 0.06, line);
  scene.add(column);
});

// Blocks: taller downtown, pastel plaster, some split into twin towers.
const cells = [];
for (let ix = 0; ix < N; ix++) {
  for (let iz = 0; iz < N; iz++) {
    if (roadLines.includes((ix - HALF) * SPACING) || roadLines.includes((iz - HALF) * SPACING)) continue;
    cells.push([ix, iz]);
  }
}
const transforms = [];
cells.forEach(([ix, iz]) => {
  const x = (ix - HALF) * SPACING;
  const z = (iz - HALF) * SPACING;
  const dn = Math.min(1, Math.hypot(ix - HALF, iz - HALF) / 8.4);
  const h = (0.9 + random() * 1.5) * (2.5 - 1.8 * dn) + 0.35;
  const w = SPACING * 0.74;
  if (h > 2.3 && random() < 0.55) {
    transforms.push({ x: x - w * 0.26, z, w: w * 0.46, h: h * (0.75 + random() * 0.5) });
    transforms.push({ x: x + w * 0.26, z, w: w * 0.46, h: h * (0.75 + random() * 0.5) });
  } else {
    transforms.push({ x, z, w, h });
  }
});
const palette = [0xe8dcc6, 0xdfc9ae, 0xccd6bd, 0xd8c2b2, 0xe7e3d7, 0xc9b8a0, 0xd4cdb9].map(
  (color) => new THREE.Color(color),
);
const blocks = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshLambertMaterial({ color: 0xffffff }),
  transforms.length,
);
const dummy = new THREE.Object3D();
transforms.forEach((block, index) => {
  dummy.position.set(block.x, block.h / 2, block.z);
  dummy.scale.set(block.w, block.h, block.w);
  dummy.updateMatrix();
  blocks.setMatrixAt(index, dummy.matrix);
  blocks.setColorAt(index, palette[Math.floor(random() * palette.length)]);
});
scene.add(blocks);

// Street trees along the roads.
const greens = [0x9cb887, 0x8aa578, 0xadc79a].map((color) => new THREE.Color(color));
const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.42, 1.2, 7),
  new THREE.MeshLambertMaterial({ color: 0xffffff }),
  230,
);
for (let index = 0; index < 230; index++) {
  const alongRow = random() < 0.5;
  const line = roadLines[Math.floor(random() * roadLines.length)];
  const along = (random() - 0.5) * (N * SPACING - 2);
  const side = (random() < 0.5 ? -1 : 1) * (1.5 + random() * 0.4);
  const s = 0.8 + random() * 0.7;
  dummy.position.set(alongRow ? along : line + side, 0.6 * s, alongRow ? line + side : along);
  dummy.scale.set(s, s, s);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  trees.setMatrixAt(index, dummy.matrix);
  trees.setColorAt(index, greens[Math.floor(random() * greens.length)]);
}
scene.add(trees);

scene.add(new THREE.HemisphereLight(0xe6f1fb, 0xd9c3a6, 1.05));
const sun = new THREE.DirectionalLight(0xffe3bd, 1.35);
sun.position.set(28, 40, 20);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const passH = new ShaderPass(HorizontalTiltShiftShader);
const passV = new ShaderPass(VerticalTiltShiftShader);
composer.addPass(passH);
composer.addPass(passV);
composer.addPass(new OutputPass());

// Scroll racks the focus band and breathes the lens in a little.
const focus = { band: BAND_START, fov: 38 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(focus, { band: BAND_END, ease: 'none' }, 0);
timeline.to(focus, { fov: 34, ease: 'sine.inOut' }, 0);

const size = new THREE.Vector2();
renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  renderer.getSize(size);
  camera.fov = focus.fov;
  camera.updateProjectionMatrix();
  passH.uniforms.h.value = STRENGTH / size.x;
  passH.uniforms.r.value = focus.band;
  passV.uniforms.v.value = STRENGTH / size.y;
  passV.uniforms.r.value = focus.band;
  camera.position.x = Math.sin(t * 0.14) * 0.9;
  camera.lookAt(0, 0, -3);
  const norm = (BAND_START - focus.band) / (BAND_START - BAND_END);
  const meters = Math.round(FOCUS_METERS[0] + (FOCUS_METERS[1] - FOCUS_METERS[0]) * norm);
  readout.innerHTML = `FOCUS <b>${meters} M</b><br>f/5.6 · 45° TOP`;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
