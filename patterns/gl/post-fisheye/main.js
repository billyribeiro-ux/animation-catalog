/**
 * Fisheye lens pass. The gallery wall renders normally into a render target; a single post
 * shader then pulls the pixels around the pointer into a magnifier bulge with a smooth
 * falloff, shades the glass rim, splits colour slightly along the bulge and draws a warm
 * ring at the lens edge. A gentle full-screen barrel runs even before the pointer arrives.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 0.46; // lens radius, in screen-height units
const LENS_BULGE = 0.62; // magnification at the centre of the lens
const BARREL = 0.1; // gentle full-screen barrel distortion, always on
const EASE_RATE = 3.6; // how fast the lens follows and fades, per second
const RING_COLOR = [1.0, 0.68, 0.32];
const COLS = 4;
const ROWS = 2;
const CARD_W = 1.56;
const CARD_H = 1.04;
const GAP_X = 1.94;
const GAP_Y = 1.46;
const DRIFT = 0.055; // how far the artworks bob, in metres
const DRIFT_SPEED = 0.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0f12');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.15, 6.2);

// The wall: eight framed editions in a loose two-row grid with depth stagger.
const wall = new THREE.Group();
scene.add(wall);
const cardGeometry = new THREE.PlaneGeometry(CARD_W, CARD_H);
const loader = new THREE.TextureLoader();
const cards = [];
let index = 0;
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const material = new THREE.MeshBasicMaterial({ color: 0x171921 });
    loader.load(`/assets/abstract-0${(index % 8) + 1}.jpg`, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      material.map = texture;
      material.color.set(0xffffff);
      material.needsUpdate = true;
    });
    const card = new THREE.Mesh(cardGeometry, material);
    card.position.set(
      (col - (COLS - 1) / 2) * GAP_X,
      (row - (ROWS - 1) / 2) * GAP_Y,
      Math.sin(index * 2.4) * 0.55
    );
    card.userData.baseY = card.position.y;
    card.userData.phase = index * 1.7;
    wall.add(card);
    cards.push(card);
    index += 1;
  }
}

// The lens pass: displace sample coordinates toward the pointer with a smooth falloff.
const lens = {
  uniforms: {
    tDiffuse: { value: null },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uStrength: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uRadius: { value: LENS_RADIUS },
    uBulge: { value: LENS_BULGE },
    uBarrel: { value: BARREL },
    uRing: { value: new THREE.Vector3(...RING_COLOR) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform vec2 uPointer;
    uniform float uStrength;
    uniform float uAspect;
    uniform float uRadius;
    uniform float uBulge;
    uniform float uBarrel;
    uniform vec3 uRing;

    void main() {
      vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
      vec2 c = vec2((uPointer.x - 0.5) * uAspect, uPointer.y - 0.5);
      p *= 1.0 + uBarrel * dot(p, p);
      vec2 d = p - c;
      float dist = length(d);
      float fall = 1.0 - smoothstep(uRadius * 0.05, uRadius, dist);
      float scale = 1.0 - uBulge * uStrength * fall;
      vec2 q = c + d * scale;
      vec2 suv = vec2(q.x / uAspect + 0.5, q.y + 0.5);
      vec2 dir = d / max(dist, 0.0001);
      float chroma = 0.007 * uStrength * fall;
      vec3 col;
      col.r = texture2D(tDiffuse, suv + dir * chroma).r;
      col.g = texture2D(tDiffuse, suv).g;
      col.b = texture2D(tDiffuse, suv - dir * chroma).b;
      float rim = smoothstep(uRadius * 0.78, uRadius, dist) * (1.0 - smoothstep(uRadius, uRadius + 0.03, dist));
      col *= 1.0 - 0.4 * rim * rim * uStrength;
      float ring = (1.0 - smoothstep(0.0, 0.0045, abs(dist - uRadius))) * uStrength;
      col += uRing * ring * 0.85;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const lensPass = new ShaderPass(lens);
composer.addPass(lensPass);
composer.addPass(new OutputPass());

// Pointer state: the gate parks the pointer at the centre of the stage, so the wall is
// composed around that point. Strength eases in on move and relaxes when the pointer leaves.
const pointer = new THREE.Vector2(0.5, 0.5);
const eased = new THREE.Vector2(0.5, 0.5);
let strength = 0;
let target = 0;
window.addEventListener('pointermove', (event) => {
  pointer.set(event.clientX / window.innerWidth, 1 - event.clientY / window.innerHeight);
  target = 1;
});
document.documentElement.addEventListener('mouseleave', () => {
  target = 0;
});

let last = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  const k = Math.min(1, (1 - Math.exp(-EASE_RATE * dt)) * 1.35);
  strength += (target - strength) * k;
  eased.lerp(pointer, k);

  wall.rotation.y = Math.sin(t * 0.16) * 0.045;
  for (const card of cards) {
    card.position.y = card.userData.baseY + Math.sin(t * DRIFT_SPEED + card.userData.phase) * DRIFT;
    card.rotation.z = Math.sin(t * 0.3 + card.userData.phase) * 0.012;
  }

  lensPass.uniforms.uStrength.value = strength;
  lensPass.uniforms.uPointer.value.copy(eased);
  readout.textContent = strength.toFixed(2);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  lensPass.uniforms.uAspect.value = camera.aspect;
});
