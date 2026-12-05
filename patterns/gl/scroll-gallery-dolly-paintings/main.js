/**
 * Night gallery dolly. A long dark hall holds six framed paintings (the catalog's abstract
 * assets) on alternating walls, each under its own ceiling fixture and point light. Scroll
 * dollies the camera down the centre line; every light's intensity is keyed to how close
 * the dolly is to its painting, so each work is spotlit as the camera passes and the hall
 * between them stays black. The gaze leans toward the nearest work ahead. Fully
 * scroll-driven, so the page settles cleanly at each stop.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the dolly lags behind the scroll
const BEAM_FALLOFF = 9; // world units over which a lamp fades to nothing
const BEAM_INTENSITY = 34; // peak intensity of one painting's lamp
const GAZE_LEAN = 0.38; // how far the look target leans toward the nearest work
const WORKS = [
  // side (-1 left / 1 right), wall z, texture, title, year
  [-1, -3.5, '/assets/abstract-01.jpg', 'Meridian Drift', '2019'],
  [1, -8.5, '/assets/abstract-02.jpg', 'Rust Arcata', '2021'],
  [-1, -13.5, '/assets/abstract-03.jpg', 'Stripe Study IV', '2018'],
  [1, -18.5, '/assets/abstract-05.jpg', 'Dune Strata', '2020'],
  [-1, -23.5, '/assets/abstract-07.jpg', 'Ellipse Garden', '2022'],
  [1, -28.5, '/assets/abstract-08.jpg', 'Mosaic Night', '2017'],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const titleEl = document.querySelector('[data-title]');
const countEl = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060404');
scene.fog = new THREE.FogExp2('#060404', 0.052);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 2.1, 1.5);

scene.add(new THREE.AmbientLight(0x2b2620, 0.6));

// --- The hall ----------------------------------------------------------------------------------
const plaster = new THREE.MeshStandardMaterial({ color: 0x181410, roughness: 0.92 });
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(44, 7.4), plaster);
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(-5.05, 3.4, -15);
scene.add(leftWall);
const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(44, 7.4), plaster);
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.set(5.05, 3.4, -15);
scene.add(rightWall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 44), new THREE.MeshStandardMaterial({ color: 0x131009, roughness: 0.85 }));
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, -15);
scene.add(floor);
const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(12, 44), new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.95 }));
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, 5.9, -15);
scene.add(ceiling);
const endWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.4), plaster);
endWall.position.set(0, 3.4, -34.6);
scene.add(endWall);

[-2.4, 2.4].forEach((x) => {
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.05, 36),
    new THREE.MeshStandardMaterial({ color: 0x171310, emissive: 0x8a6a3a, emissiveIntensity: 0.7 })
  );
  strip.position.set(x, 0.03, -15);
  scene.add(strip);
});

// --- The six works --------------------------------------------------------------------------------
const loader = new THREE.TextureLoader();
const lamps = [];
const fixtures = [];

WORKS.forEach(([side, z, url, title, year]) => {
  const group = new THREE.Group();
  group.position.set(side * 4.9, 2.2, z);
  group.rotation.y = (-side * Math.PI) / 2;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6, metalness: 0.2 }));
  group.add(frame);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }));
  mat.position.z = 0.072;
  group.add(mat);
  const artTex = loader.load(url);
  artTex.colorSpace = THREE.SRGBColorSpace;
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.98), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.85 }));
  art.position.z = 0.08;
  group.add(art);
  const plaqueTex = new THREE.CanvasTexture(document.createElement('canvas'));
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: plaqueTex }));
  plaque.position.set(0, -1.55, 0.08);
  group.add(plaque);
  document.fonts.ready.then(() => {
    const canvas = plaqueTex.image;
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d6cfbf';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#221d15';
    ctx.font = '600 26px Inter, sans-serif';
    ctx.fillText(title, 16, 40);
    ctx.fillStyle = '#6b6455';
    ctx.font = '400 17px Inter, sans-serif';
    ctx.fillText(year + ' · mixed media', 16, 68);
    plaqueTex.needsUpdate = true;
  });

  scene.add(group);

  const lamp = new THREE.PointLight(0xffd9a8, 0, 10, 1.8);
  lamp.position.set(side * 2.3, 4.45, z + 0.2);
  scene.add(lamp);
  lamps.push(lamp);

  const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.2), new THREE.MeshStandardMaterial({ color: 0x0e0d0b, roughness: 0.6 }));
  fixture.position.set(side * 2.6, 4.9, z);
  scene.add(fixture);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x2a2118, emissive: 0xffd9a8, emissiveIntensity: 0.05 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(side * 2.6, 4.8, z);
  scene.add(lens);
  fixtures.push(lensMat);
});

// Wall text at the end of the hall.
const endCanvas = document.createElement('canvas');
endCanvas.width = 1024;
endCanvas.height = 512;
const endTex = new THREE.CanvasTexture(endCanvas);
endTex.colorSpace = THREE.SRGBColorSpace;
document.fonts.ready.then(() => {
  const ctx = endCanvas.getContext('2d');
  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8dcc2';
  ctx.font = '300 128px Inter, sans-serif';
  ctx.fillText('NIGHT HOLD', 512, 236);
  ctx.fillStyle = '#8d8474';
  ctx.font = 'italic 400 40px Lora, serif';
  ctx.fillText('six works after dark · until january', 512, 322);
  endTex.needsUpdate = true;
});
const endText = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshStandardMaterial({ map: endTex, roughness: 0.9, color: 0xffffff }));
endText.position.set(0, 2.7, -34.4);
scene.add(endText);

// --- Scroll rig ---------------------------------------------------------------------------------
gsap.set(captions, { autoAlpha: 0 });
const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      const index = Math.min(WORKS.length, Math.max(1, Math.round(self.progress * WORKS.length)));
      const work = WORKS[index - 1];
      titleEl.textContent = work[3] + ', ' + work[4];
      countEl.textContent = 'WORK ' + String(index).padStart(2, '0') + ' / 06';
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.fromTo(
  captions[0],
  { autoAlpha: 1, yPercent: 0 },
  { autoAlpha: 0, yPercent: -8, duration: 0.1, ease: 'power2.in', immediateRender: false },
  0.1
);
// Show the intro immediately at scroll 0.
gsap.set(captions[0], { autoAlpha: 1 });

// --- Frame loop ---------------------------------------------------------------------------------
const straight = new THREE.Vector3();
const center = new THREE.Vector3();
const look = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = state.p;
  const camZ = 1.5 - p * 32.5;
  camera.position.set(0, 2.1, camZ);

  // Key each lamp and fixture to the dolly's distance from its painting.
  let focus = null;
  let focusDist = Infinity;
  WORKS.forEach(([side, z], i) => {
    const d = Math.abs(camZ - 2.5 - z);
    const k = Math.pow(Math.max(0, 1 - d / BEAM_FALLOFF), 2);
    lamps[i].intensity = BEAM_INTENSITY * k;
    fixtures[i].emissiveIntensity = 0.05 + 2.4 * k;
    if (d < focusDist) {
      focusDist = d;
      focus = WORKS[i];
    }
  });

  straight.set(0, 2.15, camZ - 7);
  center.set(focus[0] * 4.9, 2.2, focus[1]);
  look.copy(straight).lerp(center, GAZE_LEAN);
  camera.lookAt(look);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
