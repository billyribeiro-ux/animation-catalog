/**
 * Depth-map tilt parallax. A single fullscreen shader samples the photograph and its depth
 * map (dark = far, bright = near) and shifts every pixel by its own depth, so tilting the
 * plate slides the ridges against the valley behind them. The pointer drives the tilt with a
 * soft lerp and a slow ambient sway keeps the plate alive when it is idle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT = 0.095; // parallax strength, in UV units, at full tilt
const LERP = 3.2; // how quickly the plate catches the pointer (per second)
const SWAY = 0.3; // ambient sway amplitude, as a fraction of full tilt
const PEAK_ZOOM = 0.87; // extra zoom that hides the edges the parallax reveals
const REFINE = 0.65; // how much of the second depth sample feeds back into the shift
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readX = document.querySelector('[data-tilt-x]');
const readY = document.querySelector('[data-tilt-y]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uColor: { value: null },
  uDepth: { value: null },
  uShift: { value: new THREE.Vector2(0, 0) },
  uCover: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uColor;
    uniform sampler2D uDepth;
    uniform vec2 uShift;
    uniform vec2 uCover;
    varying vec2 vUv;

    void main() {
      vec2 base = (vUv - 0.5) * uCover + 0.5;
      float d0 = texture2D(uDepth, base).r;
      vec2 s1 = base + uShift * d0;
      float d1 = texture2D(uDepth, s1).r;
      vec2 s2 = base + uShift * mix(d0, d1, ${REFINE.toFixed(2)});
      gl_FragColor = vec4(texture2D(uColor, s2).rgb, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let imageAspect = 1;
function cover() {
  const view = window.innerWidth / window.innerHeight;
  return view > imageAspect
    ? [1, imageAspect / view]
    : [view / imageAspect, 1];
}

function settle() {
  if (!uniforms.uColor.value || !uniforms.uDepth.value) return;
  const [cx, cy] = cover();
  uniforms.uCover.value.set(cx * PEAK_ZOOM, cy * PEAK_ZOOM);
  renderer.render(scene, camera); // one synchronous frame so the plate is never blank
}

const loader = new THREE.TextureLoader();
loader.load('/assets/depth-color.jpg', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  imageAspect = texture.image.width / texture.image.height;
  uniforms.uColor.value = texture;
  settle();
});
loader.load('/assets/depth-map.jpg', (texture) => {
  texture.colorSpace = THREE.NoColorSpace;
  uniforms.uDepth.value = texture;
  settle();
});

// Pointer tilt, in half-viewport units, caught up with a soft lerp.
const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  tilt.tx = (event.clientX / window.innerWidth - 0.5) * 2;
  tilt.ty = (event.clientY / window.innerHeight - 0.5) * 2;
});

const format = (value) => (value >= 0 ? '+' : '') + value.toFixed(2);
let previous = performance.now();
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, (time - previous) / 1000);
  previous = time;
  const follow = 1 - Math.exp(-LERP * dt);
  tilt.x += (tilt.tx - tilt.x) * follow;
  tilt.y += (tilt.ty - tilt.y) * follow;
  const swayX = Math.sin(time * 0.00042) * SWAY;
  const swayY = Math.cos(time * 0.00031) * SWAY * 0.7;
  // Tilting right pans the camera right, so near pixels sample from the far side.
  uniforms.uShift.value.set(
    -(tilt.x + swayX) * SHIFT * uniforms.uCover.value.x,
    -(tilt.y + swayY) * SHIFT * uniforms.uCover.value.y,
  );
  readX.textContent = format(tilt.x + swayX);
  readY.textContent = format(tilt.y + swayY);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  settle();
});
