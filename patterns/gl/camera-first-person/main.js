/**
 * First-person corridor: scroll walks a camera down a fogged service tunnel. The travel is
 * scrubbed by one timeline; sway, head bob and an idle breath sell the walk, and a warm
 * vault door waits at the end of the run.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;     // seconds the walk lags behind the scroll
const LENGTH = 96;     // metres of tunnel
const WIDTH = 6;       // corridor width
const HEIGHT = 4.3;    // corridor height
const SEG = 8;         // metres between ribs and light strips
const EYE = 2.1;       // eye height
const SWAY = 0.9;      // metres of lateral drift across the walk
const BOB = 0.085;     // metres of head bob
const FOV = 74;
const FOG_NEAR = 7;
const FOG_FAR = 46;
// ---------------------------------------------------------------------------------------------

const INK = '#0a0e12';
const GLOW = '#6fe3ff';
const WARM = '#ffb26b';

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const railFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(INK);
scene.fog = new THREE.Fog(INK, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 140);

const structure = new THREE.MeshStandardMaterial({ color: '#28313a', roughness: 0.85, metalness: 0.15 });
const dark = new THREE.MeshStandardMaterial({ color: '#141a21', roughness: 0.9, metalness: 0.1 });
const glowMat = new THREE.MeshBasicMaterial({ color: GLOW });
const warmMat = new THREE.MeshBasicMaterial({ color: WARM });

// Shell: floor, ceiling, two long walls. Fog and background are the same colour, so the far
// end dissolves without a seam.
const span = LENGTH + 16;
const midZ = -LENGTH / 2 + 2;
const slab = (w, h, d, mat, x, y, z) => {
  const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  part.position.set(x, y, z);
  scene.add(part);
  return part;
};
slab(WIDTH + 0.8, 0.4, span, structure, 0, -0.2, midZ);
slab(WIDTH + 0.8, 0.4, span, structure, 0, HEIGHT + 0.2, midZ);
slab(0.4, HEIGHT + 0.8, span, structure, -WIDTH / 2, HEIGHT / 2, midZ);
slab(0.4, HEIGHT + 0.8, span, structure, WIDTH / 2, HEIGHT / 2, midZ);

const dummy = new THREE.Object3D();
const ribCount = Math.floor(LENGTH / SEG) + 1;
const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, HEIGHT, 0.45), dark, ribCount * 2);
for (let i = 0; i < ribCount; i++) {
  dummy.position.set(-WIDTH / 2 + 0.08, HEIGHT / 2, -i * SEG);
  dummy.updateMatrix();
  ribs.setMatrixAt(i * 2, dummy.matrix);
  dummy.position.set(WIDTH / 2 - 0.08, HEIGHT / 2, -i * SEG);
  dummy.updateMatrix();
  ribs.setMatrixAt(i * 2 + 1, dummy.matrix);
}
scene.add(ribs);

const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.06, SEG * 0.6), glowMat, ribCount);
for (let i = 0; i < ribCount; i++) {
  dummy.position.set(0, HEIGHT - 0.14, -(i * SEG + SEG * 0.5));
  dummy.updateMatrix();
  strips.setMatrixAt(i, dummy.matrix);
}
scene.add(strips);

const alcoveCount = 10;
const alcoves = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1.5, 1.0), glowMat, alcoveCount);
for (let i = 0; i < alcoveCount; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  dummy.position.set(side * (WIDTH / 2 - 0.3), 1.55, -(i * 9 + 6));
  dummy.updateMatrix();
  alcoves.setMatrixAt(i, dummy.matrix);
}
scene.add(alcoves);

const archCount = 4;
const arches = new THREE.InstancedMesh(new THREE.BoxGeometry(WIDTH + 0.5, 0.3, 0.5), structure, archCount);
for (let i = 0; i < archCount; i++) {
  dummy.position.set(0, HEIGHT - 0.4, -(i + 1) * 24);
  dummy.updateMatrix();
  arches.setMatrixAt(i, dummy.matrix);
}
scene.add(arches);

// The vault door at the far end: a dark slab, a warm disc and a cyan ring.
slab(WIDTH + 0.6, HEIGHT + 0.6, 0.9, dark, 0, HEIGHT / 2, -LENGTH - 0.45);
const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 40), warmMat);
disc.rotation.x = Math.PI / 2;
disc.position.set(0, 1.95, -LENGTH + 0.2);
scene.add(disc);
const doorRing = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.07, 10, 56), glowMat);
doorRing.position.set(0, 1.95, -LENGTH + 0.12);
scene.add(doorRing);

scene.add(new THREE.HemisphereLight('#33434f', '#0a0c10', 0.7));
[-18, -46, -74].forEach((z) => {
  const light = new THREE.PointLight(GLOW, 30, 26, 2);
  light.position.set(0, HEIGHT - 0.6, z);
  scene.add(light);
});
const vaultLight = new THREE.PointLight(WARM, 60, 34, 2);
vaultLight.position.set(0, 2.2, -LENGTH + 4);
scene.add(vaultLight);

// Dust for depth cues while the camera moves.
const DUST = 12000;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * (WIDTH - 0.6);
  dustPos[i * 3 + 1] = 0.15 + Math.random() * (HEIGHT - 0.4);
  dustPos[i * 3 + 2] = 3 - Math.random() * (LENGTH + 4);
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({ color: '#9fd8e8', size: 0.05, transparent: true, opacity: 0.5, depthWrite: false })
);
scene.add(dust);

// Dwell easing holds the walk at each caption stop.
const dwell = (p) => {
  const scaled = p * 2;
  const segment = Math.min(1, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / 2;
};

const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(railFill, { scaleX: self.progress });
      const metres = String(Math.round(self.progress * LENGTH)).padStart(3, '0');
      const zone = ['STACK A', 'STACK B', 'VAULT APPROACH'][Math.min(2, Math.floor(self.progress * 3))];
      readout.textContent = `${metres} m · ${zone}`;
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const last = index === captions.length - 1;
  timeline.fromTo(
    caption,
    { autoAlpha: 0, yPercent: 14 },
    { autoAlpha: 1, yPercent: 0, duration: index === 0 ? 0 : 0.08, ease: 'power2.out' },
    index === 0 ? 0 : stop - 0.08
  );
  if (!last) {
    timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, stop + 0.08);
  }
});

const lookTarget = new THREE.Vector3();
renderer.setAnimationLoop((time) => {
  const p = dwell(state.progress);
  const z = 4 - p * (LENGTH - 4);
  const swayX = Math.sin(p * Math.PI * 2.5) * SWAY;
  camera.position.set(
    swayX,
    EYE + Math.sin(p * Math.PI * 7) * BOB + Math.sin(time * 0.0016) * 0.02,
    z
  );
  lookTarget.set(swayX * 0.4, EYE - 0.18 + Math.sin(time * 0.0011) * 0.03, z - 9);
  camera.lookAt(lookTarget);
  camera.rotation.z += Math.cos(p * Math.PI * 2.5) * 0.02;
  dust.position.y = Math.sin(time * 0.00022) * 0.3;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
