/**
 * Multi-scene sequence. One continuous dolly travels three built scenes in order — desert
 * dunes under a low sun, a foggy island crossing, then a ringed planet in open space. The
 * scenes sit in one world along z; the trick is that background, fog colour and fog range are
 * keyed per chapter, so the next scene stays hidden in the haze until the camera is inside it,
 * then resolves as it approaches. Everything is scroll-keyed, so the frames settle cleanly.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const CAM_START = 26; // camera z in the first chapter
const CAM_END = -216; // camera z in the last chapter
const CHAPTERS = [
  { name: 'The Dunes', bg: '#eab388', fogNear: 24, fogFar: 118, sun: '#ffd2a0', sunI: 1.25, hemi: '#e8c9a8', hemiI: 0.55 },
  { name: 'The Crossing', bg: '#a8bcc8', fogNear: 16, fogFar: 88, sun: '#dfe8f0', sunI: 0.95, hemi: '#c4d4de', hemiI: 0.6 },
  { name: 'The Deep Field', bg: '#04060d', fogNear: 26, fogFar: 170, sun: '#a8c0e8', sunI: 0.55, hemi: '#3a4460', hemiI: 0.3 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fog = new THREE.Fog(CHAPTERS[0].bg, CHAPTERS[0].fogNear, CHAPTERS[0].fogFar);
scene.fog = fog;
scene.background = new THREE.Color(CHAPTERS[0].bg);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 600);

let seed = 13;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Chapter I: dunes, a low sun, scattered rocks -------------------------------------------
const dune = (x, z) => {
  const base =
    Math.sin(x * 0.05) * Math.cos(z * 0.06) * 3.2 +
    Math.sin(x * 0.11 + z * 0.07) * 1.4 +
    Math.cos(x * 0.02 - z * 0.03) * 2.2;
  const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z - 10), 10, 36);
  return base * (0.12 + 0.88 * flat);
};
const duneGeo = new THREE.PlaneGeometry(240, 150, 64, 44);
duneGeo.rotateX(-Math.PI / 2);
const dunePos = duneGeo.attributes.position;
for (let i = 0; i < dunePos.count; i++) {
  dunePos.setY(i, dune(dunePos.getX(i), dunePos.getZ(i) - 22));
}
duneGeo.computeVertexNormals();
const dunes = new THREE.Mesh(
  duneGeo,
  new THREE.MeshStandardMaterial({ color: '#d9a06b', roughness: 1, flatShading: true })
);
dunes.position.z = -22;
scene.add(dunes);

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(11, 24, 16),
  new THREE.MeshBasicMaterial({ color: '#ffdcae', transparent: true, fog: false })
);
sun.position.set(-34, 17, -78);
scene.add(sun);

const desertRocks = new THREE.InstancedMesh(
  new THREE.DodecahedronGeometry(1, 0),
  new THREE.MeshStandardMaterial({ color: '#a4713e', roughness: 0.95, flatShading: true }),
  14
);
const dummy = new THREE.Object3D();
[[10, -8, 2.6], [-14, -20, 3.2], [22, -34, 1.8], [-30, -46, 2.4], [8, -52, 1.4], [-6, -62, 2.0]].forEach(([x, z, s], i) => {
  dummy.position.set(x, dune(x, z) + s * 0.4, z);
  dummy.scale.setScalar(s);
  dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
  dummy.updateMatrix();
  desertRocks.setMatrixAt(i, dummy.matrix);
});
desertRocks.frustumCulled = false;
scene.add(desertRocks);

// --- Chapter II: water, island silhouettes ---------------------------------------------------
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 130),
  new THREE.MeshPhongMaterial({ color: '#2a5a74', specular: '#cfeaf6', shininess: 130 })
);
water.geometry.rotateX(-Math.PI / 2);
water.position.set(0, -0.5, -128);
scene.add(water);

const islands = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1, 1, 6),
  new THREE.MeshStandardMaterial({ color: '#5a6a74', roughness: 1, flatShading: true }),
  7
);
[[14, -112, 10, 20], [-18, -122, 13, 26], [30, -134, 8, 14], [-34, -146, 11, 22], [10, -152, 6, 12], [-8, -168, 9, 16], [26, -176, 12, 24]].forEach(
  ([x, z, r, h], i) => {
    dummy.position.set(x, h / 2 - 2.5, z);
    dummy.scale.set(r, h, r);
    dummy.rotation.set(0, rnd() * Math.PI, 0);
    dummy.updateMatrix();
    islands.setMatrixAt(i, dummy.matrix);
  }
);
islands.frustumCulled = false;
scene.add(islands);

// --- Chapter III: star field, ringed planet, moonlet -----------------------------------------
const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) {
  const az = rnd() * Math.PI * 2;
  const el = (rnd() - 0.5) * Math.PI;
  const r = 135 + rnd() * 20;
  starPos[i * 3] = Math.cos(az) * Math.cos(el) * r;
  starPos[i * 3 + 1] = 12 + Math.sin(el) * r;
  starPos[i * 3 + 2] = -230 + Math.sin(az) * Math.cos(el) * r;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: '#dfe8ff',
  size: 1.7,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  fog: false,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

const planet = new THREE.Mesh(
  new THREE.SphereGeometry(15, 40, 24),
  new THREE.MeshStandardMaterial({
    color: '#c47848',
    roughness: 0.85,
    emissive: '#4a2010',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0,
    fog: false,
  })
);
planet.position.set(-11, 19, -233);
scene.add(planet);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(21, 29.5, 56),
  new THREE.MeshBasicMaterial({ color: '#e2cba6', transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false })
);
ring.position.copy(planet.position);
ring.rotation.set(1.3, 0.15, 0.3);
scene.add(ring);

const moonlet = new THREE.Mesh(
  new THREE.SphereGeometry(3, 16, 12),
  new THREE.MeshStandardMaterial({ color: '#cfd6e0', roughness: 1, transparent: true, opacity: 0, fog: false })
);
moonlet.position.set(16, 6, -222);
scene.add(moonlet);

scene.add(new THREE.AmbientLight('#ffffff', 0.12));
const keyLight = new THREE.DirectionalLight(CHAPTERS[0].sun, CHAPTERS[0].sunI);
keyLight.position.set(-40, 50, 20);
scene.add(keyLight);
const hemi = new THREE.HemisphereLight(CHAPTERS[0].hemi, '#4a4038', CHAPTERS[0].hemiI);
scene.add(hemi);

const BGS = CHAPTERS.map((c) => new THREE.Color(c.bg));
const SUN_COLS = CHAPTERS.map((c) => new THREE.Color(c.sun));
const HEMI_COLS = CHAPTERS.map((c) => new THREE.Color(c.hemi));

// One timeline spans the track: progress 0-1 plus the caption fades; the rail keeps the chapter.
const state = { progress: 0 };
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
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) gsap.set(caption, { autoAlpha: 1 });
  else
    timeline.fromTo(
      caption,
      { autoAlpha: 0, yPercent: 18 },
      { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
      Math.max(0.02, stop - 0.1)
    );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -14, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
});

let chapterName = CHAPTERS[0].name;
renderer.setAnimationLoop(() => {
  const p = state.progress;
  const camZ = CAM_START + (CAM_END - CAM_START) * p;
  const sway = Math.sin(p * Math.PI * 2) * 2.4;
  camera.position.set(sway, 7.2, camZ);
  camera.lookAt(sway * 0.5, 6.4, camZ - 46);

  // Chapter keys sit at progress 0, 0.5 and 1; blend the environment between them.
  const x = Math.min(Math.max(p, 0), 1) * (CHAPTERS.length - 1);
  const i = Math.min(CHAPTERS.length - 2, Math.floor(x));
  const f = x - i;
  const bi = Math.min(i + 1, CHAPTERS.length - 1);
  fog.color.lerpColors(BGS[i], BGS[bi], f);
  scene.background.copy(fog.color);
  fog.near = CHAPTERS[i].fogNear + (CHAPTERS[bi].fogNear - CHAPTERS[i].fogNear) * f;
  fog.far = CHAPTERS[i].fogFar + (CHAPTERS[bi].fogFar - CHAPTERS[i].fogFar) * f;
  keyLight.color.lerpColors(SUN_COLS[i], SUN_COLS[bi], f);
  keyLight.intensity = CHAPTERS[i].sunI + (CHAPTERS[bi].sunI - CHAPTERS[i].sunI) * f;
  hemi.color.lerpColors(HEMI_COLS[i], HEMI_COLS[bi], f);
  hemi.intensity = CHAPTERS[i].hemiI + (CHAPTERS[bi].hemiI - CHAPTERS[i].hemiI) * f;

  // The desert sun fades as the coast comes in; space resolves out of the haze at the end.
  sun.material.opacity = THREE.MathUtils.clamp((camZ + 40) / 40, 0, 1);
  const spaceFade = THREE.MathUtils.clamp((-152 - camZ) / 26, 0, 1);
  starMat.opacity = spaceFade * 0.9;
  planet.material.opacity = spaceFade;
  ring.material.opacity = spaceFade * 0.75;
  moonlet.material.opacity = spaceFade;
  planet.rotation.y = 0.6 + p * 2.4;

  const name = f < 0.5 ? CHAPTERS[i].name : CHAPTERS[bi].name;
  if (name !== chapterName) {
    chapterName = name;
    readout.textContent = name;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
