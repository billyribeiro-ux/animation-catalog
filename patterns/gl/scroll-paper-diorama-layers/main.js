/**
 * Paper diorama on scroll. A tiny theatre built from cut-card depth planes — sky panel, two
 * ridge silhouettes, an arched wall with cut-out windows, a row of paper houses, hanging
 * stars and footlight grass — slides laterally as the scroll scrubs the camera along x.
 * Each plane sits at its own depth, so the lateral move shears them apart into parallax;
 * the hanging stars sway as the stage travels.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9;
const TRAVEL = 11;        // metres the camera slides sideways over the scroll
const LAYERS = 7;         // scene count shown in the readout
const SWAY = 0.28;        // radians the hanging stars swing
const HEIGHTS = 5.2;      // wall height of the theatre
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sceneEl = document.querySelector('[data-scene]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ead9b8');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);

const paper = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95 });

// Sky panel and sun.
const skyPanel = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), paper(0xead9b8));
skyPanel.position.set(0, HEIGHTS / 2, -9.5);
scene.add(skyPanel);
const sun = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), paper(0xd9822b));
sun.position.set(-3.2, 6.2, -9.2);
scene.add(sun);

// Cut-paper ridge silhouettes: a wavy top edge over a rectangle.
function ridge(width, base, amp, phase, color, z) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -2);
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = base + (Math.sin(t * 6.1 + phase) * 0.5 + 0.5) * amp + Math.sin(t * 15.7 + phase * 2.3) * amp * 0.18;
    shape.lineTo(-width / 2 + t * width, y);
  }
  shape.lineTo(width / 2, -2);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), paper(color));
  mesh.position.z = z;
  return mesh;
}
scene.add(ridge(52, 2.7, 1.5, 0.8, 0xd9a866, -7.6));
scene.add(ridge(52, 1.9, 1.3, 3.1, 0xc98d4e, -5.6));

// An arched wall with cut-out windows: the sky shows through the holes.
function archPanel(color, z) {
  const shape = new THREE.Shape();
  shape.moveTo(-22, -1);
  shape.lineTo(-22, HEIGHTS);
  shape.lineTo(22, HEIGHTS);
  shape.lineTo(22, -1);
  [[-9, 3.4], [-2.5, 4.2], [4.5, 3.0], [11, 3.6]].forEach(([x, w]) => {
    const hole = new THREE.Path();
    hole.moveTo(x - w / 2, -1);
    hole.lineTo(x - w / 2, 4.1);
    hole.absarc(x, 4.1, w / 2, Math.PI, 0, true);
    hole.lineTo(x + w / 2, -1);
    hole.closePath();
    shape.holes.push(hole);
  });
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), paper(color));
  mesh.position.z = z;
  return mesh;
}
scene.add(archPanel(0xb06e3a, -3.6));

// Paper houses.
[[-6.5, 1.1, 0xc98d4e], [-4.6, 0.8, 0x8a5a34], [-1.8, 1.3, 0xb06e3a], [1.6, 0.9, 0xc98d4e], [4.9, 1.2, 0x8a5a34]].forEach(([x, s, hex]) => {
  const house = new THREE.Group();
  const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(s, s * 1.1, s * 0.8), paper(hex));
  bodyBox.position.y = s * 0.55;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 0.7, 4), paper(0x7a4a2a));
  roof.position.y = s * 1.1 + s * 0.35;
  roof.rotation.y = Math.PI / 4;
  house.add(bodyBox, roof);
  house.position.set(x, 0, -2.2);
  scene.add(house);
});

// Hanging stars on strings, swaying as the stage travels.
const stars = [];
[[-8.2, 5.6], [-5.4, 4.4], [-0.9, 5.9], [2.8, 4.8], [7.4, 5.4], [10.6, 4.2]].forEach(([x, top], i) => {
  const drop = 1.1 + (i % 3) * 0.45;
  const string = new THREE.Mesh(new THREE.BoxGeometry(0.02, drop, 0.02), paper(0x6a5232));
  string.position.set(x, top - drop / 2, -2.6);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), paper(0xd9822b));
  star.position.set(x, top - drop, -2.6);
  scene.add(string, star);
  stars.push(star);
});

// Tiny paper figures on the stage floor.
[[-3.4, 0x3a2c20], [-3.0, 0x6a3a22], [2.2, 0x3a2c20]].forEach(([x, hex], i) => {
  const figure = new THREE.Group();
  const bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.5, 10), paper(hex));
  bodyCyl.position.y = 0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), paper(0xe8d5b0));
  head.position.y = 0.58;
  figure.add(bodyCyl, head);
  figure.position.set(x, 0, -1.2 + i * 0.3);
  figure.rotation.y = -0.6 + i * 0.7;
  scene.add(figure);
});

// Footlight grass strips, nearest layer last.
const grassNear = ridge(52, 0.12, 0.22, 5.2, 0x7a5a33, 1.7);
const grassFront = ridge(52, 0.05, 0.3, 2.4, 0x5c422a, 2.7);
scene.add(grassNear, grassFront);

scene.add(new THREE.AmbientLight(0xffffff, 1.15));
const key = new THREE.DirectionalLight(0xffe8c8, 0.9);
key.position.set(3, 9, 7);
scene.add(key);

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(LAYERS, 1 + Math.floor(self.progress * (LAYERS - 0.001)));
      sceneEl.textContent = `0${index} / 0${LAYERS}`;
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = move.progress;
  camera.position.set(-TRAVEL / 2 + p * TRAVEL, 2.6, 9);
  camera.lookAt(camera.position.x * 0.62, 2.4, -3);
  stars.forEach((star, i) => {
    star.rotation.z = Math.sin(p * 7 + i * 1.7) * SWAY; // each star hangs from its string
  });
  grassNear.position.x = p * 1.4;
  grassFront.position.x = p * 2.6;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
