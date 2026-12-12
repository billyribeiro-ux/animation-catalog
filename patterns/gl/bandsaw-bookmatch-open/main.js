/**
 * Bandsaw book-match, scrubbed by scroll.
 *
 * A walnut flitch stands on edge on the sawmill table. The blade descends down the centre
 * line (sawdust arcs off the kerf), then the two halves tip outward about their outer bottom
 * edges like a book falling open, laying the two cut faces side by side. The cut faces carry
 * a canvas-painted cathedral grain anchored at the joint edge, so the opened pair mirrors.
 * Opening ramps the roughness down and the environment sheen up: the "oiled" reveal.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CUT_START = 0.1;      // scroll progress where the blade starts descending
const CUT_END = 0.42;       // blade fully through
const BLADE_LIFT_END = 0.7; // blade back up in the guide
const OPEN_START = 0.58;    // halves begin to swing
const OPEN_ANGLE = 1.43;    // final opening, radians (~82°)
const DUST_COUNT = 4200;
const GRAVITY = 8.5;
const OIL_ROUGH = 0.2;      // roughness of the cut faces once opened
const BOARD_W = 1.2;        // half width of the flitch
const BOARD_H = 2.0;        // flitch height
const BOARD_L = 5.6;        // flitch length
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));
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
scene.background = new THREE.Color('#14100d');
scene.fog = new THREE.Fog('#14100d', 15, 38);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);

// --- Painted walnut textures ------------------------------------------------------------------
function grainCanvas(withCathedrals) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = withCathedrals ? 768 : 512;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#5d3b22');
  grad.addColorStop(0.45, '#6d4829');
  grad.addColorStop(1, '#4c301b');
  x.fillStyle = grad;
  x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 240; i++) {
    x.strokeStyle = `rgba(${28 + Math.random() * 44 | 0}, ${16 + Math.random() * 26 | 0}, 9, ${0.05 + Math.random() * 0.13})`;
    x.lineWidth = 0.6 + Math.random() * 1.8;
    const y = Math.random() * c.height;
    x.beginPath();
    x.moveTo(0, y);
    for (let px = 0; px <= c.width; px += 64) x.lineTo(px, y + Math.sin(px * 0.008 + i * 1.7) * 3);
    x.stroke();
  }
  if (withCathedrals) {
    // Nested pointed arches anchored at the bottom edge (= the joint once opened).
    [512, 1024, 1536].forEach((cx) => {
      for (let i = 1; i <= 6; i++) {
        const w = 30 + i * 38;
        const h = 26 + i * 52;
        x.strokeStyle = `rgba(42, 23, 10, ${0.55 - i * 0.06})`;
        x.lineWidth = 2.6;
        x.beginPath();
        x.moveTo(cx - w, c.height - 2);
        x.quadraticCurveTo(cx - w * 0.52, c.height - h * 0.85, cx, c.height - h);
        x.quadraticCurveTo(cx + w * 0.52, c.height - h * 0.85, cx + w, c.height - 2);
        x.stroke();
      }
      x.fillStyle = 'rgba(30, 17, 8, 0.28)';
      x.beginPath();
      x.arc(cx, c.height - 20, 9, 0, Math.PI * 2);
      x.fill();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const cutTexL = grainCanvas(true);
const cutTexR = cutTexL.clone();
cutTexR.wrapS = THREE.RepeatWrapping;
cutTexR.repeat.x = -1;
cutTexR.needsUpdate = true;
const plainTex = grainCanvas(false);

// --- Workshop ---------------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.92, metalness: 0 })
);
floor.position.y = -1.05;
scene.add(floor);

const steel = new THREE.MeshStandardMaterial({ color: 0x8f939b, metalness: 0.85, roughness: 0.36, envMapIntensity: 0.8 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x4c4f55, metalness: 0.8, roughness: 0.5, envMapIntensity: 0.5 });

// Table with a blade slot down the middle (x = 0).
[[-1.14], [1.14]].forEach(([cx]) => {
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 9.2), steel);
  table.position.set(cx, -0.12, 0);
  scene.add(table);
});
[[-2.3], [2.3]].forEach(([cx]) => {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 8.6), darkSteel);
  leg.position.set(cx, -0.7, 0);
  scene.add(leg);
});

// Blade guide: column behind, arm reaching over the blade.
const column = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 0.6), darkSteel);
column.position.set(0, 2.5, -3.6);
scene.add(column);
const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 3.9), darkSteel);
arm.position.set(0, 4.85, -1.85);
scene.add(arm);

const bladeTex = (() => {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#767c83');
  g.addColorStop(0.5, '#dfe3e8');
  g.addColorStop(1, '#767c83');
  x.fillStyle = g;
  x.fillRect(0, 0, 16, 128);
  x.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 10; i++) x.fillRect(0, i * 13 + 2, 16, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  return tex;
})();
const blade = new THREE.Mesh(
  new THREE.BoxGeometry(0.03, 3.2, BOARD_L + 0.1),
  new THREE.MeshStandardMaterial({ map: bladeTex, metalness: 0.9, roughness: 0.25, envMapIntensity: 0.9 })
);
scene.add(blade);

// --- The flitch: two hinged halves ------------------------------------------------------------
const cutMatL = new THREE.MeshStandardMaterial({ map: cutTexL, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.35 });
const cutMatR = new THREE.MeshStandardMaterial({ map: cutTexR, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.35 });
const plainMat = new THREE.MeshStandardMaterial({ map: plainTex, roughness: 0.7, metalness: 0.03, envMapIntensity: 0.25 });
const endMat = new THREE.MeshStandardMaterial({ color: 0x3c2513, roughness: 0.85 });

function makeHalf(side) {
  // side -1: left board, hinged at its outer bottom edge, tips CCW (+) to open.
  const pivot = new THREE.Group();
  pivot.position.set(side * (BOARD_W + 0.02), 0, 0);
  const mats = [plainMat, plainMat, plainMat, endMat, endMat, endMat].slice();
  // face order: +x, -x, +y, -y, +z, -z ; the joint face is +x for the left half, -x for the right.
  if (side < 0) mats[0] = cutMatL;
  else mats[1] = cutMatR;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, BOARD_H, BOARD_L), mats);
  mesh.position.set(-side * (BOARD_W / 2), BOARD_H / 2, 0);
  pivot.add(mesh);
  // Clean grain overlay on the cut face (its own UV space).
  const face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_L, BOARD_H), side < 0 ? cutMatL : cutMatR);
  face.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  face.position.set(-side * (BOARD_W / 2 + 0.004), BOARD_H / 2, 0);
  pivot.add(face);
  scene.add(pivot);
  return pivot;
}
const halfL = makeHalf(-1);
const halfR = makeHalf(1);

// Kerf slit, anchored at the top of the standing flitch.
const kerfGeo = new THREE.BoxGeometry(0.034, 1, BOARD_L - 0.04);
kerfGeo.translate(0, -0.5, 0);
const kerf = new THREE.Mesh(kerfGeo, new THREE.MeshBasicMaterial({ color: 0x160e07 }));
kerf.position.set(0, BOARD_H + 0.02, 0);
kerf.scale.y = 0.001;
scene.add(kerf);

// --- Sawdust (ballistic GPU points) -----------------------------------------------------------
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT * 3);
for (let i = 0; i < DUST_COUNT; i++) {
  dustSeed[i * 3] = Math.random();
  dustSeed[i * 3 + 1] = Math.random();
  dustSeed[i * 3 + 2] = Math.random();
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));
const dustUniforms = {
  uTime: { value: 0 },
  uTip: { value: new THREE.Vector3(0, 2, 0) },
  uGain: { value: 0 },
  uGrav: { value: GRAVITY },
};
const dust = new THREE.Points(
  dustGeo,
  new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uGain;
      uniform float uGrav;
      uniform vec3 uTip;
      varying float vA;
      varying float vShade;
      void main() {
        float life = 0.9 + aSeed.x * 1.1;
        float t = mod(uTime * (0.85 + aSeed.y * 0.3) + aSeed.z * 13.0, life);
        vec3 sp = uTip + vec3((aSeed.x - 0.5) * 0.3, (aSeed.y - 0.5) * 0.5, (aSeed.z - 0.5) * ${(BOARD_L - 0.3).toFixed(1)});
        vec3 vel = vec3(0.3 + aSeed.y * 1.7, 1.5 + aSeed.z * 2.1, 1.1 + aSeed.x * 2.3);
        vec3 p = sp + vel * t;
        p.y -= uGrav * t * t;
        float a = uGain * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(life * 0.55, life, t));
        vA = a;
        vShade = aSeed.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (4.0 + t * 9.0) * (120.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      varying float vShade;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(0.8, 0.63, 0.41), vec3(0.62, 0.46, 0.27), vShade);
        gl_FragColor = vec4(col, a);
      }`,
  })
);
dust.frustumCulled = false;
scene.add(dust);

// --- Lights -----------------------------------------------------------------------------------
const keyLight = new THREE.SpotLight(0xffd9a8, 320, 44, 0.55, 0.6, 2);
keyLight.position.set(6, 9, 7);
scene.add(keyLight);
const coolFill = new THREE.DirectionalLight(0xbcc8d8, 0.5);
coolFill.position.set(-6, 5, 4);
scene.add(coolFill);
scene.add(new THREE.HemisphereLight(0x5a4a38, 0x140e09, 0.4));
const oilLight = new THREE.PointLight(0xffc98a, 0, 14, 2);
oilLight.position.set(0, 2.6, 1.4);
scene.add(oilLight);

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
  [3.4, 2.0, 6.1],
  [3.0, 1.8, 5.7],
  [0.5, 4.3, 6.4],
];
const CAM_TGT = [
  [0, 1.25, 0],
  [0, 1.05, 0],
  [0, 0.45, 0],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;

  // Blade travel
  const down = ramp(p, CUT_START, CUT_END);
  const up = ramp(p, 0.56, BLADE_LIFT_END);
  const bladeTravel = down * (1 - up);
  const bladeY = 4.0 - bladeTravel * 2.6;
  blade.position.y = bladeY;
  bladeTex.offset.y = -t * 2.4;

  // Kerf follows the blade tip
  const cutDepth = Math.max(0.001, bladeTravel * (BOARD_H + 0.16));
  kerf.scale.y = cutDepth;
  kerf.visible = bladeTravel > 0.01;

  // Open the halves
  const open = ramp(p, OPEN_START, 1);
  const theta = open * OPEN_ANGLE;
  halfL.rotation.z = theta;
  halfR.rotation.z = -theta;
  const deg = Math.round((theta * 180) / Math.PI);

  // Oil sheen on the cut faces + a warm interior light
  const sheen = open;
  cutMatL.roughness = 0.62 + (OIL_ROUGH - 0.62) * sheen;
  cutMatR.roughness = cutMatL.roughness;
  cutMatL.envMapIntensity = 0.35 + 0.85 * sheen;
  cutMatR.envMapIntensity = cutMatL.envMapIntensity;
  oilLight.intensity = 55 * sheen;

  dustUniforms.uTime.value = t;
  dustUniforms.uGain.value = bell(p, CUT_START + 0.02, CUT_START + 0.1, 0.5, 0.62);
  dustUniforms.uTip.value.set(0, bladeY - 1.6 + 0.1, 0);

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = String(deg).padStart(3, '0') + '°';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
