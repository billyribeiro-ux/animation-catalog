/**
 * Helical staircase ascend. Sixty-four limestone steps spiral four turns around a dark
 * central column, with a brass handrail and balusters on the outer edge. Scroll scrubs the
 * camera up a matching helix just outside the rail; each step materialises (scales in) as
 * the camera approaches and the handrail draws in ahead of it via its draw range, so the
 * stair reads as continuously unfolding under the lens. A lantern light travels with the
 * camera; a skylight takes over at the top. Fully scroll-driven, settles cleanly.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the ascent lags behind the scroll
const STEPS = 64; // steps in the flight
const STEP_RISE = 0.5; // height gained per step
const TURNS = 4; // full revolutions of the helix
const COLUMN_R = 1.6; // central column radius
const STEP_LEN = 2.6; // step length along the radius
const STEP_W = 1.15; // step width along the helix
const CAM_R = 5.35; // camera helix radius
const GAZE_AHEAD = 0.075; // progress the camera looks ahead by
// ---------------------------------------------------------------------------------------------

const STEP_ANGLE = (Math.PI * 2 * TURNS) / STEPS;
const STEP_INNER = COLUMN_R + 0.05;
const STEP_MID = STEP_INNER + STEP_LEN / 2;
const RAIL_R = STEP_INNER + STEP_LEN - 0.2;
const TOP_Y = 0.55 + (STEPS - 1) * STEP_RISE;

const stage = document.querySelector('.stage');
const readoutEl = document.querySelector('[data-readout]');
const progressEl = document.querySelector('[data-progress]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1015');
scene.fog = new THREE.FogExp2('#0d1015', 0.03);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 120);
scene.add(camera);

const key = new THREE.DirectionalLight(0xffd9b0, 1.5);
key.position.set(10, 42, 4);
scene.add(key);
const hemi = new THREE.HemisphereLight(0x46505e, 0x14161a, 0.5);
scene.add(hemi);
const lantern = new THREE.PointLight(0xffc98a, 22, 17, 1.6);
lantern.position.set(0, 1.1, 0);
camera.add(lantern);

const stone = new THREE.MeshStandardMaterial({ color: 0xcbc2b0, roughness: 0.75, envMapIntensity: 0.25 });
const columnMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.3 });
const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.85, roughness: 0.35, envMapIntensity: 0.6 });

// --- Architecture -------------------------------------------------------------------------------
const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 40), new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.85 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const platform = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40), new THREE.MeshStandardMaterial({ color: 0x2e333c, roughness: 0.8 }));
platform.rotation.x = -Math.PI / 2;
platform.position.y = TOP_Y + 1.2;
scene.add(platform);

const column = new THREE.Mesh(new THREE.CylinderGeometry(COLUMN_R, COLUMN_R, TOP_Y + 3, 48), columnMat);
column.position.y = (TOP_Y + 3) / 2;
scene.add(column);
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2;
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, TOP_Y, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x201008, emissive: 0xff9a4a, emissiveIntensity: 1.1 })
  );
  strip.position.set(Math.cos(a) * (COLUMN_R + 0.03), TOP_Y / 2, Math.sin(a) * (COLUMN_R + 0.03));
  scene.add(strip);
}
const skylight = new THREE.Mesh(new THREE.CircleGeometry(3.6, 40), new THREE.MeshBasicMaterial({ color: 0xb8cce8, fog: false }));
skylight.rotation.x = Math.PI / 2;
skylight.position.y = TOP_Y + 4.4;
scene.add(skylight);

// --- Steps, balusters, rail -----------------------------------------------------------------------
const stepGeo = new THREE.BoxGeometry(STEP_LEN, 0.26, STEP_W);
const steps = new THREE.InstancedMesh(stepGeo, stone, STEPS);
scene.add(steps);
const balusterGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
const balusters = new THREE.InstancedMesh(balusterGeo, brass, STEPS);
scene.add(balusters);

class Helix extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const a = t * TURNS * Math.PI * 2;
    return target.set(Math.cos(a) * RAIL_R, 0.55 + t * STEPS * STEP_RISE + 1.02, Math.sin(a) * RAIL_R);
  }
}
const railGeo = new THREE.TubeGeometry(new Helix(), 260, 0.045, 8);
const railIndexCount = railGeo.index.count;
railGeo.setDrawRange(0, 0);
const rail = new THREE.Mesh(railGeo, brass);
scene.add(rail);

const dummy = new THREE.Object3D();
const updateInstances = (p) => {
  for (let i = 0; i < STEPS; i++) {
    const t = (i + 1) / (STEPS + 2);
    const s = THREE.MathUtils.smoothstep(p, t - 0.055, t);
    const a = i * STEP_ANGLE;
    const y = 0.55 + i * STEP_RISE;
    dummy.position.set(Math.cos(a) * STEP_MID, y, Math.sin(a) * STEP_MID);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(0.3 + 0.7 * s, 0.04 + 0.96 * s, 0.3 + 0.7 * s);
    dummy.updateMatrix();
    steps.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(a) * RAIL_R, y + 0.26 + 0.38 * s, Math.sin(a) * RAIL_R);
    dummy.scale.set(1, Math.max(0.02, 0.76 * s), 1);
    dummy.updateMatrix();
    balusters.setMatrixAt(i, dummy.matrix);
  }
  steps.instanceMatrix.needsUpdate = true;
  balusters.instanceMatrix.needsUpdate = true;
  const reveal = THREE.MathUtils.clamp((p + 0.05) * 1.08, 0, 1);
  railGeo.setDrawRange(0, Math.floor(reveal * 260) * 48);
};

// --- Scroll rig ---------------------------------------------------------------------------------
gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      progressEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, 0.1);
timeline.fromTo(
  captions[1],
  { autoAlpha: 0, yPercent: 12 },
  { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power2.out', immediateRender: false },
  0.7
);

// --- Frame loop ---------------------------------------------------------------------------------
const camPos = new THREE.Vector3();
const look = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = state.p;
  updateInstances(p);

  const y = 1.55 + p * (TOP_Y - 3.4);
  const theta = ((y - 0.55) / STEP_RISE) * STEP_ANGLE - 0.55;
  camPos.set(Math.cos(theta) * CAM_R, y, Math.sin(theta) * CAM_R);
  camera.position.copy(camPos);
  lantern.intensity = 4 + 18 * (1 - THREE.MathUtils.smoothstep(p, 0.82, 1));

  const yAhead = Math.min(TOP_Y, y + 3.2);
  const thetaAhead = ((yAhead - 0.55) / STEP_RISE) * STEP_ANGLE - 0.2;
  look.set(Math.cos(thetaAhead) * 2.9, yAhead - 0.7, Math.sin(thetaAhead) * 2.9);
  camera.lookAt(look);

  const step = Math.min(STEPS, Math.round(p * (STEPS - 1)) + 1);
  const level = Math.min(5, Math.floor(p * 4.999) + 1);
  const metres = ((y * 1.75)).toFixed(1);
  readoutEl.innerHTML = '<span>ascent · level ' + level + '</span>STEP ' + String(step).padStart(3, '0') + ' / 64 · ' + metres + ' M';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
