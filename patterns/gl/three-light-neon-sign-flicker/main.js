/**
 * Neon sign flicker. Lettering is built as bent glass tubes: each letter is a set of stroke
 * polylines turned into TubeGeometry along rounded Catmull-Rom curves and mounted on a brick
 * wall. Every tube glows through bloom (HDR basic materials), flickers with a layered sine
 * buzz and suffers dropouts; the E has the bad connection and dies more often. A point light
 * in front of the sign pulses with the letters so the wall spills their colour.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const TUBE_RADIUS = 0.055; // glass tube radius
const LETTER_SCALE = 1.12; // overall sign scale
const LETTER_GAP = 1.42; // distance between letter origins
const SIGN_Y = 3.35; // centre height of the letters on the wall
const BUZZ_SPEED = 21; // frequency of the main buzz component
const FAULTY = 'E'; // the letter with the bad connection
const LETTER_COLOR = [1.9, 0.22, 0.52]; // HDR pink-red of the letter tubes
const BORDER_COLOR = [0.16, 1.15, 1.75]; // HDR cyan of the border tube
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const voltEl = document.querySelector('[data-volt]');
const faultEl = document.querySelector('[data-fault]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1); // bloom runs in software here
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0908');
scene.fog = new THREE.Fog('#0b0908', 14, 30);
scene.add(new THREE.AmbientLight(0x2a2024, 0.9)); // so the brick wall is barely there, not void

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 2.7, 8.6);

// Brick wall behind the sign, drawn on a canvas.
const brickCanvas = document.createElement('canvas');
brickCanvas.width = 512;
brickCanvas.height = 512;
const bctx = brickCanvas.getContext('2d');
bctx.fillStyle = '#17110d';
bctx.fillRect(0, 0, 512, 512);
const bw = 96;
const bh = 34;
for (let row = 0; row * bh < 512; row++) {
  const offset = row % 2 ? bw / 2 : 0;
  for (let col = -1; col * bw + offset < 512 + bw; col++) {
    const shade = 18 + Math.floor(((row * 7 + col * 13) % 5) * 4);
    bctx.fillStyle = `rgb(${shade + 12}, ${shade + 2}, ${shade})`;
    bctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
  }
}
const brickTexture = new THREE.CanvasTexture(brickCanvas);
brickTexture.wrapS = brickTexture.wrapT = THREE.RepeatWrapping;
brickTexture.repeat.set(3, 2);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 16),
  new THREE.MeshStandardMaterial({ map: brickTexture, roughness: 0.95, metalness: 0 })
);
wall.position.set(0, 4.6, -1.6);
scene.add(wall);

// Dark polished pavement in front of the wall to catch the neon spill.
const pavement = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 20),
  new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.32, metalness: 0.55 })
);
pavement.rotation.x = -Math.PI / 2;
scene.add(pavement);

// --- Stroke font: each letter is a list of strokes, each stroke a list of [x, y] points ------
const LETTERS = {
  O: [{ closed: true, pts: [] }], // filled below with an ellipse
  P: [
    { closed: false, pts: [[0.1, 0], [0.1, 1.4]] },
    { closed: true, pts: [[0.1, 1.38], [0.6, 1.42], [1.02, 1.2], [1.02, 0.86], [0.6, 0.64], [0.1, 0.62]] },
  ],
  E: [
    { closed: false, pts: [[0.12, 0], [0.12, 1.4]] },
    { closed: false, pts: [[0.12, 1.4], [1.0, 1.4]] },
    { closed: false, pts: [[0.12, 0.72], [0.86, 0.72]] },
    { closed: false, pts: [[0.12, 0], [1.04, 0]] },
  ],
  N: [{ closed: false, pts: [[0.08, 0], [0.08, 1.4], [0.98, 0], [0.98, 1.4]] }],
};
{
  const ellipse = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    ellipse.push([0.54 + Math.cos(ang) * 0.54, 0.7 + Math.sin(ang) * 0.7]);
  }
  LETTERS.O[0].pts = ellipse;
}

const WORD = 'OPEN';
const tubeMatFor = (rgb) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0], rgb[1], rgb[2]), toneMapped: false });

const sign = new THREE.Group();
const letterMats = {};
WORD.split('').forEach((ch, i) => {
  const mat = tubeMatFor(LETTER_COLOR);
  letterMats[ch] = mat;
  const letter = new THREE.Group();
  for (const stroke of LETTERS[ch]) {
    const curve = new THREE.CatmullRomCurve3(
      stroke.pts.map(([x, y]) => new THREE.Vector3(x, y, 0)),
      stroke.closed,
      'catmullrom',
      0.65
    );
    const segments = Math.max(24, Math.round(curve.getLength() * 14));
    letter.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segments, TUBE_RADIUS, 8, stroke.closed), mat));
  }
  letter.position.x = i * LETTER_GAP;
  sign.add(letter);
});

// A cyan rounded-rectangle border tube around the word.
const bw2 = (WORD.length - 1) * LETTER_GAP + 0.35;
const bh2 = 2.15;
const r2 = 0.42;
const borderPts = [];
const corner = (cx, cy, startAng) => {
  for (let i = 0; i <= 5; i++) {
    const ang = startAng + (i / 5) * (Math.PI / 2);
    borderPts.push(new THREE.Vector3(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2, 0));
  }
};
corner(bw2 / 2 - r2, bh2 / 2 - r2, 0);
corner(-bw2 / 2 + r2, bh2 / 2 - r2, Math.PI / 2);
corner(-bw2 / 2 + r2, -bh2 / 2 + r2, Math.PI);
corner(bw2 / 2 - r2, -bh2 / 2 + r2, -Math.PI / 2);
const borderMat = tubeMatFor(BORDER_COLOR);
const borderCurve = new THREE.CatmullRomCurve3(borderPts, true, 'catmullrom', 0.5);
sign.add(new THREE.Mesh(new THREE.TubeGeometry(borderCurve, 120, TUBE_RADIUS * 0.9, 8, true), borderMat));

sign.position.set(-((WORD.length - 1) * LETTER_GAP) / 2, SIGN_Y, -1.2);
sign.scale.setScalar(LETTER_SCALE);
scene.add(sign);

// Mounting posts from wall to border corners.
const postMat = new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.5, metalness: 0.6 });
[[-bw2 / 2 + 0.1, bh2 / 2], [bw2 / 2 - 0.1, bh2 / 2], [-bw2 / 2 + 0.1, -bh2 / 2], [bw2 / 2 - 0.1, -bh2 / 2]].forEach(([px, py]) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), postMat);
  post.position.set(px * LETTER_SCALE, SIGN_Y + py * LETTER_SCALE, -1.35);
  post.rotation.x = Math.PI / 2.6;
  scene.add(post);
});

// Spill lights: one keyed to the letters, one to the border.
const spillLetters = new THREE.PointLight(0xff2a5e, 20, 16, 1.7);
spillLetters.position.set(0, SIGN_Y, 1.6);
scene.add(spillLetters);
const spillBorder = new THREE.PointLight(0x19b6ff, 10, 12, 1.8);
spillBorder.position.set(0, SIGN_Y, 1.2);
scene.add(spillBorder);
const groundGlow = new THREE.PointLight(0xff2a5e, 6, 10, 1.9);
groundGlow.position.set(0, 0.6, 1.2);
scene.add(groundGlow);

// Post: bloom for the glow, output pass for tone mapping and sRGB.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.9, 0.6, 0.5);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Flicker model: layered sine buzz plus gated dropouts. The faulty letter dies hardest.
function neonLevel(time, phase, faulty) {
  let v = 0.88 + 0.09 * Math.sin(time * BUZZ_SPEED + phase) + 0.05 * Math.sin(time * BUZZ_SPEED * 2.3 + phase * 1.7);
  const gate = Math.sin(time * 2.6 + phase * 5.1) * Math.sin(time * 6.3 + phase * 2.2);
  const chance = faulty ? 0.52 : 0.955;
  if (gate > chance) v *= 0.12 + 0.14 * Math.sin(time * 55 + phase); // dying-tube strobe
  return Math.max(0.04, v);
}

const baseLetter = new THREE.Color(...LETTER_COLOR);
const baseBorder = new THREE.Color(...BORDER_COLOR);
let volts = 0;
let faulted = false;

function applyFlicker(time) {
  let sum = 0;
  WORD.split('').forEach((ch, i) => {
    const level = neonLevel(time, i * 2.31, ch === FAULTY);
    letterMats[ch].color.copy(baseLetter).multiplyScalar(level);
    sum += level;
    if (ch === FAULTY) faulted = level < 0.35;
  });
  const borderLevel = 0.94 + 0.06 * Math.sin(time * BUZZ_SPEED * 0.4);
  borderMat.color.copy(baseBorder).multiplyScalar(borderLevel);
  const mean = sum / WORD.length;
  spillLetters.intensity = 26 * mean;
  groundGlow.intensity = 7 * mean;
  spillBorder.intensity = 11 * borderLevel;
  volts = 2.9 + mean * 0.32;
}

// Slow camera sway so the sign is seen from drifting angles.
function frame(ms) {
  const time = ms / 1000;
  camera.position.set(Math.sin(time * 0.16) * 0.9, 2.7 + Math.sin(time * 0.3) * 0.15, 8.6);
  camera.lookAt(0, SIGN_Y - 0.2, -1.2);
  applyFlicker(time);
  composer.render();
}

renderer.setAnimationLoop(frame);
// Warm state for the synchronous first frame, then render once before the loop starts.
applyFlicker(0.4);
composer.render();

setInterval(() => {
  voltEl.textContent = volts.toFixed(2) + ' kV';
  faultEl.textContent = faulted ? 'fault — letter E' : 'nominal';
}, 120);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
