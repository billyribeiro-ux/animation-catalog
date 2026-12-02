/**
 * Crane shot: the camera starts at eye level beside a glowing rotunda, then cranes straight
 * up over a night masterplan — radial avenues, a ring path, lanterns and low pavilions —
 * until the whole plan reads from above. Scroll drives the lift; the altimeter readout
 * tracks the rise.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;            // seconds the crane lags behind the scroll
const CAM_FROM = [7.8, 1.5, 9.8]; // eye level beside the rotunda
const CAM_TO = [1.4, 27.5, 4.2];  // top of the crane, looking straight down
const LOOK_FROM = [0, 2.6, 0];
const LOOK_TO = [0, 0, 0];
const FOV = 47;
const AVENUES = 8;            // radial avenues
const RING_R = 6.4;           // radius of the ring path
const AVENUE_IN = 2.5;        // radius where avenues leave the rotunda
const AVENUE_LEN = 11.5;      // length of one avenue
const LANTERN_ROWS = [4.4, 6.9, 9.4]; // lantern radii along each avenue
const BUILDINGS = 22;
const TREES = 60;
const FOG_NEAR = 18;
const FOG_FAR = 62;
const BG = '#0b0d15';
const GLOW = '#ffb46a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const alt = document.querySelector('[data-alt]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
// Fog and background share a colour with tone mapping off, so distance fades seamlessly.
scene.fog = new THREE.Fog(BG, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 220);

scene.add(new THREE.HemisphereLight(0x35405e, 0x0a0c12, 1.0));
const moon = new THREE.DirectionalLight(0x9db2dd, 1.0);
moon.position.set(-10, 18, 8);
scene.add(moon);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(70, 48),
  new THREE.MeshStandardMaterial({ color: '#12151f', roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// The rotunda at the centre of the plan.
const rotunda = new THREE.Mesh(
  new THREE.CylinderGeometry(2.3, 2.3, 1.15, 32),
  new THREE.MeshStandardMaterial({ color: '#1c2130', roughness: 0.8 })
);
rotunda.position.y = 0.575;
scene.add(rotunda);
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(2.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#232a3e', roughness: 0.7 })
);
dome.position.y = 1.15;
scene.add(dome);
const trim = new THREE.Mesh(
  new THREE.TorusGeometry(2.31, 0.06, 8, 64),
  new THREE.MeshBasicMaterial({ color: GLOW })
);
trim.rotation.x = Math.PI / 2;
trim.position.y = 1.2;
scene.add(trim);

// The ring path and the radial avenues, drawn as glowing lines on the ground.
const laneMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.7 });
const ringPath = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.05, 8, 96), laneMat);
ringPath.rotation.x = Math.PI / 2;
ringPath.position.y = 0.03;
scene.add(ringPath);
for (let k = 0; k < AVENUES; k++) {
  const angle = (k / AVENUES) * Math.PI * 2;
  const avenue = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, AVENUE_LEN), laneMat);
  avenue.position.set(Math.sin(angle) * (AVENUE_IN + AVENUE_LEN / 2), 0.03, Math.cos(angle) * (AVENUE_IN + AVENUE_LEN / 2));
  avenue.rotation.y = angle;
  scene.add(avenue);
}

let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Low pavilions between the avenues, each with a glowing roof beacon.
const buildings = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#1a1f2c', roughness: 0.85 }),
  BUILDINGS
);
const beacons = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.16, 0.1, 0.16),
  new THREE.MeshBasicMaterial({ color: GLOW }),
  BUILDINGS
);
const dummy = new THREE.Object3D();
for (let i = 0; i < BUILDINGS; i++) {
  const angle = ((i + 0.5) / AVENUES) * Math.PI * 2 + (random() - 0.5) * 0.24;
  const radius = 9 + random() * 8;
  const w = 0.7 + random() * 1.1;
  const h = 0.8 + random() * 1.6;
  const d = 0.7 + random() * 1.1;
  dummy.position.set(Math.sin(angle) * radius, h / 2, Math.cos(angle) * radius);
  dummy.rotation.set(0, angle, 0);
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  buildings.setMatrixAt(i, dummy.matrix);
  dummy.position.y = h + 0.08;
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  beacons.setMatrixAt(i, dummy.matrix);
}
scene.add(buildings, beacons);

// Dark conifers outside the plan.
const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.55, 1.5, 7),
  new THREE.MeshStandardMaterial({ color: '#202a22', roughness: 1 }),
  TREES
);
for (let i = 0; i < TREES; i++) {
  const angle = random() * Math.PI * 2;
  const radius = 15 + random() * 9;
  const s = 0.8 + random() * 1.6;
  dummy.position.set(Math.sin(angle) * radius, 0.75 * s, Math.cos(angle) * radius);
  dummy.rotation.set(0, random() * Math.PI, 0);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  trees.setMatrixAt(i, dummy.matrix);
}
scene.add(trees);

// Lanterns: a ring of sixteen plus three rows along every avenue.
const lanternPositions = [];
for (let k = 0; k < 16; k++) {
  const angle = (k / 16) * Math.PI * 2;
  lanternPositions.push([Math.sin(angle) * RING_R, Math.cos(angle) * RING_R]);
}
LANTERN_ROWS.forEach((row) => {
  for (let k = 0; k < AVENUES; k++) {
    const angle = (k / AVENUES) * Math.PI * 2;
    lanternPositions.push([Math.sin(angle) * row, Math.cos(angle) * row]);
  }
});
const lanterns = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.09, 8, 8),
  new THREE.MeshBasicMaterial({ color: GLOW }),
  lanternPositions.length
);
lanternPositions.forEach(([x, z], i) => {
  dummy.position.set(x, 0.3, z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  lanterns.setMatrixAt(i, dummy.matrix);
});
scene.add(lanterns);

// Sparse stars high above; unaffected by fog so the aerial frame keeps its sky.
const starGeo = new THREE.BufferGeometry();
const STAR_COUNT = 700;
const starPos = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const flat = Math.sqrt(1 - y * y);
  const r = 40 + random() * 50;
  starPos[i * 3] = flat * Math.cos(angle) * r;
  starPos[i * 3 + 1] = Math.abs(y) * r + 4;
  starPos[i * 3 + 2] = flat * Math.sin(angle) * r;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0x8fa0c0,
  size: 1.4,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
});
starMat.fog = false;
scene.add(new THREE.Points(starGeo, starMat));

// Scroll drives the crane. One tween of duration 1 so progress maps to the whole track.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const elevation = 1.5 + 26 * self.progress;
      alt.textContent = elevation.toFixed(1).padStart(5, '0') + ' M';
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on each stop and crossfade while the crane travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

const position = new THREE.Vector3();
const target = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = move.progress;
  position.set(
    CAM_FROM[0] + (CAM_TO[0] - CAM_FROM[0]) * p,
    CAM_FROM[1] + (CAM_TO[1] - CAM_FROM[1]) * p,
    CAM_FROM[2] + (CAM_TO[2] - CAM_FROM[2]) * p
  );
  target.set(
    LOOK_FROM[0] + (LOOK_TO[0] - LOOK_FROM[0]) * p,
    LOOK_FROM[1] + (LOOK_TO[1] - LOOK_FROM[1]) * p,
    LOOK_FROM[2] + (LOOK_TO[2] - LOOK_FROM[2]) * p
  );
  camera.position.copy(position);
  camera.lookAt(target);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
