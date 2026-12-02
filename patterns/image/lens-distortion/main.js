/**
 * Lens distortion. A full-page WebGL plane carries a glass lens that follows the pointer
 * with a little weight: inside its rim the picture is magnified toward the centre, light
 * splits into colour fringes toward the edge and a highlight rides the lit side. The lens
 * breathes gently while it is over the picture and fades out when the pointer leaves.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/sequence/frame-000.jpg'; // the plate under the glass
const OFFSET = [0.11, 0]; // shifts the picture inside the page, in UV units
const RADIUS = 0.36; // lens radius, as a share of the page height
const POWER = 0.52; // how far samples under the lens centre are pulled toward it
const ABERRATION = 0.14; // colour split toward the rim
const FOLLOW = 0.11; // share of the distance to the pointer the lens covers per frame at 60fps
const BREATH = 0.06; // slow pulsing of the lens power while it is over the picture
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const outX = document.querySelector('[data-x]');
const outY = document.querySelector('[data-y]');
const outZoom = document.querySelector('[data-zoom]');
const outState = document.querySelector('[data-state]');

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setClearColor(0x000000, 0);
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const image = await new Promise((resolve) =>
  new THREE.TextureLoader().load(IMAGE, (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    resolve(texture);
  }),
);

const uniforms = {
  uImage: { value: image },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uStrength: { value: 0 },
  uRadius: { value: RADIUS },
  uPower: { value: POWER },
  uAberration: { value: ABERRATION },
  uPlaneAspect: { value: 1 },
  uImageAspect: { value: image.image.width / image.image.height },
  uOffset: { value: new THREE.Vector2(...OFFSET) },
};
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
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
        uniform sampler2D uImage;
        uniform vec2 uPointer;
        uniform float uStrength;
        uniform float uRadius;
        uniform float uPower;
        uniform float uAberration;
        uniform float uPlaneAspect;
        uniform float uImageAspect;
        uniform vec2 uOffset;
        varying vec2 vUv;

        // Scale UVs so the picture covers the plane without distortion.
        vec2 cover(vec2 uv) {
          float ratio = uPlaneAspect / uImageAspect;
          vec2 c = ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
          return c + uOffset;
        }

        void main() {
          // Distance from the lens centre, measured in page heights so the lens is round.
          vec2 d = (vUv - uPointer) * vec2(uPlaneAspect, 1.0);
          float r = length(d);
          float power = uStrength * uPower;
          float inside = 1.0 - smoothstep(uRadius * 0.3, uRadius, r);

          // Samples are pulled toward the centre: full magnification in the middle, none at the rim.
          vec2 pull = d * power * inside / vec2(uPlaneAspect, 1.0);
          float split = uAberration * uStrength * smoothstep(0.0, uRadius * 0.75, r);
          vec3 color = vec3(
            texture2D(uImage, cover(vUv - pull * (1.0 - split))).r,
            texture2D(uImage, cover(vUv - pull)).g,
            texture2D(uImage, cover(vUv - pull * (1.0 + split))).b
          );

          // Glass: a bright rim, lit from the upper left, and a soft highlight beside it.
          vec2 toward = d / max(r, 0.0001);
          float lit = smoothstep(-0.6, 1.0, dot(toward, normalize(vec2(-0.55, 0.83))));
          float rim = smoothstep(uRadius * 0.86, uRadius * 0.97, r) * (1.0 - smoothstep(uRadius * 0.97, uRadius * 1.06, r));
          float glint = pow(max(0.0, dot(toward, normalize(vec2(-0.55, 0.83)))), 10.0) * (1.0 - smoothstep(0.0, uRadius * 0.9, r));
          color += (rim * (0.1 + 0.3 * lit) + glint * 0.22) * uStrength;
          // A thin shadow just outside the rim seats the glass on the print.
          color *= 1.0 - 0.22 * uStrength * smoothstep(uRadius, uRadius * 1.04, r) * (1.0 - smoothstep(uRadius * 1.04, uRadius * 1.3, r));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    }),
  ),
);

const resize = () => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
};
window.addEventListener('resize', resize);
resize();

// The lens trails the pointer; its strength eases in on the first move and out when the pointer leaves.
const pointer = { x: 0.5, y: 0.5 };
const lens = { x: 0.5, y: 0.5 };
const state = { strength: 0 };
let over = false;
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX / window.innerWidth;
  pointer.y = 1 - event.clientY / window.innerHeight;
  if (!over) {
    over = true;
    Object.assign(lens, pointer);
    gsap.to(state, { strength: 1, duration: 0.9, ease: 'power2.out' });
    outState.textContent = 'Focused';
  }
});
document.documentElement.addEventListener('pointerleave', () => {
  if (!over) return;
  over = false;
  gsap.to(state, { strength: 0, duration: 0.7, ease: 'power2.inOut' });
  outState.textContent = 'Idle';
});

gsap.ticker.add((time, deltaMS) => {
  const catchUp = 1 - Math.exp(-Math.min(deltaMS, 100) / 1000 * 60 * FOLLOW);
  lens.x += (pointer.x - lens.x) * catchUp;
  lens.y += (pointer.y - lens.y) * catchUp;
  uniforms.uPointer.value.set(lens.x, lens.y);
  uniforms.uStrength.value = state.strength * (1 + Math.sin(time * 1.5) * BREATH);
  outX.textContent = lens.x.toFixed(3);
  outY.textContent = lens.y.toFixed(3);
  outZoom.textContent = (1 / (1 - POWER * state.strength)).toFixed(1);
  renderer.render(scene, camera);
});
