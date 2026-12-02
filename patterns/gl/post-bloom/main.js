/**
 * Unreal bloom over an emissive night scene.
 *
 * The scene is lit almost entirely by emissive colour pushed above 1.0: neon blade signs
 * with generated glyphs and strings of lanterns across a street of dark boxes. Those values
 * survive because EffectComposer renders into half-float buffers. UnrealBloomPass keeps only
 * what passes a luminance threshold, blurs it down a mip chain and adds it back; OutputPass
 * tone-maps the result last. Scroll ramps the pass's strength, so the same scene goes from
 * "lights on" to "everything glows". The camera cranes forward along the street as it goes.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLOCKS = 150; // buildings
const SIGNS = 44; // neon blade signs
const LANTERNS = 27; // orbs on three strings across the street
const NEON = ['#ff2e88', '#27e6ff', '#ffb020', '#a6ff3d', '#ff5a2a', '#c06bff'];
const EMISSIVE = 6; // multiplier on emissive colour; anything above the threshold blooms
const BLOOM = [0.25, 2.0]; // bloom strength at the top and the end of the scroll
const RADIUS = 0.6; // bloom radius
const THRESHOLD = 0.85; // linear luminance above which a pixel contributes to the bloom
const CAMERA_FROM = [0, 2.2, 18];
const CAMERA_TO = [0.8, 6.4, 5];
const LOOK_AT = [0, 3.6, -14];
const SCRUB = 1.2; // seconds the bloom and the camera lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070f');
scene.fog = new THREE.FogExp2('#05070f', 0.026);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.06;

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 240);

// Seeded so the street is the same on every load.
let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// --- The set ---------------------------------------------------------------------------------
// Window grid for the facades. Emissive map only, so lit windows glow without lighting anything.
const makeWindows = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  context.fillStyle = '#000';
  context.fillRect(0, 0, 64, 160);
  for (let row = 1; row < 20; row++) {
    for (let column = 0; column < 8; column++) {
      if (random() < 0.36) {
        context.globalAlpha = 0.3 + random() * 0.7;
        context.fillStyle = random() < 0.72 ? '#ffd9a0' : '#bfe6ff';
        context.fillRect(column * 8 + 2, row * 8 + 2, 4, 4);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

// A column of invented glyphs: enough structure to read as lettering at a distance.
const makeGlyphs = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#000';
  context.fillRect(0, 0, 96, 256);
  context.strokeStyle = '#fff';
  context.lineWidth = 9;
  context.lineCap = 'round';
  for (let glyph = 0; glyph < 3; glyph++) {
    const top = 18 + glyph * 78;
    const strokes = 3 + Math.floor(random() * 3);
    for (let stroke = 0; stroke < strokes; stroke++) {
      context.beginPath();
      const kind = random();
      if (kind < 0.4) {
        const y = top + random() * 68;
        context.moveTo(14, y);
        context.lineTo(82, y);
      } else if (kind < 0.8) {
        const x = 14 + random() * 68;
        context.moveTo(x, top);
        context.lineTo(x, top + 68);
      } else {
        context.rect(20 + random() * 8, top + 6 + random() * 8, 48, 52);
      }
      context.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
};

const box = new THREE.BoxGeometry(1, 1, 1);
// Point the roof and base faces at a dark texel so windows never appear on a roof.
const boxUv = box.attributes.uv;
for (let index = 8; index < 16; index++) boxUv.setXY(index, 0.004, 0.004);

const buildings = new THREE.InstancedMesh(
  box,
  new THREE.MeshStandardMaterial({
    color: 0x161c2a,
    roughness: 0.7,
    metalness: 0.2,
    emissive: 0xffffff,
    emissiveMap: makeWindows(),
    emissiveIntensity: 0.9,
  }),
  BLOCKS,
);
const dummy = new THREE.Object3D();
const facades = [];
let placed = 0;
for (const side of [-1, 1]) {
  let z = 14;
  while (z > -70 && placed < BLOCKS - 40) {
    const width = 4 + random() * 5;
    const depth = 5 + random() * 6;
    const height = 5 + Math.pow(random(), 1.6) * 22;
    const x = side * (5.6 + depth / 2 + random() * 2.5);
    dummy.position.set(x, height / 2, z - width / 2);
    dummy.scale.set(depth, height, width);
    dummy.updateMatrix();
    buildings.setMatrixAt(placed++, dummy.matrix);
    facades.push({ side, x: x - side * depth / 2, z: z - width / 2, height });
    z -= width + 1.2 + random() * 3;
  }
}
while (placed < BLOCKS) {
  const width = 6 + random() * 10;
  const height = 10 + random() * 40;
  dummy.position.set((random() - 0.5) * 120, height / 2, -80 - random() * 60);
  dummy.scale.set(width, height, width);
  dummy.updateMatrix();
  buildings.setMatrixAt(placed++, dummy.matrix);
}
scene.add(buildings);

// Neon blade signs stand out from the facades so they face down the street. Each one is a
// glowing face over a dark frame, plus a dim mirrored copy below the ground.
const signGeometry = new THREE.PlaneGeometry(1, 1);
const frameGeometry = new THREE.BoxGeometry(1, 1, 0.12);
const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x0a0c12, roughness: 0.6, metalness: 0.4 });
const near = facades.filter((facade) => facade.height > 9 && facade.z > -52);
for (let index = 0; index < SIGNS; index++) {
  const facade = near[Math.floor(random() * near.length)];
  const colour = new THREE.Color(NEON[Math.floor(random() * NEON.length)]).multiplyScalar(EMISSIVE);
  const glyphs = makeGlyphs();
  const width = 0.9 + random() * 0.7;
  const height = 2.2 + random() * 1.8;
  const x = facade.x - facade.side * (width / 2 + 0.5);
  const y = 3.5 + random() * Math.min(9, facade.height - 5);
  const z = facade.z;

  const sign = new THREE.Mesh(signGeometry, new THREE.MeshBasicMaterial({ map: glyphs, color: colour, side: THREE.DoubleSide }));
  sign.scale.set(width, height, 1);
  sign.position.set(x, y, z);

  const frame = new THREE.Mesh(frameGeometry, frameMaterial);
  frame.scale.set(width + 0.16, height + 0.16, 1);
  frame.position.set(x, y, z - 0.07);

  const reflection = new THREE.Mesh(
    signGeometry,
    new THREE.MeshBasicMaterial({ map: glyphs, color: colour.clone().multiplyScalar(0.9), side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false }),
  );
  reflection.scale.set(width, -height, 1);
  reflection.position.set(x, -y, z);
  reflection.renderOrder = 1;

  scene.add(sign, frame, reflection);
}

// Lanterns on three sagging strings, also mirrored for the wet street.
const lanternGeometry = new THREE.SphereGeometry(0.2, 12, 10);
const lanterns = new THREE.InstancedMesh(lanternGeometry, new THREE.MeshBasicMaterial({ color: 0xffffff }), LANTERNS);
const mirroredLanterns = new THREE.InstancedMesh(
  lanternGeometry,
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }),
  LANTERNS,
);
const wireMaterial = new THREE.LineBasicMaterial({ color: 0x1a2030 });
let lantern = 0;
for (const z of [4, -9, -22]) {
  const points = [];
  for (let step = 0; step <= 24; step++) {
    const u = step / 24;
    points.push(new THREE.Vector3(THREE.MathUtils.lerp(-5.6, 5.6, u), 7.6 - 1.6 * Math.sin(Math.PI * u), z));
  }
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), wireMaterial));
  for (let step = 0; step < 9; step++) {
    const u = (step + 0.5) / 9;
    const colour = new THREE.Color(NEON[Math.floor(random() * NEON.length)]).multiplyScalar(EMISSIVE * 0.85);
    dummy.position.set(THREE.MathUtils.lerp(-5.6, 5.6, u), 7.6 - 1.6 * Math.sin(Math.PI * u) - 0.24, z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lanterns.setMatrixAt(lantern, dummy.matrix);
    lanterns.setColorAt(lantern, colour);
    dummy.position.y *= -1;
    dummy.updateMatrix();
    mirroredLanterns.setMatrixAt(lantern, dummy.matrix);
    mirroredLanterns.setColorAt(lantern, colour.clone().multiplyScalar(0.7));
    lantern++;
  }
}
lanterns.instanceMatrix.needsUpdate = true;
mirroredLanterns.instanceMatrix.needsUpdate = true;
mirroredLanterns.renderOrder = 1;
scene.add(lanterns, mirroredLanterns);

// The ground is a dark gloss that lets the mirrored lights show through, like wet asphalt.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x090c14, roughness: 0.28, metalness: 0.85, transparent: true, opacity: 0.6 }),
);
ground.rotation.x = -Math.PI / 2;
ground.renderOrder = 5;
scene.add(ground);

scene.add(new THREE.HemisphereLight(0x33456f, 0x05060a, 0.7));
const moon = new THREE.DirectionalLight(0x7f93d0, 0.55);
moon.position.set(-30, 50, 10);
scene.add(moon);
// Coloured spill from the signs onto the facades near the camera.
const spillLeft = new THREE.PointLight(0xff2e88, 90, 30, 2);
spillLeft.position.set(-5, 5, 3);
const spillRight = new THREE.PointLight(0x27e6ff, 80, 30, 2);
spillRight.position.set(5, 4, -9);
scene.add(spillLeft, spillRight);

// --- Post ------------------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), BLOOM[0], RADIUS, THRESHOLD);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Progress lives on a plain object so one timeline can scrub the bloom, the camera and the copy.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Chapters hold at each level of glow and crossfade while the strength ramps.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -10, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

const from = new THREE.Vector3(...CAMERA_FROM);
const to = new THREE.Vector3(...CAMERA_TO);
const lookAt = new THREE.Vector3(...LOOK_AT);

renderer.setAnimationLoop((time) => {
  const eased = smooth(state.progress);
  const strength = THREE.MathUtils.lerp(BLOOM[0], BLOOM[1], eased);
  bloom.strength = strength;

  camera.position.lerpVectors(from, to, eased);
  camera.position.x += Math.sin(time * 0.0002) * 0.15;
  camera.lookAt(lookAt);

  readout.textContent = strength.toFixed(2);
  fill.style.transform = 'scaleX(' + eased + ')';
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
