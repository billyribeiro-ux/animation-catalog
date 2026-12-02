/**
 * Scroll-scrubbed model rotation. A product section pins for several viewport heights while the
 * model turns a full revolution on its turntable. The angle comes from one scrubbed value, so
 * the readout and the instrument dial can be driven from the same number as the mesh.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the model lags behind the scroll
const TURNS = 1; // full revolutions across the pinned distance
const PIN_LENGTH = 5; // pinned distance, in viewport heights
const EASE = 'power1.inOut'; // close to linear so the turn reads evenly, softened at both ends
const FOV = 27; // a long lens, the way furniture is photographed
const CAMERA = [0, 1.05, 4.6];
const LOOK_AT = [0, 0.6, 0];
const FRAME_SHIFT = 0.04; // share of the viewport the model sits right of centre, clear of the copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const ring = document.querySelector('[data-ring]');
const degrees = document.querySelector('[data-degrees]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c2cfdc');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
camera.position.set(...CAMERA);
camera.lookAt(new THREE.Vector3(...LOOK_AT));

// A small procedural oak: fine rings along one axis, broad tonal bands across the other.
const woodTexture = () => {
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  let seed = 11;
  const bands = Array.from({ length: size + 2 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  for (let y = 0; y < size; y++) {
    const band = (bands[y] + bands[y + 1] + bands[y + 2]) / 3;
    for (let x = 0; x < size; x++) {
      const ringLine = Math.sin(y * 0.9 + Math.sin(x * 0.013) * 1.4) * 0.5 + 0.5;
      const shade = 0.9 + 0.05 * ringLine + 0.11 * band;
      const at = (y * size + x) * 4;
      image.data[at] = 214 * shade;
      image.data[at + 1] = 160 * shade;
      image.data[at + 2] = 100 * shade;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.6, 1);
  texture.anisotropy = 4;
  return texture;
};

const oak = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.52, metalness: 0 });
const steel = new THREE.MeshStandardMaterial({ color: '#1b1d21', roughness: 0.36, metalness: 0.7 });
const plinth = new THREE.MeshStandardMaterial({ color: '#aab8c8', roughness: 0.62, metalness: 0.05 });
const index = new THREE.MeshStandardMaterial({ color: '#e04a20', roughness: 0.45 });

// A rod through a list of points, every corner rounded to a fixed radius.
const rod = (points, radius, material) => {
  const corners = points.map((point) => new THREE.Vector3(...point));
  const path = new THREE.CurvePath();
  const last = corners.length - 2;
  for (let at = 0; at <= last; at++) {
    const from = corners[at];
    const to = corners[at + 1];
    const direction = to.clone().sub(from).normalize();
    const start = at === 0 ? from.clone() : from.clone().addScaledVector(direction, radius);
    const end = at === last ? to.clone() : to.clone().addScaledVector(direction, -radius);
    path.add(new THREE.LineCurve3(start, end));
    if (at < last) {
      const onward = corners[at + 2].clone().sub(to).normalize();
      path.add(new THREE.QuadraticBezierCurve3(end, to.clone(), to.clone().addScaledVector(onward, radius)));
    }
  }
  return new THREE.Mesh(new THREE.TubeGeometry(path, 120, 0.014, 10, false), material);
};

const model = new THREE.Group();

// One continuous rod per side: foot, up to the arm, back along it, then up behind the back.
for (const side of [-1, 1]) {
  model.add(
    rod(
      [
        [side * 0.36, 0, 0.3],
        [side * 0.36, 0.583, 0.27],
        [side * 0.36, 0.583, -0.24],
        [side * 0.36, 1.24, -0.41],
      ],
      0.07,
      steel,
    ),
  );
  model.add(
    rod(
      [
        [side * 0.36, 0, -0.27],
        [side * 0.36, 0.385, -0.27],
      ],
      0.02,
      steel,
    ),
  );
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.035, 0.54, 3, 0.012), oak);
  arm.position.set(side * 0.36, 0.608, 0.015);
  model.add(arm);
}
for (const depth of [0.2, -0.24]) {
  model.add(
    rod(
      [
        [-0.36, 0.385, depth],
        [0.36, 0.385, depth],
      ],
      0.02,
      steel,
    ),
  );
}
const seat = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.07, 0.56, 4, 0.028), oak);
seat.position.set(0, 0.43, 0);
model.add(seat);
const back = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.7, 0.07, 4, 0.03), oak);
back.position.set(0, 0.85, -0.36);
back.rotation.x = Math.atan2(0.12, 0.7);
model.add(back);

const turntable = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.045, 96), plinth);
turntable.position.y = -0.0225;
const mark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.09), index);
mark.position.set(0, 0.003, 0.68);
model.add(turntable, mark);
model.traverse((node) => {
  if (node.isMesh) {
    node.castShadow = true;
    node.receiveShadow = true;
  }
});
scene.add(model);

const key = new THREE.DirectionalLight('#fff6ea', 2.4);
key.position.set(-3, 6, 4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = key.shadow.camera.bottom = -2.2;
key.shadow.camera.right = key.shadow.camera.top = 2.2;
key.shadow.camera.near = 1;
key.shadow.camera.far = 16;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: '#182435', opacity: 0.26 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.046;
floor.receiveShadow = true;
scene.add(floor);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  const wide = width > 900;
  camera.setViewOffset(width, height, wide ? -FRAME_SHIFT * width : 0, wide ? 0 : height * 0.12, width, height);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

// The dial: a tick for every five degrees, a label for each side of the chair.
const SIDES = ['Front', 'Profile', 'Back', 'Profile'];
const labels = [];
const namespace = 'http://www.w3.org/2000/svg';
for (let at = 0; at < 72; at++) {
  const angle = (at * 5 * Math.PI) / 180;
  const outer = 94;
  const inner = at % 6 === 0 ? 76 : at % 2 === 0 ? 82 : 87;
  const tick = document.createElementNS(namespace, 'line');
  tick.setAttribute('x1', 100 + Math.sin(angle) * inner);
  tick.setAttribute('y1', 100 - Math.cos(angle) * inner);
  tick.setAttribute('x2', 100 + Math.sin(angle) * outer);
  tick.setAttribute('y2', 100 - Math.cos(angle) * outer);
  tick.setAttribute('class', at % 2 === 0 ? 'tick major' : 'tick');
  ring.appendChild(tick);
}
SIDES.forEach((name, at) => {
  const angle = (at * 90 * Math.PI) / 180;
  const label = document.createElementNS(namespace, 'text');
  label.setAttribute('class', 'side');
  label.textContent = name;
  label.dataset.x = 100 + Math.sin(angle) * 65;
  label.dataset.y = 100 - Math.cos(angle) * 65;
  ring.appendChild(label);
  labels.push(label);
});

// One scrubbed number: the scroll position, in degrees.
const spin = { angle: 0 };
gsap.to(spin, {
  angle: TURNS * 360,
  ease: EASE,
  scrollTrigger: {
    trigger: '[data-turntable]',
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});

renderer.setAnimationLoop(() => {
  const { angle } = spin;
  model.rotation.y = angle * (Math.PI / 180);
  degrees.textContent = `${String(Math.round(angle)).padStart(3, '0')}°`;
  // The scale turns under a fixed needle; the labels turn with it but stay upright, and the
  // one under the needle, the side of the chair facing the camera, is picked out in the accent.
  ring.setAttribute('transform', `rotate(${-angle} 100 100)`);
  const facing = ((Math.round(angle / 90) % 4) + 4) % 4;
  labels.forEach((label, at) => {
    label.setAttribute('transform', `translate(${label.dataset.x} ${label.dataset.y}) rotate(${angle})`);
    label.setAttribute('class', at === facing ? 'side active' : 'side');
  });
  renderer.render(scene, camera);
});
