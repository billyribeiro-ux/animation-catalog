/**
 * Scroll-scrubbed animation. All of the motion is one three.js AnimationClip: keyframe tracks
 * for each arm, the moon, the ring, the sun and the lean of the whole instrument. Scroll never
 * touches a mesh. It sets the AnimationMixer's time, the way a video scrubber seeks a clip, so
 * the poses are the same whether the clip is played, scrubbed or shipped inside a model file.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the clip time lags behind the scroll
const DURATION = 12; // length of the clip, in seconds
const KEYS_PER_TURN = 24; // keys baked into every revolution, so blending stays on the circle
const ORBITS = [
  { node: 'ArmFast', turns: 4, phase: 0 }, // phases are in revolutions
  { node: 'ArmMid', turns: 2.5, phase: 0.35 },
  { node: 'ArmSlow', turns: 1.5, phase: 0.7 },
  { node: 'ArmMoon', turns: 9, phase: 0.1 },
];
const RING_TURNS = 1; // the ring around the sun
const TILT = [0.44, 0.3, 0.1]; // radians the instrument leans toward the viewer at the start, middle and end
const YAW = 0.7; // radians the whole instrument turns over the clip
const PULSE = 0.12; // how much the sun swells on each beat
const BEATS = 8; // sun beats per clip
const EASE_KEYS = 48; // keys per clip for the eased tracks
const FOV = 32;
const CAMERA_DISTANCE = 12.4;
const CAMERA_ELEVATION = 26; // degrees above the horizon
const FRAME_SHIFT = 0.2; // share of the viewport the instrument sits right of centre
const FRAME_LIFT = 0.1; // share of the viewport it sits above centre, clear of the timeline
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lanes = document.querySelector('[data-lanes]');
const ruler = document.querySelector('[data-ruler]');
const timeline = document.querySelector('[data-timeline]');
const timeOut = document.querySelector('[data-time]');
const revOuts = [...document.querySelectorAll('[data-rev]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
const LOOK_AT = new THREE.Vector3(0, 0.75, 0);
const elevation = CAMERA_ELEVATION * (Math.PI / 180);
camera.position.set(0, LOOK_AT.y + Math.sin(elevation) * CAMERA_DISTANCE, Math.cos(elevation) * CAMERA_DISTANCE);
camera.lookAt(LOOK_AT);

const brass = new THREE.MeshStandardMaterial({ color: '#d9a84e', roughness: 0.28, metalness: 1 });
const lacquer = new THREE.MeshStandardMaterial({ color: '#1a1113', roughness: 0.32, metalness: 0.3 });
const sunMaterial = new THREE.MeshStandardMaterial({ color: '#ffd493', emissive: '#ff9a2e', emissiveIntensity: 2.4, roughness: 1 });

const rig = new THREE.Group();
rig.name = 'Rig';

// The instrument: a lacquered base, a column, a sun, and three arms that each carry a planet.
const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 96), lacquer);
base.position.y = -0.05;
const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.028, 12, 160), brass);
rim.rotation.x = Math.PI / 2;
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.0, 24), brass);
column.position.y = 0.5;
const sun = new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 32), sunMaterial);
sun.name = 'Sun';
sun.position.y = 1.12;
sun.add(new THREE.PointLight('#ffb15e', 18, 11, 2));
rig.add(base, rim, column, sun);

const PLANETS = [
  { node: 'ArmFast', reach: 0.98, height: 0.7, radius: 0.12, color: '#2d4fd0' },
  { node: 'ArmMid', reach: 1.44, height: 0.58, radius: 0.17, color: '#2a9a72' },
  { node: 'ArmSlow', reach: 1.86, height: 0.46, radius: 0.2, color: '#e05a44' },
];
const arms = {};
PLANETS.forEach(({ node, reach, height, radius, color }) => {
  const arm = new THREE.Group();
  arm.name = node;
  arm.position.y = height;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(reach, 0.024, 0.05), brass);
  bar.position.x = reach / 2;
  const counterweight = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), brass);
  counterweight.position.x = -0.16;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 12), brass);
  post.position.set(reach, 0.15, 0);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), new THREE.MeshStandardMaterial({ color, roughness: 0.26, metalness: 0.1 }));
  planet.position.set(reach, 0.34, 0);
  arm.add(bar, counterweight, post, planet);
  arms[node] = arm;
  rig.add(arm);
});
// The moon rides on its own little arm around the outer planet.
const moonArm = new THREE.Group();
moonArm.name = 'ArmMoon';
moonArm.position.set(PLANETS[2].reach, 0.34, 0);
const moonBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.012, 0.02), brass);
moonBar.position.set(0.19, 0.03, 0);
const moon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), new THREE.MeshStandardMaterial({ color: '#e9dcc3', roughness: 0.7 }));
moon.position.set(0.38, 0.03, 0);
moonArm.add(moonBar, moon);
arms.ArmSlow.add(moonArm);

// A tilted ring with three beads turns around the sun.
const ringPivot = new THREE.Group();
ringPivot.position.y = 1.12;
ringPivot.rotation.set(0.35, 0, 0.5);
const ring = new THREE.Group();
ring.name = 'Ring';
const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.013, 10, 128), brass);
band.rotation.x = Math.PI / 2;
ring.add(band);
for (let at = 0; at < 3; at++) {
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), brass);
  bead.position.set(Math.sin((at / 3) * Math.PI * 2) * 0.62, 0, Math.cos((at / 3) * Math.PI * 2) * 0.62);
  ring.add(bead);
}
ringPivot.add(ring);
rig.add(ringPivot);
scene.add(rig);

// A few fixed stars, for depth only.
const starPositions = new Float32Array(240 * 3);
let seed = 3;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let at = 0; at < 240; at++) {
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(1 - 2 * random());
  starPositions.set([Math.sin(phi) * Math.cos(theta) * 34, Math.cos(phi) * 30, Math.sin(phi) * Math.sin(theta) * 34 - 6], at * 3);
}
scene.add(
  new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPositions, 3)),
    new THREE.PointsMaterial({ color: '#f3dcc2', size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }),
  ),
);

// --- The clip ---------------------------------------------------------------------------------
// Every track is baked by sampling a pose function at a set of times. Orbits get a key every
// few degrees, so linear blending between neighbours follows the circle; the eased tracks get
// a key per frame of the clip.
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const ease = (value) => value * value * (3 - 2 * value);
const bake = (keys, pose) => {
  const times = new Float32Array(keys + 1);
  const size = pose(0).toArray().length;
  const values = new Float32Array((keys + 1) * size);
  for (let at = 0; at <= keys; at++) {
    const time = at / keys;
    times[at] = time * DURATION;
    pose(time).toArray(values, at * size);
  }
  return [times, values];
};
const orbitPose = ({ turns, phase }) => (time) => new THREE.Quaternion().setFromAxisAngle(UP, (phase + time * turns) * TAU);
// The lean passes through the poses in TILT, easing out of each one and into the next.
const leanAt = (time) => {
  const scaled = time * (TILT.length - 1);
  const at = Math.min(TILT.length - 2, Math.floor(scaled));
  return THREE.MathUtils.lerp(TILT[at], TILT[at + 1], ease(scaled - at));
};
const rigPose = (time) => new THREE.Quaternion().setFromEuler(new THREE.Euler(leanAt(time), YAW * time, 0));
const pulsePose = (time) => new THREE.Vector3(1, 1, 1).multiplyScalar(1 + (PULSE * (1 - Math.cos(time * BEATS * TAU))) / 2);

const tracks = ORBITS.map(({ node, ...orbit }) => new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, ...bake(Math.round(orbit.turns * KEYS_PER_TURN), orbitPose(orbit))));
tracks.push(new THREE.QuaternionKeyframeTrack('Ring.quaternion', ...bake(RING_TURNS * KEYS_PER_TURN, orbitPose({ turns: RING_TURNS, phase: 0 }))));
tracks.push(new THREE.QuaternionKeyframeTrack('Rig.quaternion', ...bake(EASE_KEYS, rigPose)));
tracks.push(new THREE.VectorKeyframeTrack('Sun.scale', ...bake(EASE_KEYS, pulsePose)));
const clip = new THREE.AnimationClip('orrery', DURATION, tracks);

const mixer = new THREE.AnimationMixer(rig);
mixer.clipAction(clip).play();

// --- The timeline readout ---------------------------------------------------------------------
// The lanes below the scene are drawn from the clip itself: one lane per track, one mark per key.
const TRACK_NAMES = { ArmFast: 'Mercury arm', ArmMid: 'Venus arm', ArmSlow: 'Earth arm', ArmMoon: 'Moon arm', Ring: 'Ring spin', Rig: 'Rig lean', Sun: 'Sun pulse' };
clip.tracks.forEach((track) => {
  const lane = document.createElement('div');
  lane.className = 'lane';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = TRACK_NAMES[track.name.split('.')[0]];
  const keys = document.createElement('span');
  keys.className = 'keys';
  const baked = track.times.length > 16;
  track.times.forEach((time) => {
    const key = document.createElement('i');
    if (baked) key.className = 'baked';
    key.style.left = `${(time / DURATION) * 100}%`;
    keys.appendChild(key);
  });
  lane.append(name, keys);
  lanes.appendChild(lane);
});
const playhead = document.createElement('div');
playhead.className = 'playhead';
lanes.appendChild(playhead);
// The ruler sits in the same grid as the lanes, so its ticks line up with the keys.
const scale = document.createElement('div');
ruler.appendChild(scale);
for (let second = 0; second <= DURATION; second++) {
  const tick = document.createElement('i');
  tick.style.left = `${(second / DURATION) * 100}%`;
  if (second % 2 === 0) tick.textContent = `${second} s`;
  scale.appendChild(tick);
}

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width > 760;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? FRAME_LIFT * height : 0, width, height);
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

const format = (value) => value.toFixed(2).padStart(5, '0');
const REVOLUTIONS = [ORBITS[0].turns, ORBITS[1].turns, ORBITS[2].turns];

renderer.setAnimationLoop(() => {
  // Scrub: the whole clip is evaluated at the scroll's time, never advanced by the clock.
  mixer.setTime(move.progress * DURATION);

  timeline.style.setProperty('--p', move.progress.toFixed(4));
  timeOut.textContent = format(move.progress * DURATION);
  revOuts.forEach((out, at) => (out.textContent = `${(move.progress * REVOLUTIONS[at]).toFixed(2)} rev`));

  renderer.render(scene, camera);
});
