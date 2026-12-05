/**
 * Flashlight reveal. A pitch-black storeroom holds sculptural forms on plinths with no
 * ambient light worth the name; the only illumination is one spotlight fired from a
 * handheld position near the camera, aimed at the point under the pointer (raycast onto the
 * scene plane, then slewed so the beam keeps travelling after the pointer stops). A
 * translucent cone mesh and a hot-spot sprite visualise the beam; dust motes drift through
 * it. Sculptures read only inside the cone, so sweeping the pointer is the interaction.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SLEW = 5.0; // how fast the beam chases the pointer (1/s)
const BEAM_ANGLE = 0.21; // spotlight cone half-angle, radians
const BEAM_PENUMBRA = 0.6; // spotlight softness at the edge
const BEAM_INTENSITY = 420; // spotlight intensity
const DUST_COUNT = 420;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050506');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);

// Near-black room: a whisper of ambient so silhouettes are not mathematically zero.
scene.add(new THREE.AmbientLight(0x1c1c22, 0.14));

const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// --- The room -----------------------------------------------------------------------------------
const matte = (hex, rough = 0.85) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), matte(0x101116));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), matte(0x17181d));
backWall.position.set(0, 5, -6);
scene.add(backWall);
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), matte(0x141519));
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(-8, 5, -2);
scene.add(leftWall);
const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), matte(0x141519));
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.set(8, 5, -2);
scene.add(rightWall);

// --- Sculptures -----------------------------------------------------------------------------------
function plinth(x, z, w, h) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), matte(0x20222a, 0.6));
  mesh.position.set(x, h / 2, z);
  scene.add(mesh);
  return mesh;
}

// Hero: chrome knot, centre of the room.
plinth(0, 0, 1.0, 1.0);
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.58, 0.19, 220, 32),
  new THREE.MeshStandardMaterial({ color: 0xd6dce4, metalness: 1, roughness: 0.15, envMap: envTex, envMapIntensity: 0.22 })
);
knot.position.set(0, 1.66, 0);
scene.add(knot);

// Lower-left cluster where the gate's second hover point lands.
plinth(-3.2, 0.2, 0.9, 1.15);
const icosa = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.52, 0),
  new THREE.MeshStandardMaterial({ color: 0xddd6c8, roughness: 0.5, flatShading: true })
);
icosa.position.set(-3.2, 2.0, 0.2);
scene.add(icosa);
plinth(-4.3, 1.2, 0.7, 0.55);
[-0.22, 0.06, 0.32].forEach((dy, i) => {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2 - i * 0.03, 20, 16), new THREE.MeshStandardMaterial({ color: 0xb0563a, roughness: 0.75 }));
  ball.position.set(-4.3, 0.55 + 0.42 + dy * 0 + i * 0.36, 1.2);
  ball.position.y = 0.55 + 0.24 + i * 0.35;
  scene.add(ball);
});

// Right: brass ring.
plinth(3.4, -0.6, 0.9, 0.9);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 14, 40), new THREE.MeshStandardMaterial({ color: 0xa67c3e, metalness: 1, roughness: 0.32, envMap: envTex, envMapIntensity: 0.3 }));
ring.position.set(3.4, 1.55, -0.6);
ring.rotation.y = 0.6;
scene.add(ring);

// Back-left: tall glossy slab. Back-right: stacked cones.
plinth(-5.2, -3.5, 0.9, 0.4);
const slab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.18, metalness: 0.4, envMap: envTex, envMapIntensity: 0.35 }));
slab.position.set(-5.2, 1.7, -3.5);
slab.rotation.y = 0.4;
scene.add(slab);
plinth(4.6, -3.8, 0.9, 0.7);
for (let i = 0; i < 3; i++) {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32 - i * 0.08, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0x8f8f96, metalness: 0.6, roughness: 0.4 }));
  cone.position.set(4.6, 0.7 + 0.28 + i * 0.42, -3.8);
  scene.add(cone);
}

// --- The flashlight ---------------------------------------------------------------------------------
const HAND = new THREE.Vector3(1.4, 1.35, 9.2);
const beam = new THREE.SpotLight(0xffe3b8, BEAM_INTENSITY, 40, BEAM_ANGLE, BEAM_PENUMBRA, 1.7);
beam.position.copy(HAND);
scene.add(beam);
scene.add(beam.target);

const coneGeo = new THREE.ConeGeometry(1, 1, 28, 1, true);
coneGeo.translate(0, -0.5, 0);
const coneMat = new THREE.MeshBasicMaterial({ color: 0xffe9c8, transparent: true, opacity: 0.028, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const coneMesh = new THREE.Mesh(coneGeo, coneMat);
scene.add(coneMesh);

// Hot-spot sprite where the beam lands.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 128;
glowCanvas.height = 128;
{
  const ctx = glowCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 224, 170, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 210, 140, 0.28)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
}
const glowTex = new THREE.CanvasTexture(glowCanvas);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd9a0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
glow.scale.setScalar(2.6);
scene.add(glow);

// Dust drifting through the room, brightest where the beam passes.
const dustGeo = new THREE.BufferGeometry();
const dustBase = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT);
let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < DUST_COUNT; i++) {
  dustBase[i * 3] = -7 + random() * 14;
  dustBase[i * 3 + 1] = 0.2 + random() * 3.4;
  dustBase[i * 3 + 2] = -5 + random() * 12;
  dustSeed[i] = random() * 100;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustBase), 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({ color: 0xe8d9b8, size: 0.035, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
);
scene.add(dust);

// --- Aim ---------------------------------------------------------------------------------------------
const aim = new THREE.Vector3(0, 1.6, 0);
const aimTarget = aim.clone();
const ndc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const t = -camera.position.z / raycaster.ray.direction.z;
  aimTarget.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, t);
  aimTarget.y = Math.max(0.15, aimTarget.y);
});

const DOWN = new THREE.Vector3(0, -1, 0);
const dir = new THREE.Vector3();
const camHome = new THREE.Vector3(0, 1.5, 9.2);

// --- Frame loop ----------------------------------------------------------------------------------------
let last = 0;
renderer.setAnimationLoop((timeMs) => {
  const elapsed = timeMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (timeMs - last) / 1000));
  last = timeMs;

  // Handheld camera sway, tiny.
  camera.position.set(camHome.x + Math.sin(elapsed * 0.23) * 0.1, camHome.y + Math.sin(elapsed * 0.31) * 0.06, camHome.z);
  camera.lookAt(0, 1.3, 0);

  aim.lerp(aimTarget, 1 - Math.exp(-dt * SLEW));
  beam.target.position.copy(aim);
  beam.intensity = BEAM_INTENSITY * (0.94 + 0.04 * Math.sin(elapsed * 11) + 0.02 * Math.sin(elapsed * 23));

  dir.copy(aim).sub(HAND);
  const len = dir.length();
  dir.normalize();
  coneMesh.position.copy(HAND);
  coneMesh.quaternion.setFromUnitVectors(DOWN, dir);
  coneMesh.scale.set(Math.tan(BEAM_ANGLE) * len * 0.8, len, Math.tan(BEAM_ANGLE) * len * 0.8);
  coneMat.opacity = 0.026 + 0.006 * Math.sin(elapsed * 13);
  glow.position.copy(aim);
  glow.material.opacity = 0.42 + 0.1 * Math.sin(elapsed * 9);

  const angleDeg = Math.round((Math.atan2(aim.y - HAND.y, aim.x - HAND.x) * 180) / Math.PI);
  readoutEl.textContent = 'BEAM ' + (angleDeg >= 0 ? '+' : '−') + String(Math.abs(angleDeg)).padStart(3, '0') + '° · ' + len.toFixed(1) + ' M';

  const dustAttr = dustGeo.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    const i3 = i * 3;
    dustAttr.array[i3] = dustBase[i3] + Math.sin(elapsed * 0.3 + dustSeed[i]) * 0.35;
    dustAttr.array[i3 + 1] = 0.2 + ((dustBase[i3 + 1] + elapsed * 0.05 + dustSeed[i] * 0.13) % 3.4);
    dustAttr.array[i3 + 2] = dustBase[i3 + 2] + Math.cos(elapsed * 0.24 + dustSeed[i] * 1.3) * 0.35;
  }
  dustAttr.needsUpdate = true;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
