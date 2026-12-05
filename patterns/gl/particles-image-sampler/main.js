/**
 * Particles distributed by an image's luminance.
 *
 * The source image is downsampled to a small canvas and read back pixel by pixel. Each
 * particle picks a random spot in the image and survives a rejection test whose pass chance
 * is the local luminance raised to LUM_GAMMA, so highlights collect far more points than
 * shadows; the point also inherits the pixel's colour and its depth relief. The cloud
 * assembles from a scattered sphere with a per-particle delay, then keeps breathing.
 * Every frame is a pure function of the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 24000; // sampled points
const IMAGE = '/assets/depth-color.jpg';
const SAMPLE_W = 220; // px width of the luminance grid read from the image
const LUM_GAMMA = 1.35; // luminance exponent; higher pushes points into the highlights
const PLANE_W = 11.5; // world width of the image plane
const DEPTH = 3.6; // z relief driven by luminance
const FORM_TIME = 1.2; // seconds the cloud takes to assemble from the scatter sphere
const SHIMMER = 0.15; // amplitude of the idle breathing wave
const POINT_SCALE = 0.033; // point size factor against the drawing-buffer height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const formed = document.querySelector('[data-formed]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 12.8);

// Read the image into a small luminance grid.
const image = new Image();
image.src = IMAGE;
await image.decode();
const gridH = Math.max(2, Math.round((SAMPLE_W * image.naturalHeight) / image.naturalWidth));
const gridCanvas = document.createElement('canvas');
gridCanvas.width = SAMPLE_W;
gridCanvas.height = gridH;
const gctx = gridCanvas.getContext('2d', { willReadFrequently: true });
gctx.drawImage(image, 0, 0, SAMPLE_W, gridH);
const pixels = gctx.getImageData(0, 0, SAMPLE_W, gridH).data;
const luminance = (x, y) => {
  const i = (y * SAMPLE_W + x) * 4;
  return (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) / 255;
};

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const positions = new Float32Array(COUNT * 3);
const scatter = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
const seeds = new Float32Array(COUNT);
const planeH = (PLANE_W * gridH) / SAMPLE_W;

for (let i = 0; i < COUNT; i++) {
  let u = 0.5;
  let v = 0.5;
  let l = 0.5;
  let r = 120;
  let g = 130;
  let b = 160;
  for (let attempt = 0; attempt < 32; attempt++) {
    u = random();
    v = random();
    const gx = Math.min(SAMPLE_W - 1, Math.floor(u * SAMPLE_W));
    const gy = Math.min(gridH - 1, Math.floor(v * gridH));
    l = luminance(gx, gy);
    const idx = (gy * SAMPLE_W + gx) * 4;
    r = pixels[idx];
    g = pixels[idx + 1];
    b = pixels[idx + 2];
    if (random() < Math.pow(l, LUM_GAMMA)) break;
  }
  const j = i * 3;
  positions[j] = (u - 0.5) * PLANE_W;
  positions[j + 1] = (0.5 - v) * planeH;
  positions[j + 2] = (l - 0.5) * DEPTH;
  const boost = 0.85 + l * 0.55;
  colors[j] = Math.min(1.1, (r / 255) * boost);
  colors[j + 1] = Math.min(1.1, (g / 255) * boost);
  colors[j + 2] = Math.min(1.1, (b / 255) * boost);
  const az = random() * Math.PI * 2;
  const polar = Math.acos(random() * 2 - 1);
  const radius = 6 + random() * 8;
  scatter[j] = radius * Math.sin(polar) * Math.cos(az);
  scatter[j + 1] = radius * Math.sin(polar) * Math.sin(az) * 0.7;
  scatter[j + 2] = -radius * Math.cos(polar) * 0.5;
  sizes[i] = 0.9 + random() * 1.7 + l * 1.3;
  seeds[i] = random();
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uForm: { value: 0 },
    uScale: { value: 1 },
  },
  vertexShader: `
    attribute vec3 aScatter;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aSeed;
    uniform float uTime;
    uniform float uForm;
    uniform float uScale;
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      float p = clamp((uForm - aSeed * 0.6) / 0.4, 0.0, 1.0);
      p = p * p * (3.0 - 2.0 * p);
      vec3 pos = mix(aScatter, position, p);
      pos.z += sin(uTime * 0.7 + position.x * 0.45 + aSeed * 6.2831) * ${SHIMMER.toFixed(3)} * p;
      pos.x += cos(uTime * 0.5 + aSeed * 40.0) * 0.05 * p;
      vColor = aColor;
      vTwinkle = 0.7 + 0.3 * sin(uTime * 2.2 + aSeed * 80.0);
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = aSize * (uScale / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.08, d);
      gl_FragColor = vec4(vColor * vTwinkle, a);
    }
  `,
});

const cloud = new THREE.Points(geometry, material);
scene.add(cloud);

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  material.uniforms.uScale.value = renderer.domElement.height * POINT_SCALE;
  cloud.position.x = w >= 940 ? 2.5 : 0;
  cloud.position.y = w >= 940 ? 0.1 : 0.8;
}
window.addEventListener('resize', layout);
layout();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const form = Math.min(1, t / FORM_TIME);
  material.uniforms.uTime.value = t;
  material.uniforms.uForm.value = form;
  cloud.rotation.y = Math.sin(t * 0.16) * 0.09 + 0.05;
  cloud.rotation.x = Math.sin(t * 0.1) * 0.04;
  formed.textContent = `${String(Math.round(form * 100)).padStart(3, '0')}%`;
  renderer.render(scene, camera);
});
