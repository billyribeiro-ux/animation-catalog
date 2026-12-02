/**
 * Text anchored in 3D space. There is no font loader here: lettering is drawn to a canvas
 * with the page's own fonts and used as a CanvasTexture on planes placed at real world
 * coordinates, each with an anchor line and floor ring. Scroll dollies the camera down the
 * corridor, so the slabs parallax past like physical signage and the last word faces the lens.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the dolly lags behind the scroll
const TRAVEL = 44; // metres the camera covers down the corridor
const WORD_HEIGHT = 2.6; // slab height for the wall words, world units
const FINAL_HEIGHT = 4.4; // slab height for the closing word
const FOG_NEAR = 12; // words emerge from the dark as the camera approaches
const FOG_FAR = 44;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0e');
scene.fog = new THREE.Fog('#0a0b0e', FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 120);

// Hangar: floor plane and a dim grid.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 130),
  new THREE.MeshStandardMaterial({ color: 0x0d0e12, roughness: 1, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -22;
scene.add(floor);
const grid = new THREE.GridHelper(160, 40, 0x2a323a, 0x161b21);
grid.position.y = 0.02;
grid.material.transparent = true;
grid.material.opacity = 0.6;
scene.add(grid);
scene.add(new THREE.HemisphereLight(0x99a3ad, 0x11151a, 0.7));
scene.add(new THREE.DirectionalLight(0xdfe8ee, 0.5).translateX(6).translateY(10).translateZ(4));

// Words are built after the page fonts are ready so the canvas measures real glyphs.
const wordGroup = new THREE.Group();
scene.add(wordGroup);

const drawWord = (spec) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSpec = `800 210px 'Mona Sans Var', 'Inter Var', sans-serif`;
  ctx.font = fontSpec;
  const width = Math.ceil(ctx.measureText(spec.text).width) + 120;
  const height = 340;
  canvas.width = width;
  canvas.height = height;
  ctx.font = fontSpec;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eef2e4';
  ctx.fillText(spec.text, 60, spec.sub ? height / 2 - 40 : height / 2);
  if (spec.sub) {
    ctx.font = `italic 400 72px 'Lora Var', Georgia, serif`;
    ctx.fillStyle = '#d8ff4a';
    ctx.fillText(spec.sub, 64, height / 2 + 94);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: width / height };
};

const WORDS = [
  { text: 'PARALLAX', sub: 'obj 01 · x −5.2 · z −6', pos: [-5.2, 3.1, -6], ry: Math.PI / 2, h: WORD_HEIGHT },
  { text: 'ANCHOR', sub: 'obj 02 · x +5.0 · z −17', pos: [5.0, 3.0, -17], ry: -Math.PI / 2, h: WORD_HEIGHT },
  { text: 'FOCUS', sub: 'obj 03 · x −4.8 · z −28', pos: [-4.8, 3.1, -28], ry: Math.PI / 2, h: WORD_HEIGHT },
  { text: 'SIGNAL', sub: null, pos: [0, 3.6, -46], ry: 0, h: FINAL_HEIGHT },
];

const anchorMat = new THREE.LineBasicMaterial({ color: 0xd8ff4a, transparent: true, opacity: 0.55 });
const ringMat = new THREE.MeshBasicMaterial({ color: 0xd8ff4a, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

const buildWords = () => {
  WORDS.forEach((spec) => {
    const { texture, aspect } = drawWord(spec);
    const slab = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.h * aspect, spec.h),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true })
    );
    slab.position.set(...spec.pos);
    slab.rotation.y = spec.ry;
    wordGroup.add(slab);
    // Anchor line from the slab down to its floor ring.
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(spec.pos[0], spec.pos[1] - spec.h / 2, spec.pos[2]),
        new THREE.Vector3(spec.pos[0], 0.03, spec.pos[2]),
      ]),
      anchorMat
    );
    wordGroup.add(line);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spec.pos[0], 0.03, spec.pos[2]);
    wordGroup.add(ring);
  });
};
if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load(`800 210px 'Mona Sans Var'`),
    document.fonts.load(`italic 400 72px 'Lora Var'`),
  ])
    .catch(() => {})
    .then(buildWords);
} else {
  buildWords();
}

const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      readout.textContent = `${String(Math.round(self.progress * TRAVEL)).padStart(2, '0')}m`;
    },
  },
});
timeline.to(state, { progress: 1, duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    // Standalone set: a timeline tween positioned at 0 still renders its start state
    // when the scrub sits exactly at 0, leaving the opening caption hidden in frame one.
    gsap.set(caption, { autoAlpha: 1, y: 0 });
  } else {
    timeline.fromTo(
      caption,
      { autoAlpha: 0, y: 22 },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
      stop - 0.12
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -14, duration: 0.06, ease: 'power2.in' }, stop + 0.16);
});

const cameraPos = new THREE.Vector3();
const target = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = state.progress;
  cameraPos.set(Math.sin(p * Math.PI) * 1.4, 2.7 + Math.sin(p * Math.PI) * 0.5, 7.5 - p * TRAVEL);
  target.set(cameraPos.x * 0.4, 2.8, cameraPos.z - 12);
  camera.position.copy(cameraPos);
  camera.lookAt(target);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
