/**
 * Assemblage. A hollow monument is enumerated as grid cells — perimeter walls, a sparse
 * interior lattice, an arched ground floor and a crown — and drawn with one InstancedMesh.
 * Every block starts scattered on a wide shell with a random rotation; one scroll-scrubbed
 * value drives each block home with its own delay (lower courses first, crown last) along a
 * small vertical arc, slerping its rotation back to identity. Scrolling up scatters it again.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the assembly lags behind the scroll
const FLOORS = 8; // storeys of the monument
const FOOTPRINT = 6; // cells per side
const CELL = 1.15; // grid pitch, world units
const BUILD_SPAN = 0.38; // scroll progress each block takes to fly in
const FLIGHT_ARC = 3.0; // peak height of the fly-in arc at its highest
const SCATTER_MIN = 14; // nearest scatter distance
const SCATTER_MAX = 30; // farthest scatter distance
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-phase]')];
const placedOut = document.querySelector('[data-placed]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101014');
scene.fog = new THREE.FogExp2('#101014', 0.02);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 220);

scene.add(new THREE.HemisphereLight(0x8a86a8, 0x241f2b, 0.7));
const key = new THREE.DirectionalLight(0xffd7ae, 2.4);
key.position.set(11, 15, 8);
scene.add(key);
const rim = new THREE.PointLight(0xff8a4d, 220, 70, 2);
rim.position.set(-13, 7, -11);
scene.add(rim);

// --- Enumerate the cells ----------------------------------------------------------------------
const cells = [];
const last = FOOTPRINT - 1;
for (let fy = 0; fy < FLOORS; fy++) {
  for (let gx = 0; gx < FOOTPRINT; gx++) {
    for (let gz = 0; gz < FOOTPRINT; gz++) {
      const crown = fy === FLOORS - 1;
      if (crown) {
        const inCrown = gx >= 1 && gx <= last - 1 && gz >= 1 && gz <= last - 1 && (gx === 1 || gx === last - 1 || gz === 1 || gz === last - 1);
        if (!inCrown) continue;
      } else if (fy === 0 && gz === last && (gx === 2 || gx === 3)) {
        continue; // the arch
      } else {
        const edge = gx === 0 || gx === last || gz === 0 || gz === last;
        if (edge) {
          if (fy > 2 && fy < FLOORS - 1 && Math.random() < 0.1) continue; // eroded gaps
        } else if (!((gx + gz) % 2 === 0 && fy < FLOORS - 2)) {
          continue; // sparse interior lattice
        }
      }
      cells.push([gx, fy, gz]);
    }
  }
}

const geometry = new THREE.BoxGeometry(CELL * 0.92, CELL * 0.92, CELL * 0.92);
const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.04 });
const blocks = new THREE.InstancedMesh(geometry, material, cells.length);
blocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
blocks.frustumCulled = false;
scene.add(blocks);

// Per-block flight data: scatter position, scatter rotation, target cell, delay, arc height.
const half = (FOOTPRINT - 1) / 2;
const data = cells.map(([gx, fy, gz]) => {
  const target = new THREE.Vector3((gx - half) * CELL, fy * CELL + CELL / 2, (gz - half) * CELL);
  const angle = Math.random() * Math.PI * 2;
  const radius = SCATTER_MIN + Math.random() * (SCATTER_MAX - SCATTER_MIN);
  const start = new THREE.Vector3(Math.cos(angle) * radius, 2 + Math.random() * 16, Math.sin(angle) * radius);
  const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  if (spin.lengthSq() < 1e-4) spin.set(0, 1, 0);
  const startQ = new THREE.Quaternion().setFromAxisAngle(spin.normalize(), Math.random() * Math.PI * 2);
  return {
    target,
    start,
    startQ,
    begin: (fy / (FLOORS - 1)) * 0.42 + Math.random() * 0.12,
    lift: FLIGHT_ARC * (0.4 + Math.random() * 0.8),
  };
});

const PALETTE = ['#c9a276', '#b57a52', '#e0cfb8', '#8f5b40'];
const tint = new THREE.Color();
for (let i = 0; i < cells.length; i++) {
  tint.set(Math.random() < 0.08 ? '#332f38' : PALETTE[Math.floor(Math.random() * PALETTE.length)]);
  tint.offsetHSL(0, 0, (Math.random() - 0.5) * 0.05);
  blocks.setColorAt(i, tint);
}
blocks.instanceColor.needsUpdate = true;

// Ground haze: a soft dark disc that seats the monument in the void.
const hazeCanvas = document.createElement('canvas');
hazeCanvas.width = hazeCanvas.height = 256;
{
  const g = hazeCanvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(6, 6, 9, 0.85)');
  grad.addColorStop(1, 'rgba(6, 6, 9, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}
const haze = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hazeCanvas), transparent: true, depthWrite: false })
);
haze.rotation.x = -Math.PI / 2;
haze.position.y = -0.7;
scene.add(haze);

// One scrubbed value drives every block, the camera and the readout.
const build = { progress: 0 };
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
timeline.to(build, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const lastCaption = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = lastCaption ? 1 : stop + 0.16;
  if (first) {
    timeline.set(caption, { autoAlpha: 1, yPercent: 0 }, 0);
  } else {
    timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.12);
    timeline.to(caption, { autoAlpha: 1, duration: Math.max(0.001, hidden - shown) }, shown);
  }
  if (!lastCaption) timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.07, ease: 'power2.in' }, hidden);
});

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ease = (t) => t * t * (3 - 2 * t);
const dummy = new THREE.Object3D();
const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const IDENTITY = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
let placedShown = '';

renderer.setAnimationLoop(() => {
  const p = build.progress;
  let placed = 0;
  for (let i = 0; i < data.length; i++) {
    const d = data[i];
    const t = Math.min(1, Math.max(0, (p - d.begin) / BUILD_SPAN));
    if (t >= 1) placed++;
    const e = easeInOut(t);
    pos.lerpVectors(d.start, d.target, e);
    pos.y += Math.sin(e * Math.PI) * d.lift;
    quat.slerpQuaternions(d.startQ, IDENTITY, e);
    dummy.position.copy(pos);
    dummy.quaternion.copy(quat);
    dummy.scale.copy(ONE);
    dummy.updateMatrix();
    blocks.setMatrixAt(i, dummy.matrix);
  }
  blocks.instanceMatrix.needsUpdate = true;

  const text = `${placed} / ${data.length}`;
  if (placedShown !== text) {
    placedShown = text;
    placedOut.textContent = text;
  }

  const e2 = ease(p);
  const angle = -0.55 + e2 * 0.95;
  const radius = 17.5 - p * 3.5;
  camera.position.set(Math.sin(angle) * radius, 4.2 + p * 4.4, Math.cos(angle) * radius);
  camera.lookAt(0, 4.4 + p * 1.6, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
