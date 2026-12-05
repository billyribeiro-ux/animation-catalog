/**
 * Helicoid of strips. The photograph is cut into vertical strips; at the top of the page
 * each strip is rotated a step further around the horizontal axis of the row, so the row
 * forms a twisted 3D helix. Scroll untwists it: torsion falls to zero and the strips lock
 * edge to edge into one seamless flat image.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 26; // vertical slices of the photograph
const TWIST = 5.2; // radians of accumulated twist across the row at scroll 0
const PHOTO_W = 7.6; // assembled image width, world units
const PHOTO_H = 4.75; // assembled image height, world units
const LIFT = 0.5; // how far the twist pushes strip centres off the axis
const YAW = 0.3; // extra group yaw at full twist, so the helix reads in depth
const SCRUB = 1.1; // seconds the motion lags behind the scroll
// -----------------------------------------------------------------------------------------------

import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');
const capA = document.querySelector('[data-cap="a"]');
const capB = document.querySelector('[data-cap="b"]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f0ebe2');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 7.6);

const group = new THREE.Group();
scene.add(group);

const material = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.06, side: THREE.DoubleSide });
const strips = [];

new THREE.TextureLoader().load('/assets/abstract-02.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  material.map = texture;
  material.needsUpdate = true;

  const stripW = (PHOTO_W / STRIPS) * 1.02; // a hair of overlap hides cracks when flat
  for (let i = 0; i < STRIPS; i++) {
    const geometry = new THREE.PlaneGeometry(stripW, PHOTO_H);
    const uv = geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / STRIPS);
    const strip = new THREE.Mesh(geometry, material);
    strip.position.x = ((i + 0.5) / STRIPS) * PHOTO_W - PHOTO_W / 2;
    group.add(strip);
    strips.push(strip);
  }
  applyTwist(0);
  renderNow();
});

const state = { p: 0 };

function applyTwist(p) {
  const spread = (1 - p) * TWIST;
  strips.forEach((strip, i) => {
    const along = i / (STRIPS - 1) - 0.5; // -0.5 .. 0.5 across the row
    strip.rotation.x = spread * along;
    strip.position.z = (1 - p) * LIFT * Math.sin(along * Math.PI * 1.4);
  });
  group.rotation.y = -(1 - p) * YAW;
  group.rotation.x = (1 - p) * 0.1;
}

function renderNow() {
  renderer.render(scene, camera);
}

// One timeline spans the whole track so scroll progress maps onto it directly.
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${Math.round(TWIST * (1 - self.progress) * 57.2958)}°`;
      gsap.set(fillBar, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

gsap.set(capA, { autoAlpha: 1 });
timeline.to(capA, { autoAlpha: 0, yPercent: -16, duration: 0.1, ease: 'power2.in' }, 0.3);
timeline.fromTo(capB, { autoAlpha: 0, yPercent: 16 }, { autoAlpha: 1, yPercent: 0, duration: 0.12, ease: 'power2.out' }, 0.62);

function frame() {
  applyTwist(state.p);
  renderNow();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
