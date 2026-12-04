/**
 * Scroll-driven exposure bracket.
 *
 * The photograph sits in a sticky stage inside a tall scroll track. Scroll progress maps
 * linearly onto an exposure value from EV_MIN to EV_MAX; the shader multiplies the image
 * by exp2(EV) and runs it through a filmic curve, so the low end crushes to silhouette
 * and the high end blows the highlights while the ridge lines survive. The same progress
 * drives the EV readout, the three caption lines and the bracket chips, all drawn
 * directly from ScrollTrigger's progress so settled frames are exact.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EV_MIN = -2.8; // exposure value at the top of the scroll range
const EV_MAX = 2.8; // exposure value at the bottom of the scroll range
const FILM_STRENGTH = 1.05; // pre-scale into the filmic curve
const BLOW_DESAT = 0.55; // saturation kept once highlights blow
const SCRUB_SETTLE = true; // progress is read straight from the trigger, no smoothing
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const evEl = document.querySelector('[data-ev]');
const fillEl = document.querySelector('[data-fill]');
const readoutEl = document.querySelector('[data-readout]');
const lines = [...document.querySelectorAll('[data-line]')];
const chips = [...document.querySelectorAll('[data-chip]')];

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1);
blank.needsUpdate = true;

const uniforms = {
  uTex: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uEv: { value: EV_MIN },
  uFilm: { value: FILM_STRENGTH },
  uBlowDesat: { value: BLOW_DESAT },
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
    uniform sampler2D uTex;
    uniform vec2 uCover;
    uniform float uAspect;
    uniform float uEv;
    uniform float uFilm;
    uniform float uBlowDesat;

    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 cuv = clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0);
      vec3 img = texture2D(uTex, cuv).rgb;

      vec3 col = aces(img * exp2(uEv) * uFilm);

      // Highlights bleach toward monochrome as the exposure climbs.
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float sat = mix(1.0, uBlowDesat, smoothstep(0.2, 2.6, uEv));
      col = mix(vec3(lum), col, sat);

      // Faint cool lift so the crushed end reads as night, not a dead frame.
      col += vec3(0.008, 0.012, 0.02) * (1.0 - smoothstep(0.0, 0.3, lum));

      float vig = smoothstep(1.45, 0.45, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      col *= mix(0.6, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function computeCover(tex) {
  const ia = tex.image.width / tex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  uniforms.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
}

new THREE.TextureLoader().load('/assets/depth-color.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  computeCover(tex);
  applyProgress(0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  uniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  if (uniforms.uTex.value.image) computeCover(uniforms.uTex.value);
});

// Caption lines each own a window of the scroll range and crossfade through it.
const WINDOWS = [
  [0.0, 0.16, 0.34, 0.46],
  [0.38, 0.46, 0.54, 0.62],
  [0.54, 0.62, 0.84, 1.0],
];

function bandOpacity(progress, [a, b, c, d]) {
  const up = Math.min(1, Math.max(0, (progress - a) / (b - a)));
  const down = 1 - Math.min(1, Math.max(0, (progress - c) / (d - c)));
  return Math.min(up, down);
}

function applyProgress(progress) {
  const ev = EV_MIN + (EV_MAX - EV_MIN) * progress;
  uniforms.uEv.value = ev;
  const sign = ev >= 0 ? '+' : '−';
  evEl.textContent = sign + Math.abs(ev).toFixed(1);
  fillEl.style.transform = 'scaleX(' + progress.toFixed(3) + ')';
  readoutEl.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  lines.forEach((line, i) => {
    line.style.opacity = bandOpacity(progress, WINDOWS[i]).toFixed(3);
  });
  const nearest = Math.abs(ev + 2) < Math.abs(ev) ? 0 : Math.abs(ev) < Math.abs(ev - 2) ? 1 : 2;
  chips.forEach((chip, i) => chip.classList.toggle('on', i === nearest));
  renderer.render(scene, camera);
}

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    if (!SCRUB_SETTLE) return;
    applyProgress(self.progress);
  },
});

applyProgress(0);
