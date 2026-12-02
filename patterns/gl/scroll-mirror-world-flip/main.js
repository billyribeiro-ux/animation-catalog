/**
 * Mirror world flip. The camera rolls a full 180 degrees around its view axis while climbing
 * from a warm dusk desert into its inverted twin hanging overhead. The twin is built geometry
 * (never a negative scale, so normals and winding stay correct): ground displacement flipped,
 * objects hung beneath the mirrored ground plane, cones turned to grow downward, cool palette.
 * Because the camera is rolled by the time it arrives, the mirrored world reads right side up.
 * Fog and background crossfade from warm dusk to cold mirror alongside the roll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.15; // seconds the roll lags behind the scroll
const SKY_HEIGHT = 64; // height of the mirrored world's ground plane
const WARM = { ground: '#c09a66', spire: '#6e4a30', rock: '#8a6844', pine: '#4a4632' };
const COOL = { ground: '#5e7898', spire: '#31415e', rock: '#3e4c6e', pine: '#2e3e5e' };
const FOG_A = new THREE.Color('#261820'); // warm dusk
const FOG_B = new THREE.Color('#0d1420'); // cold mirror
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
const fog = new THREE.Fog(FOG_A.clone(), 26, 240);
scene.fog = fog;
scene.background = FOG_A.clone();

// Camera inside a rig: the rig carries position and a fixed slight pitch, the roll group spins.
const rig = new THREE.Group();
rig.rotation.x = -0.09;
const rollGroup = new THREE.Group();
const camera = new THREE.PerspectiveCamera(47, window.innerWidth / window.innerHeight, 0.1, 800);
rollGroup.add(camera);
rig.add(rollGroup);
rig.position.set(0, 3.4, 38);
scene.add(rig);

let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Rolling terrain, flattened along the view corridor.
const hill = (x, z) => {
  const base =
    Math.sin(x * 0.021) * Math.cos(z * 0.024) * 4.4 +
    Math.sin(x * 0.047 + z * 0.033) * 1.7 +
    Math.cos(x * 0.01 - z * 0.014) * 2.6;
  const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z - 6), 14, 54);
  return base * (0.16 + 0.84 * flat);
};

const dummy = new THREE.Object3D();

function buildWorld(palette, mirror) {
  const group = new THREE.Group();
  const liftY = (y) => (mirror ? SKY_HEIGHT - y : y);

  // Ground: displacement flipped for the twin, so it hangs beneath its own ground plane.
  const geo = new THREE.PlaneGeometry(180, 260, 50, 74);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const worldZ = pos.getZ(i) - 40;
    const h = hill(x, worldZ);
    pos.setY(i, mirror ? -h : h);
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 1, flatShading: true }));
  ground.position.z = -40;
  if (mirror) ground.position.y = SKY_HEIGHT;
  group.add(ground);

  // Spires sink into the ground (or hang from it, in the twin).
  [[-10, -30, 11], [12, -44, 15], [-16, -58, 9], [6, -70, 12.5], [-4, -88, 10], [18, -96, 13], [-22, -110, 9.5]].forEach(([x, z, h]) => {
    const spire = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, h, 1.5),
      new THREE.MeshStandardMaterial({ color: palette.spire, roughness: 0.8, flatShading: true })
    );
    spire.position.set(x, liftY(hill(x, z) + h / 2 - 0.4), z);
    spire.rotation.set(0.02, 0.4 * Math.sign(x), 0.06 * (x > 0 ? -1 : 1));
    group.add(spire);
  });

  // Floating rocks: every third one drifts free of the ground.
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: palette.rock, roughness: 0.9, flatShading: true }),
    24
  );
  for (let i = 0; i < 24; i++) {
    const side = rnd() > 0.5 ? 1 : -1;
    const x = side * (8 + rnd() * 62);
    const z = -36 - rnd() * 104;
    const floating = i % 3 === 0;
    const s = 0.6 + rnd() * 1.6;
    const baseY = floating ? 3.5 + rnd() * 7 : hill(x, z) + s * 0.7;
    dummy.position.set(x, liftY(baseY), z);
    dummy.scale.setScalar(s);
    dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.frustumCulled = false;
  group.add(rocks);

  // Pines grow away from their own ground: flipped to grow downward inside the twin.
  const pines = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.2, 4.2, 5),
    new THREE.MeshStandardMaterial({ color: palette.pine, roughness: 1, flatShading: true }),
    40
  );
  for (let i = 0; i < 40; i++) {
    const side = rnd() > 0.5 ? 1 : -1;
    const x = side * (10 + rnd() * 58);
    const z = -30 - rnd() * 110;
    const s = 0.7 + rnd() * 1.5;
    dummy.position.set(x, liftY(hill(x, z) + 2.1 * s), z);
    dummy.scale.setScalar(s);
    dummy.rotation.set(mirror ? Math.PI : 0, rnd() * Math.PI, 0);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);
  }
  pines.frustumCulled = false;
  group.add(pines);

  scene.add(group);
}

buildWorld(WARM, false);
buildWorld(COOL, true);

// Sun for the desert, moon for the twin; both sit far away and ignore the fog.
const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd2a0', fog: false }));
sun.position.set(-46, 30, -100);
scene.add(sun);
const moon = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 16), new THREE.MeshBasicMaterial({ color: '#d9ecff', fog: false }));
moon.position.set(28, SKY_HEIGHT - 22, -120);
scene.add(moon);

// A sparse dome of stars wraps both worlds.
const starPos = new Float32Array(380 * 3);
for (let i = 0; i < 380; i++) {
  const az = rnd() * Math.PI * 2;
  const el = (rnd() - 0.5) * Math.PI;
  starPos[i * 3] = Math.cos(az) * Math.cos(el) * 420;
  starPos[i * 3 + 1] = Math.sin(el) * 420;
  starPos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 420;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: '#e9edff',
  size: 2.2,
  map: softDisc(),
  transparent: true,
  opacity: 0.45,
  depthWrite: false,
  fog: false,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

function softDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// The warm sun lights the desert; the cold key rises from below to light the twin.
const warmDir = new THREE.DirectionalLight('#ffb27a', 1.2);
warmDir.position.set(-30, 34, 42);
scene.add(warmDir);
const coolDir = new THREE.DirectionalLight('#9ec4ff', 0.4);
coolDir.position.set(26, -40, -38);
scene.add(coolDir);
scene.add(new THREE.HemisphereLight('#9a7a68', '#2e2a30', 0.5));
scene.add(new THREE.AmbientLight('#ffffff', 0.14));

// One timeline spans the track: roll progress 0-1 plus the caption fades; the rail keeps degrees.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 180)).padStart(3, '0')}°`;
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
      { autoAlpha: 0, yPercent: 12 },
      { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
      Math.max(0.02, stop - 0.11)
    );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
});

renderer.setAnimationLoop(() => {
  const p = state.progress;

  // Climb from just above the desert floor to just below the mirrored one, rolling all the way.
  // The pitch deepens with the roll so the arrival frame is filled by the mirrored landscape.
  rig.position.x = Math.sin(p * Math.PI) * 5;
  rig.position.y = 3.4 + (SKY_HEIGHT - 6.8) * p;
  rig.rotation.x = -0.09 - p * 0.12;
  rollGroup.rotation.z = p * Math.PI;
  camera.fov = 47 - Math.sin(p * Math.PI) * 5;
  camera.updateProjectionMatrix();

  // Atmosphere and light crossfade warm to cold with the roll.
  fog.color.lerpColors(FOG_A, FOG_B, p);
  scene.background.copy(fog.color);
  warmDir.intensity = 1.2 + (0.25 - 1.2) * p;
  coolDir.intensity = 0.4 + (1.25 - 0.4) * p;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
