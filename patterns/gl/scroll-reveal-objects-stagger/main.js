/**
 * Staggered object reveal, scrubbed by scroll. Sixty-three parts of a pavilion — tiles,
 * a terracotta core, columns, ring beams, canopy slabs — each get a start time in the
 * scroll's 0..1 domain, ordered ground-up. Every frame each part solves its own local
 * progress and grows from its footprint with a back-out overshoot, so the building
 * assembles wave after wave as you scroll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the assembly lags behind the scroll
const ITEM_STAGGER = 0.0105; // scroll progress between successive part start times
const REVEAL_DURATION = 0.2; // progress a single part takes to grow in
const OVERSHOOT = 1.70158; // back-out overshoot; 0 gives a plain ease-out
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
scene.background = new THREE.Color('#e4e8ea');
scene.fog = new THREE.Fog('#e4e8ea', 22, 60);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(9.5, 5.6, 12.5);
camera.lookAt(0, 2.1, 0);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(40, 48),
  new THREE.MeshStandardMaterial({ color: 0xdadfe2, roughness: 1, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
scene.add(floor);

// One soft contact shadow under the whole structure.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shadowGradient = shadowCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
shadowGradient.addColorStop(0, 'rgba(24, 30, 34, 0.34)');
shadowGradient.addColorStop(1, 'rgba(24, 30, 34, 0)');
shadowCtx.fillStyle = shadowGradient;
shadowCtx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(13, 13),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.01;
scene.add(shadow);

scene.add(new THREE.HemisphereLight(0xf4f7f9, 0xb9bfc4, 0.95));
scene.add(new THREE.DirectionalLight(0xfff0d8, 1.35).translateX(14).translateY(20).translateZ(8));

// Build order: ground-up. Each part records its instanced mesh, slot, transform and start.
const ITEMS = [];
const dummy = new THREE.Object3D();
const concrete = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
const structure = new THREE.Group();
scene.add(structure);

const addLayer = (geometry, material, placements, tint) => {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  placements.forEach((placement, index) => {
    const order = ITEMS.length;
    if (tint) {
      const shade = new THREE.Color().setHSL(0.08, 0.05, 0.78 + ((order * 37) % 11) / 100);
      mesh.setColorAt(index, shade);
    }
    ITEMS.push({
      mesh,
      id: index,
      x: placement.x,
      baseY: placement.y,
      z: placement.z,
      ry: placement.ry || 0,
      h: geometry.parameters.height,
      start: order * ITEM_STAGGER,
    });
  });
  structure.add(mesh);
  return mesh;
};

// 1. Ground plane: 25 tiles.
const ring4 = [-3.7, -1.85, 0, 1.85, 3.7];
const tilePlacements = [];
ring4.forEach((x) => ring4.forEach((z) => tilePlacements.push({ x, y: 0.08, z })));
addLayer(new THREE.BoxGeometry(1.72, 0.16, 1.72), concrete, tilePlacements, true);

// 2. Core: one terracotta tower.
addLayer(
  new THREE.BoxGeometry(1.15, 2.5, 1.15),
  new THREE.MeshStandardMaterial({ color: 0xc4552e, roughness: 0.75, metalness: 0 }),
  [{ x: 0, y: 1.41, z: 0 }]
);

// 3. Columns: twelve around the perimeter.
const ring = [-2.775, -0.925, 0.925, 2.775];
const columnPlacements = [];
ring.forEach((x) =>
  ring.forEach((z) => {
    if (Math.abs(x) === 2.775 || Math.abs(z) === 2.775) columnPlacements.push({ x, y: 1.71, z });
  })
);
addLayer(new THREE.BoxGeometry(0.32, 3.1, 0.32), concrete, columnPlacements);

// 4. Ring beams: sixteen segments capping the columns.
const beamPlacements = [];
const beamOffsets = [-2.08, -0.69, 0.69, 2.08];
[-2.775, 2.775].forEach((edge) => {
  beamOffsets.forEach((t) => {
    beamPlacements.push({ x: t, y: 3.39, z: edge, ry: 0 });
    beamPlacements.push({ x: edge, y: 3.39, z: t, ry: Math.PI / 2 });
  });
});
addLayer(new THREE.BoxGeometry(1.78, 0.26, 0.3), concrete, beamPlacements);

// 5. Canopy: nine slabs.
const ring3 = [-1.85, 0, 1.85];
const canopyPlacements = [];
ring3.forEach((x) => ring3.forEach((z) => canopyPlacements.push({ x, y: 3.6, z })));
addLayer(new THREE.BoxGeometry(1.9, 0.14, 1.9), concrete, canopyPlacements, true);

const backOut = (t) => {
  const q = t - 1;
  return 1 + (OVERSHOOT + 1) * q * q * q + OVERSHOOT * q * q;
};
const clamp01 = (value) => Math.max(0, Math.min(1, value));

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
      stop - 0.1
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -14, duration: 0.05, ease: 'power2.in' }, stop + 0.14);
});

renderer.setAnimationLoop(() => {
  const p = state.progress;
  let built = 0;
  ITEMS.forEach((item) => {
    const local = clamp01((p - item.start) / REVEAL_DURATION);
    if (local >= 1) built++;
    const eased = backOut(local);
    const scaleY = Math.max(0.001, eased);
    dummy.position.set(item.x, item.baseY + (eased - 1) * (item.h / 2), item.z);
    dummy.scale.set(0.5 + 0.5 * eased, scaleY, 0.5 + 0.5 * eased);
    dummy.rotation.set(0, item.ry + (1 - eased) * 0.5, 0);
    dummy.updateMatrix();
    item.mesh.setMatrixAt(item.id, dummy.matrix);
  });
  ITEMS.forEach((item, index) => {
    if (index === 0 || ITEMS[index - 1].mesh !== item.mesh) item.mesh.instanceMatrix.needsUpdate = true;
  });
  readout.textContent = `${String(built).padStart(2, '0')} / ${ITEMS.length} parts`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
