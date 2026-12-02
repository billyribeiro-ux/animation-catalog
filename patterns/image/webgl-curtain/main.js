/**
 * WebGL curtain list. Every picture in a scrolling list is drawn as a WebGL plane on one
 * fixed canvas and placed from its own box each frame. Scroll velocity leans the cloth: the
 * centre of a plane leads its edges and its free bottom edge trails. A picture that enters
 * from below unrolls from its top edge with a bowed lip; pictures already on the first screen
 * are simply there.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 0.6; // seconds: how long a change in scroll speed keeps echoing
const HALF_SPEED = 150; // scroll speed in px/s at which the lean reaches half strength
const BOW = 46; // px the centre of a plane leads its edges at full strength
const DRAG = 64; // px the free bottom edge trails at full strength
const SHEAR = 14; // px the bottom edge slips sideways at full strength
const STRETCH = 0.12; // how much the picture stretches along the scroll axis at full strength
const REVEAL = 2.4; // seconds a picture takes to unroll
const REVEAL_LIP = 90; // px the leading edge bows while a picture unrolls
const REVEAL_EASE = 'power2.inOut';
const SEGMENTS = 24; // plane subdivisions along the width; the bow needs them
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const canvas = document.querySelector('[data-canvas]');
const pictures = [...document.querySelectorAll('[data-curtain] img')];

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
const view = { w: 1, h: 1 };

const vertexShader = /* glsl */ `
  uniform vec2 uPlane;
  uniform float uReveal;
  uniform float uVelocity;
  uniform float uBow;
  uniform float uDrag;
  uniform float uShear;
  uniform float uLip;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Unroll from the top edge: the top stays put and the bottom edge travels down.
    pos.y = pos.y * uReveal + (1.0 - uReveal) * uPlane.y * 0.5;
    // The leading edge bows while the plane is unrolling.
    pos.y -= sin(uv.x * 3.14159265) * (1.0 - uv.y) * (1.0 - uReveal) * uLip;
    // Scroll velocity: the centre leads its edges and the free bottom edge trails.
    pos.y += sin(uv.x * 3.14159265) * uVelocity * uBow;
    pos.y += (1.0 - uv.y) * uVelocity * uDrag;
    pos.x += (0.5 - uv.y) * uVelocity * uShear;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPlane;
  uniform vec2 uImage;
  uniform float uReveal;
  uniform float uVelocity;
  uniform float uStretch;
  varying vec2 vUv;

  // Scale UVs so the image covers the plane.
  vec2 cover(vec2 uv) {
    float ratio = (uPlane.x / uPlane.y) / (uImage.x / uImage.y);
    return ratio > 1.0
      ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5)
      : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
  }

  void main() {
    // Show the top part of the picture at its own scale while the plane unrolls.
    vec2 uv = vec2(vUv.x, vUv.y * uReveal + (1.0 - uReveal));
    uv.y += (uv.y - 0.5) * uVelocity * uStretch;
    gl_FragColor = vec4(texture2D(uMap, cover(uv)).rgb, 1.0);
  }
`;

class Curtain {
  constructor(img) {
    this.img = img;
    this.box = { left: 0, top: 0, width: 1, height: 1 };
    this.revealed = false;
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
        uReveal: { value: 0 },
        uVelocity: { value: 0 },
        uBow: { value: BOW },
        uDrag: { value: DRAG },
        uShear: { value: SHEAR },
        uLip: { value: REVEAL_LIP },
        uStretch: { value: STRETCH },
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
    this.mesh.geometry = new THREE.PlaneGeometry(this.box.width, this.box.height, SEGMENTS, 1);
    this.material.uniforms.uPlane.value.set(this.box.width, this.box.height);
  }

  // `instant` is for pictures already on the first screen, which never unroll.
  reveal(instant) {
    if (this.revealed) return;
    this.revealed = true;
    const value = this.material.uniforms.uReveal;
    if (instant) {
      value.value = 1;
      return;
    }
    unrolling += 1;
    dirty = true;
    gsap.to(value, {
      value: 1,
      duration: REVEAL,
      ease: REVEAL_EASE,
      onComplete: () => { unrolling -= 1; dirty = true; },
    });
  }
}

const curtains = [];
let unrolling = 0;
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
  curtains.forEach((curtain) => curtain.measure());
  dirty = true;
}

window.addEventListener('resize', resize);

// Pictures on the first screen are shown at once; the rest unroll when they first enter.
const enter = (curtain) => curtain.reveal(curtain.box.top < view.h);

Promise.all(pictures.map((img) => img.decode().catch(() => null))).then(() => {
  pictures.forEach((img) => {
    const curtain = new Curtain(img);
    curtains.push(curtain);
    img.style.opacity = '0';
  });
  list.classList.add('is-live');
  resize();
  curtains.forEach(enter);
});

let last = 0;
let lastY = window.scrollY;
let velocity = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
  last = now;
  const y = window.scrollY;
  if (y !== lastY) dirty = true;
  // Frame-rate independent smoothing of the instantaneous scroll speed, in px per second.
  velocity += ((y - lastY) / dt - velocity) * (1 - Math.exp(-dt / SMOOTH));
  lastY = y;
  const strength = velocity / (Math.abs(velocity) + HALF_SPEED);
  if (Math.abs(strength) > 0.0005) dirty = true;
  if (!dirty) return;
  dirty = unrolling > 0;

  for (const curtain of curtains) {
    const { left, width, height } = curtain.box;
    const top = curtain.box.top - y;
    const visible = top < view.h + DRAG && top + height > -DRAG;
    curtain.mesh.visible = visible;
    if (!visible) continue;
    enter(curtain);
    curtain.mesh.position.set(left + width / 2 - view.w / 2, view.h / 2 - top - height / 2, 0);
    curtain.material.uniforms.uVelocity.value = strength;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
