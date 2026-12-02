/**
 * Tiles flip. A wall of instanced tiles turns over in sequence as the user scrolls. Each tile
 * knows only its cell and its two face colours; the vertex shader places it, works out its
 * place in a diagonal queue from the scroll progress, and turns it a half revolution with a
 * back ease so it overshoots and settles. The front faces are bone white; the back faces carry
 * a picture, sampled one average colour per tile from an image. One draw call, no matrices.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 20; // tiles across
const ROWS = 19; // tiles down
const GAP = 0.1; // gap between tiles, as a share of one tile
const THICKNESS = 0.1; // tile depth, in world units
const FLIP = 0.32; // share of the scroll one tile takes to turn over
const DIAGONAL = 0.55; // how much each row down adds to a tile's place in the queue
const HEAD_START = 0.08; // share of tiles already turned when the page loads
const IMAGE = '/assets/abstract-05.jpg'; // sampled per tile for the back faces
const FOV = 40; // vertical field of view, in degrees
const SCRUB = 1.2; // seconds the wall lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1c1f25');
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);

// The picture the wall is hiding: each tile takes the average colour of its cell.
const image = new Image();
image.src = IMAGE;
try {
  await image.decode();
} catch {
  // Without the picture the back faces fall back to a plain gradient.
}

let seed = 13;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const cells = new Float32Array(COLS * ROWS * 2);
const fronts = new Float32Array(COLS * ROWS * 3);
const backs = new Float32Array(COLS * ROWS * 3);
const paper = new THREE.Color('#eee3cf');
const color = new THREE.Color();
let pixels = null;
if (image.naturalWidth) {
  const sampler = document.createElement('canvas');
  sampler.width = COLS;
  sampler.height = ROWS;
  const context = sampler.getContext('2d', { willReadFrequently: true });
  // Cover-fit: crop the picture to the wall's proportions before averaging each cell.
  const aspect = COLS / ROWS;
  const crop = Math.min(image.naturalWidth, image.naturalHeight * aspect);
  context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop / aspect) / 2, crop, crop / aspect, 0, 0, COLS, ROWS);
  pixels = context.getImageData(0, 0, COLS, ROWS).data;
}
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const index = row * COLS + col;
    const tone = 0.95 + 0.08 * random(); // each ceramic tile is a shade off its neighbours
    cells.set([col, row], index * 2);
    fronts.set([paper.r * tone, paper.g * tone, paper.b * tone], index * 3);
    if (pixels) color.setRGB(pixels[index * 4] / 255, pixels[index * 4 + 1] / 255, pixels[index * 4 + 2] / 255, THREE.SRGBColorSpace);
    else color.setHSL(0.06, 0.55, 0.72 - (row / ROWS) * 0.5);
    backs.set([color.r, color.g, color.b], index * 3);
  }
}

// One thin box, instanced. Cell and face colours ride along as per-instance attributes.
const tile = new THREE.BoxGeometry(1 - GAP, 1 - GAP, THICKNESS);
const geometry = new THREE.InstancedBufferGeometry();
geometry.index = tile.index;
geometry.setAttribute('position', tile.getAttribute('position'));
geometry.setAttribute('normal', tile.getAttribute('normal'));
geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
geometry.setAttribute('aFront', new THREE.InstancedBufferAttribute(fronts, 3));
geometry.setAttribute('aBack', new THREE.InstancedBufferAttribute(backs, 3));
geometry.instanceCount = COLS * ROWS;

const uniforms = {
  uProgress: { value: HEAD_START },
  uGrid: { value: new THREE.Vector2(COLS, ROWS) },
  uEdge: { value: new THREE.Color('#3a2a22') },
};

const wall = new THREE.Mesh(
  geometry,
  new THREE.ShaderMaterial({
    uniforms,
    defines: { FLIP, DIAGONAL },
    vertexShader: /* glsl */ `
      attribute vec2 aCell;
      attribute vec3 aFront;
      attribute vec3 aBack;
      uniform float uProgress;
      uniform vec2 uGrid;
      uniform vec3 uEdge;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vView;

      void main() {
        // Place in the queue: a diagonal sweep from the top left corner.
        float order = (aCell.x + aCell.y * DIAGONAL) / (uGrid.x - 1.0 + (uGrid.y - 1.0) * DIAGONAL);
        float local = clamp((uProgress - order * (1.0 - FLIP)) / FLIP, 0.0, 1.0);
        // Back ease-out: the tile overshoots its half turn and settles back, like a mechanism.
        float x = local - 1.0;
        float turn = 3.14159265 * (1.0 + 2.70158 * x * x * x + 1.70158 * x * x);
        float c = cos(turn);
        float s = sin(turn);
        vec3 p = position;
        p.xz = mat2(c, -s, s, c) * p.xz;
        p.x += aCell.x - (uGrid.x - 1.0) * 0.5;
        p.y += (uGrid.y - 1.0) * 0.5 - aCell.y;
        vec3 n = normal;
        n.xz = mat2(c, -s, s, c) * n.xz;
        // Which face is which is decided before the turn: +z is the front, -z the back, the rest the edge.
        vColor = normal.z > 0.5 ? aFront : (normal.z < -0.5 ? aBack : uEdge);
        vNormal = n;
        vView = cameraPosition - p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vView;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 view = normalize(vView);
        // Key from the upper left, a cool fill from the right, and a rim where a tile turns edge-on.
        float key = max(dot(n, normalize(vec3(-0.35, 0.75, 0.6))), 0.0);
        float fill = max(dot(n, normalize(vec3(0.7, -0.2, 0.5))), 0.0);
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        vec3 color = vColor * (0.58 + 0.48 * key + 0.16 * fill) + vec3(0.1) * rim;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }),
);
wall.frustumCulled = false;
scene.add(wall);

// Fit the wall to its stage with a little margin, by whichever axis is tighter, and stand
// slightly to the left so the turning tiles are seen in perspective.
const fit = () => {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  camera.aspect = width / height;
  const half = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const distance = Math.max((ROWS + 1.4) / 2 / half, (COLS + 1.4) / 2 / (half * camera.aspect));
  camera.position.set(-distance * 0.2, distance * 0.035, distance);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};
fit();

// One timeline scrubs the wall and the captions, so scroll progress means the same moment for both.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);
captions.forEach((caption, index) => {
  const at = index / (captions.length - 1);
  if (index > 0) timeline.fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' }, at - 0.12);
  if (index < captions.length - 1) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, at + 0.13);
});

renderer.setAnimationLoop(() => {
  const progress = HEAD_START + (1 - HEAD_START) * state.progress;
  uniforms.uProgress.value = progress;
  // A tile counts as turned once it is past its edge-on moment.
  const turned = THREE.MathUtils.clamp((progress - FLIP * 0.5) / (1 - FLIP), 0, 1);
  readout.textContent = `${String(Math.round(turned * 100)).padStart(3, '0')}%`;
  fill.style.transform = `scaleX(${turned})`;
  renderer.render(scene, camera);
});
window.addEventListener('resize', fit);
