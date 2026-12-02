/**
 * Lens flare on a bright light source.
 *
 * A procedural sun rises over a noise-built ridge; the Lensflare addon strings its ghosts
 * along the screen axis from the light and hides itself whenever the depth buffer says the
 * sun is behind terrain. Scroll keys elevation, azimuth and the sky's warmth, so the demo
 * goes from pre-dawn (no flare at all) through sunrise in the pass to a full golden-hour
 * bloom.
 */
import * as THREE from 'three';
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sunrise lags behind the scroll
const SUN_DISTANCE = 150; // metres from the origin to the sun
const ELEVATION = [-4, 20]; // degrees at the first and last stop
const AZIMUTH = [24, -6]; // degrees at the first and last stop
const WARM_MAX = 1.0; // how far the sky warms by the last stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const progressLabel = document.querySelector('[data-progress]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x3d384c, 0.006); // paired with the sky's pre-dawn horizon

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 400);
camera.position.set(0, 2.6, 16);
camera.lookAt(0, 5.2, -30);

// Seeded value noise so the ridge is stable between loads.
const hash2 = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x, z) => {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  return (
    hash2(xi, zi) * (1 - u) * (1 - v) +
    hash2(xi + 1, zi) * u * (1 - v) +
    hash2(xi, zi + 1) * (1 - u) * v +
    hash2(xi + 1, zi + 1) * u * v
  );
};
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const terrainGeometry = new THREE.PlaneGeometry(110, 80, 104, 76);
terrainGeometry.rotateX(-Math.PI / 2);
const positions = terrainGeometry.attributes.position;
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i);
  const z = positions.getZ(i);
  let h = (vnoise(x * 0.045, z * 0.045) - 0.3) * 7 + (vnoise(x * 0.12, z * 0.12) - 0.5) * 1.8;
  h *= smoothstep(6, 18, Math.hypot(x, z - 16)); // keep the forecourt flat
  const ridge = Math.exp(-(((z + 15) / 5.5) ** 2)) * 5.2;
  const pass = Math.exp(-(((x - 2.5) / 4.0) ** 2)) * 2.8;
  h += ridge - pass;
  positions.setY(i, Math.max(h, -1.4));
}
terrainGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(
  terrainGeometry,
  new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 1, metalness: 0 }),
);
scene.add(terrain);

// Dusk sky: a back-side sphere with a keyed gradient and a warm lobe around the sun.
const skyUniforms = {
  uSunDir: { value: new THREE.Vector3(0, -0.1, -1) },
  uWarm: { value: 0 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(190, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uWarm;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 zenith = mix(vec3(0.075, 0.10, 0.20), vec3(0.16, 0.28, 0.46), uWarm);
        vec3 horizon = mix(vec3(0.24, 0.22, 0.30), vec3(0.98, 0.52, 0.22), uWarm);
        vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
        float sun = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 24.0);
        col += vec3(1.0, 0.62, 0.30) * sun * (0.35 + 0.85 * uWarm);
        float band = exp(-max(h, 0.0) * 7.0);
        col += vec3(0.9, 0.45, 0.22) * band * 0.18 * (0.4 + uWarm);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }),
);
sky.renderOrder = -1;
scene.add(sky);

// A few faint stars for the pre-dawn frames.
{
  const starPositions = [];
  let seed = 23;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 320; i++) {
    const theta = random() * Math.PI * 2;
    const y = 0.25 + random() * 0.7;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    starPositions.push(Math.cos(theta) * r * 175, y * 175, Math.sin(theta) * r * 175);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, color: 0xbcc8e8, transparent: true, opacity: 0.55, fog: false, toneMapped: false }),
  );
  scene.add(stars);
}

// Procedural flare textures — canvas radial gradients, no image assets.
const radialTexture = (size, stops) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
const coreTexture = radialTexture(256, [
  [0, 'rgba(255, 244, 224, 1)'],
  [0.2, 'rgba(255, 214, 150, 0.55)'],
  [0.5, 'rgba(255, 170, 90, 0.14)'],
  [1, 'rgba(255, 150, 60, 0)'],
]);
const ghostTexture = radialTexture(128, [
  [0, 'rgba(255, 255, 255, 0.9)'],
  [0.4, 'rgba(255, 255, 255, 0.28)'],
  [1, 'rgba(255, 255, 255, 0)'],
]);
const ringTexture = radialTexture(128, [
  [0, 'rgba(255, 255, 255, 0)'],
  [0.62, 'rgba(255, 255, 255, 0)'],
  [0.74, 'rgba(255, 255, 255, 0.85)'],
  [0.84, 'rgba(255, 255, 255, 0)'],
]);

const sunAnchor = new THREE.Object3D();
scene.add(sunAnchor);
const sunDisc = new THREE.Mesh(
  new THREE.SphereGeometry(4.5, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff2d0, toneMapped: false, fog: false }),
);
sunAnchor.add(sunDisc);
const flare = new Lensflare();
flare.addElement(new LensflareElement(coreTexture, 380, 0, new THREE.Color(0xfff0d8)));
flare.addElement(new LensflareElement(ghostTexture, 70, 0.5, new THREE.Color(0xffbe86)));
flare.addElement(new LensflareElement(ghostTexture, 110, 0.65, new THREE.Color(0xff9f6e)));
flare.addElement(new LensflareElement(ringTexture, 130, 0.82, new THREE.Color(0x9fc0ff)));
flare.addElement(new LensflareElement(ghostTexture, 55, 1.0, new THREE.Color(0x86a8ff)));
sunAnchor.add(flare);

const sunLight = new THREE.DirectionalLight(0xb8c4ff, 0.3);
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(0x2e3a5c, 0x1a1612, 0.55));

// Progress, captions and the rail all ride one scrubbed timeline that spans 0–1.
const move = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      progressLabel.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none' }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  timeline.fromTo(
    caption,
    { autoAlpha: 0, yPercent: 10 },
    { autoAlpha: 1, yPercent: 0, duration: 0.06, ease: 'power2.out' },
    first ? 0 : stop - 0.1,
  );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, stop + 0.1);
});

const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const sunDir = new THREE.Vector3();
const warmColor = new THREE.Color(0xffd2a0);
const coolColor = new THREE.Color(0xb8c4ff);
const DEG = Math.PI / 180;

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const p = dwell(move.progress);
  const elevation = (ELEVATION[0] + (ELEVATION[1] - ELEVATION[0]) * p) * DEG;
  const azimuth = (AZIMUTH[0] + (AZIMUTH[1] - AZIMUTH[0]) * p) * DEG;
  sunDir.set(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    -Math.cos(azimuth) * Math.cos(elevation),
  );
  sunAnchor.position.copy(sunDir).multiplyScalar(SUN_DISTANCE);
  sunLight.position.copy(sunDir).multiplyScalar(40);
  sunLight.intensity = 0.3 + 2.4 * p;
  sunLight.color.copy(coolColor).lerp(warmColor, p);
  skyUniforms.uSunDir.value.copy(sunDir);
  skyUniforms.uWarm.value = p * WARM_MAX;
  camera.position.x = Math.sin(t * 0.09) * 0.4;
  camera.lookAt(0, 5.2, -30);
  const degrees = (ELEVATION[0] + (ELEVATION[1] - ELEVATION[0]) * p).toFixed(1);
  readout.innerHTML = `SUN ${degrees >= 0 ? '+' : '−'}${Math.abs(degrees)}° · WARM ${Math.round(p * 100)}%`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
