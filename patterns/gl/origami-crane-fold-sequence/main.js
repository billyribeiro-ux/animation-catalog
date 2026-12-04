/**
 * Origami crane, folded by scroll.
 *
 * The crane is a hierarchy of seven flat parts, every part authored in the coordinates of
 * the flat sheet. Each part owns one hinge (a point and an axis in sheet space) and a final
 * fold angle; nesting wings under body halves and the head under the neck chains the hinge
 * matrices, so scrolling interpolates each crease through its own window and the sheet
 * becomes a crane through precise sequential rotations. Two-tone paper: cream tops, red
 * undersides, from a BackSide twin of every part.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WINDOWS = {
  bodyN: [0.04, 0.34],
  bodyS: [0.04, 0.34],
  neck: [0.3, 0.52],
  tail: [0.3, 0.52],
  head: [0.56, 0.7],
  wingN: [0.72, 0.98],
  wingS: [0.72, 0.98],
};
const FLAP = 0.07; // radians of the idle wing flap after the fold completes
const SCRUB = 0.4; // seconds the fold lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stepNumEl = document.querySelector('[data-stepnum]');
const stepTextEl = document.querySelector('[data-steptext]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae3d5');
scene.fog = new THREE.FogExp2('#eae3d5', 0.035);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a74, 1.0));
scene.add(new THREE.DirectionalLight(0xfff2e0, 1.7).translateX(4).translateY(6).translateZ(3));

// --- Parts, all authored flat in sheet coordinates (x right, z toward camera, y up) ------------
const FRONT = 0; // flat pose
const DEG = Math.PI / 180;

const PARTS = [
  {
    id: 'bodyN',
    outline: [[-0.9, 0], [0.9, 0], [0.9, -0.55], [-0.9, -0.55]],
    hinge: { c: [0, 0, 0], axis: [1, 0, 0], theta: -80 * DEG },
    parent: null,
  },
  {
    id: 'bodyS',
    outline: [[-0.9, 0.55], [0.9, 0.55], [0.9, 0], [-0.9, 0]],
    hinge: { c: [0, 0, 0], axis: [1, 0, 0], theta: 80 * DEG },
    parent: null,
  },
  {
    id: 'wingN',
    outline: [[-0.9, -0.55], [0.9, -0.55], [0.9, -1.4], [-0.9, -1.4]],
    hinge: { c: [0, 0, -0.55], axis: [1, 0, 0], theta: 84 * DEG },
    parent: 'bodyN',
  },
  {
    id: 'wingS',
    outline: [[-0.9, 1.4], [0.9, 1.4], [0.9, 0.55], [-0.9, 0.55]],
    hinge: { c: [0, 0, 0.55], axis: [1, 0, 0], theta: -84 * DEG },
    parent: 'bodyS',
  },
  {
    id: 'neck',
    outline: [[0.9, -0.55], [0.9, 0.55], [1.8, 0]],
    hinge: { c: [0.9, 0, 0], axis: [0, 0, 1], theta: 48 * DEG },
    parent: null,
  },
  {
    id: 'head',
    outline: [[1.45, -0.14], [1.45, 0.14], [1.8, 0]],
    hinge: { c: [1.45, 0, 0], axis: [0, 0, 1], theta: -84 * DEG },
    parent: 'neck',
  },
  {
    id: 'tail',
    outline: [[-0.9, 0.55], [-0.9, -0.55], [-1.8, 0]],
    hinge: { c: [-0.9, 0, 0], axis: [0, 0, 1], theta: -42 * DEG },
    parent: null,
  },
];

const frontMat = new THREE.MeshStandardMaterial({
  color: 0xf7f2e6,
  roughness: 0.72,
  metalness: 0,
  flatShading: true,
  side: THREE.FrontSide,
  envMapIntensity: 0.55,
});
const backMat = new THREE.MeshStandardMaterial({
  color: 0xd0614a,
  roughness: 0.8,
  metalness: 0,
  flatShading: true,
  side: THREE.BackSide,
  envMapIntensity: 0.4,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});

function buildGeometry(outline) {
  const verts = new Float32Array(outline.length * 3);
  outline.forEach(([x, z], i) => verts.set([x, 0, z], i * 3));
  const index = [];
  for (let i = 1; i < outline.length - 1; i++) index.push(0, i, i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geometry.setIndex(index);
  return geometry;
}

const byId = {};
for (const part of PARTS) {
  const geometry = buildGeometry(part.outline);
  part.mesh = new THREE.Mesh(geometry, frontMat);
  part.under = new THREE.Mesh(geometry, backMat);
  part.mesh.matrixAutoUpdate = false;
  part.under.matrixAutoUpdate = false;
  part.world = new THREE.Matrix4();
  part.hingeM = new THREE.Matrix4();
  scene.add(part.mesh, part.under);
  byId[part.id] = part;
}

// Soft contact shadow under the model
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      gl_FragColor = vec4(vec3(0.1, 0.085, 0.07), smoothstep(1.0, 0.15, d) * 0.3);
    }
  `,
});
const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40), shadowMat);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -1.32;
scene.add(shadow);

// --- Scroll choreography ----------------------------------------------------------------------
const STEPS = [
  [0.0, 'Flat sheet — every crease still sleeping'],
  [0.04, '01 · valley fold the keel halves down'],
  [0.3, '02 · raise the neck and the tail'],
  [0.56, '03 · reverse-fold the head down'],
  [0.72, '04 · set the wings, let it rest'],
];

const state = { p: 0, az: -0.25, el: 2.0 };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readoutEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: self.progress });
      let step = STEPS[0];
      for (const s of STEPS) if (self.progress >= s[0]) step = s;
      stepNumEl.textContent = String(STEPS.indexOf(step)).padStart(2, '0');
      stepTextEl.textContent = step[1];
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(state, { az: 0.42, el: 2.6, ease: 'none', duration: 1 }, 0);

// --- Fold update ------------------------------------------------------------------------------
const TMP_T = new THREE.Matrix4();
const TMP_R = new THREE.Matrix4();
const AXIS = new THREE.Vector3();
const rootM = new THREE.Matrix4();

function hingeMatrix(part, theta) {
  const [cx, cy, cz] = part.hinge.c;
  part.hingeM.makeTranslation(-cx, -cy, -cz);
  TMP_R.makeRotationAxis(AXIS.set(...part.hinge.axis), theta);
  part.hingeM.premultiply(TMP_R);
  TMP_T.makeTranslation(cx, cy, cz);
  part.hingeM.premultiply(TMP_T);
}

function fold(p, t) {
  const wingDone = clamp01((p - 0.97) / 0.03);
  const flap = Math.sin(t * 1.5) * FLAP * wingDone;
  rootM.makeTranslation(0, Math.sin(t * 0.8) * 0.02, 0);
  for (const part of PARTS) {
    const win = WINDOWS[part.id] ?? [0, 0.001];
    let theta = part.hinge.theta * easeInOut(clamp01((p - win[0]) / (win[1] - win[0])));
    if (part.id === 'wingN' || part.id === 'wingS') theta += flap;
    hingeMatrix(part, theta);
    const parent = part.parent ? byId[part.parent].world : rootM;
    part.world.multiplyMatrices(parent, part.hingeM);
    part.mesh.matrix.copy(part.world);
    part.under.matrix.copy(part.world);
  }
  camera.position.set(Math.sin(state.az) * 4.2, state.el, Math.cos(state.az) * 4.2);
  camera.lookAt(0, -0.15, 0);
  renderer.render(scene, camera);
}

fold(0, 0); // first frame synchronously: the flat sheet

const clock = new THREE.Clock();
function frame() {
  fold(state.p, clock.getElapsedTime());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
