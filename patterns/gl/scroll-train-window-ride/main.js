/**
 * Train window ride. The camera sits fixed inside the carriage while the scroll drives the
 * train: layered hill silhouettes, a church, bushes and telegraph poles with sagging wires
 * travel past at depth-scaled speeds (each parallax group moves at a fraction of the pole
 * speed), with haze thickening into the distance. A subtle keyed sway rides on the scroll
 * so the frame rocks while the train is under way.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9;
const TRAVEL = 95;        // metres the nearest plane travels over the full scroll
const POLE_SPACE = 9.4;   // metres between telegraph poles
const SAG = 0.3;          // wire sag between poles, in metres
const SWAY = 0.06;        // metres of carriage sway
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('.viewport');
const kmEl = document.querySelector('[data-km]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe3d2');
scene.fog = new THREE.FogExp2('#dfe3d2', 0.011);
const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 300);

const flat = (hex) => new THREE.MeshBasicMaterial({ color: hex });

// Wavy cut-paper hill silhouettes.
function ridge(width, base, amp, phase, color, z) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -4);
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = base + (Math.sin(t * 5.3 + phase) * 0.5 + 0.5) * amp + Math.sin(t * 13.1 + phase * 2.7) * amp * 0.16;
    shape.lineTo(-width / 2 + t * width, y);
  }
  shape.lineTo(width / 2, -4);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(color));
  mesh.position.z = z;
  return mesh;
}

const gFar = new THREE.Group();
gFar.add(ridge(150, 3.2, 3.2, 0.6, 0xa7b39a, -60));
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), flat(0xf2ead2));
sunDisc.position.set(-28, 13, -78);
gFar.add(sunDisc);
scene.add(gFar);

const gMid = new THREE.Group();
gMid.add(ridge(150, 2.0, 2.5, 3.4, 0x7c9070, -34));
const church = new THREE.Group();
const nave = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.4, 2.2), flat(0x8a8f84));
nave.position.y = 2.7;
const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.6, 4), flat(0x5f645c));
spire.position.y = 7.4;
spire.rotation.y = Math.PI / 4;
church.add(nave, spire);
church.position.set(45, 0, -18);
gMid.add(church);
scene.add(gMid);

const gNear = new THREE.Group();
gNear.add(ridge(160, 1.1, 1.7, 1.9, 0x56683f, -16));
for (let i = 0; i < 14; i++) {
  const bush = new THREE.Mesh(new THREE.SphereGeometry(0.5 + ((i * 7) % 5) * 0.11, 12, 10), flat(0x47573a));
  bush.position.set(-110 + i * 16 + ((i * 13) % 7), 0.35, 9 + ((i * 5) % 3));
  bush.scale.y = 0.55;
  gNear.add(bush);
}
scene.add(gNear);

// Telegraph poles and sagging wires, the fastest plane.
const gPoles = new THREE.Group();
const poleMat = flat(0x35322c);
const wireMat = new THREE.LineBasicMaterial({ color: 0x26241f, transparent: true, opacity: 0.75 });
const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 4.2, 8);
const armGeo = new THREE.BoxGeometry(0.09, 0.09, 1.4);
const xs = [];
for (let i = 0; i < 25; i++) xs.push(-113 + i * POLE_SPACE);
xs.forEach((x) => {
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(x, 2.1, 7);
  const arm = new THREE.Mesh(armGeo, poleMat);
  arm.position.set(x, 3.75, 7);
  gPoles.add(pole, arm);
});
const wireY = [3.75, 3.62, 3.88];
const wireZ = [6.45, 7, 7.55];
for (let s = 0; s < xs.length - 1; s++) {
  wireY.forEach((y, wi) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(new THREE.Vector3(xs[s] + t * POLE_SPACE, y - Math.sin(t * Math.PI) * SAG, wireZ[wi]));
    }
    gPoles.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  });
}
scene.add(gPoles);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 130), flat(0x64744c));
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, 0, -35);
scene.add(ground);

function sizeViewport() {
  const w = Math.max(2, viewport.clientWidth);
  const h = Math.max(2, viewport.clientHeight);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
sizeViewport();

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      kmEl.textContent = String(Math.round(self.progress * 42)).padStart(3, '0');
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = move.progress;
  gFar.position.x = -p * TRAVEL * 0.3;
  gMid.position.x = -p * TRAVEL * 0.55;
  gNear.position.x = -p * TRAVEL * 0.8;
  gPoles.position.x = -p * TRAVEL;
  camera.position.set(Math.sin(p * 26) * SWAY, 2.15 + Math.sin(p * 33) * 0.035, 15);
  camera.lookAt(camera.position.x * 0.8, 2.2, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', sizeViewport);
