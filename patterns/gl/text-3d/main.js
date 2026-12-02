/**
 * Extruded type. Each letter is an outline turned into a solid by TextGeometry: extruded to
 * DEPTH and bevelled at both faces, then lit like moulded plastic. Scroll turns the word
 * around its vertical axis, so the light travels across the bevels and the sides.
 */
import * as THREE from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'OMNI';
const ACCENT = 'O'; // the one letter that takes the accent colour
const ACCENT_COLOR = '#ff4b2e';
const DEPTH = 0.3; // extrusion depth, in the same units as the letter height
const BEVEL = 0.03; // bevel thickness; its width is four fifths of that
const TRACKING = 0.04; // extra space between letters
const YAW_RANGE = 0.85; // radians the word is turned at either end of the scroll
const SCRUB = 1.2; // seconds the word lags behind the scroll
const DISTANCE = 3.9; // camera distance to the centre of the word
const ELEVATION = 0.24; // radians the camera sits above the word
const PAPER = '#efe8db';
// ---------------------------------------------------------------------------------------------

// A compact geometric alphabet in typeface.json form, because the vendored three.js carries
// no font files: a 1000-unit em with a 700 cap height and a 150 stem. Swap in a loaded
// typeface for any other letterforms.
const outline = (points) => points.map(([x, y], i) => `${i ? 'l' : 'm'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
// three.js reads a sub-path as solid when its signed area is positive, and as a hole when it is negative.
const contour = (points, solid) => {
  const area = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return (area > 0) === solid ? points : [...points].reverse();
};
const oval = (cx, cy, radius) =>
  Array.from({ length: 48 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    return [cx + radius * Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.8, cy + radius * Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.8];
  });
const GLYPHS = {
  M: { ha: 760, o: outline(contour([[0, 0], [0, 700], [150, 700], [300, 400], [450, 700], [600, 700], [600, 0], [450, 0], [450, 387], [300, 87], [150, 387], [150, 0]], true)) },
  O: { ha: 790, o: `${outline(contour(oval(395, 350, 395), true))} ${outline(contour(oval(395, 350, 245), false))}` },
  N: { ha: 760, o: outline(contour([[0, 700], [150, 700], [450, 233], [450, 700], [600, 700], [600, 0], [450, 0], [150, 467], [150, 0], [0, 0]], true)) },
  I: { ha: 310, o: outline(contour([[0, 0], [0, 700], [150, 700], [150, 0]], true)) },
};
const font = new Font({ resolution: 1000, boundingBox: { yMin: 0, yMax: 700 }, underlineThickness: 60, glyphs: GLYPHS });

const readout = { yaw: document.querySelector('[data-yaw]'), fill: document.querySelector('[data-fill]') };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.querySelector('[data-stage]').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PAPER, 7, 15);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
// A backdrop sphere rather than a clear colour: it goes through the same tone mapping as
// the fogged floor, so the floor melts into it without a horizon line.
scene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), new THREE.MeshBasicMaterial({ color: PAPER, side: THREE.BackSide, fog: false })));

const camera = new THREE.PerspectiveCamera(26, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.35 + DISTANCE * Math.sin(ELEVATION), DISTANCE * Math.cos(ELEVATION));
camera.lookAt(0, 0.35, 0);

const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: PAPER, roughness: 1 }));
floor.receiveShadow = true;
scene.add(floor);

// One mesh per letter so each can take its own material, laid out by the type's own advances.
const word = new THREE.Group();
const settings = { font, size: 1, depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.8, bevelSegments: 3, curveSegments: 12 };
const ink = new THREE.MeshPhysicalMaterial({ color: '#17161c', roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.25 });
const accent = ink.clone();
accent.color.set(ACCENT_COLOR);
const advances = [...WORD].map((letter) => font.data.glyphs[letter].ha / 1000 + TRACKING);
let x = (TRACKING - advances.reduce((sum, value) => sum + value, 0)) / 2;
[...WORD].forEach((letter, index) => {
  const mesh = new THREE.Mesh(new TextGeometry(letter, settings).translate(0, 0, -DEPTH / 2), letter === ACCENT ? accent : ink);
  mesh.position.x = x;
  mesh.castShadow = mesh.receiveShadow = true;
  word.add(mesh);
  x += advances[index];
});
word.position.y = BEVEL * 0.8; // the bevel reaches below the baseline; lift it clear of the floor
scene.add(word);

const key = new THREE.DirectionalLight(0xfff4e6, 3);
key.position.set(3.5, 6, 4.5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key, new THREE.HemisphereLight(0xfff8ee, 0xd9cdb8, 0.8));
const rim = new THREE.DirectionalLight(0xe8eeff, 1.2);
rim.position.set(-4, 2.5, -4);
scene.add(rim);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap
  .timeline({ scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB } })
  .to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  camera.setViewOffset(width, height, 0, height * 0.07, width, height); // seats the word a little above centre
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

const degrees = THREE.MathUtils.radToDeg;
renderer.setAnimationLoop(() => {
  // Eased so the word faces the camera at mid-scroll and lingers there.
  const eased = move.progress * move.progress * (3 - 2 * move.progress);
  const yaw = THREE.MathUtils.lerp(YAW_RANGE, -YAW_RANGE, eased);
  word.rotation.y = yaw;
  readout.yaw.textContent = `${yaw >= 0 ? '+' : '-'}${String(Math.round(Math.abs(degrees(yaw)))).padStart(2, '0')}°`;
  readout.fill.style.transform = `scaleX(${move.progress})`;
  renderer.render(scene, camera);
});
