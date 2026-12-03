/**
 * Radial burst zoom focus.
 *
 * A single full-bleed WebGL quad renders a 24-tap radial motion-blur zoom burst with subtle
 * chromatic dispersion that resolves into a razor-sharp locked composition on scroll.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_BLUR = 0.24; // peak radial streak length at scroll 0
const MAX_ZOOM = 0.22; // extra scale factor pulled in from burst to lock
const CHROMA_SPLIT = 0.022; // radial RGB dispersion during peak burst
const SCRUB = 0.75; // seconds the focus pull lags behind scroll
const IMAGE_SRC = '/assets/abstract-07.jpg';
// ---------------------------------------------------------------------------------------------

const host = document.querySelector('[data-gl]');
const stateEl = document.querySelector('[data-state]');
const focalEl = document.querySelector('[data-focal]');
const reticleEl = document.querySelector('[data-reticle]');
const titleEl = document.querySelector('[data-title]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uBurst: { value: 1.0 },
  uMaxBlur: { value: MAX_BLUR },
  uMaxZoom: { value: MAX_ZOOM },
  uChroma: { value: CHROMA_SPLIT },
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
    precision highp float;
    uniform sampler2D uMap;
    uniform vec2 uResolution;
    uniform vec2 uImageSize;
    uniform float uBurst;
    uniform float uMaxBlur;
    uniform float uMaxZoom;
    uniform float uChroma;
    varying vec2 vUv;

    vec2 coverCoords(vec2 uv, vec2 res, vec2 imgSize) {
      float viewRatio = res.x / max(res.y, 1.0);
      float imgRatio = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = viewRatio > imgRatio
        ? vec2(1.0, imgRatio / viewRatio)
        : vec2(viewRatio / imgRatio, 1.0);
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 baseUv = coverCoords(vUv, uResolution, uImageSize);
      vec2 centered = baseUv - 0.5;
      float zoomScale = 1.0 / (1.0 + uBurst * uMaxZoom);
      vec2 zoomed = centered * zoomScale + 0.5;

      if (uBurst < 0.002) {
        vec3 sharp = texture2D(uMap, clamp(zoomed, 0.001, 0.999)).rgb;
        gl_FragColor = vec4(sharp, 1.0);
        return;
      }

      const int TAPS = 22;
      vec2 radialDir = zoomed - 0.5;
      float blurAmount = uBurst * uMaxBlur;
      float chromaOffset = uBurst * uChroma;

      vec3 accum = vec3(0.0);
      float totalWeight = 0.0;

      for (int i = 0; i < TAPS; i++) {
        float frac = float(i) / float(TAPS - 1);
        float weight = 1.0 - frac * 0.68;
        vec2 tapUv = zoomed - radialDir * (frac * blurAmount);
        vec2 rUv = clamp(tapUv - radialDir * chromaOffset, 0.001, 0.999);
        vec2 gUv = clamp(tapUv, 0.001, 0.999);
        vec2 bUv = clamp(tapUv + radialDir * chromaOffset, 0.001, 0.999);

        accum.r += texture2D(uMap, rUv).r * weight;
        accum.g += texture2D(uMap, gUv).g * weight;
        accum.b += texture2D(uMap, bUv).b * weight;
        totalWeight += weight;
      }

      vec3 col = accum / totalWeight;
      float edgeDist = length(vUv - 0.5);
      col *= 1.0 - smoothstep(0.35, 0.95, edgeDist) * (0.28 * uBurst);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const driver = { progress: 0 };

function draw() {
  const burst = Math.pow(1 - driver.progress, 1.35);
  uniforms.uBurst.value = burst;
  renderer.render(scene, camera);

  const pct = Math.round(burst * 100);
  const focalMm = Math.round(24 + driver.progress * 61);
  stateEl.textContent = pct <= 2 ? 'FOCUS · LOCKED' : `RADIAL BURST · ${String(pct).padStart(3, '0')}%`;
  focalEl.textContent = pct <= 2 ? `${focalMm}MM · f/1.4 · LOCKED` : `${focalMm}MM PULL · BLUR ${pct}%`;

  gsap.set(reticleEl, {
    scale: 1 + burst * 0.24,
    opacity: 0.35 + (1 - burst) * 0.65,
  });
  gsap.set(titleEl, {
    letterSpacing: `${(-0.03 + burst * 0.09).toFixed(4)}em`,
    scale: 1 + burst * 0.05,
  });
}

function resize() {
  const w = Math.max(1, host.clientWidth);
  const h = Math.max(1, host.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  draw();
}

const loader = new THREE.TextureLoader();
loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  if (tex.image) {
    uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  }
  draw();
});

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(driver, {
  progress: 1,
  onUpdate: draw,
});

new ResizeObserver(resize).observe(host);
resize();
