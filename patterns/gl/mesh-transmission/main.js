/**
 * Mesh transmission. A hand-cut glass prism stands in front of a wall of colour. Its
 * MeshPhysicalMaterial carries transmission, thickness and dispersion, so the wall is seen
 * through it bent and split at every facet, and the room environment puts the highlights on its
 * edges. The prism turns slowly, so each facet takes its turn refracting the wall.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TURN_SPEED = 9; // degrees per second
const SIDES = 6; // facets of the prism
const TWIST = 100; // degrees the section turns between base and top
const BULGE = 0.3; // how much the section swells at its middle
const HEIGHT = 2.6;
const RADIUS = 0.62;
const ROWS = 44; // height subdivisions; each quad is its own facet
const THICKNESS = 0.9; // refraction depth, in world units
const ROUGHNESS = 0.06;
const IOR = 1.52;
const DISPERSION = 0.08; // how far the spectrum spreads inside the glass; 0 turns it off
const TINT = '#d9f4ee'; // attenuation colour: what the glass does to light that passes through
// The wall behind the glass: centre, width and colour of each band, left to right.
const BANDS = [
  { x: -1.78, width: 0.34, color: '#ff4d2e' },
  { x: -1.28, width: 0.5, color: '#ffb42a' },
  { x: -0.55, width: 0.86, color: '#f6ecd8' },
  { x: 0.2, width: 0.2, color: '#ff4d2e' },
  { x: 0.72, width: 0.44, color: '#19bda6' },
  { x: 1.32, width: 0.56, color: '#ffb42a' },
];
const FOV = 30;
const CAMERA = [0, 0.5, 6.4];
const LOOK_AT = [0, 1, -0.6];
const FRAME_SHIFT = 0.12; // share of the viewport the prism sits right of centre, clear of the copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0b12');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 1.2;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA);
camera.lookAt(new THREE.Vector3(...LOOK_AT));

// A prism swept from a polygon: the section turns and swells as it rises. Every quad is built
// from its own vertices and left unindexed, so each one gets a flat normal and reads as a facet.
const prism = () => {
  const positions = [];
  const section = (t) => {
    const size = RADIUS * (1 - BULGE * 0.5 + BULGE * Math.sin(Math.PI * t));
    return Array.from({ length: SIDES }, (_, at) => {
      const angle = (at / SIDES) * TAU + TWIST * DEG * t;
      return [Math.cos(angle) * size, t * HEIGHT, Math.sin(angle) * size];
    });
  };
  for (let row = 0; row < ROWS; row++) {
    const low = section(row / ROWS);
    const high = section((row + 1) / ROWS);
    for (let at = 0; at < SIDES; at++) {
      const next = (at + 1) % SIDES;
      positions.push(...low[next], ...low[at], ...high[at], ...low[next], ...high[at], ...high[next]);
    }
  }
  const bottom = section(0);
  const top = section(1);
  for (let at = 0; at < SIDES; at++) {
    const next = (at + 1) % SIDES;
    positions.push(0, 0, 0, ...bottom[at], ...bottom[next]);
    positions.push(0, HEIGHT, 0, ...top[next], ...top[at]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
};

const glass = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  metalness: 0,
  roughness: ROUGHNESS,
  transmission: 1,
  thickness: THICKNESS,
  ior: IOR,
  dispersion: DISPERSION,
  attenuationColor: TINT,
  attenuationDistance: 3,
  specularIntensity: 1,
});
const hero = new THREE.Mesh(prism(), glass);
scene.add(hero);

// The wall: unlit bands of colour, taller than the frame, behind the glass.
const wall = new THREE.Group();
BANDS.forEach(({ x, width, color }) => {
  const band = new THREE.Mesh(new THREE.PlaneGeometry(width, 9), new THREE.MeshBasicMaterial({ color }));
  band.position.x = x;
  wall.add(band);
});
wall.position.set(0.1, 1.0, -2.4);
scene.add(wall);

// Two coloured kicks, matching the wall, for highlights the environment cannot give.
const warm = new THREE.PointLight('#ff5a3a', 9, 14, 2);
warm.position.set(-3, 2.4, 2.4);
const cool = new THREE.PointLight('#19bda6', 9, 14, 2);
cool.position.set(3.2, 0.6, 2.2);
scene.add(warm, cool);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width > 860;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? 0 : height * 0.2, width, height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

const started = performance.now();
renderer.setAnimationLoop(() => {
  hero.rotation.y = (((performance.now() - started) / 1000) * TURN_SPEED * DEG) % TAU;
  renderer.render(scene, camera);
});

// Draw the first frame before the module finishes, so the page never shows an empty stage.
renderer.render(scene, camera);
await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
