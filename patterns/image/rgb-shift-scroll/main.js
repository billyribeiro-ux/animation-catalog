/**
 * RGB shift on scroll velocity. Each picture in the document is drawn as a WebGL plane on one
 * fixed canvas, positioned from its own box every frame. Scroll velocity is smoothed into a
 * signed strength: it bows each plane along the scroll axis, stretches the picture slightly,
 * and samples the red and blue channels a little above and below the green one. At rest the
 * planes are plain pictures.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 0.6; // seconds: how long a change in scroll speed keeps echoing
const HALF_SPEED = 150; // scroll speed in px/s at which the effect reaches half strength
const MAX_SHIFT = 0.014; // widest channel split at full strength, as a fraction of the plane's height
const MAX_BEND = 120; // px the plane's centre bows ahead of its edges at full strength
const SMEAR = 0.14; // how much the picture stretches along the scroll axis at full strength
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
const view = { w: 1, h: 1 };

const vertexShader = /* glsl */ `
  uniform float uBend;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    pos.y += sin(uv.x * 3.14159265) * uBend;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPlane;
  uniform vec2 uImage;
  uniform float uStrength;
  uniform float uShift;
  uniform float uSmear;
  varying vec2 vUv;

  // Scale UVs so the image covers the plane.
  vec2 cover(vec2 uv) {
    float ratio = (uPlane.x / uPlane.y) / (uImage.x / uImage.y);
    return ratio > 1.0
      ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5)
      : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
  }

  void main() {
    vec2 uv = vUv;
    uv.y += (uv.y - 0.5) * uStrength * uSmear;
    uv.x += (uv.y - 0.5) * uStrength * uSmear * 0.6;
    uv = cover(uv);
    float split = uStrength * uShift;
    gl_FragColor = vec4(
      texture2D(uMap, uv + vec2(0.0, split)).r,
      texture2D(uMap, uv).g,
      texture2D(uMap, uv - vec2(0.0, split)).b,
      1.0
    );
  }
`;

// One plane per picture, built from the <img> already in the document so no image loads twice.
class Plane {
  constructor(img) {
    this.img = img;
    this.box = { left: 0, top: 0, width: 1, height: 1 };
    const texture = new THREE.Texture(img);
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uMap: { value: texture },
        uPlane: { value: new THREE.Vector2(1, 1) },
        uImage: { value: new THREE.Vector2(img.naturalWidth, img.naturalHeight) },
        uStrength: { value: 0 },
        uShift: { value: MAX_SHIFT },
        uSmear: { value: SMEAR },
        uBend: { value: 0 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  // Read the picture's box in document coordinates and rebuild the plane at its size.
  measure() {
    const rect = this.img.getBoundingClientRect();
    this.box = { left: rect.left + window.scrollX, top: rect.top + window.scrollY, width: rect.width, height: rect.height };
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.PlaneGeometry(this.box.width, this.box.height, 24, 1);
    this.material.uniforms.uPlane.value.set(this.box.width, this.box.height);
    this.img.style.opacity = '0';
  }
}

const planes = [];
let dirty = true;

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  renderer.setSize(view.w, view.h, false);
  camera.left = -view.w / 2;
  camera.right = view.w / 2;
  camera.top = view.h / 2;
  camera.bottom = -view.h / 2;
  camera.updateProjectionMatrix();
  planes.forEach((plane) => plane.measure());
  dirty = true;
}

const pictures = [...document.querySelectorAll('[data-plane] img')];
Promise.all(pictures.map((img) => img.decode().catch(() => null))).then(() => {
  pictures.forEach((img) => planes.push(new Plane(img)));
  resize();
});
window.addEventListener('resize', resize);

let last = 0;
let lastY = window.scrollY;
let velocity = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
  last = now;
  const y = window.scrollY;
  // Frame-rate independent smoothing of the instantaneous scroll speed, in px per second.
  velocity += ((y - lastY) / dt - velocity) * (1 - Math.exp(-dt / SMOOTH));
  if (y !== lastY) dirty = true;
  lastY = y;
  // A soft knee: half strength at HALF_SPEED, approaching one at speed.
  const strength = velocity / (Math.abs(velocity) + HALF_SPEED);
  if (Math.abs(strength) > 0.0005) dirty = true;
  if (!dirty) return;
  dirty = false;

  for (const plane of planes) {
    const top = plane.box.top - y;
    const visible = top < view.h + MAX_BEND && top + plane.box.height > -MAX_BEND;
    plane.mesh.visible = visible;
    if (!visible) continue;
    plane.mesh.position.set(plane.box.left + plane.box.width / 2 - view.w / 2, view.h / 2 - top - plane.box.height / 2, 0);
    plane.material.uniforms.uStrength.value = strength;
    plane.material.uniforms.uBend.value = strength * MAX_BEND;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
