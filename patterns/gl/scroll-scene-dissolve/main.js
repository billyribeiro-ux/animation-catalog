/**
 * Scene dissolve through noise.
 *
 * A dusk dunescape and its night lattice survey render into two render targets. A fullscreen
 * shader blends them through a threshold over a noise texture: where the noise falls below the
 * scroll-driven threshold the next scene shows through, so the old scene breaks up in organic
 * patches, and an ember burn edge glows along the frontier while it travels. The classic
 * cinematic dissolve, driven by scroll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the dissolve lags behind the scroll
const FOV = 44;
const FEATHER = 0.05; // softness of the dissolve threshold
const CAPTION_FADE = 0.06; // width of a caption fade, in progress units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 200);

// -- shared dune layout ------------------------------------------------------------------------
const MOUNDS = [
  [-4.4, -2, 5.2, 1.5, 3.6],
  [0.6, -1, 4.2, 1.1, 3],
  [5.4, -3.4, 4.8, 1.7, 3.4],
  [-1.8, -6.5, 6, 2, 4],
  [2.6, -8.5, 5, 2.4, 4.2],
];
const moundGeometry = new THREE.SphereGeometry(1, 28, 18);
function addMounds(scene, material) {
  MOUNDS.forEach(([x, z, rx, ry, rz]) => {
    const mound = new THREE.Mesh(moundGeometry, material);
    mound.position.set(x, 0, z);
    mound.scale.set(rx, ry, rz);
    scene.add(mound);
  });
}

// -- dusk scene --------------------------------------------------------------------------------
const sceneDusk = new THREE.Scene();
sceneDusk.background = new THREE.Color('#ecd3ac');
sceneDusk.fog = new THREE.FogExp2('#ecd3ac', 0.03);
const sand = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 80),
  new THREE.MeshStandardMaterial({ color: '#cf9a5a', roughness: 1, metalness: 0 })
);
sand.rotation.x = -Math.PI / 2;
sceneDusk.add(sand);
addMounds(
  sceneDusk,
  new THREE.MeshStandardMaterial({ color: '#d8a266', roughness: 0.95, metalness: 0 })
);
const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(1.7, 40),
  new THREE.MeshBasicMaterial({ color: '#fff2cf', fog: false })
);
sunDisc.position.set(-16, 4.2, -34);
sceneDusk.add(sunDisc);
sceneDusk.add(new THREE.HemisphereLight('#fff3e0', '#a87848', 0.95));
const duskSun = new THREE.DirectionalLight('#ffd9a8', 2.2);
duskSun.position.set(12, 7, 5);
sceneDusk.add(duskSun);

// -- night scene -------------------------------------------------------------------------------
const sceneNight = new THREE.Scene();
sceneNight.background = new THREE.Color('#140a10');
sceneNight.fog = new THREE.FogExp2('#140a10', 0.032);
const lattice = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 80, 34, 22),
  new THREE.MeshBasicMaterial({ color: '#55202a', wireframe: true })
);
lattice.rotation.x = -Math.PI / 2;
sceneNight.add(lattice);
addMounds(sceneNight, new THREE.MeshBasicMaterial({ color: '#ff6b35', wireframe: true }));
const dustPositions = new Float32Array(260 * 3);
let dustSeed = 11;
const dustRandom = () => {
  dustSeed = (dustSeed * 16807) % 2147483647;
  return dustSeed / 2147483647;
};
for (let i = 0; i < 260; i++) {
  dustPositions[i * 3] = dustRandom() * 30 - 15;
  dustPositions[i * 3 + 1] = 0.4 + dustRandom() * 5;
  dustPositions[i * 3 + 2] = dustRandom() * -22 + 4;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
sceneNight.add(
  new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: '#ffb08a', size: 0.09, sizeAttenuation: true })
  )
);

// -- dissolve quad -----------------------------------------------------------------------------
const noiseTexture = new THREE.TextureLoader().load('/assets/noise.png', () => {
  noiseReady = true;
});
noiseTexture.wrapS = THREE.RepeatWrapping;
noiseTexture.wrapT = THREE.RepeatWrapping;
let noiseReady = false;

const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const targetDusk = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const targetNight = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const dissolveMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tDusk: { value: null },
    tNight: { value: null },
    uNoise: { value: noiseTexture },
    uProgress: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDusk;
    uniform sampler2D tNight;
    uniform sampler2D uNoise;
    uniform float uProgress;
    varying vec2 vUv;
    void main() {
      float n = texture2D(uNoise, vUv * 1.35 + vec2(0.07, -0.04)).r;
      float edge = uProgress * 1.24 - 0.12;
      float m = smoothstep(edge - ${FEATHER}, edge + ${FEATHER}, n);
      vec3 col = mix(texture2D(tNight, vUv).rgb, texture2D(tDusk, vUv).rgb, m);
      float burn = exp(-((n - edge) * (n - edge)) * 150.0);
      float life = 1.0 - abs(uProgress * 2.0 - 1.0);
      col += vec3(1.0, 0.42, 0.12) * burn * life * 0.9;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dissolveMaterial);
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
  [-0.2, 0.42],
  [0.58, 1.2],
];
function layoutCaptions(p) {
  captions.forEach((caption, i) => {
    const [start, end] = CAPTION_RANGES[i];
    const alpha = smooth(start - CAPTION_FADE, start, p) * (1 - smooth(end - CAPTION_FADE, end, p));
    caption.style.opacity = alpha.toFixed(3);
    caption.style.visibility = alpha > 0.004 ? 'visible' : 'hidden';
    caption.style.transform = 'translateY(' + ((1 - alpha) * 14).toFixed(2) + 'px)';
  });
  readoutEl.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
  fillEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

let lastP = -1;
renderer.setAnimationLoop(() => {
  const p = move.p;
  if (Math.abs(p - lastP) < 0.00005) return;
  lastP = p;
  layoutCaptions(p);

  camera.position.set((p - 0.5) * 2.2, 2.6, 9.4);
  camera.lookAt(0, 1, -3);

  if (!noiseReady) {
    // Until the noise texture has arrived there is nothing to dissolve through.
    renderer.setRenderTarget(null);
    renderer.render(sceneDusk, camera);
    return;
  }
  renderer.setRenderTarget(targetDusk);
  renderer.render(sceneDusk, camera);
  renderer.setRenderTarget(targetNight);
  renderer.render(sceneNight, camera);
  renderer.setRenderTarget(null);
  dissolveMaterial.uniforms.tDusk.value = targetDusk.texture;
  dissolveMaterial.uniforms.tNight.value = targetNight.texture;
  dissolveMaterial.uniforms.uProgress.value = p;
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  targetDusk.setSize(size.x, size.y);
  targetNight.setSize(size.x, size.y);
});
