/**
 * Anaglyph wigglegram. The camera sways on a sinusoidal azimuth while the scene is rendered
 * twice from two parallel virtual eyes; the left eye's red channel and the right eye's
 * green/blue channels are recombined into a classic red/cyan anaglyph. The wobble gives
 * motion parallax, the eye offset gives true stereo depth.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const EYE_SEP = 0.17; // world distance between the two virtual eyes
const WOBBLE_DEG = 6.5; // wigglegram sway amplitude, degrees of azimuth
const WOBBLE_HZ = 0.4; // wobble cycles per second
const ORBIT_RADIUS = 10.5;
const ORBIT_HEIGHT = 2.4;
const FOV = 42;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutEye = document.querySelector('[data-eye]');
const readoutPhase = document.querySelector('[data-phase]');
const bar = document.querySelector('[data-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090d');
scene.fog = new THREE.FogExp2('#08090d', 0.05);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 90);
const camL = camera.clone();
const camR = camera.clone();

// The subject: one chrome knot, three satellites, and a far forest of pillars whose parallax
// is what makes the stereo actually read.
const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: 1, roughness: 0.14 });
const matte = new THREE.MeshStandardMaterial({ color: 0x15171d, metalness: 0.3, roughness: 0.6 });

const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(1.55, 0.5, 220, 36), chrome);
hero.position.set(0, 1.6, 0);
scene.add(hero);

const satellites = new THREE.Group();
[[2.7, 0.55, 0.36], [-3.2, -1, 0.28], [0.5, 2.8, 0.22]].forEach(([x, y, r]) => {
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), chrome);
  s.position.set(x, y, 0);
  satellites.add(s);
});
satellites.position.y = 1.6;
scene.add(satellites);

const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 1, 0.36), matte, 170);
const dummy = new THREE.Object3D();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 170; i++) {
  const a = random() * Math.PI * 2;
  const d = 7.5 + random() * 20;
  dummy.position.set(Math.cos(a) * d, random() * 7.5 - 3.6, Math.sin(a) * d - 4);
  dummy.scale.set(1, 0.8 + random() * 6.5, 1);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pillars.setMatrixAt(i, dummy.matrix);
}
scene.add(pillars);

scene.add(new THREE.DirectionalLight(0xfff2e2, 1.5).translateX(5).translateY(8).translateZ(6));
const ember = new THREE.PointLight(0xff4d3d, 30, 34, 2);
ember.position.set(-6.5, 2.6, 4);
scene.add(ember);

// The anaglyph combine: left eye keeps red, right eye keeps green + blue.
const rtL = new THREE.WebGLRenderTarget(window.innerWidth * DPR, window.innerHeight * DPR);
const rtR = new THREE.WebGLRenderTarget(window.innerWidth * DPR, window.innerHeight * DPR);
const combineCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const combineScene = new THREE.Scene();
const combineMaterial = new THREE.ShaderMaterial({
  uniforms: { mapLeft: { value: rtL.texture }, mapRight: { value: rtR.texture } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D mapLeft;
    uniform sampler2D mapRight;
    varying vec2 vUv;
    void main() {
      float red = texture2D(mapLeft, vUv).r;
      vec3 right = texture2D(mapRight, vUv).rgb;
      gl_FragColor = vec4(red, right.g, right.b, 1.0);
      #include <colorspace_fragment>
    }
  `,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});
combineScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), combineMaterial));

const eyeOffset = new THREE.Vector3();
const LOOK = new THREE.Vector3(0, 1.6, 0);

function renderFrame(timeMs) {
  const t = timeMs / 1000;
  const wobble = Math.sin(t * Math.PI * 2 * WOBBLE_HZ);
  const angle = wobble * ((WOBBLE_DEG * Math.PI) / 180);
  const bob = Math.sin(t * 0.8) * 0.4;

  camera.position.set(Math.sin(angle) * ORBIT_RADIUS, ORBIT_HEIGHT + bob, Math.cos(angle) * ORBIT_RADIUS);
  camera.lookAt(LOOK);
  camera.updateMatrixWorld();

  eyeOffset.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(EYE_SEP / 2);
  camL.position.copy(camera.position).addScaledVector(eyeOffset, -1);
  camR.position.copy(camera.position).add(eyeOffset);
  camL.lookAt(LOOK);
  camR.lookAt(LOOK);

  hero.rotation.set(Math.sin(t * 0.31) * 0.4, t * 0.22, 0);
  satellites.rotation.y = -t * 0.38;
  satellites.children.forEach((s, i) => {
    s.position.y = Math.sin(t * 1.05 + i * 2.1) * 0.55;
  });

  renderer.setRenderTarget(rtL);
  renderer.render(scene, camL);
  renderer.setRenderTarget(rtR);
  renderer.render(scene, camR);
  renderer.setRenderTarget(null);
  renderer.render(combineScene, combineCam);

  readoutEye.textContent = EYE_SEP.toFixed(3);
  const phase = Math.round(((wobble + 1) / 2) * 255);
  readoutPhase.textContent = String(phase).padStart(3, '0');
  bar.style.transform = `scaleX(${(wobble + 1) / 2})`;
}

function frame(now) {
  renderFrame(now);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const cam of [camera, camL, camR]) {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  renderer.setSize(w, h);
  rtL.setSize(w * DPR, h * DPR);
  rtR.setSize(w * DPR, h * DPR);
});

renderFrame(0); // one synchronous frame so the first capture never lands on an empty stage
requestAnimationFrame(frame);
