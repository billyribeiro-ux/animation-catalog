/**
 * WebGL RGB split reveal driven by scroll.
 *
 * A diagonal curved mask sweeps across the image plane as the user scrolls. Red, green and
 * blue channels sample the mask at staggered thresholds and shear slightly outward along the
 * leading edge, exposing a vivid chromatic dispersion band against warm gallery paper before
 * locking cleanly into full registration.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the reveal wavefront lags behind scroll
const START_REVEAL = 0.15; // visible edge progress at scroll 0 so the prism reads immediately
const CHANNEL_SPREAD = 0.085; // threshold separation between R, G and B reveal fronts
const EDGE_SHEAR = 0.055; // UV pull strength along the leading chromatic edge
const WAVE_AMPLITUDE = 0.07; // organic curvature of the diagonal reveal frontier
const EDGE_SOFTNESS = 0.045; // feather width of each channel's mask boundary
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sourceImg = document.querySelector('[data-source]');
const copies = [...document.querySelectorAll('[data-copy]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const texture = new THREE.Texture(sourceImg);
texture.minFilter = THREE.LinearFilter;
texture.magFilter = THREE.LinearFilter;
texture.generateMipmaps = false;

const uniforms = {
  uMap: { value: texture },
  uProgress: { value: START_REVEAL },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uSpread: { value: CHANNEL_SPREAD },
  uShear: { value: EDGE_SHEAR },
  uWave: { value: WAVE_AMPLITUDE },
  uSoftness: { value: EDGE_SOFTNESS },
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
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec2 uImageSize;
    uniform float uSpread;
    uniform float uShear;
    uniform float uWave;
    uniform float uSoftness;

    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float screenAspect = res.x / max(res.y, 1.0);
      float imgAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (screenAspect > imgAspect) {
        scale.y = imgAspect / screenAspect;
      } else {
        scale.x = screenAspect / imgAspect;
      }
      return (uv - 0.5) * scale + 0.5;
    }

    float channelMask(float field, float thresh, float soft) {
      return 1.0 - smoothstep(thresh - soft, thresh + soft, field);
    }

    void main() {
      vec2 uv = coverUv(vUv, uRes, uImageSize);

      // Diagonal sweep coordinate modulated by a smooth two-harmonic wave.
      float wave = sin(vUv.y * 5.2 + uProgress * 4.5) * uWave
                 + cos(vUv.x * 3.8 - uProgress * 3.0) * (uWave * 0.45);
      float field = vUv.x * 0.72 + (1.0 - vUv.y) * 0.28 + wave;

      // Expand range so 0 is fully hidden and 1 clears every channel off the far corner.
      float sweep = mix(-0.14, 1.24, uProgress);
      float edgeEnvelope = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
      float activeSpread = uSpread * (0.45 + 0.55 * edgeEnvelope);

      float maskR = channelMask(field, sweep + activeSpread, uSoftness);
      float maskG = channelMask(field, sweep, uSoftness);
      float maskB = channelMask(field, sweep - activeSpread, uSoftness);

      // Leading-edge band drives directional UV shear and subtle prism glow.
      float edgeBand = clamp(abs(maskR - maskB) + (1.0 - abs(maskG * 2.0 - 1.0)) * 0.65, 0.0, 1.0);
      vec2 dir = normalize(vec2(0.72, -0.28));
      vec2 shearVec = dir * uShear * edgeBand;

      vec3 imgR = texture2D(uMap, clamp(uv + shearVec * 1.35, 0.002, 0.998)).rgb;
      vec3 imgG = texture2D(uMap, clamp(uv + shearVec * 0.35, 0.002, 0.998)).rgb;
      vec3 imgB = texture2D(uMap, clamp(uv - shearVec * 0.85, 0.002, 0.998)).rgb;

      // Warm gallery matte plate with faint blueprint registration lines on the unrevealed side.
      vec3 paper = vec3(0.902, 0.878, 0.835);
      vec2 gCell = abs(fract(vUv * vec2(12.0, 8.0)) - 0.5);
      float gridLine = smoothstep(0.475, 0.495, max(gCell.x, gCell.y));
      paper -= vec3(0.05) * gridLine * 0.5;

      // Blend each color channel independently against the gallery paper matte.
      vec3 col = vec3(
        mix(paper.r, imgR.r, maskR),
        mix(paper.g, imgG.g, maskG),
        mix(paper.b, imgB.b, maskB)
      );

      // Luminous chromatic fringe accent right on the split seam.
      float rFringe = clamp(maskR - maskG, 0.0, 1.0);
      float bFringe = clamp(maskG - maskB, 0.0, 1.0);
      col += vec3(0.88, 0.24, 0.08) * rFringe * 0.34;
      col += vec3(0.06, 0.56, 0.78) * bFringe * 0.32;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function renderNow() {
  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  renderNow();
}

function onImageReady() {
  if (!sourceImg.complete || sourceImg.naturalWidth === 0) return;
  uniforms.uImageSize.value.set(sourceImg.naturalWidth, sourceImg.naturalHeight);
  texture.needsUpdate = true;
  renderNow();
}

if (sourceImg.complete && sourceImg.naturalWidth > 0) {
  onImageReady();
} else {
  sourceImg.addEventListener('load', onImageReady, { once: true });
}

// Set initial copy states outside the scrubbed timeline so scroll 0 never captures hidden text.
gsap.set(copies[0], { autoAlpha: 1, y: 0 });
gsap.set(copies[1], { autoAlpha: 0, y: 20 });
gsap.set(copies[2], { autoAlpha: 0, y: 20 });

const state = { progress: START_REVEAL };

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round((START_REVEAL + (1 - START_REVEAL) * self.progress) * 100);
      readout.textContent = `${String(pct).padStart(2, '0')}%`;
      gsap.set(fill, { scaleX: pct / 100 });
      if (self.progress < 0.25) phaseEl.textContent = 'Threshold · Entering';
      else if (self.progress < 0.82) phaseEl.textContent = 'Dispersion · Active Split';
      else phaseEl.textContent = 'Registration · Locked';
    },
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      uniforms.uProgress.value = state.progress;
      renderNow();
    },
  },
  0
);

// Crossfade editorial copy across the three scroll chapters on the same 0..1 timeline.
timeline
  .to(copies[0], { autoAlpha: 0, y: -18, duration: 0.14, ease: 'power2.in' }, 0.22)
  .to(copies[1], { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.30)
  .to(copies[1], { autoAlpha: 0, y: -18, duration: 0.14, ease: 'power2.in' }, 0.68)
  .to(copies[2], { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.76);

gsap.set(fill, { scaleX: START_REVEAL });
window.addEventListener('resize', resize);
resize();
