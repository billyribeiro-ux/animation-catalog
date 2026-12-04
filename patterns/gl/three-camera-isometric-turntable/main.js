/**
 * Orthographic isometric diorama on a studio turntable.
 *
 * The camera is a true isometric OrthographicCamera (view direction 1,1,1) that never moves;
 * the diorama group itself rotates, exactly like an object on a display turntable, so the
 * key light and its soft shadow stay fixed while the model turns under it. The orthographic
 * projection keeps every face parallel — the classic isometric look.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const FRUSTUM = 4.4; // half-height of the orthographic frame
const PERIOD = 12; // seconds per rotation (5 rpm)
const PLINTH = { top: 3.1, bottom: 3.35, height: 0.55 };
const GRASS = { radius: 2.85, height: 0.3 };
const GROUND_Y = 0.85; // top of the grass disc, where the diorama is built
const COLORS = {
  plinth: '#e9dfc9', plinthSide: '#d7c9ac', grass: '#9db07f', house: '#f6efe2',
  roof: '#c96f4a', door: '#8a6844', chimney: '#b0a48c', trunk: '#8a6844',
  pine: '#5f7d5a', fern: '#7a9469', pond: '#7fa8bd', stone: '#d9cdb4', balloon: '#d4744e',
};
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const turnEl = document.querySelector('[data-turn]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ecdf');
scene.fog = new THREE.FogExp2('#f2ecdf', 0.016);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// True isometric: view direction along (1, 1, 1), orthographic so faces stay parallel.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
const viewDir = new THREE.Vector3(1, 1, 1).normalize();
camera.position.copy(viewDir).multiplyScalar(24);
camera.lookAt(0, 0.5, 0);

function frame() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.left = -FRUSTUM * aspect;
  camera.right = FRUSTUM * aspect;
  camera.top = FRUSTUM;
  camera.bottom = -FRUSTUM;
  camera.updateProjectionMatrix();
}
frame();

const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });

// The turntable group rotates; everything on the plinth is a child of it.
const turntable = new THREE.Group();
scene.add(turntable);

const plinth = new THREE.Mesh(new THREE.CylinderGeometry(PLINTH.top, PLINTH.bottom, PLINTH.height, 64), matte(COLORS.plinthSide));
plinth.position.y = PLINTH.height / 2;
plinth.castShadow = true;
plinth.receiveShadow = true;
turntable.add(plinth);
const brass = new THREE.Mesh(new THREE.TorusGeometry(PLINTH.top, 0.04, 8, 64).rotateX(Math.PI / 2), matte('#b08d57'));
brass.position.y = PLINTH.height;
turntable.add(brass);

const grass = new THREE.Mesh(new THREE.CylinderGeometry(GRASS.radius, GRASS.radius + 0.12, GRASS.height, 48), matte(COLORS.grass));
grass.position.y = PLINTH.height + GRASS.height / 2;
grass.receiveShadow = true;
grass.castShadow = true;
turntable.add(grass);

// House with a pyramid roof, door and chimney.
const house = new THREE.Group();
house.position.set(0.5, GROUND_Y, 0.4);
house.rotation.y = -0.5;
turntable.add(house);
const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.0), matte(COLORS.house));
body.position.y = 0.425;
body.castShadow = true;
body.receiveShadow = true;
house.add(body);
const roof = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.6, 4), matte(COLORS.roof));
roof.position.y = 0.85 + 0.3;
roof.rotation.y = Math.PI / 4;
roof.castShadow = true;
house.add(roof);
const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.06), matte(COLORS.door));
door.position.set(0, 0.21, 0.51);
house.add(door);
const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.15), matte(COLORS.chimney));
chimney.position.set(0.38, 1.05, -0.28);
chimney.castShadow = true;
house.add(chimney);

// Trees: trunk plus two stacked cones of foliage.
function tree(x, z, scale, foliage) {
  const group = new THREE.Group();
  group.position.set(x, GROUND_Y, z);
  group.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 8), matte(COLORS.trunk));
  trunk.position.y = 0.16;
  trunk.castShadow = true;
  group.add(trunk);
  const lower = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 8), matte(foliage));
  lower.position.y = 0.55;
  lower.castShadow = true;
  group.add(lower);
  const upper = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 8), matte(foliage));
  upper.position.y = 0.92;
  upper.castShadow = true;
  group.add(upper);
  turntable.add(group);
}
tree(-1.7, -1.05, 1.15, COLORS.pine);
tree(-1.25, 1.35, 0.9, COLORS.fern);
tree(1.95, -0.7, 1.0, COLORS.pine);
tree(-2.0, 0.15, 0.8, COLORS.fern);
tree(1.4, 1.6, 0.75, COLORS.pine);

// Pond and stepping stones.
const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.92, 0.08, 32), matte(COLORS.pond));
pond.position.set(-0.5, GROUND_Y + 0.01, -1.35);
pond.receiveShadow = true;
turntable.add(pond);
for (let i = 0; i < 4; i++) {
  const stone = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.2), matte(COLORS.stone));
  stone.position.set(-0.15 - i * 0.34, GROUND_Y + 0.03, 1.1 - i * 0.22);
  stone.rotation.y = i * 0.7;
  stone.castShadow = true;
  turntable.add(stone);
}

// A balloon on a string bobs above the roof — motion beyond the rotation itself.
const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 24), matte(COLORS.balloon));
balloon.castShadow = true;
turntable.add(balloon);
const stringGeometry = new THREE.BufferGeometry();
stringGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
const string = new THREE.Line(stringGeometry, new THREE.LineBasicMaterial({ color: '#8a7f6a' }));
turntable.add(string);
const anchor = new THREE.Vector3(0.72, GROUND_Y + 1.18, 0.28);

// Studio: fixed key light with soft shadows, gentle fill, big ground plane (no horizon:
// the orthographic rays always land on it).
const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 64).rotateX(-Math.PI / 2), matte('#eae2d2'));
ground.receiveShadow = true;
scene.add(ground);

const key = new THREE.DirectionalLight('#fff4e2', 2.8);
key.position.set(7, 13, 5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -7;
key.shadow.camera.right = 7;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -7;
key.shadow.camera.near = 1;
key.shadow.camera.far = 40;
key.shadow.radius = 5;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);
scene.add(new THREE.HemisphereLight('#ffffff', '#d8cdb6', 0.75));

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  turntable.rotation.y = (t * Math.PI * 2) / PERIOD;
  const bob = Math.sin(t * 1.1) * 0.14;
  balloon.position.set(1.55, GROUND_Y + 1.75 + bob, 0.7);
  const line = stringGeometry.attributes.position;
  line.setXYZ(0, balloon.position.x, balloon.position.y - 0.36, balloon.position.z);
  line.setXYZ(1, anchor.x, anchor.y, anchor.z);
  line.needsUpdate = true;
  const degrees = ((turntable.rotation.y * 180) / Math.PI) % 360;
  turnEl.textContent = String(Math.round(degrees)).padStart(3, '0') + '\u00B0';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  frame();
});
