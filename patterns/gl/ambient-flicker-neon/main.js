/**
 * Flickering neon: the word OPEN is bent from glowing glass tubes (TubeGeometry along
 * hand-laid single strokes) on a dark wall, with additive halo tubes and glow sprites behind
 * them. A master circuit buzzes and brownouts on a clock while the P has a stutter of its
 * own, so the tubes, the halos and the pool of light on the wall all breathe with the fault.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SCALE = 0.6;            // letter height in world units
const ADVANCE = 1.5;          // distance between letter origins, unscaled
const TUBE_RADIUS = 0.05;
const HALO_RADIUS = 0.15;
const BUZZ = 0.2;             // depth of the shimmer
const BUZZ_HZ = 47;           // shimmer rate
const BROWNOUT_EVERY = 2.3;   // seconds between whole-sign brownouts
const BROWNOUT_LEN = 0.28;    // how long one brownout lasts
const P_STUTTER_EVERY = 1.4;  // the P's own misbehaving cycle
const P_STUTTER_LEN = 0.55;   // how long the P misbehaves each cycle
const PINK = '#ff3d7d';
const CYAN = '#3fd8ff';
const GLOW = 1.8;             // overdrive on tube colors so tone mapping keeps a hot core
const SIGN = { x: 1.8, y: 0.4 }; // right of the copy block, clear of the paragraph
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const mainsOut = document.querySelector('[data-mains]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#090a0e');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 0.15, 5.6);

// Letter strokes, laid by hand in a unit box (y from -0.5 to 0.5), as neon benders do.
const circle = (count) => {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push([0.46 + Math.cos(a) * 0.46, Math.sin(a) * 0.5]);
  }
  return pts;
};
const STROKES = {
  O: { closed: true, paths: [circle(26)] },
  P: {
    closed: false,
    paths: [
      [
        [0.07, -0.5], [0.07, 0.44], [0.09, 0.5], [0.18, 0.53], [0.3, 0.52], [0.42, 0.45],
        [0.5, 0.34], [0.52, 0.24], [0.48, 0.13], [0.36, 0.06], [0.2, 0.03], [0.07, 0.04],
      ],
    ],
  },
  E: {
    closed: false,
    paths: [
      [[0.9, 0.5], [0.14, 0.48], [0.1, 0.4], [0.1, -0.4], [0.14, -0.5], [0.88, -0.5]],
      [[0.13, 0.0], [0.55, 0.0]],
    ],
  },
  N: { closed: false, paths: [[[0.08, -0.5], [0.08, 0.5], [0.88, -0.5], [0.88, 0.5]]] },
};

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const signGroup = new THREE.Group();
signGroup.position.set(SIGN.x, SIGN.y, 0);
scene.add(signGroup);

const glowTex = makeGlowTexture();
const letters = [];
'OPEN'.split('').forEach((ch, i) => {
  const spec = STROKES[ch];
  const group = new THREE.Group();
  group.position.x = (i - 1.5) * ADVANCE * SCALE;
  const tubeMat = new THREE.MeshBasicMaterial({ color: PINK });
  const haloMat = new THREE.MeshBasicMaterial({
    color: PINK, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  spec.paths.forEach((path) => {
    const pts = path.map(([x, y]) => new THREE.Vector3((x - 0.46) * SCALE, y * SCALE, 0));
    const curve = new THREE.CatmullRomCurve3(pts, spec.closed);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 72, TUBE_RADIUS, 10, spec.closed), tubeMat));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, HALO_RADIUS, 8, spec.closed), haloMat));
  });
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex, color: PINK, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(2.4 * SCALE, 1.9 * SCALE, 1);
  sprite.position.z = -0.1;
  group.add(sprite);
  signGroup.add(group);
  letters.push({ ch, tubeMat, haloMat, spriteMat });
});

// Cyan underline swoosh, steady except for a slow breathing.
const underlinePts = [];
for (let i = 0; i <= 14; i++) {
  const u = i / 14;
  underlinePts.push(new THREE.Vector3((-2.3 + u * 4.6) * SCALE, (-0.62 + Math.sin(u * Math.PI) * 0.1) * SCALE, 0));
}
const underlineCurve = new THREE.CatmullRomCurve3(underlinePts, false);
const underlineMat = new THREE.MeshBasicMaterial({ color: CYAN });
const underlineHaloMat = new THREE.MeshBasicMaterial({
  color: CYAN, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false,
});
signGroup.add(new THREE.Mesh(new THREE.TubeGeometry(underlineCurve, 64, TUBE_RADIUS, 10, false), underlineMat));
signGroup.add(new THREE.Mesh(new THREE.TubeGeometry(underlineCurve, 44, HALO_RADIUS * 0.9, 8, false), underlineHaloMat));
const underlineSpriteMat = new THREE.SpriteMaterial({
  map: glowTex, color: CYAN, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
});
const underlineSprite = new THREE.Sprite(underlineSpriteMat);
underlineSprite.scale.set(5.6 * SCALE, 1.3 * SCALE, 1);
underlineSprite.position.set(0, -0.6 * SCALE, -0.1);
signGroup.add(underlineSprite);

// Mounting cabinet and the wall it drinks light onto.
const cabinet = new THREE.Mesh(
  new THREE.BoxGeometry(5.1, 2.1, 0.16),
  new THREE.MeshStandardMaterial({ color: '#101218', roughness: 0.55, metalness: 0.35 })
);
cabinet.scale.setScalar(SCALE);
cabinet.position.set(0, -0.08 * SCALE, -0.32);
signGroup.add(cabinet);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 40),
  new THREE.MeshStandardMaterial({ color: '#161920', roughness: 0.92, metalness: 0 })
);
wall.position.set(0, 0, -0.8);
scene.add(wall);

const pool = new THREE.PointLight('#ff3d7d', 22, 16, 2);
pool.position.set(SIGN.x, SIGN.y, 1.4);
scene.add(pool);
const fill = new THREE.PointLight('#4a5d8f', 7, 26, 2);
fill.position.set(-4.5, 2.5, 3);
scene.add(fill);
scene.add(new THREE.HemisphereLight('#39415a', '#0a0b10', 0.55));

// Deterministic flicker: a shimmering master circuit with periodic brownouts, plus the P's
// own stutter of hard on/off bursts at the end of each of its cycles.
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const masterAt = (t) => {
  let b = 1 - BUZZ * hash(Math.floor(t * BUZZ_HZ));
  const phase = t % BROWNOUT_EVERY;
  if (phase < BROWNOUT_LEN) b *= 0.45 + 0.35 * hash(Math.floor(t * 80));
  return b;
};
const pAt = (t) => {
  const phase = t % P_STUTTER_EVERY;
  if (phase < P_STUTTER_LEN) {
    return hash(Math.floor(t * 30)) < 0.42 ? 0.15 : 0.8;
  }
  return 1;
};

const pink = new THREE.Color(PINK);
const cyan = new THREE.Color(CYAN);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const master = masterAt(t);
  const pB = pAt(t);
  for (const l of letters) {
    const b = master * (l.ch === 'P' ? pB : 1);
    l.tubeMat.color.copy(pink).multiplyScalar(GLOW * b);
    l.haloMat.opacity = 0.16 * b;
    l.spriteMat.opacity = 0.42 * b;
  }
  const calm = master * (0.85 + 0.15 * Math.sin(t * 2.1));
  underlineMat.color.copy(cyan).multiplyScalar(GLOW * calm);
  underlineHaloMat.opacity = 0.13 * calm;
  underlineSpriteMat.opacity = 0.3 * calm;
  pool.intensity = 22 * master * (0.8 + 0.2 * pB);
  pool.position.x = SIGN.x + Math.sin(t * 0.5) * 0.6;
  fill.position.x = -4.5 + Math.sin(t * 0.23 + 1.0) * 0.8;
  camera.position.set(0.4 + Math.sin(t * 0.13) * 0.14, 0.15 + Math.sin(t * 0.17) * 0.09, 5.6);
  camera.lookAt(1.3, 0.3, 0);
  mainsOut.textContent = `${Math.round(master * 100)}%`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
