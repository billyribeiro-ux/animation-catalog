/**
 * Hover distortion. A row of pictures is drawn as subdivided WebGL planes on one canvas laid
 * over the row. Near the pointer each plane's vertices rise toward the camera, and its samples
 * are pulled toward the pointer, so the surface lifts into a lens that magnifies the picture
 * and divides its colours at the rim. Strength eases in and out, and the lens trails the
 * pointer, so the sheet feels soft rather than switched.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.16; // seconds the lens takes to catch up with the pointer
const RADIUS = 0.5; // reach of the lens around the pointer, in plane heights
const REACH = 0.45; // how far outside a plane the pointer still lifts it, in plane heights
const BULGE = 64; // px the surface rises toward the viewer at full strength
const REFRACT = 0.11; // how far samples are pulled toward the pointer, in plane heights
const CORNER = 14; // corner radius in px, matching the page's frames
const CAMERA_Z = 900; // camera distance in px; closer makes the rise read more strongly
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const canvas = document.querySelector('[data-canvas]');
const pictures = [...document.querySelectorAll('[data-lens] img')];

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 10, 5000);
camera.position.z = CAMERA_Z;
const view = { w: 1, h: 1, left: 0, top: 0 }; // the canvas's box, in document pixels

const vertexShader = /* glsl */ `
  uniform vec2 uPlane;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uRadius;
  uniform float uBulge;
  varying vec2 vUv;
  varying vec2 vPos;
  varying float vInfluence;

  void main() {
    vUv = uv;
    vPos = position.xy;
    float aspect = uPlane.x / uPlane.y;
    float distanceToPointer = length((uv - uPointer) * vec2(aspect, 1.0));
    float influence = smoothstep(uRadius, 0.0, distanceToPointer);
    vInfluence = influence;
    vec3 pos = position;
    pos.z += influence * uHover * uBulge;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPlane;
  uniform vec2 uImage;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uRefract;
  uniform float uCorner;
  varying vec2 vUv;
  varying vec2 vPos;
  varying float vInfluence;

  // Scale UVs so the image covers the plane.
  vec2 cover(vec2 uv) {
    float ratio = (uPlane.x / uPlane.y) / (uImage.x / uImage.y);
    return ratio > 1.0
      ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5)
      : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
  }

  // Signed distance to a rounded rectangle the size of the plane.
  float roundedBox(vec2 p, float corner) {
    vec2 q = abs(p) - (uPlane * 0.5 - corner);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  }

  void main() {
    float aspect = uPlane.x / uPlane.y;
    vec2 toPointer = (vUv - uPointer) * vec2(aspect, 1.0);
    float distanceToPointer = length(toPointer);
    vec2 direction = distanceToPointer > 0.0001 ? toPointer / distanceToPointer : vec2(1.0, 0.0);
    // Samples are drawn toward the pointer, which magnifies the picture under the dome.
    vec2 pull = direction * vInfluence * uHover * uRefract * vec2(1.0 / aspect, 1.0);
    vec2 uv = cover(vUv - pull);
    vec2 dispersion = pull * 0.1;
    vec3 color = vec3(
      texture2D(uMap, uv - dispersion).r,
      texture2D(uMap, uv).g,
      texture2D(uMap, uv + dispersion).b
    );
    float edge = roundedBox(vPos, uCorner);
    gl_FragColor = vec4(color, 1.0 - smoothstep(-0.75, 0.75, edge));
  }
`;

class Lens {
  constructor(img) {
    this.img = img;
    this.box = { left: 0, top: 0, width: 1, height: 1 };
    this.hover = 0;
    this.target = 0;
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      uniforms: {
        uMap: { value: textureOf(img) },
        uPlane: { value: new THREE.Vector2(1, 1) },
        uImage: { value: new THREE.Vector2(img.naturalWidth, img.naturalHeight) },
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uHover: { value: 0 },
        uRadius: { value: RADIUS },
        uBulge: { value: BULGE },
        uRefract: { value: REFRACT },
        uCorner: { value: CORNER },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  // Read the picture's box in document pixels and rebuild the plane at its size.
  measure() {
    const rect = this.img.getBoundingClientRect();
    this.box = { left: rect.left + window.scrollX, top: rect.top + window.scrollY, width: rect.width, height: rect.height };
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.PlaneGeometry(this.box.width, this.box.height, 48, 48);
    this.material.uniforms.uPlane.value.set(this.box.width, this.box.height);
  }
}

// The picture is already in the document, so its pixels are reused instead of loaded twice.
function textureOf(img) {
  const texture = new THREE.Texture(img);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const lenses = [];
const pointer = new THREE.Vector2(-9999, -9999);
const smooth = new THREE.Vector2(-9999, -9999);
let dirty = true;

function resize() {
  const rect = canvas.getBoundingClientRect();
  view.w = rect.width;
  view.h = rect.height;
  view.left = rect.left + window.scrollX;
  view.top = rect.top + window.scrollY;
  renderer.setSize(view.w, view.h, false);
  // One world unit is one CSS pixel at the plane's depth.
  camera.aspect = view.w / view.h;
  camera.fov = (2 * Math.atan(view.h / 2 / CAMERA_Z) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  lenses.forEach((lens) => lens.measure());
  dirty = true;
}

window.addEventListener('pointermove', (event) => pointer.set(event.clientX, event.clientY));
document.documentElement.addEventListener('pointerleave', () => pointer.set(-9999, -9999));
window.addEventListener('resize', resize);

Promise.all(pictures.map((img) => img.decode().catch(() => null))).then(() => {
  pictures.forEach((img) => {
    lenses.push(new Lens(img));
    img.style.opacity = '0';
  });
  row.classList.add('is-live');
  resize();
});

let last = 0;
renderer.setAnimationLoop((time) => {
  const dt = last ? Math.min((time - last) / 1000, 0.1) : 1 / 60;
  last = time;
  const ease = 1 - Math.exp(-dt / FOLLOW);
  smooth.x += (pointer.x - smooth.x) * ease;
  smooth.y += (pointer.y - smooth.y) * ease;
  const y = window.scrollY;

  let moving = false;
  for (const lens of lenses) {
    const { left, width, height } = lens.box;
    const top = lens.box.top - y;
    // Strength is full under the pointer and fades to nothing REACH heights outside the frame.
    const away = Math.hypot(Math.max(left - smooth.x, 0, smooth.x - left - width), Math.max(top - smooth.y, 0, smooth.y - top - height));
    lens.target = Math.max(0, 1 - away / (REACH * height));
    lens.hover += (lens.target - lens.hover) * ease;
    if (lens.hover > 0.001 || lens.target > 0) moving = true;

    lens.mesh.position.set(left + width / 2 - view.left - view.w / 2, view.top - y + view.h / 2 - top - height / 2, 0);
    lens.material.uniforms.uPointer.value.set((smooth.x - left) / width, 1 - (smooth.y - top) / height);
    lens.material.uniforms.uHover.value = lens.hover;
  }

  if (!dirty && !moving) return;
  dirty = moving;
  renderer.render(scene, camera);
});
