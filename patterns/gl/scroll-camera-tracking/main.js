/**
 * Lateral tracking shot: the camera slides sideways along a wall of eight plinthed
 * sculptures, keeping its distance, while each exhibit turns gently as it passes the lens.
 * A wall of painted numerals and a datum line give the travel something to measure against;
 * the rail readout counts exhibits as they go by.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;      // seconds the camera lags behind the scroll
const COUNT = 8;        // exhibits along the wall
const STEP = 6.2;       // metres between exhibits
const MARGIN = 0.7;     // metres of lead-in and run-out past the end exhibits
const CAM_HEIGHT = 2.5;
const CAM_Z = 1.8;      // camera distance in front of the plinth line
const PLINTH_Z = -3.4;
const LOOK_LEAD = 1.2;  // metres the gaze leads the camera along x
const SPIN = 1.6;       // half-turns an exhibit makes over the full scroll
const WALL_W = 62;
const WALL_H = 9.4;
const FOV = 46;
const WALL = '#e3dfd2';
const FLOOR = '#cbc5b4';
const PLINTH = '#26231d';
const OXBLOOD = '#8e2f22';
const CHROME = '#c9ccd3';
const MATTE = '#171512';
const LABELS = [
  'Standing form, 1974', 'Patinated bronze', 'Basalt, carved', 'Mirror polish',
  'Oxblood ring', 'Folded plane', 'Continuous band', 'Cast stone',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const exhibitReadout = document.querySelector('[data-exhibit]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dcd8ca');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9282, 0.7));
const key = new THREE.DirectionalLight(0xfff0dc, 1.1);
key.position.set(4, 9, 7);
scene.add(key);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(84, 26),
  new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// The back wall: painted once on a canvas so the numerals stay crisp under the camera.
const wallCanvas = document.createElement('canvas');
wallCanvas.width = 4096;
wallCanvas.height = 640;
const wallCtx = wallCanvas.getContext('2d');
const exhibitX = (i) => (i - (COUNT - 1) / 2) * STEP;
const paintWall = () => {
  wallCtx.fillStyle = WALL;
  wallCtx.fillRect(0, 0, wallCanvas.width, wallCanvas.height);
  wallCtx.fillStyle = 'rgba(28, 25, 20, 0.16)';
  wallCtx.fillRect(0, 452, wallCanvas.width, 4);
  for (let i = 0; i < COUNT; i++) {
    const u = (exhibitX(i) + WALL_W / 2) / WALL_W;
    wallCtx.textAlign = 'center';
    wallCtx.fillStyle = 'rgba(28, 25, 20, 0.85)';
    wallCtx.font = 'italic 300 230px Lora, Georgia, serif';
    wallCtx.fillText(String(i + 1).padStart(2, '0'), u * wallCanvas.width, 300);
    wallCtx.fillStyle = 'rgba(28, 25, 20, 0.5)';
    wallCtx.font = '500 30px Inter, sans-serif';
    wallCtx.fillText(LABELS[i].toUpperCase(), u * wallCanvas.width, 392);
  }
  wallTex.needsUpdate = true;
};
const wallTex = new THREE.CanvasTexture(wallCanvas);
wallTex.colorSpace = THREE.SRGBColorSpace;
wallTex.anisotropy = 8;
paintWall();
document.fonts.load('italic 300 230px Lora').then(paintWall).catch(() => {});
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(WALL_W, WALL_H),
  new THREE.MeshBasicMaterial({ map: wallTex })
);
wall.position.set(0, WALL_H / 2 - 0.2, -6.4);
scene.add(wall);

const skirting = new THREE.Mesh(
  new THREE.BoxGeometry(WALL_W, 0.16, 0.06),
  new THREE.MeshBasicMaterial({ color: '#3a362d' })
);
skirting.position.set(0, 0.08, -6.37);
scene.add(skirting);

// Materials cycle chrome, oxblood and matte so no two neighbours read the same.
const materials = {
  chrome: new THREE.MeshStandardMaterial({ color: CHROME, metalness: 1, roughness: 0.14, envMapIntensity: 1.1 }),
  oxblood: new THREE.MeshStandardMaterial({ color: OXBLOOD, metalness: 0.15, roughness: 0.4, envMapIntensity: 0.4 }),
  matte: new THREE.MeshStandardMaterial({ color: MATTE, metalness: 0.1, roughness: 0.85, envMapIntensity: 0.25 }),
};
const CYCLE = ['chrome', 'oxblood', 'matte', 'chrome', 'oxblood', 'matte', 'chrome', 'oxblood'];
const KINDS = [
  () => new THREE.TorusKnotGeometry(0.46, 0.15, 140, 20),
  () => new THREE.IcosahedronGeometry(0.62, 0),
  () => new THREE.ConeGeometry(0.55, 1.15, 32),
  () => new THREE.SphereGeometry(0.6, 40, 28),
  () => new THREE.TorusGeometry(0.48, 0.19, 14, 48),
  () => new THREE.OctahedronGeometry(0.66, 0),
  () => new THREE.TorusKnotGeometry(0.4, 0.13, 120, 18, 2, 3),
  () => new THREE.CapsuleGeometry(0.35, 0.55, 8, 16),
];
const REST_HEIGHT = [2.78, 2.74, 2.68, 2.72, 2.76, 2.74, 2.7, 2.78];

const plinthMat = new THREE.MeshStandardMaterial({ color: PLINTH, roughness: 0.7 });
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.1 });
const exhibits = [];
for (let i = 0; i < COUNT; i++) {
  const x = exhibitX(i);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.1, 1.25), plinthMat);
  plinth.position.set(x, 1.05, PLINTH_Z);
  scene.add(plinth);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, 0.012, PLINTH_Z);
  scene.add(shadow);
  const sculpture = new THREE.Mesh(KINDS[i](), materials[CYCLE[i]]);
  sculpture.position.set(x, REST_HEIGHT[i], PLINTH_Z);
  scene.add(sculpture);
  exhibits.push(sculpture);
  // A warm light bar floating above each exhibit, like track lighting.
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.07, 0.35),
    new THREE.MeshBasicMaterial({ color: '#fff6e2' })
  );
  bar.position.set(x, 6.6, PLINTH_Z);
  scene.add(bar);
}

// Scroll drives the tracking move. One tween of duration 1 so progress maps to the track.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(COUNT, Math.max(1, Math.round(self.progress * (COUNT - 1)) + 1));
      exhibitReadout.textContent = String(index).padStart(2, '0') + ' / ' + String(COUNT).padStart(2, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const cameraX0 = exhibitX(0) - MARGIN;
const cameraSpan = (COUNT - 1) * STEP + MARGIN * 2;
renderer.setAnimationLoop(() => {
  const p = move.progress;
  const camX = cameraX0 + cameraSpan * p;
  camera.position.set(camX, CAM_HEIGHT, CAM_Z);
  camera.lookAt(camX + LOOK_LEAD, 2.35, PLINTH_Z);
  exhibits.forEach((sculpture, i) => {
    sculpture.rotation.y = p * SPIN * Math.PI * (i % 2 ? -1 : 1);
  });
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
