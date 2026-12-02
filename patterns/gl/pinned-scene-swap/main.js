/**
 * Pinned scene swap. A WebGL stage stays put while text sections scroll past it. One scrubbed
 * timeline crossfades the whole look of the scene from one section to the next: backdrop colour,
 * the vessel's colour and finish, the lights, the camera, and which parts of the model exist.
 * Between crossfades the timeline simply holds, so every section rests on a finished frame.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the scene lags behind the scroll
const CROSSFADE = 0.12; // share of the whole scroll spent moving from one look to the next
// One entry per text section. camera is [azimuth, elevation] in degrees and a distance.
const GLAZES = [
  { ground: '#e6dfd0', body: '#efe8d9', light: '#fff1dc', roughness: 0.78, clearcoat: 0, rim: 0, keyAzimuth: -40, camera: [-28, 12, 8.4], lid: 0, collar: 0 },
  { ground: '#c5d3c8', body: '#86ae9b', light: '#eaf4ff', roughness: 0.3, clearcoat: 1, rim: 0, keyAzimuth: 35, camera: [42, 36, 5.6], lid: 0, collar: 0 },
  { ground: '#5e1b1f', body: '#4a1014', light: '#ffd2a8', roughness: 0.16, clearcoat: 1, rim: 1, keyAzimuth: 125, camera: [150, 8, 7.2], lid: 1, collar: 0 },
  { ground: '#141519', body: '#23252b', light: '#cfe0ff', roughness: 0.42, clearcoat: 0.6, rim: 1, keyAzimuth: 205, camera: [232, 22, 9], lid: 0, collar: 1 },
];
const RIM_STRENGTH = 4; // intensity of the back light when a look asks for rim: 1
const LID_LIFT = 0.95; // how far the lid rises above the lip when it appears
const FOV = 30;
const TARGET = [0, 1.3, 0];
const FRAME_SHIFT = 0.18; // share of the viewport the vessel sits right of centre, clear of the text
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const swatches = [...document.querySelectorAll('[data-swatches] span')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
const scene = new THREE.Scene();
// The scene background is the colour object itself, so tweening it repaints the page.
const ground = new THREE.Color(GLAZES[0].ground);
scene.background = ground;
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
const target = new THREE.Vector3(...TARGET);
const DEG = Math.PI / 180;

const lathe = (profile, segments = 96) => {
  const curve = new THREE.CatmullRomCurve3(
    profile.map(([radius, height]) => new THREE.Vector3(radius, height, 0)),
    false,
    'centripetal',
  );
  return new THREE.LatheGeometry(curve.getPoints(72), segments);
};

// The vessel and its two optional parts: a lift-off lid and a brass ring for the neck.
const body = new THREE.Color(GLAZES[0].body);
const glaze = new THREE.MeshPhysicalMaterial({ roughness: GLAZES[0].roughness, clearcoat: 0, clearcoatRoughness: 0.14, side: THREE.DoubleSide });
const lidGlaze = glaze.clone();
lidGlaze.transparent = true;
const brass = new THREE.MeshStandardMaterial({ color: '#d8a85a', roughness: 0.26, metalness: 1, transparent: true });

const vessel = new THREE.Mesh(
  lathe([
    [0.001, 0],
    [0.6, 0],
    [0.72, 0.05],
    [0.85, 0.55],
    [0.88, 1.0],
    [0.72, 1.55],
    [0.5, 1.95],
    [0.42, 2.25],
    [0.44, 2.5],
    [0.52, 2.62],
    [0.58, 2.68],
    [0.5, 2.7],
    [0.44, 2.62],
  ]),
  glaze,
);
const LIP = 2.7;
const lid = new THREE.Mesh(
  lathe([
    [0.001, 0],
    [0.47, 0],
    [0.5, 0.03],
    [0.44, 0.1],
    [0.3, 0.17],
    [0.12, 0.21],
    [0.07, 0.24],
    [0.085, 0.3],
    [0.07, 0.36],
    [0.02, 0.4],
    [0.001, 0.41],
  ]),
  lidGlaze,
);
lid.position.y = LIP;
const collar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 16, 96), brass);
collar.rotation.x = Math.PI / 2;
collar.position.y = 2.3;
for (const part of [vessel, lid, collar]) {
  part.castShadow = true;
  scene.add(part);
}
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.5, 96), new THREE.MeshStandardMaterial({ roughness: 0.92 }));
plinth.position.y = -0.25;
plinth.receiveShadow = true;
scene.add(plinth);

const light = new THREE.Color(GLAZES[0].light);
const key = new THREE.DirectionalLight('#ffffff', 2.6);
key.color = light;
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = key.shadow.camera.bottom = -4;
key.shadow.camera.right = key.shadow.camera.top = 4;
key.shadow.camera.near = 1;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
scene.add(key);
const rim = new THREE.DirectionalLight('#fff2dc', 0);
rim.position.set(1, 5, -7);
scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#000000', opacity: 0.24 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.501;
floor.receiveShadow = true;
scene.add(floor);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width > 760;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? 0 : height * 0.22, width, height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

// --- The swap ---------------------------------------------------------------------------------
// Everything the scene shows lives in a handful of values. The timeline tweens those values,
// all at the same moment for each hand-over, and holds everywhere else.
const first = GLAZES[0];
const state = {
  azimuth: first.camera[0],
  elevation: first.camera[1],
  distance: first.camera[2],
  keyAzimuth: first.keyAzimuth,
  roughness: first.roughness,
  clearcoat: first.clearcoat,
  rim: first.rim,
  lid: first.lid,
  collar: first.collar,
};
const channels = (hex) => {
  const color = new THREE.Color(hex);
  return { r: color.r, g: color.g, b: color.b };
};

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut', duration: CROSSFADE },
  scrollTrigger: {
    trigger: '[data-story]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
GLAZES.slice(1).forEach((glaze, at) => {
  // Each hand-over is centred on the boundary between two sections, so the new look is settled
  // by the time the new text reaches the middle of the viewport.
  const start = (at + 0.5) / (GLAZES.length - 1) - CROSSFADE / 2;
  timeline
    .to(
      state,
      {
        azimuth: glaze.camera[0],
        elevation: glaze.camera[1],
        distance: glaze.camera[2],
        keyAzimuth: glaze.keyAzimuth,
        roughness: glaze.roughness,
        clearcoat: glaze.clearcoat,
        rim: glaze.rim,
        lid: glaze.lid,
        collar: glaze.collar,
      },
      start,
    )
    .to(ground, channels(glaze.ground), start)
    .to(body, channels(glaze.body), start)
    .to(light, channels(glaze.light), start);
});
// A marker at the far end keeps the timeline a full unit long, so the last look holds to the bottom.
const end = { reached: 0 };
timeline.set(end, { reached: 1 }, 1);

// The text is ordinary flowing content. It only fades toward the edges of the viewport, so a
// section is at full strength exactly when its look is on screen.
gsap.utils.toArray('[data-step]').forEach((step) => {
  const panel = step.querySelector('.panel');
  gsap.fromTo(
    panel,
    { opacity: 0.1, y: 40 },
    { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: step, start: 'top 85%', end: 'top 35%', scrub: true } },
  );
  gsap.to(panel, { opacity: 0.08, y: -40, ease: 'none', scrollTrigger: { trigger: step, start: 'bottom 65%', end: 'bottom 15%', scrub: true } });
});

let shown = 0;
renderer.setAnimationLoop(() => {
  glaze.color.copy(body);
  glaze.roughness = state.roughness;
  glaze.clearcoat = state.clearcoat;
  lidGlaze.color.copy(body);
  lidGlaze.roughness = state.roughness;
  lidGlaze.clearcoat = state.clearcoat;
  lidGlaze.opacity = state.lid;
  lid.visible = state.lid > 0.002;
  lid.position.y = LIP + 0.04 + state.lid * LID_LIFT;
  collar.visible = state.collar > 0.002;
  brass.opacity = state.collar;
  collar.scale.setScalar(Math.max(0.001, state.collar));
  plinth.material.color.copy(ground).multiplyScalar(0.9);

  key.position.set(Math.sin(state.keyAzimuth * DEG) * 7, 8, Math.cos(state.keyAzimuth * DEG) * 7);
  rim.intensity = state.rim * RIM_STRENGTH;

  camera.position.set(
    target.x + Math.sin(state.azimuth * DEG) * Math.cos(state.elevation * DEG) * state.distance,
    target.y + Math.sin(state.elevation * DEG) * state.distance,
    target.z + Math.cos(state.azimuth * DEG) * Math.cos(state.elevation * DEG) * state.distance,
  );
  camera.lookAt(target);

  const active = Math.round(timeline.progress() * (GLAZES.length - 1));
  if (active !== shown) {
    shown = active;
    swatches.forEach((swatch, at) => swatch.classList.toggle('on', at === active));
  }

  renderer.render(scene, camera);
});
