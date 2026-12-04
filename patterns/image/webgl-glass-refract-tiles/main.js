/**
 * Fluted glass refraction. A full-screen photograph is seen through vertical prismatic
 * ridges: every ridge shears the sample horizontally by an amount that follows the prism
 * normal, with a slightly different shear per colour channel (dispersion) and a soft
 * vertical smear at the ridge walls. Scroll slides the photograph behind the pane and
 * sweeps a specular glint across the ridges.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the pane lags behind the scroll
const RIDGES_BASE = 26; // ridges across the frame at 16:9, scaled by aspect
const BEND = 0.85; // shear at the ridge walls, in ridge widths
const PAN_RANGE = 0.16; // screen widths the print travels over the full scroll
const ZOOM = 1.16; // extra margin so the panning print never hits its edge
const SWEEP_SPAN = 1.4; // how far the glint excursion reaches past the ridges
const IMG_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xf5f2ec, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([245, 242, 236, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tTex: { value: blank() },
  uPan: { value: 0 },
  uCount: { value: 26 },
  uSweep: { value: 0 },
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
    uniform sampler2D tTex;
    uniform float uPan;
    uniform float uCount;
    uniform float uSweep;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float BEND = ${BEND.toFixed(2)};
    const float SWEEP_SPAN = ${SWEEP_SPAN.toFixed(2)};
    const float TAU = 6.28318530718;

    float sq(float x) { return x * x; }

    vec2 coverUv(vec2 v) {
      return 0.5 + (v - 0.5) * uCover;
    }

    void main() {
      float lx = vUv.x * uCount;
      float fr = fract(lx);
      float nx = (fr - 0.5) * 2.0;
      float bend = nx * BEND / uCount;
      vec2 screen = vec2(vUv.x - uPan, vUv.y);
      float blurY = abs(nx) * 0.006;
      vec3 colR = texture2D(tTex, coverUv(screen + vec2(bend * 1.06, blurY))).rgb;
      vec3 colG = texture2D(tTex, coverUv(screen + vec2(bend, 0.0))).rgb;
      vec3 colB = texture2D(tTex, coverUv(screen + vec2(bend * 0.94, -blurY))).rgb;
      vec3 col = vec3(colR.r, colG.g, colB.b);
      float sweepF = 0.5 + sin(uSweep * TAU - 1.5707963) * SWEEP_SPAN;
      float spec = exp(-sq((fr - sweepF) / 0.16));
      col += vec3(1.0, 0.98, 0.93) * spec * 0.2;
      col *= 1.0 - 0.1 * nx * nx * nx * nx;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function setCover() {
  const va = window.innerWidth / window.innerHeight;
  uniforms.uCount.value = Math.max(8, Math.round(RIDGES_BASE * va));
  uniforms.uCover.value.set(
    Math.min(1, va / IMG_ASPECT) / ZOOM,
    Math.min(1, IMG_ASPECT / va) / ZOOM
  );
}
setCover();

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  uniforms.tTex.value = t;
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
  uniforms.uPan.value = (state.p - 0.5) * PAN_RANGE;
  uniforms.uSweep.value = state.p;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
