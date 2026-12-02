/**
 * Scene change through a white flash.
 *
 * Two gallery rooms render into two render targets. A fullscreen shader pushes the current
 * room into overexposure as the scroll approaches the midpoint — with a slight punch-in zoom,
 * like a camera firing — swaps the rooms under the bloom, and resolves the white back into
 * the next room. The two captions trade places while the frame is blown out, so the swap is
 * invisible.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the flash lags behind the scroll
const FOV = 52;
const ZOOM = 0.09; // punch-in at the peak of the flash
const CAPTION_FADE = 0.05; // width of a caption fade, in progress units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);

// -- one room, two prints ----------------------------------------------------------------------
function makeRoom(config) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.background);
  scene.fog = new THREE.FogExp2(config.background, 0.045);
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(34, 13, 0.5),
    new THREE.MeshStandardMaterial({ color: config.wall, roughness: 0.92, metalness: 0 })
  );
  wall.position.set(0, 5.5, -4.2);
  scene.add(wall);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 36),
    new THREE.MeshStandardMaterial({ color: config.floor, roughness: 0.4, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 3.4, 0.12),
    new THREE.MeshStandardMaterial({ color: '#0d0e0c', roughness: 0.5 })
  );
  frame.position.set(0, 3.3, -3.9);
  scene.add(frame);
  const artMaterial = new THREE.MeshBasicMaterial({ color: '#9a9a94' });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 3.05), artMaterial);
  art.position.set(0, 3.3, -3.82);
  scene.add(art);
  new THREE.TextureLoader().load(config.art, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    artMaterial.map = texture;
    artMaterial.color.set('#ffffff');
    artMaterial.needsUpdate = true;
  });
  const pedestal = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.35, 1.1),
    new THREE.MeshStandardMaterial({ color: config.wood, roughness: 0.6 })
  );
  pedestal.position.set(3.1, 0.675, -1.2);
  scene.add(pedestal);
  const piece = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({ color: '#c7c2b6', metalness: 0.9, roughness: 0.22 })
  );
  piece.position.set(3.1, 1.62, -1.2);
  scene.add(piece);
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.34, 0.7),
    new THREE.MeshStandardMaterial({ color: config.wood, roughness: 0.7 })
  );
  bench.position.set(-2.9, 0.17, 0.8);
  scene.add(bench);
  scene.add(new THREE.HemisphereLight('#43483e', '#111310', 0.55));
  const spot = new THREE.SpotLight(config.spot, 160, 34, 0.62, 0.65, 1.7);
  spot.position.set(0, 9.6, 4.4);
  spot.target.position.set(0, 3.1, -4);
  scene.add(spot);
  scene.add(spot.target);
  const wash = new THREE.PointLight(config.wash, 26, 26, 2);
  wash.position.set(-4.5, 3.4, 2.6);
  scene.add(wash);
  return scene;
}

const sceneA = makeRoom({
  background: '#23271f',
  wall: '#2e3327',
  floor: '#191d15',
  wood: '#20241c',
  spot: '#fff0d2',
  wash: '#d8e2c8',
  art: '/assets/abstract-03.jpg',
});
const sceneB = makeRoom({
  background: '#261c14',
  wall: '#33261b',
  floor: '#1c150f',
  wood: '#2a2018',
  spot: '#ffe6c8',
  wash: '#e8c8a8',
  art: '/assets/abstract-06.jpg',
});

// -- flash quad --------------------------------------------------------------------------------
const bufferSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const targetA = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const targetB = new THREE.WebGLRenderTarget(bufferSize.x, bufferSize.y);
const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const flashMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tA: { value: null },
    tB: { value: null },
    uProgress: { value: 0 },
    uZoom: { value: ZOOM },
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
    uniform float uProgress;
    uniform float uZoom;
    varying vec2 vUv;
    void main() {
      float t = uProgress;
      float zoom = 1.0 + uZoom * sin(t * 3.14159265);
      vec2 uv = (vUv - 0.5) / zoom + 0.5;
      vec3 col = mix(texture2D(tA, uv).rgb, texture2D(tB, uv).rgb, smoothstep(0.44, 0.56, t));
      float flash = smoothstep(0.18, 0.5, t) * (1.0 - smoothstep(0.5, 0.84, t));
      col = mix(col, vec3(1.0), pow(flash, 1.2));
      float d = length(vUv - 0.5);
      col *= 1.0 - 0.38 * d * d;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flashMaterial);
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
  [-0.2, 0.44],
  [0.56, 1.2],
];
function layoutCaptions(p) {
  captions.forEach((caption, i) => {
    const [start, end] = CAPTION_RANGES[i];
    const alpha = smooth(start - CAPTION_FADE, start, p) * (1 - smooth(end - CAPTION_FADE, end, p));
    caption.style.opacity = alpha.toFixed(3);
    caption.style.visibility = alpha > 0.004 ? 'visible' : 'hidden';
    caption.style.transform = 'translateY(' + ((1 - alpha) * 14).toFixed(2) + 'px)';
  });
  readoutEl.textContent = 'EXPOSURE ' + String(Math.round(p * 100)).padStart(3, '0') + '%';
}

let lastP = -1;
renderer.setAnimationLoop(() => {
  const p = move.p;
  if (Math.abs(p - lastP) < 0.00005) return;
  lastP = p;
  layoutCaptions(p);

  camera.position.set(0, 3.1, 8);
  camera.lookAt(0, 3, -4);

  renderer.setRenderTarget(targetA);
  renderer.render(sceneA, camera);
  renderer.setRenderTarget(targetB);
  renderer.render(sceneB, camera);
  renderer.setRenderTarget(null);
  flashMaterial.uniforms.tA.value = targetA.texture;
  flashMaterial.uniforms.tB.value = targetB.texture;
  flashMaterial.uniforms.uProgress.value = p;
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  targetA.setSize(size.x, size.y);
  targetB.setSize(size.x, size.y);
});
