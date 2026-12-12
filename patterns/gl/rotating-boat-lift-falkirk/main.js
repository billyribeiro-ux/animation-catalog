/**
 * Rotating boat lift (Falkirk Wheel), scrubbed by scroll.
 *
 * Two water-filled gondolas hang from the ends of one steel arm on a central axle. Scroll
 * swings the arm a full half turn while each gondola counter-rotates to stay perfectly
 * level — the boat and its water never tilt. The arm holds docked at both ends: the lower
 * gondola seated in the basin pocket, the upper one flush with the aqueduct channel. Claw
 * tori, a lattice truss and support struts all rotate with the wheel.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TURN_START = 0.1;    // scroll progress where the arm begins to turn
const TURN_END = 0.9;      // scroll progress where the half turn completes
const WHEEL_R = 5.2;       // axle to gondola centre
const HUB_Y = 5.2;         // axle height
const GONDOLA_W = 3.6;
const GONDOLA_D = 2.3;
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const keyed = (p, table) => {
  const seg = Math.min(table.length - 2, Math.floor(p * (table.length - 1)));
  const t = p * (table.length - 1) - seg;
  const s = t * t * (3 - 2 * t);
  const a = table[seg];
  const b = table[seg + 1];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
};

const stageEl = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];
const CAP_WINDOWS = [
  [-0.5, -0.4, 0.34, 0.44],
  [0.4, 0.5, 0.84, 0.94],
  [0.9, 1.0, 2.0, 3.0],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9d0cd');
scene.fog = new THREE.Fog('#c9d0cd', 70, 240);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
const raw = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 28, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: raw(0x7f8b95) },
      uMid: { value: raw(0xb3bcc0) },
      uHorizon: { value: raw(0xd6dbd8) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uTop, smoothstep(0.18, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

// --- Materials --------------------------------------------------------------------------------
const steel = new THREE.MeshStandardMaterial({ color: 0xb6bcc2, metalness: 0.72, roughness: 0.36, envMapIntensity: 0.7 });
const lattice = new THREE.MeshStandardMaterial({ color: 0x798086, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.5 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x4a5054, metalness: 0.6, roughness: 0.55 });
const accent = new THREE.MeshStandardMaterial({ color: 0xd4572c, metalness: 0.3, roughness: 0.5 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x38707c, metalness: 0.08, roughness: 0.12, envMapIntensity: 0.8 });
const troughWater = new THREE.MeshStandardMaterial({ color: 0x2a6470, metalness: 0.25, roughness: 0.08, envMapIntensity: 1.1 });
const bankMat = new THREE.MeshStandardMaterial({ color: 0x6b6455, roughness: 1 });

// --- Ground and basin -------------------------------------------------------------------------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 160).rotateX(-Math.PI / 2), bankMat);
ground.position.y = -0.35;
scene.add(ground);
const basin = new THREE.Mesh(new THREE.PlaneGeometry(90, 50).rotateX(-Math.PI / 2), waterMat);
basin.position.y = 0.03;
scene.add(basin);
// Dock pocket pontoons
[[-2.1], [2.1]].forEach(([x]) => {
  const pontoon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 3.2), darkSteel);
  pontoon.position.set(x, -0.1, 0);
  scene.add(pontoon);
});
const quay = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.5, 3.2), darkSteel);
quay.position.set(4.2, -0.1, 0);
scene.add(quay);

// --- Aqueduct ---------------------------------------------------------------------------------
const aqCenterX = -8.45;
const aqLen = 13.1;
{
  const floor = new THREE.Mesh(new THREE.BoxGeometry(aqLen, 0.12, 2.3), steel);
  floor.position.set(aqCenterX, 10.72, 0);
  scene.add(floor);
  [[-1.06], [1.06]].forEach(([z]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(aqLen, 0.9, 0.16), steel);
    wall.position.set(aqCenterX, 11.12, z);
    scene.add(wall);
  });
  const channel = new THREE.Mesh(new THREE.BoxGeometry(aqLen - 0.2, 0.36, 2.0), troughWater);
  channel.position.set(aqCenterX, 10.62, 0);
  scene.add(channel);
  [-4.5, -8.5, -12.5].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 10.6, 12), lattice);
    pillar.position.set(x, 5.3, 0);
    scene.add(pillar);
  });
}

// --- The wheel --------------------------------------------------------------------------------
const wheel = new THREE.Group();
wheel.position.set(0, HUB_Y, 0);
scene.add(wheel);

const beam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11, 0.6), steel);
wheel.add(beam);
const axle = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.8, 20).rotateX(Math.PI / 2), steel);
wheel.add(axle);
[[-1.55], [1.55]].forEach(([z]) => {
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 14).rotateX(Math.PI / 2), darkSteel);
  cap.position.z = z;
  wheel.add(cap);
});
// Lattice truss between the arms
[[-3.4], [3.4]].forEach(([y]) => {
  const cross = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.28, 0.4), lattice);
  cross.position.y = y;
  wheel.add(cross);
});
[
  [2.3, 2.2, -0.55],
  [-2.3, 2.2, 0.55],
  [2.3, -2.2, 0.55],
  [-2.3, -2.2, -0.55],
].forEach(([x, y, rot]) => {
  const diag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.6, 0.16), lattice);
  diag.position.set(x, y, 0);
  diag.rotation.z = rot;
  wheel.add(diag);
});

// Claw arms: two tori wrapping each gondola, rotating with the wheel
const clawGeo = new THREE.TorusGeometry(1.7, 0.12, 10, 30, 2.0);
[[-WHEEL_R], [WHEEL_R]].forEach(([y]) => {
  const claw = new THREE.Group();
  claw.position.y = y;
  [[-1.28], [1.28]].forEach(([z]) => {
    const torus = new THREE.Mesh(clawGeo, steel);
    torus.position.z = z;
    torus.rotation.z = -2.57;
    claw.add(torus);
  });
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 10), darkSteel);
  claw.add(pin);
  wheel.add(claw);
});

// Support struts from ground to axle
const UP = new THREE.Vector3(0, 1, 0);
[
  [3.4, 1.8],
  [-3.4, 1.8],
  [3.4, -1.8],
  [-3.4, -1.8],
].forEach(([x, z]) => {
  const a = new THREE.Vector3(x, 0, z);
  const b = new THREE.Vector3(0, HUB_Y, 0);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, len, 10), lattice);
  strut.position.copy(a).addScaledVector(dir, 0.5);
  strut.quaternion.setFromUnitVectors(UP, dir.normalize());
  scene.add(strut);
});

// --- Gondolas (always level) ------------------------------------------------------------------
function makeGondola(withBoat) {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a939b, metalness: 0.6, roughness: 0.45, envMapIntensity: 0.6 });
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(GONDOLA_W, 0.12, GONDOLA_D), wallMat);
  bottom.position.y = -0.5;
  g.add(bottom);
  [[-1.73], [1.73]].forEach(([x]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, GONDOLA_D), wallMat);
    wall.position.set(x, 0, 0);
    g.add(wall);
  });
  // Far wall full height; camera-side wall cut away to a low lip so the water reads.
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(GONDOLA_W, 1.1, 0.14), wallMat);
  backWall.position.set(0, 0, -1.08);
  g.add(backWall);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(GONDOLA_W, 0.25, 0.14), wallMat);
  lip.position.set(0, -0.42, 1.08);
  g.add(lip);
  [[-1.75], [1.75]].forEach(([x]) => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, GONDOLA_D + 0.06), accent);
    trim.position.set(x, 0.55, 0);
    g.add(trim);
  });
  const water = new THREE.Mesh(new THREE.BoxGeometry(GONDOLA_W - 0.2, 0.3, GONDOLA_D - 0.2), troughWater);
  water.position.y = 0.35;
  g.add(water);
  if (withBoat) {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.75), new THREE.MeshStandardMaterial({ color: 0x2b4a5e, roughness: 0.5 }));
    hull.position.y = 0.5;
    g.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.6), accent);
    cabin.position.set(-0.2, 0.78, 0);
    g.add(cabin);
  }
  scene.add(g);
  return g;
}
const gondolaA = makeGondola(true); // starts in the basin
const gondolaB = makeGondola(true); // starts on the aqueduct

// --- Lights -----------------------------------------------------------------------------------
const warmSun = new THREE.DirectionalLight(0xffe6c0, 0.85);
warmSun.position.set(-28, 30, 20);
scene.add(warmSun);
const fillLight = new THREE.DirectionalLight(0xc2ccd0, 0.3);
fillLight.position.set(20, 12, 24);
scene.add(fillLight);
scene.add(new THREE.HemisphereLight(0xc2ccd0, 0x59605c, 0.85));

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
tl.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

function setCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const [in0, in1, out0, out1] = CAP_WINDOWS[i];
    const ain = ramp(p, in0, in1);
    const aout = ramp(p, out0, out1);
    const alpha = ain * (1 - aout);
    const dy = (1 - ain) * 26 - aout * 18;
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    el.style.transform = el.classList.contains('bc') ? `translate(-50%, ${dy.toFixed(1)}px)` : `translateY(${dy.toFixed(1)}px)`;
  }
}

const CAM_POS = [
  [10.6, 8.2, 13.8],
  [11.6, 7.6, 14.8],
  [10.6, 8.4, 13.8],
];
const CAM_TGT = [
  [0, 5.4, 0],
  [0, 5.6, 0],
  [0, 5.8, 0],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;

  // Half turn with a dwell at each dock
  const turnT = ramp(p, TURN_START, TURN_END);
  const phi = Math.PI * (turnT * turnT * (3 - 2 * turnT));
  wheel.rotation.z = phi;

  // Gondolas ride the arm ends but never rotate
  gondolaA.position.set(WHEEL_R * Math.sin(phi), HUB_Y - WHEEL_R * Math.cos(phi), 0);
  gondolaB.position.set(-WHEEL_R * Math.sin(phi), HUB_Y + WHEEL_R * Math.cos(phi), 0);
  const bob = Math.sin(t * 1.1) * 0.012;
  gondolaA.position.y += bob;
  gondolaB.position.y += bob;

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = String(Math.round((phi * 180) / Math.PI)).padStart(3, '0') + '°';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
