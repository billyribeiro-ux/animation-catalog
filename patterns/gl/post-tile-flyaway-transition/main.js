/**
 * Tile flyaway transition. The scene renders into a texture once per frame; a composite pass
 * breaks the frame into a grid of tiles whose departure is staggered diagonally from the
 * bottom left. Each tile spins, shrinks and drifts upward off the frame while the designed
 * end card beneath it — a canvas texture — is uncovered, so only one scene render happens
 * per frame.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9;
const GRID = [9, 6];        // tiles across, tiles down
const TILE_DURATION = 0.34; // share of the scroll one tile takes to leave
const STAGGER = 0.52;       // share of the scroll spanned by the diagonal stagger
const JITTER = 0.08;        // extra random delay per tile
const DRIFT = 0.6;          // how far a tile travels while leaving, in tile widths
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const caption = document.querySelector('[data-caption]');
const tilesEl = document.querySelector('[data-tiles]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dcd5c6');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.5, 7.8);

// Scene A: a gallery monument on a plinth.
const hero = new THREE.Group();
const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), new THREE.MeshStandardMaterial({ color: 0xa14f2a, roughness: 0.55, flatShading: true }));
stone.position.y = 3.1;
const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.07, 12, 72), new THREE.MeshStandardMaterial({ color: 0x39352c, metalness: 0.6, roughness: 0.35 }));
ring.position.y = 3.1;
ring.rotation.x = Math.PI / 2.3;
const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 2.3), new THREE.MeshStandardMaterial({ color: 0x8f8a7e, roughness: 0.9 }));
plinth.position.y = 0.75;
hero.add(stone, ring, plinth);
[[-3.1, 0.9, 0x6e6a5e], [3.0, 0.7, 0xb0875c]].forEach(([x, r, hex]) => {
  const cube = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, r * 1.6, r * 1.6), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 }));
  cube.position.set(x, r * 0.8, -0.6);
  hero.add(cube);
});
const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.14 }));
shadowDisc.rotation.x = -Math.PI / 2;
shadowDisc.position.y = 0.011;
hero.add(shadowDisc);
scene.add(hero);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.MeshStandardMaterial({ color: 0xd8d1c2, roughness: 1 }));
wall.position.set(0, 10, -14);
scene.add(wall);

scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const key = new THREE.DirectionalLight(0xfff2df, 1.15);
key.position.set(5, 9, 5);
scene.add(key);

// Scene B: the end card, drawn once to a canvas and used as a texture.
const cardCanvas = document.createElement('canvas');
cardCanvas.width = 1600;
cardCanvas.height = 1000;
const cardTexture = new THREE.CanvasTexture(cardCanvas);
cardTexture.anisotropy = 4;

function drawCard() {
  const g = cardCanvas.getContext('2d');
  g.fillStyle = '#f2eee3';
  g.fillRect(0, 0, 1600, 1000);
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = `rgba(60, 50, 30, ${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 1600, Math.random() * 1000, 1.5, 1.5);
  }
  g.fillStyle = '#b8451a';
  g.beginPath();
  g.arc(1280, 300, 185, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(28, 24, 16, 0.7)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(1294, 312, 208, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#8b8474';
  g.font = '600 27px Inter, sans-serif';
  g.fillText('F I E L D W O R K  —  E X H I B I T', 130, 190);
  g.fillStyle = '#1c1810';
  g.font = '300 330px Lora, Georgia, serif';
  g.fillText('№ 14', 118, 560);
  g.font = 'italic 400 58px Lora, Georgia, serif';
  g.fillText('Basalt icosahedron, on loan since spring', 128, 672);
  g.fillStyle = '#1c1810';
  g.fillRect(130, 724, 620, 3);
  g.fillStyle = '#57503f';
  g.font = '400 30px Inter, sans-serif';
  g.fillText('Gallery 4 — closed for rehanging', 130, 790);
  g.fillText('Reopens with Season 05', 130, 838);
  cardTexture.needsUpdate = true;
}
drawCard();
document.fonts.ready.then(drawCard);

// The composite pass.
function makeRT() {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(window.innerWidth * 0.75)),
    Math.max(2, Math.round(window.innerHeight * 0.75)),
  );
}
let rt = makeRT();

const uniforms = {
  tScene: { value: rt.texture },
  tCard: { value: cardTexture },
  uGrid: { value: new THREE.Vector2(GRID[0], GRID[1]) },
  uProgress: { value: 0 },
  uStagger: { value: STAGGER },
  uJitter: { value: JITTER },
  uDur: { value: TILE_DURATION },
  uDrift: { value: DRIFT },
  uCardFit: { value: new THREE.Vector2(1, 1) },
};
function fitCard() {
  const cardAspect = 1.6;
  const viewAspect = window.innerWidth / window.innerHeight;
  uniforms.uCardFit.value.set(Math.min(1, cardAspect / viewAspect), Math.min(1, viewAspect / cardAspect));
}
fitCard();

const post = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform sampler2D tCard;
    uniform vec2 uGrid;
    uniform float uProgress;
    uniform float uStagger;
    uniform float uJitter;
    uniform float uDur;
    uniform float uDrift;
    uniform vec2 uCardFit;

    float hash12(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 74.7);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 g = vUv * uGrid;
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float h = hash12(cell + 0.5);

      float cx = (cell.x + 0.5) / uGrid.x;
      float cy = (cell.y + 0.5) / uGrid.y;
      float delay = (cx * 0.55 + cy * 0.45) * uStagger + h * uJitter;
      float local = clamp((uProgress - delay) / uDur, 0.0, 1.0);
      float e = local * local * (3.0 - 2.0 * local);

      vec3 col = texture2D(tCard, (vUv - 0.5) * uCardFit + 0.5).rgb;
      if (e < 1.0) {
        vec2 dir = normalize(vec2(h - 0.5, fract(h * 7.31) - 0.5) + vec2(0.001, 0.002));
        float ang = (h - 0.5) * 2.6 * e;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 fc = mat2(ca, -sa, sa, ca) * (f - 0.5);
        fc /= (1.0 - 0.3 * e);
        fc += dir * e * uDrift + vec2(0.0, e * e * 0.5);
        float inside = 1.0 - step(0.5, max(abs(fc.x), abs(fc.y)));
        if (inside > 0.0) {
          vec2 tileUv = (cell + fc + 0.5) / uGrid;
          vec3 tile = pow(texture2D(tScene, tileUv).rgb, vec3(0.4545));
          tile *= 1.0 - e * 0.22;
          float alpha = inside * (1.0 - smoothstep(0.72, 1.0, e));
          col = mix(col, tile, alpha);
        }
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      tilesEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);
timeline.to(caption, { autoAlpha: 0, y: -26, duration: 0.2, ease: 'power1.in' }, 0.05);

renderer.setAnimationLoop(() => {
  const p = move.progress;
  stone.rotation.y = p * 1.4;
  ring.rotation.z = -p * 0.8;
  camera.position.z = 7.8 - p * 0.5;
  camera.position.y = 2.5 - p * 0.25;
  camera.lookAt(0, 2.2, 0);
  uniforms.uProgress.value = p;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, postCam);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.dispose();
  rt = makeRT();
  uniforms.tScene.value = rt.texture;
  fitCard();
});
