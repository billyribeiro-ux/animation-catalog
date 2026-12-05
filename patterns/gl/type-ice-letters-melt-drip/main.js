/**
 * Ice letters. The word is rasterised once to an offscreen canvas — the sharp glyph in the
 * red channel, a tight blur in green, a wide blur in blue — and a full-screen shader turns
 * that mask into glacier ice refracting a warm backdrop. Scroll progress melts it: a ragged
 * noise erosion eats the silhouette, the mask compresses toward its baseline, hashed drip
 * columns shed droplets that fall with the thaw, and a wet sheen spreads under the type.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the melt lags behind the scroll
const WORD = 'GLACIER';
const BAND = 0.165; // half-height of the letter band, in viewport heights
const SLUMP = 0.58; // share of the cap height the letters lose at full melt
const ERODE = 0.36; // edge eaten at full melt, driven by the wide blur channel
const DRIPS = 14; // drip columns hashed across the word (loop bound in the shader)
const REFRACT = 0.055; // refraction offset strength inside the ice
const CHROMA = 0.4; // per-channel colour spread of the refraction
const SEED = 3.7; // drip placement seed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

function makeTextCanvas() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 340;
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  size = Math.max(80, Math.floor(size * Math.min(1, 1880 / g.measureText(WORD).width)));
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = '#f00';
  g.fillText(WORD, 1024, 262);
  g.filter = 'blur(6px)';
  g.fillStyle = '#0f0';
  g.fillText(WORD, 1024, 262);
  g.filter = 'blur(20px)';
  g.fillStyle = '#00f';
  g.fillText(WORD, 1024, 262);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
  return c;
}

const placeholder = document.createElement('canvas');
placeholder.width = 4;
placeholder.height = 4;
placeholder.getContext('2d').fillRect(0, 0, 4, 4);
const textTexture = new THREE.CanvasTexture(placeholder);
textTexture.minFilter = THREE.LinearFilter;
textTexture.generateMipmaps = false;

const backTexture = new THREE.TextureLoader().load('/assets/abstract-05.jpg');

const uniforms = {
  uText: { value: textTexture },
  uBack: { value: backTexture },
  uProgress: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uTexAspect: { value: 2048 / 512 },
  uBand: { value: BAND },
  uSlump: { value: SLUMP },
  uErode: { value: ERODE },
  uRefract: { value: REFRACT },
  uChroma: { value: CHROMA },
  uSeed: { value: SEED },
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uText;
    uniform sampler2D uBack;
    uniform float uProgress;
    uniform float uAspect;
    uniform float uTexAspect;
    uniform float uBand;
    uniform float uSlump;
    uniform float uErode;
    uniform float uRefract;
    uniform float uChroma;
    uniform float uSeed;

    float hash11(float n) {
      return fract(sin(n * 127.1 + uSeed) * 43758.5453);
    }

    // Letter mask in letter space (x scaled by aspect, y in viewport heights, band centred at 0).
    float letterMask(vec2 ls, out float wide) {
      float melt = uProgress;
      float k = 1.0 - uSlump * melt;
      vec2 q = ls;
      q.x += melt * 0.02 * sin(ls.y * 26.0 + melt * 5.0) * (0.25 - ls.y);
      // squash the mask toward its bottom edge: sample the texture ABOVE the screen point
      float srel = (ls.y + uBand) / (2.0 * uBand);
      float v = 0.26 + (srel / k) * 0.5;
      float inside = step(0.0, v) * step(v, 1.0);
      vec3 s = texture2D(uText, vec2(clamp(q.x / (uBand * uTexAspect) * 0.5 + 0.5, 0.0, 1.0), clamp(v, 0.0, 1.0))).rgb;
      wide = s.b;
      float ragged = (hash11(ls.x * 61.7 + ls.y * 24.3 + melt * 3.0) - 0.5) * (0.05 + 0.17 * melt);
      float solid = s.r - melt * (uErode * s.b + 0.05) + ragged;
      return smoothstep(0.35, 0.6, solid) * inside;
    }

    float dripMask(vec2 ls) {
      float m = 0.0;
      float y0 = -uBand - 0.02;
      for (int i = 0; i < ${DRIPS}; i++) {
        float fi = float(i);
        vec2 h = fract(sin(vec2(fi * 12.9898, fi * 78.233)) * 43758.5453 + uSeed);
        float cx = mix(-0.66, 0.66, h.x);
        vec2 tuv = vec2(cx / (uBand * uTexAspect), 0.10) * 0.5 + 0.5;
        float inked = step(0.30, texture2D(uText, tuv).r);
        float lp = clamp((uProgress - 0.10 - h.y * 0.35) / 0.5, 0.0, 1.0);
        float len = (0.10 + 0.44 * h.y) * lp;
        float d = abs(ls.x - cx);
        float w = 0.0065 + 0.006 * (1.0 - lp);
        float inY = step(y0 - len, ls.y) * step(ls.y, y0 + 0.02);
        float seg = (1.0 - smoothstep(w * 0.5, w, d)) * inY;
        float tip = (1.0 - smoothstep(0.009, 0.015, length(ls - vec2(cx, y0 - len)))) * step(0.015, len);
        m = max(m, inked * lp * max(seg, tip));
      }
      return m;
    }

    void main() {
      float melt = uProgress;
      vec2 ls = (vUv - 0.5) * vec2(uAspect, 1.0);
      float wide;
      float mask = letterMask(ls, wide);
      float e = 0.006;
      float mx = letterMask(ls + vec2(e, 0.0), wide);
      float my = letterMask(ls + vec2(0.0, e), wide);
      vec2 grad = clamp(vec2(mx - mask, my - mask) / e, vec2(-40.0), vec2(40.0));
      float dm = dripMask(ls);

      vec2 refr = grad * (uRefract * 0.011 * (0.35 + wide * 1.5));
      refr += vec2(sin(ls.y * 34.0 + melt * 6.0), cos(ls.x * 30.0)) * (0.004 * melt + 0.001);
      refr = clamp(refr, vec2(-0.06), vec2(0.06));

      vec3 back;
      back.r = texture2D(uBack, vUv + refr * (1.0 - uChroma * 0.5)).r;
      back.g = texture2D(uBack, vUv + refr).g;
      back.b = texture2D(uBack, vUv + refr * (1.0 + uChroma * 0.5)).b;

      vec3 col = back * 0.92;

      float thick = clamp(wide * 1.5, 0.0, 1.0) * mask;
      float edge = (1.0 - smoothstep(0.0, 0.4, wide)) * mask;
      vec3 n = normalize(vec3(-grad * 0.03, 0.5));
      vec3 ldir = normalize(vec3(-0.45, 0.7, 0.55));
      float spec = pow(max(dot(normalize(ldir + vec3(0.0, 0.0, 1.0)), n), 0.0), 46.0);
      vec3 ice = mix(back, vec3(0.77, 0.85, 0.93), 0.3);
      ice += vec3(0.06, 0.09, 0.13) * thick;
      ice += vec3(0.5, 0.68, 0.82) * edge * 0.85;
      ice += vec3(1.0, 0.98, 0.92) * spec * (0.45 + 0.55 * thick);
      ice += vec3(1.0) * step(0.9965, hash11(ls.x * 151.3 + ls.y * 89.7)) * mask * (1.0 - melt * 0.7);
      col = mix(col, ice, mask);
      col = mix(col, vec3(0.72, 0.82, 0.92) + back * 0.28, dm);

      float sheen = smoothstep(-uBand - 0.24, -uBand, ls.y) * step(ls.y, -uBand + 0.001) * melt;
      float streak = hash11(floor(ls.x * 90.0)) * 0.5 + hash11(floor(ls.x * 21.0)) * 0.5;
      col += sheen * vec3(0.05, 0.08, 0.11) * (0.35 + 0.65 * streak);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Caption windows over the scroll range; the first is on when the page loads, the last holds.
const WINDOWS = [
  [0.0, 0.3],
  [0.38, 0.64],
  [0.74, 1.0],
];
const smooth01 = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function setCaptions(p) {
  captions.forEach((el, i) => {
    const [a, b] = WINDOWS[i];
    const fadeIn = i === 0 ? 1 : smooth01(a, a + 0.05, p);
    const fadeOut = i === captions.length - 1 ? 1 : 1 - smooth01(b - 0.05, b, p);
    const alpha = fadeIn * fadeOut;
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.02 ? 'visible' : 'hidden';
  });
}
setCaptions(0);

// Redraw the word once the display font is really loaded, then show a first frame.
document.fonts.ready.then(() => {
  const tex = new THREE.CanvasTexture(makeTextCanvas());
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uText.value = tex;
  renderer.render(scene, camera);
});

const move = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      setCaptions(self.progress);
    },
  },
}).to(move, { progress: 1, ease: 'none' }, 0);

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = move.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
