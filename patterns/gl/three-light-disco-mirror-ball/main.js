/**
 * Disco mirror ball. A faceted ball turns slowly under a rig light; for every lit facet the
 * reflected ray is intersected with the room's surfaces and an additive light spot is placed
 * exactly there, so dozens of authentic sweeping spots crawl over floor, walls and ceiling
 * as the ball rotates. The spots are one InstancedMesh of soft discs, so the whole effect
 * costs one extra draw call.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const BALL_RADIUS = 1.5; // ball radius, world units
const BALL_CENTER = [0, 4.3, 0]; // where the ball hangs
const RIG_LIGHT = [2.4, 8.2, 1.8]; // position of the single rig light above the ball
const ROT_SPEED = 0.45; // ball spin, radians per second
const MAX_SPOTS = 170; // instanced spot budget (one per sampled facet)
const SPOT_BASE = 0.5; // base size of a spot next to the ball, grows with distance
const ROOM = { floorY: 0, ceilY: 8.6, backZ: -8.6, leftX: -9.5, rightX: 9.5 };
const TINTS = ['#ffe9c4', '#ffd2ec', '#c9b6ff', '#bfeaff', '#ffc98a']; // per-facet tints
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const degEl = document.querySelector('[data-deg]');
const spotsEl = document.querySelector('[data-spots]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08070b');
scene.fog = new THREE.Fog('#08070b', 16, 38);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 3.4, 9.8);
camera.lookAt(0, 3.1, 0);

// The dark room: matte floor, four walls, a ceiling.
const wallMat = new THREE.MeshStandardMaterial({ color: 0x131118, roughness: 0.92 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 34), new THREE.MeshStandardMaterial({ color: 0x161320, roughness: 0.7, metalness: 0.25 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(48, 34), wallMat);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = ROOM.ceilY;
scene.add(ceiling);
const back = new THREE.Mesh(new THREE.PlaneGeometry(48, ROOM.ceilY), wallMat);
back.position.set(0, ROOM.ceilY / 2, ROOM.backZ);
scene.add(back);
const left = new THREE.Mesh(new THREE.PlaneGeometry(34, ROOM.ceilY), wallMat);
left.rotation.y = Math.PI / 2;
left.position.set(ROOM.leftX, ROOM.ceilY / 2, 0);
scene.add(left);
const right = new THREE.Mesh(new THREE.PlaneGeometry(34, ROOM.ceilY), wallMat);
right.rotation.y = -Math.PI / 2;
right.position.set(ROOM.rightX, ROOM.ceilY / 2, 0);
scene.add(right);

// Rig: one warm spot pointing at the ball, a faint violet fill so the room never reads as void.
const rig = new THREE.SpotLight(0xfff0dc, 300, 30, 0.62, 0.5, 1.6);
rig.position.set(...RIG_LIGHT);
rig.target.position.set(...BALL_CENTER);
scene.add(rig, rig.target);
const fill = new THREE.PointLight(0x8f7bff, 16, 30, 1.8);
fill.position.set(-4, 2, 6);
scene.add(fill);

// The ball: a low-detail icosahedron with flat shading reads as a faceted mirror-tile ball.
const ball = new THREE.Mesh(
  new THREE.IcosahedronGeometry(BALL_RADIUS, 2),
  new THREE.MeshStandardMaterial({ color: 0xf2f4ff, metalness: 1, roughness: 0.07, flatShading: true, envMapIntensity: 1.6 })
);
ball.position.set(...BALL_CENTER);
scene.add(ball);
const stem = new THREE.Mesh(
  new THREE.CylinderGeometry(0.02, 0.02, ROOM.ceilY - BALL_CENTER[1] - BALL_RADIUS, 6),
  new THREE.MeshStandardMaterial({ color: 0x2a2833, roughness: 0.5 })
);
stem.position.set(BALL_CENTER[0], (ROOM.ceilY + BALL_CENTER[1] + BALL_RADIUS) / 2, BALL_CENTER[2]);
scene.add(stem);

// Facet directions: one normal per flat face of the ball, sampled down to the spot budget.
const positions = ball.geometry.attributes.position;
const facets = [];
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
for (let i = 0; i < positions.count; i += 3) {
  va.fromBufferAttribute(positions, i);
  vb.fromBufferAttribute(positions, i + 1);
  vc.fromBufferAttribute(positions, i + 2);
  facets.push(va.clone().add(vb).add(vc).normalize()); // centroid direction serves as the facet normal (cloned: va is reused by the loop)
}
const stride = Math.max(1, Math.floor(facets.length / MAX_SPOTS));
const sampled = facets.filter((_, i) => i % stride === 0);

// Soft round spot texture drawn on a canvas.
const spotCanvas = document.createElement('canvas');
spotCanvas.width = 64;
spotCanvas.height = 64;
const sctx = spotCanvas.getContext('2d');
const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 31);
grad.addColorStop(0, 'rgba(255,255,255,1)');
grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
grad.addColorStop(1, 'rgba(255,255,255,0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 64, 64);
const spotTexture = new THREE.CanvasTexture(spotCanvas);

// One instanced mesh holds every light spot.
const spotMat = new THREE.MeshBasicMaterial({
  map: spotTexture,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), spotMat, sampled.length);
const tint = new THREE.Color();
for (let i = 0; i < sampled.length; i++) {
  tint.set(TINTS[(i * 7 + 3) % TINTS.length]);
  spots.setColorAt(i, tint);
}
spots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(spots);

// Scratch objects for the per-frame placement pass.
const incident = new THREE.Vector3();
const ray = new THREE.Vector3();
const normal = new THREE.Vector3();
const hit = new THREE.Vector3();
const center = new THREE.Vector3(...BALL_CENTER);
const lightPos = new THREE.Vector3(...RIG_LIGHT);
const UP = new THREE.Vector3(0, 1, 0);
const dummy = new THREE.Object3D();
const hiddenMatrix = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
let visibleSpots = 0;

function placeSpots(time) {
  incident.copy(center).sub(lightPos).normalize(); // from the rig light toward the ball
  visibleSpots = 0;
  for (let i = 0; i < sampled.length; i++) {
    normal.copy(sampled[i]).applyQuaternion(ball.quaternion);
    const facing = -normal.dot(incident); // 1 when the facet stares straight at the rig
    if (facing < 0.12) {
      spots.setMatrixAt(i, hiddenMatrix);
      continue;
    }
    ray.copy(incident).reflect(normal).normalize();
    // Nearest intersection with floor, ceiling or a wall.
    let t = Infinity;
    let plane = null;
    if (ray.y < -0.02) {
      const h = (ROOM.floorY - center.y) / ray.y;
      if (h > 0.3 && h < t) { t = h; plane = 'floor'; }
    } else if (ray.y > 0.02) {
      const h = (ROOM.ceilY - center.y) / ray.y;
      if (h > 0.3 && h < t) { t = h; plane = 'ceil'; }
    }
    if (ray.z < -0.02) {
      const h = (ROOM.backZ - center.z) / ray.z;
      if (h > 0.3 && h < t) { t = h; plane = 'back'; }
    }
    if (ray.x < -0.02) {
      const h = (ROOM.leftX - center.x) / ray.x;
      if (h > 0.3 && h < t) { t = h; plane = 'left'; }
    } else if (ray.x > 0.02) {
      const h = (ROOM.rightX - center.x) / ray.x;
      if (h > 0.3 && h < t) { t = h; plane = 'right'; }
    }
    if (!plane) {
      spots.setMatrixAt(i, hiddenMatrix);
      continue;
    }
    hit.copy(center).addScaledVector(ray, t);
    if (plane === 'floor') { dummy.position.set(hit.x, ROOM.floorY + 0.03, hit.z); dummy.rotation.set(-Math.PI / 2, 0, 0); }
    else if (plane === 'ceil') { dummy.position.set(hit.x, ROOM.ceilY - 0.03, hit.z); dummy.rotation.set(Math.PI / 2, 0, 0); }
    else if (plane === 'back') { dummy.position.set(hit.x, hit.y, ROOM.backZ + 0.03); dummy.rotation.set(0, 0, 0); }
    else if (plane === 'left') { dummy.position.set(ROOM.leftX + 0.03, hit.y, hit.z); dummy.rotation.set(0, Math.PI / 2, 0); }
    else { dummy.position.set(ROOM.rightX - 0.03, hit.y, hit.z); dummy.rotation.set(0, -Math.PI / 2, 0); }
    const spread = 1 + t * 0.2;
    const flicker = 0.82 + 0.18 * Math.sin(time * (2.2 + (i % 5)) + i * 1.7);
    const power = (facing * facing) * flicker / (1 + t * 0.1);
    dummy.scale.setScalar(SPOT_BASE * spread * (0.4 + power));
    dummy.updateMatrix();
    spots.setMatrixAt(i, dummy.matrix);
    visibleSpots++;
  }
  spots.instanceMatrix.needsUpdate = true;
}

renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  ball.rotation.set(0.16, time * ROT_SPEED, 0.05);
  placeSpots(time);
  rig.intensity = 280 + 36 * Math.sin(time * 1.7); // the rig breathes faintly
  renderer.render(scene, camera);
});
// Render one frame synchronously so the very first capture is never blank.
placeSpots(0);
renderer.render(scene, camera);

setInterval(() => {
  const deg = Math.round(((ball.rotation.y * 180) / Math.PI) % 360);
  degEl.textContent = String((deg + 360) % 360).padStart(3, '0') + '\u00b0';
  spotsEl.textContent = String(visibleSpots).padStart(3, '0');
}, 120);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
