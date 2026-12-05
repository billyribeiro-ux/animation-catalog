/**
 * Velocity stretch. Each picture in the page is drawn by WebGL at the exact place of its
 * placeholder. Scrolling adds a stretch along the scroll direction, anchored to the leading
 * edge, which then relaxes: a fast flick elongates the plate and narrows it a little, while
 * slow scrolling barely disturbs it.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 1 / 650; // stretch gained per pixel of scroll
const MAX_STRETCH = 0.9; // cap on the stretch, as a share of the plate's height
const RELAX = 1.1; // seconds for a stretch to relax to about a third
const SQUASH = 0.55; // how readily the width gives way while the height stretches
const SMEAR = 0.5; // 0 reveals more of the picture as the plate grows, 1 only smears it
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('[data-plate]')];
// The placeholders carry the pictures, so the page's load event already waits for them.
await Promise.all(plates.map((plate) => plate.querySelector('img').decode()));

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('[data-gl]'), antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
const scene = new THREE.Scene();
// A camera in CSS pixels: one unit is one pixel of the viewport.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

const meshes = plates.map((plate) => {
  const image = plate.querySelector('img');
  const texture = new THREE.Texture(image);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const uniforms = {
    uMap: { value: texture },
    uPlaneAspect: { value: 1 },
    uRestAspect: { value: 1 },
    uImageAspect: { value: image.naturalWidth / image.naturalHeight },
    uSmear: { value: SMEAR },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uPlaneAspect;
        uniform float uRestAspect;
        uniform float uImageAspect;
        uniform float uSmear;
        varying vec2 vUv;

        void main() {
          // Between showing more of the picture (the stretched plane) and smearing it (the rest plane).
          float ratio = mix(uPlaneAspect, uRestAspect, uSmear) / uImageAspect;
          vec2 uv = ratio > 1.0 ? vec2(vUv.x, (vUv.y - 0.5) / ratio + 0.5) : vec2((vUv.x - 0.5) * ratio + 0.5, vUv.y);
          gl_FragColor = vec4(texture2D(uMap, uv).rgb, 1.0);
        }
      `,
    }),
  );
  scene.add(mesh);
  return { plate, mesh, uniforms };
});

const resize = () => {
  const { innerWidth: width, innerHeight: height } = window;
  renderer.setSize(width, height, false);
  camera.left = -width / 2;
  camera.right = width / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();
  dirty = true;
};

let stretch = 0;
let lastY = window.scrollY;
let drawn = NaN;
let dirty = true;

// Place every plate at its placeholder, stretched along the scroll direction.
const place = () => {
  const { innerWidth: width, innerHeight: height } = window;
  const size = Math.abs(stretch);
  for (const { plate, mesh, uniforms } of meshes) {
    const rect = plate.getBoundingClientRect();
    const h = rect.height * (1 + size);
    const w = rect.width / (1 + size * SQUASH);
    // The leading edge keeps its place and the trailing edge lags behind.
    const top = stretch < 0 ? rect.bottom - h : rect.top;
    mesh.visible = rect.bottom > -h && rect.top < height + h;
    mesh.scale.set(w, h, 1);
    mesh.position.set(rect.left + rect.width / 2 - width / 2, height / 2 - top - h / 2, 0);
    uniforms.uPlaneAspect.value = w / h;
    uniforms.uRestAspect.value = rect.width / rect.height;
  }
  renderer.render(scene, camera);
};

gsap.ticker.add((time, deltaMS) => {
  const y = window.scrollY;
  // Each pixel of scroll adds a stretch, which then decays; the frame rate does not matter.
  stretch = gsap.utils.clamp(-MAX_STRETCH, MAX_STRETCH, stretch * Math.exp(-Math.min(deltaMS, 500) / 1000 / RELAX) + (y - lastY) * GAIN);
  lastY = y;
  if (Math.abs(stretch) < 0.0005) stretch = 0;
  if (dirty || y !== drawn.y || stretch !== drawn.stretch) {
    drawn = { y, stretch };
    dirty = false;
    place();
  }
});

window.addEventListener('resize', resize);
resize();
