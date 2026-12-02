/**
 * Selective bloom on emissive parts only. The scene renders twice each frame: once with
 * every non-emissive material swapped for black, through an UnrealBloomPass into an
 * off-screen glow buffer; then normally, with that buffer composited additively on top. Lit
 * plaster therefore never blooms — only the neon ring, tubes and satellite orb do — and
 * hovering surges the neon's emissive intensity so the halos flare up and settle back.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const BLOOM_LAYER = 1; // the layer that marks emissive geometry for the glow buffer
const BLOOM_STRENGTH = 0.55; // intensity of the blurred glow composite
const GLOW_BASE = 1.1; // emissive intensity of the neon at rest
const GLOW_SURGE = 3.4; // emissive intensity while hovered
const SURGE_SPEED = 5; // how fast the neon ignites, per second
const ORBIT = 0.1; // radians per second the camera drifts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const glowReadout = document.querySelector('[data-glow]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070b');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 80);

// Matte gallery: plaster forms on a dark floor, kept dim enough that they never bloom.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(26, 48),
  new THREE.MeshStandardMaterial({ color: 0x14151b, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(1.4, 1.6, 0.45, 48),
  new THREE.MeshStandardMaterial({ color: 0x34353d, roughness: 0.85 })
);
plinth.position.y = 0.22;
scene.add(plinth);

const bust = new THREE.Mesh(
  new THREE.SphereGeometry(1.35, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0xd8cdbb, roughness: 0.92 })
);
bust.position.y = 1.72;
scene.add(bust);

const cone = new THREE.Mesh(
  new THREE.ConeGeometry(0.7, 1.5, 32),
  new THREE.MeshStandardMaterial({ color: 0xbdb4a4, roughness: 0.9 })
);
cone.position.set(2.6, 0.75, 1.4);
scene.add(cone);

const block = new THREE.Mesh(
  new THREE.BoxGeometry(1.1, 1.1, 1.1),
  new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.88 })
);
block.position.set(-2.9, 0.55, -1.2);
block.rotation.y = 0.5;
scene.add(block);

scene.add(new THREE.AmbientLight(0x272a36, 1.5));
const key = new THREE.DirectionalLight(0xffe2c4, 1.0);
key.position.set(5, 8, 4);
scene.add(key);

// The neon: each material tracks a share of the master glow so they surge together.
const neonMats = [];
const neon = (color, share) => {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    emissive: color,
    emissiveIntensity: GLOW_BASE * share,
    roughness: 0.4,
  });
  mat.userData.share = share;
  neonMats.push(mat);
  return mat;
};
const markForBloom = (mesh) => {
  mesh.layers.enable(BLOOM_LAYER); // stay visible to the camera, but flagged for bloom
  scene.add(mesh);
  return mesh;
};

const halo = markForBloom(
  new THREE.Mesh(
    new THREE.TorusGeometry(2.5, 0.07, 12, 140),
    neon(0x56e8ff, 1)
  )
);
halo.position.y = 2.05;
halo.rotation.x = Math.PI / 2.15;

const tubeA = markForBloom(
  new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.07, 0.2), neon(0xff56b8, 0.9))
);
tubeA.position.set(-2.6, 0.06, 3.4);
tubeA.rotation.y = 0.55;

const tubeB = markForBloom(
  new THREE.Mesh(new THREE.BoxGeometry(5, 0.07, 0.2), neon(0x56e8ff, 0.8))
);
tubeB.position.set(3.2, 0.06, -2.4);
tubeB.rotation.y = -0.4;

const orb = markForBloom(
  new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), neon(0xffb454, 1))
);

// A cyan spill light so the neon tints the plaster without blurring it.
const spill = new THREE.PointLight(0x56e8ff, 5, 18, 2);
spill.position.set(0, 3.2, 0);
scene.add(spill);

// Composers: the glow buffer renders the blacked-out scene through bloom; the final pass
// renders the normal scene and adds the glow buffer over it.
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);
const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
const savedMaterials = {};
const darkenNonBloomed = (obj) => {
  if (obj.isMesh && !bloomLayer.test(obj.layers)) {
    savedMaterials[obj.uuid] = obj.material;
    obj.material = darkMaterial;
  }
};
const restoreMaterials = (obj) => {
  if (savedMaterials[obj.uuid]) {
    obj.material = savedMaterials[obj.uuid];
    delete savedMaterials[obj.uuid];
  }
};

const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
  BLOOM_STRENGTH,
  0.4,
  0.55
);

const bloomComposer = new EffectComposer(renderer);
bloomComposer.renderToScreen = false;
bloomComposer.addPass(renderScene);
bloomComposer.addPass(bloomPass);

const mixPass = new ShaderPass(
  new THREE.ShaderMaterial({
    uniforms: {
      baseTexture: { value: null },
      bloomTexture: { value: bloomComposer.renderTarget2.texture },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D baseTexture;
      uniform sampler2D bloomTexture;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv);
      }
    `,
  }),
  'baseTexture'
);

const finalComposer = new EffectComposer(renderer);
finalComposer.addPass(renderScene);
finalComposer.addPass(mixPass);
finalComposer.addPass(new OutputPass());

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  bloomComposer.setSize(width, height);
  finalComposer.setSize(width, height);
}
window.addEventListener('resize', resize);
resize();

let hovering = false;
window.addEventListener('pointermove', () => {
  hovering = true;
});
document.documentElement.addEventListener('pointerleave', () => {
  hovering = false;
});

let glow = GLOW_BASE;
let last = null;

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const dt = last === null ? 0.016 : Math.min(0.05, t - last);
  last = t;

  glow += ((hovering ? GLOW_SURGE : GLOW_BASE) - glow) * (1 - Math.exp(-dt * SURGE_SPEED));
  neonMats.forEach((mat) => {
    mat.emissiveIntensity = glow * mat.userData.share;
  });
  glowReadout.textContent = glow.toFixed(1);

  halo.rotation.z = t * 0.24;
  orb.position.set(Math.cos(t * 0.6) * 3.6, 3.4 + Math.sin(t * 0.9) * 0.5, Math.sin(t * 0.6) * 3.6);
  const angle = 0.3 + t * ORBIT;
  camera.position.set(Math.sin(angle) * 9.2, 3.4, Math.cos(angle) * 9.2);
  camera.lookAt(0, 1.6, 0);

  scene.traverse(darkenNonBloomed);
  bloomComposer.render();
  scene.traverse(restoreMaterials);
  finalComposer.render();
});
