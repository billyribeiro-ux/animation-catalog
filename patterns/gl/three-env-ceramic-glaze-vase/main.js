/**
 * Lathe-turned ceramic vessel on a scroll-scrubbed turntable.
 *
 * The vessel is a LatheGeometry spun from a hand-drawn profile. Its glaze is a procedural
 * canvas texture: throwing streaks plus thousands of iron speckles, used as colour map and
 * bump map on a clear-coated physical material. Scroll rotates the wheel through one and a
 * third turns with dwell easing while the studio key light sweeps the same range, so every
 * part of the glaze gets its moment of specular highlight.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the wheel lags behind the scroll
const TURNS = 1.35; // full rotations across the scroll range
const LIGHT_ARC = [-0.8, 1.0]; // radians the key light sweeps across the same range
const PROFILE = [
  // [radius, height] pairs the lathe spins through
  [0.0, 0.0], [0.55, 0.02], [0.66, 0.05], [0.6, 0.1], [0.44, 0.28], [0.46, 0.52],
  [0.62, 0.86], [0.8, 1.3], [0.84, 1.72], [0.72, 2.1], [0.56, 2.36], [0.5, 2.5],
  [0.54, 2.62], [0.62, 2.72],
];
const LATHE_SEGMENTS = 110;
const SPECKLE_COUNT = 9000;
const SPECKLE_COLORS = ['#4a3226', '#7c4a2d', '#2e2019', '#a8613c'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece4d6');
scene.fog = new THREE.FogExp2('#ece4d6', 0.055);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.1, 7.3);
camera.lookAt(0, 1.32, 0);

// Speckled glaze, drawn once to a canvas: cream base, throwing streaks, iron speckles.
function glazeCanvas(shade) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = shade ? '#8a8a8a' : '#e9e0cf';
  ctx.fillRect(0, 0, 1024, 1024);
  if (!shade) {
    for (let i = 0; i < 240; i++) {
      const x = random() * 1024;
      const light = random() > 0.5;
      ctx.strokeStyle = light ? 'rgba(250, 245, 234, 0.16)' : 'rgba(146, 128, 104, 0.14)';
      ctx.lineWidth = 2 + random() * 5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (random() - 0.5) * 30, 341, x + (random() - 0.5) * 30, 682, x + (random() - 0.5) * 24, 1024);
      ctx.stroke();
    }
  }
  for (let i = 0; i < SPECKLE_COUNT; i++) {
    const x = random() * 1024;
    const y = random() * 1024;
    const r = 0.6 + random() * 2.1;
    if (shade) {
      const g = 90 + Math.round(random() * 90);
      ctx.fillStyle = `rgba(${g}, ${g}, ${g}, ${0.3 + random() * 0.5})`;
    } else {
      ctx.fillStyle = SPECKLE_COLORS[Math.floor(random() * SPECKLE_COLORS.length)];
      ctx.globalAlpha = 0.22 + random() * 0.55;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

const glazeMap = new THREE.CanvasTexture(glazeCanvas(false));
glazeMap.colorSpace = THREE.SRGBColorSpace;
glazeMap.wrapS = THREE.RepeatWrapping;
glazeMap.repeat.set(2, 1);
glazeMap.anisotropy = 4;
const glazeBump = new THREE.CanvasTexture(glazeCanvas(true));
glazeBump.wrapS = THREE.RepeatWrapping;
glazeBump.repeat.set(2, 1);

const glaze = new THREE.MeshPhysicalMaterial({
  map: glazeMap,
  bumpMap: glazeBump,
  bumpScale: 0.6,
  roughness: 0.42,
  metalness: 0,
  clearcoat: 0.55,
  clearcoatRoughness: 0.3,
  envMapIntensity: 0.45,
});

// The wheel group rotates; the vessel sits on a plinth inside it.
const wheel = new THREE.Group();
scene.add(wheel);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(1.35, 1.48, 0.16, 64),
  new THREE.MeshStandardMaterial({ color: '#332c24', roughness: 0.6, metalness: 0.2 })
);
plinth.position.y = 0.08;
plinth.castShadow = true;
plinth.receiveShadow = true;
wheel.add(plinth);

const vase = new THREE.Mesh(new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), LATHE_SEGMENTS), glaze);
vase.position.y = 0.16;
vase.castShadow = true;
wheel.add(vase);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(70, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#e3d9c6', roughness: 0.95 })
);
floor.receiveShadow = true;
scene.add(floor);

const key = new THREE.DirectionalLight('#fff1da', 2.7);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = 4;
key.shadow.camera.bottom = -4;
key.shadow.camera.near = 1;
key.shadow.camera.far = 25;
key.shadow.radius = 4;
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new THREE.DirectionalLight('#c9a27b', 0.8);
rim.position.set(-6, 3, -7);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#ffffff', '#d8cdb4', 0.65));

// Scroll drives one 0-1 timeline: the wheel, the light sweep, the captions and the rail.
const spin = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(spin, { p: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on each stop and crossfade while the wheel travels between them.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    gsap.set(caption, { autoAlpha: 1, yPercent: 0 });
  } else {
    gsap.set(caption, { autoAlpha: 0, yPercent: 12 });
    timeline.to(caption, { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power2.out' }, stop - 0.13);
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, stop + 0.16);
});

// Dwell easing: linger on each caption stop, travel between them.
const dwell = (p) => {
  const scaled = p * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop(() => {
  const p = dwell(spin.p);
  wheel.rotation.y = p * TURNS * Math.PI * 2;
  const az = LIGHT_ARC[0] + (LIGHT_ARC[1] - LIGHT_ARC[0]) * spin.p;
  key.position.set(Math.sin(az) * 8.5, 6.8, Math.cos(az) * 8.5);
  const degrees = ((wheel.rotation.y * 180) / Math.PI) % 360;
  readout.textContent = String(Math.round(degrees)).padStart(3, '0') + '\u00B0';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
