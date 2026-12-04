/**
 * Exploded icosahedron.
 *
 * The icosahedron is split into its twenty triangular faces. Each face keeps its own
 * mesh whose geometry is re-centred on the face centroid, so it can slide outward along
 * its centroid normal and tumble about its own centre. The separation is a single eased
 * sine-squared wave, so the object breathes apart and closed again on a loop while a
 * copper core is revealed in the gaps.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const FACE_RADIUS = 1.9; // radius of the intact icosahedron
const DETAIL = 0; // icosahedron subdivision: 20 faces
const DISTANCE = 1.5; // how far faces travel along their normals
const PERIOD = 7.5; // seconds per explode-and-reassemble cycle
const SPIN = 0.55; // max tumble per face, radians at full separation
const WOBBLE = 0.07; // sideways drift amplitude at full separation
const CORE_RADIUS = 0.78;
const GROUP_SPIN = 0.14; // yaw of the whole object, radians per second
const OFFSET_X = 1.15; // keeps the object right of the copy column
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae5da');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 7.8);
camera.lookAt(0, 0, 0);

const key = new THREE.DirectionalLight(0xf4f1ff, 1.4);
key.position.set(-5, 7, 6);
scene.add(key);
scene.add(new THREE.AmbientLight(0xfff4e4, 0.55));

// Seeded prng so every visit tumbles the same way.
let seed = 9;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

let icoGeo = new THREE.IcosahedronGeometry(FACE_RADIUS, DETAIL);
if (icoGeo.index) icoGeo = icoGeo.toNonIndexed();
const sourcePositions = icoGeo.attributes.position;

const facetMaterial = new THREE.MeshStandardMaterial({
  color: 0x2e2b28,
  metalness: 0.4,
  roughness: 0.48,
  flatShading: true,
  side: THREE.DoubleSide,
  envMapIntensity: 0.5,
});
const edgeMaterial = new THREE.LineBasicMaterial({ color: 0xd98a5a, transparent: true, opacity: 0.55 });

const group = new THREE.Group();
group.position.x = OFFSET_X;
const faces = [];
const centroid = new THREE.Vector3();
const corner = new THREE.Vector3();
for (let f = 0; f < sourcePositions.count / 3; f++) {
  const local = new Float32Array(9);
  centroid.set(0, 0, 0);
  for (let v = 0; v < 3; v++) {
    corner.fromBufferAttribute(sourcePositions, f * 3 + v);
    local[v * 3] = corner.x;
    local[v * 3 + 1] = corner.y;
    local[v * 3 + 2] = corner.z;
    centroid.add(corner);
  }
  centroid.divideScalar(3);
  for (let v = 0; v < 3; v++) {
    local[v * 3] -= centroid.x;
    local[v * 3 + 1] -= centroid.y;
    local[v * 3 + 2] -= centroid.z;
  }
  const faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute('position', new THREE.BufferAttribute(local, 3));
  faceGeo.computeVertexNormals();
  const mesh = new THREE.Mesh(faceGeo, facetMaterial);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(faceGeo), edgeMaterial));
  mesh.position.copy(centroid);
  group.add(mesh);

  const dir = centroid.clone().normalize();
  const axis = dir
    .clone()
    .add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7))
    .normalize();
  const tangent = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  faces.push({
    mesh,
    home: centroid.clone(),
    dir,
    axis,
    tangent,
    spin: 0.6 + random() * 0.8,
    phase: random() * Math.PI * 2,
  });
}
scene.add(group);

// Copper core revealed while the shell is apart.
const coreMat = new THREE.MeshStandardMaterial({
  color: 0x201009,
  emissive: 0xff5a22,
  emissiveIntensity: 1.4,
  roughness: 0.4,
});
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(CORE_RADIUS, 1), coreMat);
scene.add(core);
const coreLight = new THREE.PointLight(0xff7a35, 6, 20, 2);
scene.add(coreLight);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function setSeparation(wave, time) {
  const e = wave * wave; // eased in and out, 0 closed, 1 fully apart
  for (const face of faces) {
    const travel = e * DISTANCE;
    const drift = Math.sin(time * 1.3 + face.phase) * WOBBLE * e;
    face.mesh.position.set(
      face.home.x + face.dir.x * travel + face.tangent.x * drift,
      face.home.y + face.dir.y * travel + face.tangent.y * drift,
      face.home.z + face.dir.z * travel + face.tangent.z * drift
    );
    // Tumble ramps with e² so the intact polyhedron keeps its identity until apart.
    face.mesh.quaternion.setFromAxisAngle(face.axis, e * e * SPIN * face.spin);
  }
  const breathe = 0.85 + e * 0.3;
  core.scale.setScalar(breathe);
  coreMat.emissiveIntensity = 1.4 + e * 1.2;
  coreLight.intensity = 6 + e * 60;
  return e;
}

// Warm the shaders with one synchronous frame before the first capture.
setSeparation(0.25, 0);
renderer.render(scene, camera);

let lastPct = -1;
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  const wave = Math.sin((Math.PI * (time % PERIOD)) / PERIOD);
  const e = setSeparation(wave, time);
  group.rotation.y = time * GROUP_SPIN;
  core.rotation.y = -time * 0.4;
  const pct = Math.round(e * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    readout.textContent = `${String(pct).padStart(3, '0')}% · 20 faces`;
    fill.style.transform = `scaleX(${e.toFixed(3)})`;
  }
  renderer.render(scene, camera);
});
