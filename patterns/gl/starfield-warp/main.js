/**
 * Starfield warp. Five thousand stars sit in a cylinder around the camera; scroll drives one
 * scrubbed value — the warp factor. Speed, streak length and field of view all derive from it
 * every frame, so at rest the field drifts like a night sky and at full pull the streaks
 * stretch into radial lines while the core ignites. Each star is a line segment: a bright head
 * vertex and a dim tail vertex, additive-blended over the dark.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the warp factor lags behind the scroll
const STAR_COUNT = 5200; // stars in the field
const FIELD_RADIUS = 9; // stars fill a ring of this radius around the flight axis
const FIELD_DEPTH = 240; // how far ahead of the camera stars spawn
const BASE_SPEED = 2.4; // world units per second at rest
const WARP_SPEED = 95; // extra speed at full warp
const STREAK = 0.085; // streak length per unit of speed
const FOV_CALM = 62; // field of view at rest
const FOV_WARP = 80; // field of view at full warp
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-phase]')];
const velocity = document.querySelector('[data-velocity]');
const distance = document.querySelector('[data-distance]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060b');

const camera = new THREE.PerspectiveCamera(FOV_CALM, window.innerWidth / window.innerHeight, 0.1, 900);

// Soft radial sprite used by the nebulas and the warp core.
const glowTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();

const nebulaA = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: '#1d4a5e', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
nebulaA.scale.setScalar(520);
nebulaA.position.set(-90, 30, -430);
scene.add(nebulaA);
const nebulaB = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: '#4a2a56', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
nebulaB.scale.setScalar(660);
nebulaB.position.set(120, -40, -470);
scene.add(nebulaB);

const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: '#bfe6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
core.position.set(0, 0, -60);
scene.add(core);

// Stars: one logical position each, two vertices each in the line geometry.
const stars = new Float32Array(STAR_COUNT * 3);
const linePosition = new Float32Array(STAR_COUNT * 6);
const lineColor = new Float32Array(STAR_COUNT * 6);
const COOL = new THREE.Color('#c4e2ff');
const WARM = new THREE.Color('#ffd2a6');
const tint = new THREE.Color();

const respawn = (index, deep) => {
  const angle = Math.random() * Math.PI * 2;
  const radius = 0.4 + Math.pow(Math.random(), 0.65) * (FIELD_RADIUS - 0.4);
  stars[index * 3] = Math.cos(angle) * radius;
  stars[index * 3 + 1] = Math.sin(angle) * radius;
  stars[index * 3 + 2] = deep ? -(FIELD_DEPTH + Math.random() * 60) : -(Math.random() * FIELD_DEPTH + 1);
};

for (let i = 0; i < STAR_COUNT; i++) {
  respawn(i, false);
  tint.copy(Math.random() < 0.14 ? WARM : COOL);
  tint.offsetHSL(0, 0, (Math.random() - 0.6) * 0.22);
  const bright = 0.45 + Math.random() * 0.55;
  const o = i * 6;
  lineColor[o] = tint.r * bright;
  lineColor[o + 1] = tint.g * bright;
  lineColor[o + 2] = tint.b * bright;
  lineColor[o + 3] = tint.r * bright * 0.08;
  lineColor[o + 4] = tint.g * bright * 0.08;
  lineColor[o + 5] = tint.b * bright * 0.08;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(linePosition, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(lineColor, 3));
const field = new THREE.LineSegments(
  geometry,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
);
field.frustumCulled = false;
scene.add(field);

// Scroll drives one plain object so ScrollTrigger can scrub it like any other value.
const warp = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const v = `${(0.03 + p * 0.96).toFixed(2)}c`;
      const d = `${(p * 1184.6).toFixed(1).padStart(6, '0')} ly`;
      if (velocity.textContent !== v) velocity.textContent = v;
      if (distance.textContent !== d) distance.textContent = d;
      gsap.set(fill, { scaleX: p });
    },
  },
});
timeline.to(warp, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on their stop and crossfade while the field travels between stops.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  if (first) {
    timeline.set(caption, { autoAlpha: 1, yPercent: 0 }, 0);
  } else {
    timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.12);
    timeline.to(caption, { autoAlpha: 1, duration: Math.max(0.001, hidden - shown) }, shown);
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.07, ease: 'power2.in' }, hidden);
});

const ease = (t) => t * t * (3 - 2 * t);
let lastT = 0;

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.25, lastT ? t - lastT : 0.016);
  lastT = t;
  const p = warp.progress;
  const speed = BASE_SPEED + Math.pow(p, 1.6) * WARP_SPEED;
  const streak = STREAK * speed * (0.35 + 0.65 * p);

  // Advance the field in fixed sub-steps so slow renderers still travel real distance.
  const steps = Math.max(1, Math.ceil(dt / 0.033));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < STAR_COUNT; i++) {
      const o = i * 3;
      stars[o + 2] += speed * h;
      if (stars[o + 2] > -0.7) respawn(i, true);
      const lo = i * 6;
      linePosition[lo] = stars[o];
      linePosition[lo + 1] = stars[o + 1];
      linePosition[lo + 2] = stars[o + 2];
      linePosition[lo + 3] = stars[o] * 0.982;
      linePosition[lo + 4] = stars[o + 1] * 0.982;
      linePosition[lo + 5] = stars[o + 2] - streak;
    }
  }
  geometry.attributes.position.needsUpdate = true;

  camera.position.x = Math.sin(t * 0.1) * 0.5;
  camera.position.y = Math.cos(t * 0.13) * 0.4;
  camera.rotation.z = Math.sin(t * 0.16) * 0.04 + p * 0.12;
  camera.fov = FOV_CALM + (FOV_WARP - FOV_CALM) * ease(p);
  camera.updateProjectionMatrix();

  core.material.opacity = 0.05 + p * 0.5;
  core.scale.setScalar(18 + p * 26);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
