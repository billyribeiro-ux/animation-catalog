/**
 * Scroll orbit. The camera circles a still life on a spherical path whose azimuth, elevation
 * and distance are keyed at three stops. Scroll picks a point between the stops and an ease on
 * every segment makes the camera settle on each one, where a caption is waiting for it.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const STOPS = [
  { azimuth: -38, elevation: 16, distance: 9.4 }, // three-quarter, wide
  { azimuth: 34, elevation: 31, distance: 6.8 }, // high and close
  { azimuth: 112, elevation: 8, distance: 10 }, // low, from behind
];
const DWELL = 0.85; // 1 brings the camera to a dead stop on every stop; lower keeps a slow drift
const FOV = 30; // a long lens keeps the sculpture from distorting
const TARGET = [0, 0.3, 0]; // the point the camera circles
const FRAME_SHIFT = 0.17; // share of the viewport the object sits right of centre, clear of the captions
const CAPTION_SPAN = 0.19; // scroll progress either side of a stop over which its caption shows
const CAPTION_FADE = 0.07; // progress spent fading a caption in or out
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const count = document.querySelector('[data-count]');
const marker = document.querySelector('[data-marker]');
const azimuthOut = document.querySelector('[data-azimuth]');
const elevationOut = document.querySelector('[data-elevation]');

const PAPER = '#ece5d8';
const DEG = Math.PI / 180;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER);
// The room environment is the only fill light: soft studio reflections with no extra lamps.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
const target = new THREE.Vector3(...TARGET);

const clay = new THREE.MeshStandardMaterial({ color: '#c4572c', roughness: 0.74 });
const sand = new THREE.MeshStandardMaterial({ color: '#e4d0aa', roughness: 0.82 });
const ink = new THREE.MeshStandardMaterial({ color: '#211d1b', roughness: 0.52 });
const brass = new THREE.MeshStandardMaterial({ color: '#c8963e', roughness: 0.3, metalness: 1 });

// The still life: a ring leaning back, a sphere in front of it, a rod through the middle.
const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.42, 48, 160), clay);
ring.position.set(-0.1, 0.66, -0.3);
ring.rotation.set(-0.34, 0.22, 0.08);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.66, 64, 48), sand);
ball.position.set(0.78, -0.58, 0.82);
const rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 3.3, 8, 16), brass);
rod.position.set(-0.3, 0.36, 0.06);
rod.rotation.set(0.1, 0, -0.66);
const base = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.22, 2.8, 4, 0.07), ink);
base.position.y = -1.36;
for (const mesh of [ring, ball, rod, base]) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

const key = new THREE.DirectionalLight('#fff3e0', 2.6);
key.position.set(-5, 8, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = key.shadow.camera.bottom = -5;
key.shadow.camera.right = key.shadow.camera.top = 5;
key.shadow.camera.near = 1;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
scene.add(key);

// A shadow-only floor: the group sits on the paper with no horizon line.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#4a2f1c', opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.48;
floor.receiveShadow = true;
scene.add(floor);

// A lens shift instead of moving the target: the sculpture is framed right without distortion.
const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width / height > 1.1;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? 0 : height * 0.2, width, height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap.to(move, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

const smooth = (value) => value * value * (3 - 2 * value);
// Dwell easing: mostly a smoothstep on each segment, so the camera slows into every stop and
// speeds up again after it. The remainder keeps a little linear motion through the stop.
const dwell = (progress) => {
  const scaled = progress * (STOPS.length - 1);
  const segment = Math.min(STOPS.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + DWELL * smooth(local) + (1 - DWELL) * local) / (STOPS.length - 1);
};

const pad = (value) => String(Math.round(value)).padStart(3, '0');

renderer.setAnimationLoop(() => {
  const along = dwell(move.progress);
  const index = Math.min(STOPS.length - 2, Math.floor(along));
  const from = STOPS[index];
  const to = STOPS[index + 1];
  const local = along - index;
  const azimuth = THREE.MathUtils.lerp(from.azimuth, to.azimuth, local);
  const elevation = THREE.MathUtils.lerp(from.elevation, to.elevation, local);
  const distance = THREE.MathUtils.lerp(from.distance, to.distance, local);

  camera.position.set(
    target.x + Math.sin(azimuth * DEG) * Math.cos(elevation * DEG) * distance,
    target.y + Math.sin(elevation * DEG) * distance,
    target.z + Math.cos(azimuth * DEG) * Math.cos(elevation * DEG) * distance,
  );
  camera.lookAt(target);

  // Each caption is up while the camera is on its stop and fades over the travel between stops.
  captions.forEach((caption, at) => {
    const stop = at / (captions.length - 1);
    const away = move.progress - stop;
    const alpha = THREE.MathUtils.clamp((CAPTION_SPAN - Math.abs(away)) / CAPTION_FADE, 0, 1);
    gsap.set(caption, { autoAlpha: alpha, y: (1 - alpha) * -16 * Math.sign(away || -1) });
  });

  count.textContent = String(Math.min(captions.length, Math.round(move.progress * (captions.length - 1)) + 1)).padStart(2, '0');
  // The diagram is a plan view: the dot starts at the first stop and moves round with the camera.
  marker.setAttribute('transform', `rotate(${STOPS[0].azimuth - azimuth} 29 29)`);
  azimuthOut.textContent = `${pad(azimuth)}°`;
  elevationOut.textContent = `${pad(elevation)}°`;

  renderer.render(scene, camera);
});
