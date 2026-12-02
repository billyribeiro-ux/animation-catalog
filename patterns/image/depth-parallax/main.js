/**
 * Depth-map parallax. The colour picture and its depth map are split, once, into one texture
 * per depth plateau; where a layer is hidden behind a nearer one its pixels are grown outward
 * from its nearest edge. A shader stacks the layers far to near, offsetting each by its depth,
 * so the pointer can look around the scene and the scroll can drift it vertically. Layers
 * slide over one another with clean edges instead of stretching.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLOR = '/assets/depth-color.jpg';
const DEPTH = '/assets/depth-map.jpg';
const LEVELS = [0.134, 0.165, 0.278, 0.482, 0.714]; // depth cut points between layers, far to near
const POINTER_SHIFT = [0.07, 0.045]; // how far the nearest layer moves for the pointer, as fractions of the scene
const SCROLL_SHIFT = 0.06; // vertical drift of the nearest layer across the hero's pass through the viewport
const FOLLOW = 0.22; // seconds the layers take to catch up with the pointer
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const sceneEl = document.querySelector('[data-scene]');
const picture = sceneEl.querySelector('img');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const load = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uLayers[6];
  uniform float uDepth[6];
  uniform vec2 uOffset;
  varying vec2 vUv;

  // A sampler array must be indexed by a constant, so the layers are painted one at a time,
  // back to front: the base layer is opaque and each nearer slice covers what is behind it.
  #define OVER(k) { vec4 slice = texture2D(uLayers[k], uv - uOffset * uDepth[k]); color = mix(color, slice.rgb, slice.a); }

  void main() {
    // Texture rows run top to bottom, so v is turned over here.
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    vec3 color = texture2D(uLayers[0], uv).rgb;
    OVER(1)
    OVER(2)
    OVER(3)
    OVER(4)
    OVER(5)
    gl_FragColor = vec4(color, 1.0);
  }
`;

if (!reduced) {
  const [color, depth] = await Promise.all([COLOR, DEPTH].map(load));
  const W = color.naturalWidth;
  const H = color.naturalHeight;

  const pixels = (image) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, W, H).data;
  };
  const rgb = pixels(color);
  const map = pixels(depth);

  // Every pixel belongs to the plateau its depth falls in: 0 is the sky, COUNT - 1 the front.
  const COUNT = LEVELS.length + 1;
  const owner = new Uint8Array(W * H);
  for (let p = 0, i = 0; p < owner.length; p++, i += 4) {
    const d = map[i] / 255;
    let k = 0;
    while (k < LEVELS.length && d > LEVELS[k]) k++;
    owner[p] = k;
  }

  // One RGBA texture per layer. Its own pixels are opaque; every other pixel is transparent
  // and takes the colour of the nearest pixel the layer owns, found with two row sweeps and
  // two column sweeps.
  function peel(k) {
    const data = new Uint8ClampedArray(W * H * 4);
    const gap = new Float32Array(W * H).fill(Infinity);
    for (let p = 0, i = 0; p < owner.length; p++, i += 4) {
      if (owner[p] !== k) continue;
      gap[p] = 0;
      data[i] = rgb[i];
      data[i + 1] = rgb[i + 1];
      data[i + 2] = rgb[i + 2];
      data[i + 3] = 255;
    }
    const copy = (from, to) => {
      const a = from * 4;
      const b = to * 4;
      data[b] = data[a];
      data[b + 1] = data[a + 1];
      data[b + 2] = data[a + 2];
    };
    for (let y = 0; y < H; y++) {
      let last = -1;
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        if (gap[p] === 0) last = x;
        else if (last >= 0 && x - last < gap[p]) { gap[p] = x - last; copy(y * W + last, p); }
      }
      last = -1;
      for (let x = W - 1; x >= 0; x--) {
        const p = y * W + x;
        if (gap[p] === 0) last = x;
        else if (last >= 0 && last - x < gap[p]) { gap[p] = last - x; copy(y * W + last, p); }
      }
    }
    for (let x = 0; x < W; x++) {
      let last = -1;
      for (let y = 0; y < H; y++) {
        const p = y * W + x;
        if (gap[p] === 0) last = y;
        else if (last >= 0 && y - last < gap[p]) { gap[p] = y - last; copy(last * W + x, p); }
      }
      last = -1;
      for (let y = H - 1; y >= 0; y--) {
        const p = y * W + x;
        if (gap[p] === 0) last = y;
        else if (last >= 0 && last - y < gap[p]) { gap[p] = last - y; copy(last * W + x, p); }
      }
    }
    const texture = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
  }
  const layers = Array.from({ length: COUNT }, (_, k) => peel(k));

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uLayers: { value: layers },
    uDepth: { value: layers.map((_, k) => k / (COUNT - 1)) },
    uOffset: { value: new THREE.Vector2() },
  };
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })));

  const fit = () => renderer.setSize(sceneEl.clientWidth, sceneEl.clientHeight);
  fit();
  window.addEventListener('resize', fit);
  sceneEl.appendChild(renderer.domElement);
  picture.style.opacity = '0';

  // Pointer position relative to the centre of the scene, -1..1 on each axis.
  const pointer = new THREE.Vector2();
  const smooth = new THREE.Vector2();
  let hover = 0;
  let inside = false;
  let progress = 0.5;

  const track = (event) => {
    const box = sceneEl.getBoundingClientRect();
    const clamp = (value) => Math.min(1, Math.max(-1, value));
    pointer.set(clamp((event.clientX - box.left - box.width / 2) / (box.width / 2)), clamp((event.clientY - box.top - box.height / 2) / (box.height / 2)));
  };
  hero.addEventListener('pointerenter', (event) => { inside = true; track(event); });
  hero.addEventListener('pointermove', track);
  hero.addEventListener('pointerleave', () => { inside = false; });

  ScrollTrigger.create({ trigger: hero, start: 'top bottom', end: 'bottom top', onUpdate: (self) => { progress = self.progress; } });

  let last = 0;
  renderer.setAnimationLoop((time) => {
    const dt = last ? Math.min((time - last) / 1000, 0.1) : 1 / 60;
    last = time;
    const ease = 1 - Math.exp(-dt / FOLLOW);
    hover += ((inside ? 1 : 0) - hover) * ease;
    smooth.x += (pointer.x * hover - smooth.x) * ease;
    smooth.y += (pointer.y * hover - smooth.y) * ease;
    // Layers travel against the pointer, as if the eye were turning toward it.
    uniforms.uOffset.value.set(-smooth.x * POINTER_SHIFT[0], -smooth.y * POINTER_SHIFT[1] + (progress - 0.5) * SCROLL_SHIFT);
    renderer.render(scene, camera);
  });
}
