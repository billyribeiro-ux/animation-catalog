/**
 * Cloud layer. Soft puffs are drawn once to a canvas texture and feed three depth bands of
 * sprites. Scroll raises the camera while each band rises at its own rate, so the layers shear
 * apart in parallax; the sky gradient, sun and copy tint from morning blue to ember dusk along
 * the same scrubbed value. A slow crosswind keeps the field alive between scrolls.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the climb lags behind the scroll
const CAMERA_RISE = 7; // world units the camera climbs over the full scroll
const DRIFT_SPEED = 1.4; // crosswind scale, world units per second
const WRAP = 640; // width of the drift loop before a cluster teleports back
const SKY_STOPS = [
  { top: '#8fc0e8', bottom: '#e9ebe4' },
  { top: '#6f8bc0', bottom: '#f2b48e' },
  { top: '#3d3c6e', bottom: '#df8a70' },
];
const BANDS = [
  { z: -400, rise: 5, tint: '#e6eef6', duskTint: '#c9a3b8', opacity: 0.5, count: 3, puff: [90, 150], y: [16, 34] },
  { z: -240, rise: 13, tint: '#f2f6fa', duskTint: '#e8bfa8', opacity: 0.75, count: 3, puff: [60, 105], y: [8, 22] },
  { z: -130, rise: 26, tint: '#ffffff', duskTint: '#f4cdbc', opacity: 0.92, count: 3, puff: [40, 74], y: [-2, 12] },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const altitude = document.querySelector('[data-altitude]');
const percent = document.querySelector('[data-percent]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 2400);
camera.position.set(0, 9, 0);

// --- Sky: one big gradient quad behind everything ---------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(SKY_STOPS[0].top) },
    uBottom: { value: new THREE.Color(SKY_STOPS[0].bottom) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform vec3 uTop;
    uniform vec3 uBottom;
    void main() {
      gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y)), 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.PlaneGeometry(4200, 1700), skyMat);
sky.position.set(0, 260, -840);
scene.add(sky);

// --- Shared sprite textures -------------------------------------------------------------------
const softDisc = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();

const puff = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  for (let i = 0; i < 15; i++) {
    const x = 128 + (Math.random() - 0.5) * 110;
    const y = 128 + (Math.random() - 0.5) * 70;
    const r = 26 + Math.random() * 40;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(128, 128, 62, 128, 128, 128);
  mask.addColorStop(0, 'rgba(0, 0, 0, 1)');
  mask.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
})();

const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDisc, color: '#fff2d0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
sun.scale.setScalar(340);
sun.position.set(170, 250, -780);
scene.add(sun);
const SUN_DAY = new THREE.Color('#fff2d0');
const SUN_DUSK = new THREE.Color('#ff8a52');

// --- Cloud bands -------------------------------------------------------------------------------
BANDS.forEach((band) => {
  const material = new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: band.opacity, depthWrite: false });
  material.color.set(band.tint);
  band.material = material;
  band.tintA = new THREE.Color(band.tint);
  band.tintB = new THREE.Color(band.duskTint);
  band.group = new THREE.Group();
  band.clusters = [];
  for (let c = 0; c < band.count; c++) {
    const cluster = new THREE.Group();
    const cy = band.y[0] + Math.random() * (band.y[1] - band.y[0]);
    cluster.position.set(-WRAP / 2 + Math.random() * WRAP, cy, band.z + (Math.random() - 0.5) * 40);
    const puffs = 6 + Math.floor(Math.random() * 3);
    for (let k = 0; k < puffs; k++) {
      const sprite = new THREE.Sprite(material);
      const s = band.puff[0] + Math.random() * (band.puff[1] - band.puff[0]);
      sprite.scale.set(s, s * 0.58, 1);
      sprite.position.set((Math.random() - 0.5) * s * 1.4, (Math.random() - 0.5) * s * 0.34, (Math.random() - 0.5) * 8);
      cluster.add(sprite);
    }
    cluster.userData.speed = (0.5 + Math.random()) * DRIFT_SPEED;
    band.group.add(cluster);
    band.clusters.push(cluster);
  }
  scene.add(band.group);
});

// --- Scroll ------------------------------------------------------------------------------------
const climb = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const alt = `${Math.round(1200 + p * 2400).toLocaleString('en-US')} m`;
      if (altitude.textContent !== alt) altitude.textContent = alt;
      const pct = String(Math.round(p * 100)).padStart(3, '0');
      if (percent.textContent !== pct) percent.textContent = pct;
      gsap.set(fill, { scaleX: p });
    },
  },
});
timeline.to(climb, { progress: 1, ease: 'none', duration: 1 }, 0);
timeline.to('h1', { color: '#fff2e0', ease: 'none', duration: 0.85 }, 0.1);

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const ramp = (key, p, out) => {
  const i = p < 0.5 ? 0 : 1;
  const t = p < 0.5 ? p * 2 : (p - 0.5) * 2;
  out.set(SKY_STOPS[i][key]);
  out.lerp(tmpA.set(SKY_STOPS[i + 1][key]), t);
};

let lastT = 0;
renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.2, lastT ? t - lastT : 0.016);
  lastT = t;
  const p = climb.progress;

  ramp('top', p, tmpA);
  skyMat.uniforms.uTop.value.copy(tmpA);
  ramp('bottom', p, tmpB);
  skyMat.uniforms.uBottom.value.copy(tmpB);

  sun.position.set(170 - p * 120, 250 - p * 210, -780);
  sun.material.color.copy(SUN_DAY).lerp(SUN_DUSK, p);
  sun.material.opacity = 0.9 - p * 0.12;

  BANDS.forEach((band) => {
    band.group.position.y = p * band.rise;
    band.material.color.copy(band.tintA).lerp(band.tintB, p);
    band.clusters.forEach((cluster) => {
      cluster.position.x += cluster.userData.speed * dt;
      if (cluster.position.x > WRAP / 2) cluster.position.x -= WRAP;
    });
  });

  camera.position.set(0, 9 + p * CAMERA_RISE, 0);
  camera.lookAt(0, 14 + p * 12, -300);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
