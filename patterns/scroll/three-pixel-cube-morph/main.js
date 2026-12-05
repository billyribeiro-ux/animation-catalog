/**
 * Pixel-cube morph. Two artworks are sampled on a grid; one instanced cube per pixel holds
 * a slot in each plate plus a scatter position. Scroll pulls the first plate apart into a
 * swirling cloud, spins it, then lands every cube in the second plate. Luminance from the
 * source image pushes cubes forward, giving the flat plate a bas-relief.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the morph lags behind the scroll
const GRID_W = 64; // cubes across
const GRID_H = 40; // cubes down
const PLANE_W = 13.4; // world width of the plate
const CUBE = 0.17; // cube edge (grid pitch is PLANE_W / GRID_W)
const BREAK_IN = 0.26; // scroll progress where the plate starts to break
const BREAK_OUT = 0.52; // where it is fully scattered
const ASSEMBLE_IN = 0.76; // where reassembly starts
const TARGET_X = 3.8; // world offset of the reassembled plate so it clears the headline
const SWIRL = 3.4; // radians the cloud turns while scattered
const RELIEF = 1.1; // how far bright cubes push toward the camera
// ---------------------------------------------------------------------------------------------

const IMG_A = '/assets/abstract-04.jpg';
const IMG_B = '/assets/abstract-07.jpg';

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Deterministic PRNG so the scatter composition is stable across loads.
let seed = 20249;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const load = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function sampleGrid(src) {
  const cell = document.createElement('canvas');
  cell.width = GRID_W;
  cell.height = GRID_H;
  const ctx = cell.getContext('2d', { willReadFrequently: true });
  try {
    ctx.drawImage(src, 0, 0, GRID_W, GRID_H);
  } catch {
    const grad = ctx.createLinearGradient(0, 0, GRID_W, GRID_H);
    grad.addColorStop(0, '#ff8a4a');
    grad.addColorStop(1, '#2a3e8f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, GRID_W, GRID_H);
  }
  return ctx.getImageData(0, 0, GRID_W, GRID_H).data;
}

async function build() {
  let imgA, imgB;
  try {
    [imgA, imgB] = await Promise.all([load(IMG_A), load(IMG_B)]);
  } catch {
    imgA = null;
    imgB = null;
  }
  const dataA = sampleGrid(imgA);
  const dataB = sampleGrid(imgB);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0b10');
  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 0, 15.6);

  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xfff2e2, 1.5);
  key.position.set(4, 5, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb6ff, 0.5);
  rim.position.set(-5, -3, 4);
  scene.add(rim);

  const count = GRID_W * GRID_H;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CUBE, CUBE, CUBE),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count
  );
  scene.add(mesh);

  const PLANE_H = (PLANE_W * GRID_H) / GRID_W;
  const slots = [];
  const color = new THREE.Color();
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const i = gy * GRID_W + gx;
      const fx = gx / (GRID_W - 1) - 0.5;
      const fy = gy / (GRID_H - 1) - 0.5;
      const j = i * 4;
      const lum = (dataA[j] + dataA[j + 1] + dataA[j + 2]) / 765;
      const cloudDir = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, (rand() * 2 - 1) * 0.6).normalize();
      slots.push({
        ax: fx * PLANE_W,
        ay: -fy * PLANE_H,
        az: lum * RELIEF,
        bx: (dataB ? (gx / (GRID_W - 1) - 0.5) : fx) * PLANE_W + (rand() - 0.5) * 0.05 + TARGET_X,
        by: -((dataB ? gy / (GRID_H - 1) - 0.5 : fy) * PLANE_H) + (rand() - 0.5) * 0.05,
        cx: cloudDir.x * (2.4 + rand() * 5.2),
        cy: cloudDir.y * (1.7 + rand() * 3.8),
        cz: cloudDir.z * (2.4 + rand() * 4.4),
        spin: rand() * Math.PI * 2,
        delay: rand(),
        lum,
      });
    }
  }

  const dummy = new THREE.Object3D();
  let lastP = -1;
  function update(p) {
    const swirlAngle = smooth(0.32, 0.8, p) * SWIRL;
    const cosA = Math.cos(swirlAngle);
    const sinA = Math.sin(swirlAngle);
    const colT = smooth(0.6, 0.94, p);
    for (let i = 0; i < count; i++) {
      const s = slots[i];
      const t1 = smooth(BREAK_IN + s.delay * 0.18, BREAK_OUT + s.delay * 0.18, p);
      const t2 = smooth(ASSEMBLE_IN + s.delay * 0.1, 1, p);
      const rx = s.cx * cosA - s.cy * sinA;
      const ry = s.cx * sinA + s.cy * cosA;
      dummy.position.set(lerp(lerp(s.ax, rx, t1), s.bx, t2), lerp(lerp(s.ay, ry, t1), s.by, t2), lerp(lerp(s.az, s.cz, t1), RELIEF * 0.6, t2));
      const tumble = t1 * (1 - t2);
      dummy.rotation.set(tumble * (s.spin * 0.7 + swirlAngle * 0.8), tumble * (s.spin * 1.3 + swirlAngle * 1.2), tumble * s.spin);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const j = i * 4;
      color.setRGB(lerp(dataA[j], dataB[j], colT) / 255, lerp(dataA[j + 1], dataB[j + 1], colT) / 255, lerp(dataA[j + 2], dataB[j + 2], colT) / 255, THREE.SRGBColorSpace);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    camera.rotation.y = Math.sin(p * Math.PI) * 0.2;
    camera.position.x = Math.sin(p * Math.PI) * 1.5;
    camera.position.y = Math.sin(p * Math.PI * 2) * 0.4;
  }

  update(0);
  renderer.render(scene, camera);

  renderer.setAnimationLoop(() => {
    const p = move.progress;
    if (p !== lastP) {
      update(p);
      lastP = p;
    }
    renderer.render(scene, camera);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.render(scene, camera);
  });
}

const move = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const idx = self.progress < 0.4 ? 0 : self.progress < 0.72 ? 1 : 2;
      chapters.forEach((el, k) => el.classList.toggle('on', k === idx));
    },
  },
}).to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

build();
