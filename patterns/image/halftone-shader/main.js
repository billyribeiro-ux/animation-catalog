/**
 * Halftone shader. Scroll screens a continuous-tone photograph into a single-ink print: a
 * rotated cell grid turns the light beneath each cell into one dot on paper, and the print
 * is worked in from the foot of the page along a soft, slightly tilted edge.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/depth-color.jpg'; // the photograph being screened
const ROWS = 56; // dots per page height
const ANGLE = 0.26; // screen angle, in radians (15 degrees)
const SOFT = 0.14; // width of the soft edge where the photograph gives way to the print
const TILT = 0.22; // how far that edge leans across the page
const INK = '#df461b'; // the one ink
const PAPER = '#f5ecd8'; // the sheet it sits on
const SCRUB = 1; // seconds the screen lags behind the scroll
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const coverage = document.querySelector('[data-coverage]');
const fill = document.querySelector('.rail i');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) =>
  new Promise((resolve) =>
    new THREE.TextureLoader().load(url, (texture) => {
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      resolve(texture);
    }),
  );
// Colours are passed exactly as authored: the shader works on display values.
const image = await load(IMAGE);
const rgb = (hex) => new THREE.Vector3(...[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255));

const uniforms = {
  uImage: { value: image },
  uMix: { value: 0 },
  uPlaneAspect: { value: 1 },
  uImageAspect: { value: image.image.width / image.image.height },
  uRows: { value: ROWS },
  uAngle: { value: ANGLE },
  uSoft: { value: SOFT },
  uTilt: { value: TILT },
  uInk: { value: rgb(INK) },
  uPaper: { value: rgb(PAPER) },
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
        uniform float uMix;
        uniform float uPlaneAspect;
        uniform float uImageAspect;
        uniform float uRows;
        uniform float uAngle;
        uniform float uSoft;
        uniform float uTilt;
        uniform vec3 uInk;
        uniform vec3 uPaper;
        varying vec2 vUv;

        // Scale UVs so the picture covers the plane without distortion.
        vec2 cover(vec2 uv) {
          float ratio = uPlaneAspect / uImageAspect;
          return ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
        }

        void main() {
          vec3 photo = texture2D(uImage, cover(vUv)).rgb;

          // A rotated grid of cells, square in pixels so the dots stay round.
          vec2 p = vec2((vUv.x - 0.5) * uPlaneAspect, vUv.y - 0.5);
          vec2 r = vec2(cos(uAngle) * p.x - sin(uAngle) * p.y, sin(uAngle) * p.x + cos(uAngle) * p.y) * uRows;
          vec2 within = fract(r) - 0.5;
          vec2 centre = (floor(r) + 0.5) / uRows;
          vec2 cell = vec2(cos(uAngle) * centre.x + sin(uAngle) * centre.y, -sin(uAngle) * centre.x + cos(uAngle) * centre.y);
          float light = dot(texture2D(uImage, cover(vec2(cell.x / uPlaneAspect + 0.5, cell.y + 0.5))).rgb, vec3(0.299, 0.587, 0.114));

          // Dot area follows darkness; a small floor keeps a visible screen in the highlights.
          float radius = 0.06 + 0.64 * pow(1.0 - light, 0.75);
          float dot = 1.0 - smoothstep(radius - 0.04, radius + 0.04, length(within));
          vec3 print = mix(uPaper, uInk, dot);

          // The print rises from the bottom-left corner toward the top-right.
          float edge = vUv.y * (1.0 - uTilt) + vUv.x * uTilt;
          float line = mix(-uSoft, 1.0 + uSoft, uMix);
          float inked = 1.0 - smoothstep(line - uSoft, line + uSoft, edge);
          gl_FragColor = vec4(mix(photo, print, inked), 1.0);
        }
      `,
    }),
  ),
);

// Scroll scrubs how far up the page the print has been worked in; the readout follows.
const screen = { mix: 0 };
const draw = () => {
  uniforms.uMix.value = screen.mix;
  coverage.textContent = String(Math.round(screen.mix * 100)).padStart(3, '0');
  fill.style.setProperty('--fill', screen.mix.toFixed(3));
  renderer.render(scene, camera);
};

gsap.to(screen, {
  mix: 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

const resize = () => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
  draw();
};
window.addEventListener('resize', resize);
resize();

// Redraw only while the scrubbed mix is moving.
let drawn = -1;
gsap.ticker.add(() => {
  if (screen.mix === drawn) return;
  drawn = screen.mix;
  draw();
});
