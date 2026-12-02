/**
 * Flat shading on low-poly geometry. One scrubbed timeline turns the knot and swings the key
 * light around it, so the scroll decides both the silhouette and which facets catch the key.
 * Everything that moves is driven from a single progress value, and nothing moves on its own,
 * so the page settles as soon as the scroll does.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the turn lags behind the scroll
const TURNS = 1.75; // full rotations across the scroll range
const LIGHT_ARC = 2.6; // radians the key light swings around the form
const AZIMUTH_0 = 0.9; // starting azimuth of the key light, radians
const DOLLY = [9.4, 7.4]; // camera distance at the first and last frame
const FRAMING = [-1.6, 0.1]; // look-at point that holds the knot right of the headline
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const note = document.querySelector('[data-note]');
const turnReadout = document.querySelector('[data-turn]');
const azReadout = document.querySelector('[data-az]');
const railFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3eee3');

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);

const clay = new THREE.MeshStandardMaterial({ color: '#c2542c', roughness: 0.85, metalness: 0.02, flatShading: true });
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.32, 0.5, 84, 12, 2, 3), clay);
scene.add(knot);

const satellites = [
  ['#e3dbc8', 0.55, [3.2, 1.5, -1.7]],
  ['#9aa4ac', 0.4, [-3.3, -0.9, -2.2]],
  ['#c2542c', 0.3, [2.7, -1.6, 1.9]],
].map(([color, radius, position]) => {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(radius, 0),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
  );
  rock.position.set(...position);
  scene.add(rock);
  return rock;
});

// Soft contact shadow to seat the sculpture on the paper backdrop.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shade = shadowCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
shade.addColorStop(0, 'rgba(74, 56, 40, 0.38)');
shade.addColorStop(1, 'rgba(74, 56, 40, 0)');
shadowCtx.fillStyle = shade;
shadowCtx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(7.5, 7.5),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -2.9;
scene.add(shadow);

scene.add(new THREE.HemisphereLight('#ffffff', '#d9cfba', 0.85));
const key = new THREE.DirectionalLight('#ffefd8', 2.4);
scene.add(key);
const fillLight = new THREE.DirectionalLight('#d3dde8', 0.65);
fillLight.position.set(-6, 3, -4);
scene.add(fillLight);
const rim = new THREE.DirectionalLight('#ffd9c0', 0.9);
rim.position.set(-2, 4, -6);
scene.add(rim);

// Progress lives on a plain object so the scrubbed timeline owns it; every per-frame value
// below is a function of that progress.
const move = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(move, { progress: 1, duration: 1 }, 0);
timeline
  .fromTo(note, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 0.34)
  .to(note, { autoAlpha: 1, duration: 0.2 }, 0.52)
  .to(note, { autoAlpha: 0, y: -20, duration: 0.16, ease: 'power2.in' }, 0.74);

const pad3 = (value) => String(value).padStart(3, '0');
const clock = { last: performance.now() / 1000 };
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - clock.last);
  clock.last = now;
  const p = move.progress;

  knot.rotation.y = p * TURNS * Math.PI * 2;
  knot.rotation.x = 0.42 + Math.sin(p * Math.PI * 2) * 0.3;
  satellites.forEach((rock, index) => {
    rock.rotation.y = p * (index % 2 ? -1 : 1) * (0.8 + index * 0.5) * Math.PI * 2;
    rock.rotation.x = p * Math.PI * (index + 1) * 0.5;
  });

  const azimuth = AZIMUTH_0 + LIGHT_ARC * p;
  key.position.set(Math.cos(azimuth) * 9, 6.5, Math.sin(azimuth) * 9);

  camera.position.set(0, 1.2, DOLLY[0] + (DOLLY[1] - DOLLY[0]) * p);
  camera.lookAt(FRAMING[0], FRAMING[1], 0);

  const turn = Math.round((((knot.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
  const az = Math.round((((azimuth * 180) / Math.PI) % 360 + 360) % 360);
  turnReadout.textContent = `${pad3(turn)}°`;
  azReadout.textContent = `${pad3(az)}°`;
  gsap.set(railFill, { scaleX: p });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
