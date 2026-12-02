/**
 * Scene crossfade.
 *
 * Each chapter is a complete three.js scene with its own background, fog, lights and
 * materials. Per frame only the two scenes neighbouring the current scroll position are
 * rendered, each into its own render target, and a fullscreen blend quad mixes the two
 * textures, so entire scenes dissolve into one another as sections pass.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the blend lags behind the scroll
const FOV = 42;
const CAPTION_FADE = 0.055; // width of a caption fade, in progress units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const chapterEl = document.querySelector('[data-chapter]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);
const CAMERA_POSITION = new THREE.Vector3(0, 2.1, 8.4);
const CAMERA_TARGET = new THREE.Vector3(0, 1.6, 0);

// -- shared helpers ----------------------------------------------------------------------------
function baseScene(background, fogDensity) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.fog = new THREE.FogExp2(background, fogDensity);
  return scene;
}
function addFloor(scene, color) {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(30, 48),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
}
function slab(x, y, z, w, h, d, material, ry = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}

// -- scene 1 · ember hall ----------------------------------------------------------------------
const sceneA = baseScene('#150d07', 0.058);
addFloor(sceneA, '#221409');
const emberKnot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.7, 0.5, 190, 36),
  new THREE.MeshStandardMaterial({ color: '#8a4d22', metalness: 1, roughness: 0.26 })
);
emberKnot.position.set(0, 2.5, 0);
sceneA.add(emberKnot);
const emberSlabMat = new THREE.MeshStandardMaterial({ color: '#3a2313', roughness: 0.5, metalness: 0.35 });
[[4.6, 1.2, -2.4], [-4.2, 3.4, -3.2], [3.2, 4.6, -5], [-3.6, 0.9, -5.6]].forEach(([x, y, z], i) => {
  sceneA.add(slab(x, y, z, 0.9, 0.9, 0.9, emberSlabMat, i * 0.7));
});
sceneA.add(new THREE.HemisphereLight('#5a3a22', '#120a05', 0.8));
const emberKey = new THREE.DirectionalLight('#ffb076', 2.4);
emberKey.position.set(6, 8, 6);
sceneA.add(emberKey);
const emberPool = new THREE.PointLight('#ff7a2e', 60, 34, 2);
emberPool.position.set(-5, 2.4, 4);
sceneA.add(emberPool);

// -- scene 2 · tide annex ----------------------------------------------------------------------
const sceneB = baseScene('#071318', 0.05);
addFloor(sceneB, '#0b1a20');
const tideSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.7, 56, 36),
  new THREE.MeshStandardMaterial({ color: '#c8e6e2', metalness: 1, roughness: 0.08 })
);
tideSphere.position.set(0, 2.6, 0);
sceneB.add(tideSphere);
const tidePillarMat = new THREE.MeshStandardMaterial({ color: '#12242c', roughness: 0.55, metalness: 0.4 });
for (let i = 0; i < 7; i++) {
  const angle = (i / 7) * Math.PI * 2;
  sceneB.add(slab(Math.cos(angle) * 3.6, 1.7, Math.sin(angle) * 3.6, 0.4, 3.4, 0.4, tidePillarMat));
}
sceneB.add(new THREE.HemisphereLight('#1d3a40', '#050b0e', 0.7));
const tideKey = new THREE.DirectionalLight('#9fd8d0', 2);
tideKey.position.set(-6, 8, 5);
sceneB.add(tideKey);
const tidePool = new THREE.PointLight('#2ec4b6', 50, 30, 2);
tidePool.position.set(4.5, 3, 4);
sceneB.add(tidePool);

// -- scene 3 · bone archive --------------------------------------------------------------------
const sceneC = baseScene('#101014', 0.05);
addFloor(sceneC, '#17171d');
sceneC.add(slab(0, 2.4, 0, 1.15, 4.8, 0.85, new THREE.MeshStandardMaterial({ color: '#d4cec2', roughness: 0.6, metalness: 0.12 })));
const boneCubes = [];
const boneCubeMat = new THREE.MeshStandardMaterial({ color: '#8f9aa8', roughness: 0.35, metalness: 0.6 });
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2;
  const cube = slab(0, 2.3 + Math.sin(i * 2.1) * 0.9, 0, 0.42, 0.42, 0.42, boneCubeMat);
  cube.userData.angle = angle;
  boneCubes.push(cube);
  sceneC.add(cube);
}
sceneC.add(new THREE.HemisphereLight('#3a3d46', '#0c0c10', 0.7));
const boneKey = new THREE.DirectionalLight('#eae6da', 2.1);
boneKey.position.set(5, 9, 7);
sceneC.add(boneKey);
const bonePool = new THREE.PointLight('#8f9bb0', 34, 28, 2);
bonePool.position.set(-4, 3.5, -4);
sceneC.add(bonePool);

// -- blend quad --------------------------------------------------------------------------------
const scenes = [sceneA, sceneB, sceneC];
const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const renderTargets = scenes.map(() => new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y));
const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blendMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tA: { value: null },
    tB: { value: null },
    uMix: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tA;
    uniform sampler2D tB;
    uniform float uMix;
    varying vec2 vUv;
    void main() {
      vec3 a = texture2D(tA, vUv).rgb;
      vec3 b = texture2D(tB, vUv).rgb;
      gl_FragColor = vec4(mix(a, b, uMix), 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blendMaterial);
quad.frustumCulled = false;
quadScene.add(quad);

// -- scroll ------------------------------------------------------------------------------------
const move = { p: 0 };
gsap
  .timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  })
  .to(move, { p: 1, ease: 'none', duration: 1 }, 0);

const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const CAPTION_RANGES = [
  [-0.2, 0.18],
  [0.2, 0.78],
  [0.8, 1.2],
];
const CHAPTERS = ['01 · Ember hall', '02 · Tide annex', '03 · Bone archive'];
function layoutCaptions(p) {
  captions.forEach((caption, i) => {
    const [start, end] = CAPTION_RANGES[i];
    const alpha = smooth(start - CAPTION_FADE, start, p) * (1 - smooth(end - CAPTION_FADE, end, p));
    caption.style.opacity = alpha.toFixed(3);
    caption.style.visibility = alpha > 0.004 ? 'visible' : 'hidden';
    caption.style.transform = 'translateY(' + ((1 - alpha) * 16).toFixed(2) + 'px)';
  });
  const index = Math.min(2, Math.max(0, Math.round(p * 2)));
  chapterEl.textContent = CHAPTERS[index];
  readoutEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

let lastP = -1;
renderer.setAnimationLoop(() => {
  const p = move.p;
  if (Math.abs(p - lastP) < 0.00005) return;
  lastP = p;
  layoutCaptions(p);

  const x = Math.min(1.999, Math.max(0, p * 2));
  const index = Math.floor(x);
  const blend = smooth(0, 1, x - index);

  emberKnot.rotation.y = x * 1.5;
  emberKnot.rotation.x = Math.sin(x * 1.3) * 0.25;
  tideSphere.rotation.y = x * 0.9;
  boneCubes.forEach((cube) => {
    cube.position.x = Math.cos(cube.userData.angle + x * 0.8) * 2.9;
    cube.position.z = Math.sin(cube.userData.angle + x * 0.8) * 2.9;
  });

  camera.position.copy(CAMERA_POSITION);
  camera.lookAt(CAMERA_TARGET);

  renderer.setRenderTarget(renderTargets[index]);
  renderer.render(scenes[index], camera);
  renderer.setRenderTarget(renderTargets[index + 1]);
  renderer.render(scenes[index + 1], camera);
  renderer.setRenderTarget(null);
  blendMaterial.uniforms.tA.value = renderTargets[index].texture;
  blendMaterial.uniforms.tB.value = renderTargets[index + 1].texture;
  blendMaterial.uniforms.uMix.value = blend;
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  renderTargets.forEach((target) => target.setSize(size.x, size.y));
});
