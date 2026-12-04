/**
 * Rubik layer twist solve. Two of the cube's layers twist so the face colours cascade
 * around the cubies, then the camera dives into the untouched front face and its yellow
 * colour expands as a circular wipe that fills the screen with the next view. The back
 * control contracts the wipe, re-homes every cubie and rewinds the timeline.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TWIST_DUR = 0.62; // seconds for one layer twist
const TWIST_EASE = 'back.out(1.55)';
const DIVE = { x: 0.9, y: 0.8, z: 4.7, at: 0.95, dur: 1.0 }; // camera push into the front face
const WIPE = { at: 1.3, dur: 0.9, ease: 'power3.in' }; // solved-colour circle wipe
const IDLE_YAW = 0.16; // radians per second of ambient cube yaw
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const solved = document.querySelector('[data-solved]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0e12');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight(0xfff2df, 1.5);
sun.position.set(6, 10, 8);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.25));

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 60);
const HOME_CAM = { x: 4.6, y: 3.2, z: 7.4 };
camera.position.set(HOME_CAM.x, HOME_CAM.y, HOME_CAM.z);

const plastic = new THREE.MeshStandardMaterial({ color: 0x191b20, roughness: 0.42, metalness: 0.08 });
const faces = {
  right: new THREE.MeshStandardMaterial({ color: 0xd8452c, roughness: 0.3 }),
  left: new THREE.MeshStandardMaterial({ color: 0x20605a, roughness: 0.3 }),
  bottom: new THREE.MeshStandardMaterial({ color: 0xece7dc, roughness: 0.32 }),
  front: new THREE.MeshStandardMaterial({ color: 0xf2c53d, roughness: 0.28 }),
  back: new THREE.MeshStandardMaterial({ color: 0x3e4664, roughness: 0.3 }),
};

// The cube: 27 cubies, each with coloured stickers only on its outward faces.
const cube = new THREE.Group();
scene.add(cube);
const geo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
const cubies = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      const mats = [
        x === 1 ? faces.right : plastic,
        x === -1 ? faces.left : plastic,
        y === 1 ? plastic : faces.bottom,
        y === -1 ? plastic : faces.bottom,
        z === 1 ? faces.front : plastic,
        z === -1 ? faces.back : plastic,
      ];
      const m = new THREE.Mesh(geo, mats);
      m.position.set(x, y, z);
      m.userData.home = m.position.clone();
      cube.add(m);
      cubies.push(m);
    }
  }
}

// Twist one layer: the nine cubies move onto a temporary arm, spin, then snap back to the grid.
const arms = [];
function twistLayer(axis, layer, dir, dur) {
  const arm = new THREE.Group();
  cube.add(arm);
  const members = cubies.filter((c) => Math.round(c.position[axis]) === layer);
  members.forEach((c) => arm.attach(c));
  const tween = gsap.to(arm.rotation, {
    [axis]: (dir * Math.PI) / 2,
    duration: dur,
    ease: TWIST_EASE,
    onComplete() {
      members.forEach((c) => {
        cube.attach(c);
        c.position.set(Math.round(c.position.x), Math.round(c.position.y), Math.round(c.position.z));
      });
      cube.remove(arm);
    },
  });
  arms.push({ group: arm, tween });
}

const tl = gsap.timeline({ paused: true });
tl.add(() => twistLayer('x', 1, 1, TWIST_DUR), 0);
tl.add(() => twistLayer('y', 1, -1, TWIST_DUR * 0.9), TWIST_DUR * 0.9);
tl.to(camera.position, { x: DIVE.x, y: DIVE.y, z: DIVE.z, duration: DIVE.dur, ease: 'power2.in' }, DIVE.at);
tl.fromTo(
  solved,
  { clipPath: 'circle(0% at 50% 50%)' },
  { clipPath: 'circle(120% at 50% 50%)', duration: WIPE.dur, ease: WIPE.ease },
  WIPE.at
);

let busy = false;
function play() {
  if (busy) return;
  busy = true;
  tl.play(0);
}
tl.eventCallback('onComplete', () => {
  busy = false;
});

function back() {
  if (busy) return;
  busy = true;
  tl.pause();
  gsap.to(solved, {
    clipPath: 'circle(0% at 50% 50%)',
    duration: 0.55,
    ease: 'power2.in',
    onComplete() {
      arms.forEach((a) => a.tween.kill());
      arms.forEach((a) => [...a.group.children].forEach((c) => cube.attach(c)));
      arms.length = 0;
      cubies.forEach((c) => {
        c.position.copy(c.userData.home);
        c.rotation.set(0, 0, 0);
      });
      tl.pause(0);
      busy = false;
    },
  });
}

stage.addEventListener('click', play);
document.querySelector('[data-solve]').addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', back);

let prev = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, (time - prev) / 1000 || 0);
  prev = time;
  cube.rotation.y += IDLE_YAW * dt;
  cube.rotation.x = Math.sin(time * 0.0004) * 0.05;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
