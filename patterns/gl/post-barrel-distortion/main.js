/**
 * Barrel lens distortion as a post pass.
 *
 * A grid-lined room renders rectilinear; the pass remaps every pixel along the radius of the
 * frame — sampling outward with a quadratic radial term, normalised so the corners stay
 * pinned to the frame — which bows straight lines away from the centre like a wide-angle
 * lens. The red and blue channels use slightly different coefficients, so edges fringe the
 * way a real lens disperses. The scroll drives the coefficient from zero to full.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const K_MAX = 0.95;         // barrel coefficient at full strength
const CHROMA = 0.12;        // per-channel spread of the coefficient for the colour fringe
const CORNER_FALLOFF = 0.3; // lens corner darkening at full strength
const GRID_REPEAT = 10;     // tiles across the floor
const SWAY = 0.8;           // metres the camera sways sideways
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e4d8');
scene.fog = new THREE.FogExp2('#e9e4d8', 0.028);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.3, 10);

// The grid: bold dark lines on paper, one red marker per tile, so the bend has plenty to bend.
function gridTexture(repeatX, repeatY) {
  const size = 512;
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f4efe4';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#241f18';
  g.lineWidth = 3;
  for (let line = 0; line <= size / cell; line++) {
    const p = line * cell + 0.5;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, size);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(size, p);
    g.stroke();
  }
  g.fillStyle = '#b3392e';
  g.beginPath();
  g.arc(size / 2, size / 2, 9, 0, Math.PI * 2);
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}
const wallMaterial = new THREE.MeshStandardMaterial({ map: gridTexture(6, 4.5), roughness: 0.95 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), new THREE.MeshStandardMaterial({ map: gridTexture(GRID_REPEAT, GRID_REPEAT), roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(56, 26), wallMaterial);
backWall.position.set(0, 13, -17);
scene.add(backWall);
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), wallMaterial);
leftWall.position.set(-14.5, 13, -2);
leftWall.rotation.y = Math.PI / 2;
scene.add(leftWall);
const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), wallMaterial);
rightWall.position.set(14.5, 13, -2);
rightWall.rotation.y = -Math.PI / 2;
scene.add(rightWall);

// Content on the grid: a monolith, a red sphere, an amber cube.
const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.7, 1.15), new THREE.MeshStandardMaterial({ color: 0x262019, roughness: 0.6 }));
monolith.position.set(0, 1.35, -7.2);
scene.add(monolith);
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 40, 28), new THREE.MeshStandardMaterial({ color: 0xb3392e, roughness: 0.28 }));
orb.position.set(3.1, 0.6, -3.4);
scene.add(orb);
const cube = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), new THREE.MeshStandardMaterial({ color: 0xc8872b, roughness: 0.45 }));
cube.position.set(-3.5, 0.425, -2.6);
cube.rotation.y = 0.6;
scene.add(cube);

// Contact shadows keep the objects seated while the lens bends the room.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shadowGradient = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
shadowGradient.addColorStop(0, 'rgba(30, 24, 16, 0.4)');
shadowGradient.addColorStop(1, 'rgba(30, 24, 16, 0)');
shadowCtx.fillStyle = shadowGradient;
shadowCtx.fillRect(0, 0, 128, 128);
const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
[
  [0, -7.2, 2.9],
  [3.1, -3.4, 2.3],
  [-3.5, -2.6, 2.1],
].forEach(([x, z, size]) => {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, 0.012, z);
  scene.add(shadow);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c0ae, 1.05));
const sun = new THREE.DirectionalLight(0xfff3de, 1.6);
sun.position.set(5, 9, 6);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const BarrelShader = {
  name: 'BarrelShader',
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
    uKMax: { value: K_MAX },
    uChroma: { value: CHROMA },
    uFalloff: { value: CORNER_FALLOFF },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform float uKMax;
    uniform float uChroma;
    uniform float uFalloff;
    varying vec2 vUv;

    // Radial remap, normalised so the corners of the frame stay pinned to the corners.
    vec2 bend(vec2 uv, float k) {
      vec2 cc = uv - 0.5;
      float r2 = dot(cc, cc);
      return vec2(0.5) + cc * (1.0 + k * r2) / (1.0 + k * 0.5);
    }

    void main() {
      float k = uStrength * uKMax;
      vec3 c;
      c.r = texture2D(tDiffuse, bend(vUv, k * (1.0 + uChroma))).r;
      c.g = texture2D(tDiffuse, bend(vUv, k)).g;
      c.b = texture2D(tDiffuse, bend(vUv, k * (1.0 - uChroma))).b;
      vec2 d = vUv - 0.5;
      c *= 1.0 - uStrength * uFalloff * dot(d, d) * 1.6;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};
const barrelPass = new ShaderPass(BarrelShader);
composer.addPass(barrelPass);
composer.addPass(new OutputPass());

const move = { progress: 0 };
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    move.progress = self.progress;
  },
});

const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const FADE = 0.07;
const WINDOWS = [
  [-1, 0.38],
  [0.42, 0.92],
  [0.93, 3],
];
function applyNotes(progress) {
  notes.forEach((note, index) => {
    const [inn, out] = WINDOWS[index];
    const alpha = Math.min(smooth01((progress - inn) / FADE), 1 - smooth01((progress - out) / FADE));
    note.style.opacity = alpha.toFixed(3);
    note.style.transform = `translateY(${((1 - alpha) * 10).toFixed(2)}px)`;
  });
  readout.textContent = `K ${(progress * K_MAX).toFixed(2)}`;
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const progress = move.progress;
  barrelPass.uniforms.uStrength.value = progress;
  camera.position.x = Math.sin(t * 0.14) * SWAY;
  camera.lookAt(0, 1.7, -6);
  monolith.rotation.y = t * 0.1;
  applyNotes(progress);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
