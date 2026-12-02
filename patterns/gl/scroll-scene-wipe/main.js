/**
 * Scene wipe.
 *
 * One pavilion is built twice from shared geometry — daylight and night — and each exposure
 * renders into its own render target. A fullscreen shader sweeps the night texture across the
 * day texture along a diagonal front that travels from the top left as the page scrolls, with
 * a bright seam where the two exposures meet. Scrolling wipes one state of a scene into the
 * next without any crossfade in between.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
const FOV = 40;
const SEAM_SOFT = 0.012; // half-width of the soft edge at the wipe front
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

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 160);

// -- shared pavilion geometry ------------------------------------------------------------------
const geoms = {
  ground: new THREE.PlaneGeometry(90, 90),
  base: new THREE.CylinderGeometry(2.2, 2.4, 0.5, 40),
  dome: new THREE.SphereGeometry(2.1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
  column: new THREE.BoxGeometry(0.44, 3.2, 0.44),
  sanctum: new THREE.BoxGeometry(1.7, 2.3, 1.7),
  far: new THREE.BoxGeometry(1.1, 2.6, 0.7),
  lantern: new THREE.BoxGeometry(0.16, 0.22, 0.16),
};

function buildPavilion(mats, withLanterns) {
  const group = new THREE.Group();
  const ground = new THREE.Mesh(geoms.ground, mats.ground);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  const base = new THREE.Mesh(geoms.base, mats.stone);
  base.position.y = 0.25;
  group.add(base);
  const dome = new THREE.Mesh(geoms.dome, mats.stone);
  dome.position.y = 0.5;
  group.add(dome);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const column = new THREE.Mesh(geoms.column, mats.stone);
    column.position.set(Math.cos(angle) * 3.1, 1.6, Math.sin(angle) * 3.1);
    group.add(column);
    if (withLanterns) {
      const lantern = new THREE.Mesh(geoms.lantern, mats.lantern);
      lantern.position.set(Math.cos(angle) * 3.1, 0.4, Math.sin(angle) * 3.1 + 0.32);
      group.add(lantern);
    }
  }
  const sanctum = new THREE.Mesh(geoms.sanctum, mats.stone);
  sanctum.position.y = 1.15;
  group.add(sanctum);
  [[9, -9], [-11, -6], [7, -14]].forEach(([x, z]) => {
    const far = new THREE.Mesh(geoms.far, mats.stone);
    far.position.set(x, 1.3, z);
    far.rotation.y = x;
    group.add(far);
  });
  return group;
}

// -- day exposure ------------------------------------------------------------------------------
const sceneDay = new THREE.Scene();
sceneDay.background = new THREE.Color('#e4e6df');
sceneDay.fog = new THREE.FogExp2('#e4e6df', 0.026);
sceneDay.add(
  buildPavilion(
    {
      ground: new THREE.MeshStandardMaterial({ color: '#c8cbbd', roughness: 1, metalness: 0 }),
      stone: new THREE.MeshStandardMaterial({ color: '#d9d3c3', roughness: 0.85, metalness: 0.05 }),
    },
    false
  )
);
sceneDay.add(new THREE.HemisphereLight('#ffffff', '#a9a698', 1.05));
const sun = new THREE.DirectionalLight('#fff0d4', 2.3);
sun.position.set(9, 13, 6);
sceneDay.add(sun);

// -- night exposure ----------------------------------------------------------------------------
const sceneNight = new THREE.Scene();
sceneNight.background = new THREE.Color('#0a1120');
sceneNight.fog = new THREE.FogExp2('#0a1120', 0.03);
sceneNight.add(
  buildPavilion(
    {
      ground: new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.9, metalness: 0.1 }),
      stone: new THREE.MeshStandardMaterial({ color: '#141d2e', roughness: 0.5, metalness: 0.35 }),
      lantern: new THREE.MeshStandardMaterial({ color: '#2a1608', emissive: '#ffb45e', emissiveIntensity: 2.4 }),
    },
    true
  )
);
sceneNight.add(new THREE.HemisphereLight('#22304a', '#04060b', 0.5));
const moon = new THREE.DirectionalLight('#7fa0d8', 0.9);
moon.position.set(-7, 11, -5);
sceneNight.add(moon);
const lanternGlow = new THREE.PointLight('#ff9a4a', 26, 20, 2);
lanternGlow.position.set(0, 1.2, 2.6);
sceneNight.add(lanternGlow);

// -- wipe quad ---------------------------------------------------------------------------------
const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const targetDay = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const targetNight = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const wipeMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tDay: { value: null },
    tNight: { value: null },
    uProgress: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDay;
    uniform sampler2D tNight;
    uniform float uProgress;
    uniform float uAspect;
    varying vec2 vUv;
    void main() {
      float denom = 0.5 * uAspect + 0.5;
      float g = (vUv.x * uAspect + (1.0 - vUv.y)) / denom; // 0 at top left, 2 at bottom right
      float front = uProgress * 2.2 - 0.1;
      float m = smoothstep(front - ${SEAM_SOFT}, front + ${SEAM_SOFT}, g);
      vec3 col = mix(texture2D(tNight, vUv).rgb, texture2D(tDay, vUv).rgb, m);
      float seam = exp(-((g - front) * (g - front)) * 1600.0);
      col += vec3(1.0, 0.83, 0.55) * seam * 0.75;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wipeMaterial);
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
  const minutes = Math.round(6 * 60 + 14 + (21 * 60 + 47 - (6 * 60 + 14)) * p);
  readoutEl.textContent =
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
  fillEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

let lastP = -1;
renderer.setAnimationLoop(() => {
  const p = move.p;
  if (Math.abs(p - lastP) < 0.00005) return;
  lastP = p;
  layoutCaptions(p);

  const angle = 0.55 + p * 0.5;
  const radius = 9.6 - p * 1.4;
  camera.position.set(Math.sin(angle) * radius, 3.4 + p * 1.1, Math.cos(angle) * radius);
  camera.lookAt(0, 1.7, 0);

  renderer.setRenderTarget(targetDay);
  renderer.render(sceneDay, camera);
  renderer.setRenderTarget(targetNight);
  renderer.render(sceneNight, camera);
  renderer.setRenderTarget(null);
  wipeMaterial.uniforms.tDay.value = targetDay.texture;
  wipeMaterial.uniforms.tNight.value = targetNight.texture;
  wipeMaterial.uniforms.uProgress.value = p;
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  targetDay.setSize(size.x, size.y);
  targetNight.setSize(size.x, size.y);
  wipeMaterial.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
