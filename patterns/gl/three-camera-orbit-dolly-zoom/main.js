/**
 * Vertigo dolly zoom, scrubbed by scroll.
 *
 * The camera dollies straight in toward the monolith while the field of view opens on the
 * hyperbola that keeps the subject's screen size constant: halfAngle = atan(K / distance),
 * with K fixed from the starting lens. The subject never grows; the world around it
 * explodes outward. Scroll drives one 0-1 timeline that moves a single progress value.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the camera lags behind the scroll
const CENTER = new THREE.Vector3(0, 2.2, 0); // the monolith's mid point, locked in frame
const CAM_START = new THREE.Vector3(0, 1.9, 26.8); // far end of the dolly
const CAM_END_DISTANCE = 5.7; // how close the dolly finishes
const FOV_START = 21; // degrees at the far end; the near end's FOV follows from it
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0c10');
scene.fog = new THREE.FogExp2('#0a0c10', 0.02);

const camera = new THREE.PerspectiveCamera(FOV_START, window.innerWidth / window.innerHeight, 0.1, 220);

// The monolith and its two glowing edges — the constant subject.
const slab = new THREE.Mesh(
  new THREE.BoxGeometry(1.7, 4.6, 0.9),
  new THREE.MeshStandardMaterial({ color: '#96a0ab', roughness: 0.6, metalness: 0.05 })
);
slab.position.set(0, 2.2, 0);
scene.add(slab);
const edgeMaterial = new THREE.MeshStandardMaterial({
  color: '#2a1608',
  emissive: '#ffa14f',
  emissiveIntensity: 3.0,
  roughness: 0.4,
});
[-0.78, 0.78].forEach((x) => {
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.8, 0.14), edgeMaterial);
  edge.position.set(x, 2.2, 0.44);
  scene.add(edge);
});

// A field of ruins and beacons around the dolly line; they are what betrays the zoom.
const matte = new THREE.MeshStandardMaterial({ color: '#1b2027', roughness: 0.7, metalness: 0.1 });
let seed = 5;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matte, 240);
const dummy = new THREE.Object3D();
const groundY = -2.4;
let placed = 0;
for (let i = 0; i < 240; i++) {
  const angle = random() * Math.PI * 2;
  const distance = 8 + random() * 36;
  const x = Math.cos(angle) * distance;
  const z = Math.sin(angle) * distance * 0.9;
  // Keep the dolly corridor clear so the monolith is never blocked from the start position.
  if (Math.abs(x) < 7 && z > 1 && z < 30) continue;
  const height = 2 + random() * 11;
  dummy.position.set(x, groundY + height / 2, z);
  dummy.scale.set(0.7 + random() * 0.9, height, 0.7 + random() * 0.9);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pillars.setMatrixAt(placed++, dummy.matrix);
}
pillars.count = placed;
scene.add(pillars);

const beaconMaterial = new THREE.MeshStandardMaterial({
  color: '#20120a',
  emissive: '#ff9d4d',
  emissiveIntensity: 2.6,
  roughness: 0.5,
});
const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 12), beaconMaterial, 45);
for (let i = 0; i < 45; i++) {
  const angle = random() * Math.PI * 2;
  const distance = 7 + random() * 34;
  dummy.position.set(Math.cos(angle) * distance, 0.5 + random() * 9, Math.sin(angle) * distance * 0.9);
  dummy.scale.setScalar(1);
  dummy.rotation.y = 0;
  dummy.updateMatrix();
  beacons.setMatrixAt(i, dummy.matrix);
}
scene.add(beacons);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#0b0e12', roughness: 0.95 })
);
floor.position.y = groundY;
scene.add(floor);

scene.add(new THREE.HemisphereLight('#2e3a4e', '#0a0c10', 0.9));
scene.add(new THREE.DirectionalLight('#b9c6dd', 1.6).translateX(14).translateY(18).translateZ(20));
const ember = new THREE.PointLight('#ff8a3d', 140, 40, 2);
ember.position.set(3.2, 4.6, 7.0);
scene.add(ember);

// Dolly geometry: the end position sits on the line from the start through the subject.
const direction = CAM_START.clone().sub(CENTER).normalize();
const camEnd = CENTER.clone().add(direction.clone().multiplyScalar(CAM_END_DISTANCE));
const START_DISTANCE = CAM_START.distanceTo(CENTER);
const framing = Math.tan(((FOV_START / 2) * Math.PI) / 180) * START_DISTANCE; // K: keeps the slab constant

// Scroll scrubs one progress value; the loop turns it into camera + lens.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    gsap.set(caption, { autoAlpha: 1, yPercent: 0 });
  } else {
    gsap.set(caption, { autoAlpha: 0, yPercent: 12 });
    timeline.to(caption, { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power2.out' }, stop - 0.13);
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, stop + 0.16);
});

const position = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = move.progress;
  position.lerpVectors(CAM_START, camEnd, p);
  camera.position.copy(position);
  camera.lookAt(CENTER);
  const distance = position.distanceTo(CENTER);
  const fov = 2 * Math.atan(framing / distance); // radians — constant screen size for the slab
  camera.fov = (fov * 180) / Math.PI;
  camera.updateProjectionMatrix();
  const focal = Math.round(12 / Math.tan(fov / 2));
  readout.textContent = focal + 'mm';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
