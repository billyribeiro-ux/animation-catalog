/**
 * Sunrise white-balance ramp. A single textured quad is graded in a fragment shader;
 * scroll progress drives exposure (in EV stops) and white balance (in Kelvin) along the
 * same ramp, so the picture warms and brightens together as the page moves toward noon.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the grade lags behind the scroll
const KELVIN_START = 7800; // white balance at the top of the page, in Kelvin (cool shade)
const KELVIN_END = 3600; // white balance at the bottom, in Kelvin (warm tungsten-ish sun)
const EV_START = -1.5; // exposure at the top of the page, in stops
const EV_END = 0.4; // exposure at the bottom, in stops
const SAT_START = 0.7; // saturation multiplier before dawn
const SAT_END = 1.06; // saturation multiplier at noon
const WARM_GAINS = { r: 0.46, g: 0.04, b: 0.52 }; // channel push at full warmth
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const kelvinEl = document.querySelector('[data-kelvin]');
const evEl = document.querySelector('[data-ev]');
const satEl = document.querySelector('[data-sat]');
const marker = document.querySelector('[data-marker]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uScale: { value: new THREE.Vector2(1, 1) },
  uEv: { value: EV_START },
  uWarm: { value: -1 },
  uSat: { value: SAT_START },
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
    varying vec2 vUv;
    uniform sampler2D uMap;
    uniform vec2 uScale;
    uniform float uEv;
    uniform float uWarm;
    uniform float uSat;

    void main() {
      vec2 uv = (vUv - 0.5) * uScale + 0.5;
      vec3 c = texture2D(uMap, uv).rgb;

      // Exposure, then white balance: warm pushes red, cool pushes blue.
      c *= exp2(uEv);
      c *= vec3(
        1.0 + ${WARM_GAINS.r.toFixed(2)} * uWarm,
        1.0 + ${WARM_GAINS.g.toFixed(2)} * uWarm,
        1.0 - ${WARM_GAINS.b.toFixed(2)} * uWarm
      );

      // A blue lift in the deepest shadows while the balance is still cool.
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += vec3(0.015, 0.05, 0.11) * clamp(-uWarm, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.4, luma));

      // Saturation ramp, then a soft shoulder so noon highlights roll off.
      c = mix(vec3(luma), c, uSat);
      c = vec3(1.0) - exp(-c * 1.7);

      gl_FragColor = vec4(c, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

function fitCover(imageWidth, imageHeight) {
  const viewAspect = stage.clientWidth / stage.clientHeight;
  const imageAspect = imageWidth / imageHeight;
  if (viewAspect > imageAspect) {
    uniforms.uScale.value.set(1, imageAspect / viewAspect);
  } else {
    uniforms.uScale.value.set(viewAspect / imageAspect, 1);
  }
}

new THREE.TextureLoader().load('/assets/depth-color.jpg', (texture) => {
  uniforms.uMap.value = texture;
  fitCover(texture.image.width, texture.image.height);
});

function size() {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  if (uniforms.uMap.value) fitCover(uniforms.uMap.value.image.width, uniforms.uMap.value.image.height);
}
window.addEventListener('resize', size);
size();

// Progress lives on a plain object so the scrubbed timeline can drive it like any value.
const grade = { p: 0 };

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      kelvinEl.textContent = String(Math.round(KELVIN_START + (KELVIN_END - KELVIN_START) * p));
      const ev = EV_START + (EV_END - EV_START) * p;
      evEl.textContent = (ev < 0 ? '−' : '+') + Math.abs(ev).toFixed(2);
      satEl.textContent = String(Math.round((SAT_START + (SAT_END - SAT_START) * p) * 100));
      gsap.set(marker, { left: (1 - p) * 100 + '%' });
    },
  },
});
timeline.to(grade, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = grade.p;
  uniforms.uEv.value = EV_START + (EV_END - EV_START) * p;
  uniforms.uWarm.value = p * 2 - 1;
  uniforms.uSat.value = SAT_START + (SAT_END - SAT_START) * p;
  renderer.render(scene, camera);
});
