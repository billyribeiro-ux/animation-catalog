/**
 * Hover raycast highlight. A ray cast from the pointer picks the piece under the cursor:
 * the hit lifts, glows and its caption swaps in, while the other pieces recede toward the
 * backdrop. The pieces keep a slow idle spin, so the shelf never freezes.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BACKDROP = '#ece5d8';
const CAMERA_Z = 8.6;
const HOVER_SCALE = 1.14; // scale of the piece under the cursor
const HOVER_LIFT = 0.3; // world units the hovered piece rises
const GLOW = 0.5; // emissive strength on the hovered piece
const DIM = 0.5; // how far the other pieces fade toward the backdrop
const TWEEN = 0.38; // seconds for the highlight to settle
const SPIN = 0.26; // idle spin, radians per second
// [position, colour, name, meta, spin factor, geometry]
const PIECES = [
  [[0, 1.0, 0.7], '#c26a43', 'Mobius Knot', 'No. 01 · glazed stoneware · €340', 1.0, () => new THREE.TorusKnotGeometry(0.6, 0.2, 180, 28)],
  [[-2.6, 0.95, -0.5], '#33302b', 'Basalt Icosa', 'No. 02 · basalt clay, matte · €260', -0.7, () => new THREE.IcosahedronGeometry(0.62)],
  [[2.6, 1.05, -0.5], '#7d8a6d', 'Sage Pillar', 'No. 03 · sage glaze, hand thumbed · €210', 0.9, () => new THREE.CapsuleGeometry(0.33, 0.72, 8, 24)],
  [[-1.35, 0.82, -1.7], '#d9a441', 'Ochre Fold', 'No. 04 · ochre engobe over red clay · €180', -1.15, () => new THREE.ConeGeometry(0.52, 1.05, 48)],
  [[1.35, 1.2, -1.7], '#a9b4c2', 'Porcelain Ring', 'No. 05 · porcelain, unglazed · €290', 1.3, () => new THREE.TorusGeometry(0.42, 0.17, 24, 72)],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const card = document.querySelector('[data-card]');
const eyebrowEl = document.querySelector('[data-eyebrow]');
const nameEl = document.querySelector('[data-name]');
const metaEl = document.querySelector('[data-meta]');

const DEFAULT_CAPTION = {
  eyebrow: eyebrowEl.textContent,
  name: nameEl.innerHTML,
  meta: metaEl.textContent,
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.9, CAMERA_Z);
camera.lookAt(0, 0.9, 0);

scene.add(new THREE.HemisphereLight(0xfff8ec, 0xcdc2ae, 1.15));
const key = new THREE.DirectionalLight(0xfff1dc, 1.35);
key.position.set(4, 7, 5);
scene.add(key);
const fill = new THREE.DirectionalLight(0xdfe6f0, 0.35);
fill.position.set(-6, 3, -4);
scene.add(fill);

const pieces = PIECES.map(([position, colour, name, meta, spinFactor, makeGeometry]) => {
  const base = new THREE.Color(colour);
  const material = new THREE.MeshStandardMaterial({
    color: base.clone(),
    roughness: 0.62,
    metalness: 0.04,
    emissive: base.clone().lerp(new THREE.Color('#fff6e6'), 0.35),
    emissiveIntensity: 0,
  });
  const mesh = new THREE.Mesh(makeGeometry(), material);
  mesh.position.set(...position);
  mesh.userData = { name, meta, base, dim: base.clone().lerp(new THREE.Color(BACKDROP), DIM), baseY: position[1], spinFactor };
  scene.add(mesh);
  return mesh;
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2); // start off-screen
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

function setCaption(piece) {
  eyebrowEl.textContent = piece ? 'Now viewing' : DEFAULT_CAPTION.eyebrow;
  nameEl.innerHTML = piece ? piece.userData.name : DEFAULT_CAPTION.name;
  metaEl.textContent = piece ? piece.userData.meta : DEFAULT_CAPTION.meta;
  gsap.fromTo(card, { autoAlpha: 0.25, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', overwrite: true });
}

function setHighlight(hit) {
  pieces.forEach((piece) => {
    const active = piece === hit;
    gsap.to(piece.scale, {
      x: active ? HOVER_SCALE : 1,
      y: active ? HOVER_SCALE : 1,
      z: active ? HOVER_SCALE : 1,
      duration: TWEEN,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(piece.position, {
      y: active ? piece.userData.baseY + HOVER_LIFT : piece.userData.baseY,
      duration: TWEEN,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(piece.material, { emissiveIntensity: active ? GLOW : 0, duration: TWEEN, overwrite: 'auto' });
    const target = hit ? (active ? piece.userData.base : piece.userData.dim) : piece.userData.base;
    gsap.to(piece.material.color, { r: target.r, g: target.g, b: target.b, duration: TWEEN, overwrite: 'auto' });
  });
  setCaption(hit);
}

renderer.setAnimationLoop((time) => {
  const seconds = time * 0.001;
  pieces.forEach((piece) => {
    piece.rotation.y = seconds * SPIN * piece.userData.spinFactor;
  });
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pieces, false)[0]?.object ?? null;
  if (hit !== setHighlight.current) {
    setHighlight.current = hit;
    setHighlight(hit);
    stage.style.cursor = hit ? 'pointer' : 'grab';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
