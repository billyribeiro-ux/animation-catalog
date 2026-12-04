/**
 * Burn paper dissolve. A procedural value-noise field (three octaves, median around 0.5) is
 * compared against a threshold the scroll drives from above every value to below none of
 * them: wherever the noise falls below the threshold the first photograph has burned away
 * and the second shows through. The band around the threshold is coloured as a burning
 * ember edge — deep orange glow, a hot pale core and a charred rim just behind it — and the
 * UVs warp near the line like heat shimmer.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the burn lags behind the scroll
const THRESH_HI = 1.25; // threshold at scroll 0, above every noise value (nothing burned)
const THRESH_LO = -0.25; // threshold at scroll 100%, below every noise value (fully burned)
const FEATHER = 0.03; // softness of the boundary between the two photographs
const GLOW_W = 0.1; // width of the deep-orange glow around the ember line
const CORE_W = 0.035; // width of the hot pale core on the ember line
const WARP = 0.05; // strength of the heat-shimmer warp near the line
const NOISE_SCALE = 3.0; // base frequency of the burn field across the frame
const IMG_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x14100b, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([20, 16, 11, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tA: { value: blank() },
  tB: { value: blank() },
  uProgress: { value: 0 },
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
    uniform sampler2D tA;
    uniform sampler2D tB;
    uniform float uProgress;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float NOISE_SCALE = ${NOISE_SCALE.toFixed(2)};

    float sq(float x) { return x * x; }

    float hash21(vec2 v) {
      vec3 p = fract(vec3(v.xyx) * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float vnoise(vec2 v) {
      vec2 i = floor(v);
      vec2 f = fract(v);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 v) {
      return vnoise(v) * 0.62 + vnoise(v * 2.3 + 4.7) * 0.26 + vnoise(v * 5.1 + 9.3) * 0.12;
    }

    vec2 coverUv(vec2 v) {
      return 0.5 + (v - 0.5) * uCover;
    }

    void main() {
      float n = fbm(vUv * NOISE_SCALE);
      float nw = vnoise(vUv * NOISE_SCALE * 1.7 + vec2(11.2, 5.9));
      float threshold = mix(${THRESH_HI.toFixed(2)}, ${THRESH_LO.toFixed(2)}, uProgress);
      float d = n - threshold;
      float zone = exp(-sq(d / 0.20));
      vec2 warp = (vec2(n, nw) - 0.5) * ${WARP.toFixed(3)} * zone;
      vec2 uvW = coverUv(vUv + warp);
      vec3 col = mix(
        texture2D(tA, uvW).rgb,
        texture2D(tB, uvW).rgb,
        smoothstep(-${FEATHER.toFixed(3)}, ${FEATHER.toFixed(3)}, d)
      );
      float charBand = exp(-sq((d + 0.05) / 0.05));
      col = mix(col, vec3(0.05, 0.02, 0.01), charBand * 0.72);
      float glow = exp(-sq(d / ${GLOW_W.toFixed(3)}));
      float core = exp(-sq(d / ${CORE_W.toFixed(3)}));
      col += vec3(0.85, 0.22, 0.03) * glow * 0.5;
      col += vec3(1.0, 0.83, 0.42) * core * 0.85;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function setCover() {
  const va = window.innerWidth / window.innerHeight;
  uniforms.uCover.value.set(Math.min(1, va / IMG_ASPECT), Math.min(1, IMG_ASPECT / va));
}
setCover();

const loader = new THREE.TextureLoader();
const load = (url) =>
  new Promise((resolve) => {
    loader.load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      resolve(t);
    });
  });

Promise.all([load('/assets/abstract-02.jpg'), load('/assets/abstract-08.jpg')]).then(([a, b]) => {
  uniforms.tA.value = a;
  uniforms.tB.value = b;
});

const state = { p: 0 };
const pad = (v) => String(Math.round(v)).padStart(3, '0');

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = pad(self.progress * 100);
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.p;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
