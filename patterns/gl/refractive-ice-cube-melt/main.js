/**
 * A refractive ice cube that melts and refreezes on a loop.
 *
 * The block is a MeshPhysicalMaterial with full transmission (ior of water ice, blue
 * attenuation), so a structured studio backdrop behind it refracts through the body and
 * the bubbles rising inside stay visible. A vertex-shader morph blended over the box
 * geometry spherifies the corners and adds a melt wobble, driven by one uMelt uniform
 * from a smooth melt/refreeze cycle; the block scales down, its puddle spreads and its
 * shadow shrinks with the same value, so everything in the frame reads from one clock.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const MELT_PERIOD = 12; // seconds for a full melt + refreeze cycle
const MELT_TIME = 7.5; // seconds of that spent melting
const SHRINK = 0.56; // how much of the block is gone at full melt
const IOR = 1.31; // refractive index of water ice
const THICKNESS = 1.5; // fake volume depth for the transmission
const ROUGHNESS = 0.09; // surface polish of the ice
const ATTENUATION = 2.0; // how far light travels inside before turning icy blue
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e3ebef');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.15, 1.5, 4.1);
camera.lookAt(0.75, 1.02, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;
scene.environmentIntensity = 0.85;

scene.add(new THREE.HemisphereLight(0xf2f7fa, 0xb9c6cd, 0.75));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(3.5, 6, 4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -5;
key.shadow.camera.right = 5;
key.shadow.camera.top = 5;
key.shadow.camera.bottom = -5;
key.shadow.camera.near = 1;
key.shadow.camera.far = 20;
key.shadow.radius = 6;
key.shadow.bias = -0.0004;
scene.add(key);

// A structured studio backdrop: the transmission needs something to bend for the
// refraction to read, and its blob edges move visibly inside the cube as it melts.
const backCv = document.createElement('canvas');
backCv.width = 512;
backCv.height = 512;
const bctx = backCv.getContext('2d');
bctx.fillStyle = '#e8eef2';
bctx.fillRect(0, 0, 512, 512);
const blob = (x, y, r, color) => {
  const g = bctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(210, 224, 232, 0)');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, 512, 512);
};
blob(140, 150, 210, '#c2d2da');
blob(360, 330, 260, '#d5e2e8');
blob(300, 90, 160, '#ffffff');
blob(110, 380, 180, '#cfdde5');
bctx.fillStyle = 'rgba(150, 175, 190, 0.35)';
bctx.fillRect(0, 300, 512, 26);
bctx.fillRect(0, 440, 512, 10);
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(16, 9),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(backCv) })
);
backdrop.position.set(0.8, 1.8, -3.6);
scene.add(backdrop);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(24, 64),
  new THREE.MeshStandardMaterial({ color: 0xccd8de, roughness: 0.55, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Contact shadow that fades as the block thaws.
const shadowCv = document.createElement('canvas');
shadowCv.width = 256;
shadowCv.height = 256;
const sctx = shadowCv.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 10, 128, 128, 126);
sgrad.addColorStop(0, 'rgba(30, 48, 58, 0.75)');
sgrad.addColorStop(1, 'rgba(30, 48, 58, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);
const contact = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCv), transparent: true, opacity: 0.5, depthWrite: false })
);
contact.rotation.x = -Math.PI / 2;
contact.position.set(0.8, 0.008, 0);
scene.add(contact);

// The melt puddle: a clear wet film that spreads with the same clock.
const puddle = new THREE.Mesh(
  new THREE.CircleGeometry(1, 48),
  new THREE.MeshPhysicalMaterial({
    color: 0xc7dfe8,
    roughness: 0.05,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.4,
  })
);
puddle.rotation.x = -Math.PI / 2;
puddle.position.set(0.8, 0.02, 0);
scene.add(puddle);

// The block: dense segments so the corner-rounding morph has geometry to work with.
const meltU = { value: 0 };
const timeU = { value: 0 };
const iceMat = new THREE.MeshPhysicalMaterial({
  color: 0xeef7fa,
  metalness: 0,
  roughness: ROUGHNESS,
  transmission: 1,
  thickness: THICKNESS,
  ior: IOR,
  attenuationColor: new THREE.Color(0xa8d4e2),
  attenuationDistance: ATTENUATION,
  clearcoat: 0.5,
  clearcoatRoughness: 0.25,
  envMapIntensity: 0.9,
});
iceMat.onBeforeCompile = (shader) => {
  shader.uniforms.uMelt = meltU;
  shader.uniforms.uTime = timeU;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float uMelt;
      uniform float uTime;
      vec3 iceSphereTarget(vec3 p) {
        return normalize(p) * 1.22;
      }`
    )
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      vec3 iceDir = normalize(position);
      objectNormal = normalize(mix(objectNormal, iceDir, uMelt * 0.9));`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 icePos = mix(position, iceSphereTarget(position), uMelt);
      icePos.y *= 1.0 - uMelt * 0.12;
      icePos.xz *= 1.0 + uMelt * 0.08;
      icePos += iceDir * (0.05 * uMelt * sin(position.y * 3.4 + uTime * 1.6 + position.x * 2.6));
      transformed = icePos;`
    );
};
const ice = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2, 24, 24, 24), iceMat);
ice.position.set(0.8, 1.16, 0);
ice.castShadow = true;
scene.add(ice);

// Air bubbles rising through the body, parented to the block so they shrink with it.
const BUBBLE_COUNT = 20;
const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0, emissive: 0xdff0f6, emissiveIntensity: 0.25 });
const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 10), bubbleMat, BUBBLE_COUNT);
ice.add(bubbles);
const bubbleSeed = [];
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < BUBBLE_COUNT; i++) {
  bubbleSeed.push({ x: rand() * 1.1 - 0.55, z: rand() * 1.1 - 0.55, phase: rand(), speed: 0.25 + rand() * 0.4, size: 0.7 + rand() * 0.9 });
}
const dummy = new THREE.Object3D();

const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const meltAt = (t) => {
  const c = t % MELT_PERIOD;
  return c < MELT_TIME ? smoother(c / MELT_TIME) : 1 - smoother((c - MELT_TIME) / (MELT_PERIOD - MELT_TIME));
};

function frame(ms) {
  const t = ms / 1000;
  const melt = meltAt(t);
  meltU.value = melt;
  timeU.value = t;

  const s = 1 - SHRINK * melt;
  ice.scale.setScalar(s);
  ice.rotation.y = t * 0.18;

  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const b = bubbleSeed[i];
    const y = -0.6 + ((t * b.speed + b.phase) % 1.2);
    dummy.position.set(b.x, y, b.z);
    dummy.scale.setScalar(b.size);
    dummy.updateMatrix();
    bubbles.setMatrixAt(i, dummy.matrix);
  }
  bubbles.instanceMatrix.needsUpdate = true;

  const spread = 1.2 + melt * 2.1;
  puddle.scale.set(spread, spread, 1);
  puddle.material.opacity = 0.12 + melt * 0.34;
  const cScale = 2.6 - melt * 1.5;
  contact.scale.set(cScale, cScale * 0.8, 1);
  contact.material.opacity = 0.42 - melt * 0.18;

  readout.textContent = `THAW ${String(Math.round(melt * 100)).padStart(3, '0')}% · BLOOM ${BUBBLE_COUNT}`;
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);
frame(0); // one synchronous frame so the page never opens empty

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
