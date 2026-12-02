/**
 * Ink on paper.
 *
 * A twice-warped fBm is thresholded into a graphite wash: the first warp bends the plumes and
 * the second frays their edges, and the paper's grain is added to the field so the ink feathers
 * along its tooth. The wash drifts on its own. Under the pointer a slow whirl stirs the field
 * and gathers ink into a bloom, with ripples running out from it, so hovering lays a wash.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1; // overall speed multiplier
const SCALE = 2.4; // spatial size of the plumes; higher gives smaller
const BLOOM = 0.42; // ink gathered under the pointer
const WHIRL = 0.9; // strength of the stir around the pointer
const RIPPLE = 0.1; // height of the rings that run out from a fresh drop
const BIAS = [0.3, 0.14]; // how much more ink gathers toward the right (x) and the top (y)
const EASE = 0.07; // how quickly the brush follows the pointer, per frame
const PAPER = 0xf0e9db; // the sheet
const WASH = 0x8a8592; // diluted ink
const INK = 0x15171c; // full-strength ink
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const wash = document.querySelector('[data-wash]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.85));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// The shader is art-directed in display space, so colours are passed as raw components.
const colour = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

const load = (url) =>
  new Promise((resolve, reject) =>
    new THREE.TextureLoader().load(
      url,
      (texture) => {
        texture.minFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        resolve(texture);
      },
      undefined,
      reject,
    ),
  );
const grain = await load('/assets/noise.png');

const uniforms = {
  uTime: { value: 0 },
  uSpeed: { value: SPEED },
  uScale: { value: SCALE },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uPointer: { value: new THREE.Vector2() },
  uDrop: { value: 0 },
  uBloom: { value: BLOOM },
  uWhirl: { value: WHIRL },
  uRipple: { value: RIPPLE },
  uBias: { value: new THREE.Vector2(...BIAS) },
  uPaper: { value: colour(PAPER) },
  uWash: { value: colour(WASH) },
  uInk: { value: colour(INK) },
  uGrain: { value: grain },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uScale;
    uniform float uAspect;
    uniform vec2 uPointer;
    uniform float uDrop;
    uniform float uBloom;
    uniform float uWhirl;
    uniform float uRipple;
    uniform vec2 uBias;
    uniform vec3 uPaper;
    uniform vec3 uWash;
    uniform vec3 uInk;
    uniform sampler2D uGrain;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    // Fractional Brownian motion: octaves of noise, each smaller, turned and half as loud.
    float fbm(vec2 p) {
      float sum = 0.0;
      float amplitude = 0.53;
      for (int i = 0; i < 5; i++) {
        sum += amplitude * noise(p);
        p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 17.0;
        amplitude *= 0.5;
      }
      return sum;
    }

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, s, -s, c);
    }

    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
      float t = uTime * uSpeed;

      // Two levels of domain warping turn noise into plumes.
      vec2 q = vec2(fbm(p + vec2(0.0, t * 0.12)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.09, 0.0)));
      vec2 r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + 0.11 * t), fbm(p + 2.2 * q + vec2(8.3, 2.8) - 0.08 * t));

      // The brush: under the pointer the field is stirred in a slow whirl that gathers ink,
      // and ripples run out from the drop.
      vec2 away = p - uPointer;
      float d = length(away);
      r += rot(t * 0.5) * vec2(-away.y, away.x) / (d + 0.3) * uDrop * uWhirl * exp(-d * 0.7);

      float f = fbm(p + 2.0 * r);
      f += uDrop * uBloom * exp(-d * 1.3);
      f += uDrop * uRipple * sin(d * 9.0 - t * 2.5) * exp(-d * 0.8);
      f += uBias.x * (vUv.x - 0.5) + uBias.y * (vUv.y - 0.5); // the wash gathers to the upper right

      float grain = texture2D(uGrain, vUv).r;
      f += (grain - 0.5) * 0.08; // ink feathers along the paper's tooth
      // Thresholds sit above the field's midpoint, so most of the sheet stays bare paper.
      float wash = smoothstep(0.46, 0.66, f);
      float ink = smoothstep(0.62, 0.76, f);

      vec3 colour = uPaper * (0.93 + 0.12 * grain) * (0.97 + 0.06 * hash(gl_FragCoord.xy));
      colour = mix(colour, uWash, wash * 0.6);
      colour = mix(colour, uInk, ink * (0.92 + 0.08 * grain));
      gl_FragColor = vec4(colour, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// The brush follows the pointer with easing, so the ink never snaps. Leaving the sheet lifts it.
const brush = { x: window.innerWidth / 2, y: window.innerHeight / 2, toX: window.innerWidth / 2, toY: window.innerHeight / 2, drop: 0, down: 0 };
window.addEventListener(
  'pointermove',
  (event) => {
    brush.toX = event.clientX;
    brush.toY = event.clientY;
    brush.down = 1;
  },
  { passive: true },
);
document.documentElement.addEventListener('pointerleave', () => {
  brush.down = 0;
});

renderer.setAnimationLoop((time) => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  uniforms.uTime.value = time / 1000;
  brush.x += (brush.toX - brush.x) * EASE;
  brush.y += (brush.toY - brush.y) * EASE;
  brush.drop += (brush.down - brush.drop) * 0.05;
  uniforms.uPointer.value.set(((brush.x / width - 0.5) * uniforms.uAspect.value) * SCALE, (0.5 - brush.y / height) * SCALE);
  uniforms.uDrop.value = brush.drop;
  wash.textContent = String(Math.round(brush.drop * 100)).padStart(3, '0') + '%';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
