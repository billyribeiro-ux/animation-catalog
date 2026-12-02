/**
 * Morph to next section: a single WebGL surface interpolates both its rounded-rectangle layout
 * geometry (from Section 01's right-side vertical plate to Section 02's left-side wide plate)
 * and its imagery through a noise-driven displacement morph as the page scrolls.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the morph lags behind the scroll
const DISPLACEMENT = 0.22; // strength of organic UV distortion at mid-morph
const SOFTNESS = 0.24; // feather width of the noise morph frontier
const START_FRAME = { x: 0.72, y: 0.5, w: 0.34, h: 0.68, r: 0.018 }; // Section 01 rect (UV units)
const MID_FRAME = { x: 0.5, y: 0.59, w: 0.56, h: 0.51, r: 0.065 }; // Mid-transition arch rect
const END_FRAME = { x: 0.34, y: 0.5, w: 0.54, h: 0.52, r: 0.022 }; // Section 02 rect (UV units)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const copy0 = document.querySelector('[data-copy="0"]');
const copy1 = document.querySelector('[data-copy="1"]');
const copy2 = document.querySelector('[data-copy="2"]');
const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const texA = loader.load('/assets/abstract-02.jpg', () => render());
const texB = loader.load('/assets/abstract-05.jpg', () => render());
const texNoise = loader.load('/assets/noise.png', () => render());
[texA, texB, texNoise].forEach((t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
});
texNoise.wrapS = THREE.RepeatWrapping;
texNoise.wrapT = THREE.RepeatWrapping;

const uniforms = {
  uTexA: { value: texA },
  uTexB: { value: texB },
  uNoise: { value: texNoise },
  uProgress: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uRect: { value: new THREE.Vector4(START_FRAME.x, START_FRAME.y, START_FRAME.w, START_FRAME.h) },
  uRadius: { value: START_FRAME.r },
  uDisp: { value: DISPLACEMENT },
  uSoft: { value: SOFTNESS },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTexA;
    uniform sampler2D uTexB;
    uniform sampler2D uNoise;
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec4 uRect;
    uniform float uRadius;
    uniform float uDisp;
    uniform float uSoft;

    float sdBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    vec2 coverUv(vec2 localUv, vec2 boxPx, float imgAspect) {
      float boxAspect = boxPx.x / max(1.0, boxPx.y);
      vec2 uv = localUv - 0.5;
      if (boxAspect > imgAspect) {
        uv.y *= imgAspect / boxAspect;
      } else {
        uv.x *= boxAspect / imgAspect;
      }
      return uv + 0.5;
    }

    void main() {
      float aspect = uRes.x / max(1.0, uRes.y);
      vec2 center = vec2(uRect.x, 1.0 - uRect.y);
      vec2 halfSize = uRect.zw * 0.5;

      // Subtle atmospheric backdrop shift from obsidian to warm slate.
      vec3 bgA = vec3(0.047, 0.051, 0.063);
      vec3 bgB = vec3(0.086, 0.078, 0.072);
      vec3 bg = mix(bgA, bgB, smoothstep(0.15, 0.85, uProgress));

      // Rounded-box SDF in aspect-corrected space for uniform corner radii.
      vec2 p = (vUv - center) * vec2(aspect, 1.0);
      vec2 b = halfSize * vec2(aspect, 1.0);
      float d = sdBox(p, b, uRadius);
      float aa = 1.5 / max(1.0, uRes.y);
      float mask = 1.0 - smoothstep(-aa, aa, d);

      // Subtle warm glow behind the morphing frame.
      float halo = exp(-max(d, 0.0) * 7.5) * 0.14;
      vec3 glowCol = mix(vec3(0.32, 0.42, 0.65), vec3(0.90, 0.62, 0.36), uProgress);
      bg += glowCol * halo;

      if (mask <= 0.001) {
        gl_FragColor = vec4(bg, 1.0);
        return;
      }

      vec2 localUv = (vUv - (center - halfSize)) / max(uRect.zw, vec2(0.0001));
      vec2 boxPx = uRect.zw * uRes;
      vec2 imgUv = coverUv(localUv, boxPx, 1.6);

      float n = texture2D(uNoise, localUv * 1.45 + vec2(0.0, uProgress * 0.25)).r;
      float bell = sin(uProgress * 3.14159265);
      float disp = (n - 0.5) * uDisp * bell;

      vec2 uvA = imgUv + vec2(disp, disp * 0.7) * uProgress;
      vec2 uvB = imgUv - vec2(disp, disp * 0.7) * (1.0 - uProgress);

      vec3 colA = texture2D(uTexA, clamp(uvA, 0.002, 0.998)).rgb;
      vec3 colB = texture2D(uTexB, clamp(uvB, 0.002, 0.998)).rgb;

      // Diagonal + noise sweep drives the pixel-level morph between images.
      float field = n * 0.55 + (localUv.x * 0.35 + (1.0 - localUv.y) * 0.1);
      float edge = uProgress * (1.0 + uSoft * 2.0) - uSoft;
      float mixAmt = smoothstep(edge - uSoft, edge + uSoft, field);
      vec3 img = mix(colB, colA, mixAmt);

      // Subtle rim highlight along the morphing border.
      float border = smoothstep(0.006, 0.0, abs(d)) * 0.22;
      vec3 finalCol = mix(bg, img + border, mask);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { progress: 0 };

function lerpQuad(a, b, c, t) {
  const inv = 1 - t;
  return inv * inv * a + 2 * inv * t * b + t * t * c;
}

function render() {
  const t = state.progress;
  const eased = t * t * (3 - 2 * t);
  uniforms.uProgress.value = eased;
  uniforms.uRect.value.set(
    lerpQuad(START_FRAME.x, MID_FRAME.x, END_FRAME.x, eased),
    lerpQuad(START_FRAME.y, MID_FRAME.y, END_FRAME.y, eased),
    lerpQuad(START_FRAME.w, MID_FRAME.w, END_FRAME.w, eased),
    lerpQuad(START_FRAME.h, MID_FRAME.h, END_FRAME.h, eased),
  );
  uniforms.uRadius.value = lerpQuad(START_FRAME.r, MID_FRAME.r, END_FRAME.r, eased);
  renderer.render(scene, camera);
}

// Explicit initial states before building the scrubbed timeline.
gsap.set(copy0, { autoAlpha: 1, yPercent: -50, y: 0 });
gsap.set(copy1, { autoAlpha: 0, y: 18 });
gsap.set(copy2, { autoAlpha: 0, yPercent: -50, y: 24 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      pct.textContent = `MORPH ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .to(state, { progress: 1, duration: 1, onUpdate: render }, 0)
  .to(copy0, { autoAlpha: 0, y: -28, duration: 0.28, ease: 'power2.in' }, 0.08)
  .to(copy1, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 0.32)
  .to(copy1, { autoAlpha: 0, y: -16, duration: 0.18, ease: 'power2.in' }, 0.56)
  .to(copy2, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, 0.7);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  render();
});

// Synchronous initial frame render so frame 0 is never blank.
render();
