/**
 * Hyperboloid lattice tower, erected by scroll.
 *
 * The tower is a true ruled surface: every member is a straight steel stick running from a
 * point on the bottom ring to a point on the top ring. At the top of the page the sticks
 * lean loose on the rings with zero twist; scrolling seats them and turns the upper ring
 * against the lower one, and the same straight sticks sweep out the curved hyperbolic grid.
 * The camera climbs the profile as the twist completes, and a slow gust sways the lattice
 * with drifting wind streaks while the sun comes up behind it.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const UNIT_M = 5;            // metres per world unit (24 units -> a 120 m tower)
const TOWER_H = 24;          // height of the lattice between the two rings
const R_BASE = 4.6;          // radius of the bottom ring
const R_TOP = 3.3;           // radius of the top ring
const TWIST_MAX = 1.35;      // radians the upper ring turns against the lower one
const TWIST_DEG = 77;        // the same twist, in degrees, for the readout
const MEMBERS = 32;          // straight sticks per family; two families cross
const SEAT_END = 0.45;       // scroll progress by which every loose stick has seated
const HOOPS = [0.55, 5, 9.5, 13.5, 17.2, 20.6, 23.9]; // heights of the ring beams
const CAM_STOPS = [
  [4.2, 5.0, 13.9],
  [1.6, 15.5, 13.4],
  [-2.2, 21.6, 13.3],
];
const TARGET_STOPS = [
  [-3.2, 5.15, 0],
  [-3.2, 17, 0],
  [-2.6, 23.4, 0],
];
const FOV = 38;
const SWAY = 0.5;            // crown drift, in world units, in a full gust
const STREAKS = 12;          // wind streaks combing through the mesh
// -----------------------------------------------------------------------------------------------

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smoothstep = (x) => x * x * (3 - 2 * x);
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const caps = [...document.querySelectorAll('[data-cap]')];
const twistEl = document.querySelector('[data-twist]');
const camEl = document.querySelector('[data-cam]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#191527');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 600);

// Dawn lighting: one low sun behind and left of the tower, a cool fill from the camera side.
const sunLight = new THREE.DirectionalLight(0xffa76e, 2.8);
sunLight.position.set(-60, 7, -75);
scene.add(sunLight);
const fillLight = new THREE.DirectionalLight(0x8a93b8, 0.4);
fillLight.position.set(22, 18, 30);
scene.add(fillLight);
scene.add(new THREE.HemisphereLight(0x3c4666, 0x261a12, 0.45));

// Sky dome: a vertex-coloured dawn gradient, from indigo overhead to amber at the horizon.
const dome = (() => {
  const geo = new THREE.SphereGeometry(260, 32, 24);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color('#2a3554');
  const cMid = new THREE.Color('#7a5a78');
  const cLow = new THREE.Color('#c97a5e');
  const cHor = new THREE.Color('#ff9d68');
  const cBelow = new THREE.Color('#241a1e');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const e = pos.getY(i) / 260;
    if (e < 0) c.copy(cBelow).lerp(cHor, Math.min(1, (e + 0.18) / 0.18));
    else if (e < 0.05) c.copy(cHor).lerp(cLow, e / 0.05);
    else if (e < 0.34) c.copy(cLow).lerp(cMid, (e - 0.05) / 0.29);
    else c.copy(cMid).lerp(cTop, Math.min(1, (e - 0.34) / 0.4));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
  );
  scene.add(mesh);
  return mesh;
})();

// The low sun itself: a soft additive glow hugging the horizon, left of the tower.
const sunSprite = (() => {
  const cnv = document.createElement('canvas');
  cnv.width = cnv.height = 128;
  const g = cnv.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 216, 170, 0.95)');
  grad.addColorStop(0.2, 'rgba(255, 172, 115, 0.42)');
  grad.addColorStop(0.5, 'rgba(255, 142, 92, 0.14)');
  grad.addColorStop(1, 'rgba(255, 130, 80, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  sprite.position.set(-70, 1.2, -155);
  sprite.scale.set(95, 95, 1);
  scene.add(sprite);
  return sprite;
})();

// Ground and a soft contact shadow under the tower.
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(150, 48),
  new THREE.MeshStandardMaterial({ color: '#191114', roughness: 0.96, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const shadow = (() => {
  const cnv = document.createElement('canvas');
  cnv.width = cnv.height = 256;
  const g = cnv.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.04;
  scene.add(mesh);
  return mesh;
})();

// Steel members: two families of straight sticks, one instanced box each, re-aimed per frame.
const steel = new THREE.MeshStandardMaterial({
  color: '#b9c2cc',
  metalness: 0.88,
  roughness: 0.5,
  envMapIntensity: 0.5,
});
const members = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, MEMBERS * 2);
members.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
members.frustumCulled = false;
const tintA = new THREE.Color('#dfe4ea');
const tintB = new THREE.Color('#aeb6c0');
for (let i = 0; i < MEMBERS * 2; i++) members.setColorAt(i, i < MEMBERS ? tintA : tintB);
members.instanceColor.needsUpdate = true;
scene.add(members);

// Concrete anchor pads under every stick base (the bases never move).
const anchors = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.34, 0.42, 0.5, 10),
  new THREE.MeshStandardMaterial({ color: '#2a2422', roughness: 0.9 }),
  MEMBERS * 2
);
anchors.frustumCulled = false;
{
  const m = new THREE.Matrix4();
  let index = 0;
  for (let family = 0; family < 2; family++) {
    const phase = family === 0 ? 0 : Math.PI / MEMBERS;
    for (let i = 0; i < MEMBERS; i++, index++) {
      const theta = (i / MEMBERS) * Math.PI * 2 + phase;
      m.makeTranslation(Math.cos(theta) * R_BASE, 0.25, Math.sin(theta) * R_BASE);
      anchors.setMatrixAt(index, m);
    }
  }
}
scene.add(anchors);

// Horizontal ring beams: they scale with the surface radius, so they trace the profile true.
const hoopGeo = new THREE.TorusGeometry(1, 0.016, 10, 72);
hoopGeo.rotateX(Math.PI / 2);
const hoopMat = new THREE.MeshStandardMaterial({
  color: '#cfd5dd',
  metalness: 0.85,
  roughness: 0.35,
  envMapIntensity: 0.7,
});
const hoops = HOOPS.map((z) => {
  const mesh = new THREE.Mesh(hoopGeo, hoopMat);
  mesh.userData.z = z;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
});

// Crown: a mast and a pulsing beacon above the top ring.
const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.6, 8), steel);
spike.position.y = 25.8;
spike.frustumCulled = false;
scene.add(spike);
const beaconMat = new THREE.MeshStandardMaterial({
  color: 0x2a0c08,
  emissive: 0xff4426,
  emissiveIntensity: 2,
  roughness: 0.5,
});
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), beaconMat);
beacon.position.y = 27.3;
scene.add(beacon);

// Wind streaks: short bright dashes drifting through and past the mesh.
const streaks = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: '#ffd9ad', transparent: true, opacity: 0.62, depthWrite: false }),
  STREAKS
);
streaks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
streaks.frustumCulled = false;
streaks.renderOrder = 5;
scene.add(streaks);
const windDir = new THREE.Vector3(0.9, 0, 0.44).normalize();
const windQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), windDir);
const streakData = [];
for (let i = 0; i < STREAKS; i++) {
  streakData.push({
    x: -16 + random() * 32,
    y: 6 + random() * 20,
    r: 0.5 + random() * 5,
    a: random() * Math.PI * 2,
    len: 1.6 + random() * 1.2,
    speed: 3 + random() * 3,
  });
}

// Surface radius of the ruled hyperboloid at height z for a ring twist of `twist`.
function radiusAt(z, twist) {
  const t = z / TOWER_H;
  const a = R_BASE + t * (R_TOP * Math.cos(twist) - R_BASE);
  const b = t * R_TOP * Math.sin(twist);
  return Math.hypot(a, b);
}

// Per-member lean, eased away as the sticks seat themselves on the rings.
const lean = [];
for (let i = 0; i < MEMBERS * 2; i++) lean.push((random() - 0.5) * 0.1);

const up = new THREE.Vector3(0, 1, 0);
const p0 = new THREE.Vector3();
const p1 = new THREE.Vector3();
const mid = new THREE.Vector3();
const dir = new THREE.Vector3();
const quat = new THREE.Quaternion();
const mat4 = new THREE.Matrix4();
const scaleV = new THREE.Vector3();

function placeMembers(tw, loose, gust) {
  const swayK = SWAY * gust;
  const swayBot = swayK * Math.pow(0.55 / TOWER_H, 1.8);
  const rBot = radiusAt(0.55, tw);
  let index = 0;
  for (let family = 0; family < 2; family++) {
    const s = family === 0 ? 1 : -1;
    const phase = family === 0 ? 0 : Math.PI / MEMBERS;
    const thick = family === 0 ? 0.058 : 0.044;
    for (let i = 0; i < MEMBERS; i++, index++) {
      const theta = (i / MEMBERS) * Math.PI * 2 + phase;
      const topTheta = theta + s * tw + lean[index] * loose;
      p0.set(Math.cos(theta) * rBot + swayBot * 0.9, 0.55, Math.sin(theta) * rBot + swayBot * 0.44);
      p1.set(Math.cos(topTheta) * R_TOP + swayK * 0.9, TOWER_H, Math.sin(topTheta) * R_TOP + swayK * 0.44);
      mid.addVectors(p0, p1).multiplyScalar(0.5);
      dir.subVectors(p1, p0);
      const len = dir.length();
      quat.setFromUnitVectors(up, dir.divideScalar(len));
      scaleV.set(thick, len, thick);
      mat4.compose(mid, quat, scaleV);
      members.setMatrixAt(index, mat4);
    }
  }
  members.instanceMatrix.needsUpdate = true;
}

// Scroll state lives on a plain object the render loop reads every frame.
const state = { p: 0 };

// Dwell easing: the camera lingers on each of the three framings, like the reference spline.
const dwell = (progress) => {
  const scaled = progress * 2;
  const segment = Math.min(1, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / 2;
};

const camPath = new THREE.CatmullRomCurve3(
  CAM_STOPS.map((stop) => new THREE.Vector3(...stop)),
  false,
  'centripetal'
);
const targetPath = new THREE.CatmullRomCurve3(
  TARGET_STOPS.map((stop) => new THREE.Vector3(...stop)),
  false,
  'centripetal'
);
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

// Crossfading captions on one scrubbed timeline; the fill tween spans the whole 0-1 range.
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      state.p = self.progress;
    },
  },
});
timeline.to(fillEl, { scaleX: 1, duration: 1 }, 0);
timeline.to(caps[0], { autoAlpha: 0, yPercent: -8, duration: 0.09, ease: 'power2.in' }, 0.25);
timeline.fromTo(
  caps[1],
  { autoAlpha: 0, yPercent: 10 },
  { autoAlpha: 1, yPercent: 0, duration: 0.09, ease: 'power2.out' },
  0.31
);
timeline.to(caps[1], { autoAlpha: 0, yPercent: -8, duration: 0.09, ease: 'power2.in' }, 0.7);
timeline.fromTo(
  caps[2],
  { autoAlpha: 0, yPercent: 10 },
  { autoAlpha: 1, yPercent: 0, duration: 0.09, ease: 'power2.out' },
  0.76
);

let lastT = 0;
let lastTwist = '';
let lastCam = '';
renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, t - lastT));
  lastT = t;

  const p = Math.min(1, Math.max(0, state.p));
  const k = Math.pow(smoothstep(p), 0.85);
  const tw = TWIST_MAX * k;
  const loose = 1 - sstep(0.04, SEAT_END, p);
  const gust = 0.6 + 0.4 * Math.sin(t * 0.55) * Math.sin(t * 0.23 + 1.7);
  const swayK = SWAY * gust;

  // The lattice: straight sticks re-aimed between the two rings, plus swaying hoops and mast.
  placeMembers(tw, loose, gust);
  for (const hoop of hoops) {
    const z = hoop.userData.z;
    const sw = swayK * Math.pow(z / TOWER_H, 1.8);
    hoop.position.set(sw * 0.9, z, sw * 0.44);
    hoop.scale.setScalar(radiusAt(z, tw) + 0.05);
  }
  const swayTop = swayK * Math.pow(25.8 / TOWER_H, 1.8);
  spike.position.set(swayTop * 0.9, 25.8, swayTop * 0.44);
  beacon.position.set(swayTop * 0.9, 27.3, swayTop * 0.44);
  beaconMat.emissiveIntensity = 1.6 + 1.4 * Math.sin(t * 2.2);

  // Steel brightens and tightens as the twist completes: the dawn shimmer.
  steel.roughness = 0.5 - 0.26 * k;
  steel.envMapIntensity = 0.5 + 0.85 * k;

  // Wind streaks drifting through the mesh.
  const streakPos = new THREE.Vector3();
  const streakScale = new THREE.Vector3();
  for (let i = 0; i < STREAKS; i++) {
    const s = streakData[i];
    s.x += (s.speed + gust * 2.2) * dt;
    if (s.x > 17) s.x -= 34;
    streakPos.set(s.x, s.y, Math.sin(s.a) * s.r);
    streakScale.set(s.len, 0.045, 0.045);
    mat4.compose(streakPos, windQuat, streakScale);
    streaks.setMatrixAt(i, mat4);
  }
  streaks.instanceMatrix.needsUpdate = true;

  // Camera ride, with dwell so each captured stop lands exactly on its framing.
  const d = Math.min(1, Math.max(0, dwell(p)));
  camPath.getPointAt(d, camPos);
  targetPath.getPointAt(d, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  // Readouts agree with the drawing: the ring twist in degrees, the camera height in metres.
  const twistText = String(Math.round(k * TWIST_DEG)).padStart(3, '0') + '\u00B0';
  const camText = '+' + String(Math.round(camPos.y * UNIT_M)).padStart(3, '0') + ' m';
  if (twistText !== lastTwist) {
    twistEl.textContent = twistText;
    lastTwist = twistText;
  }
  if (camText !== lastCam) {
    camEl.textContent = camText;
    lastCam = camText;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
