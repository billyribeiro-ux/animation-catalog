/**
 * WebGL liquid displacement transition scrubbed by scroll.
 *
 * Dual counter-flowing noise samples and a radial surface ripple displace the outgoing and
 * incoming images in opposite directions along a smooth bell-curve envelope that peaks at
 * 50% scroll progress, adding caustic specular highlights along the liquid crests.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the liquid transition lags behind scroll
const DISPLACEMENT = 0.24; // peak fluid UV warp amplitude at midpoint
const RIPPLE_FREQ = 13.0; // concentric surface ripple frequency
const CAUSTIC_GLOW = 0.32; // specular highlight strength along displaced wave ridges
const SWIRL_SCALE = 1.65; // spatial frequency of the noise displacement field
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const fromImg = document.querySelector('[data-from]');
const toImg = document.querySelector('[data-to]');
const noiseImg = document.querySelector('[data-noise]');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const pills = [...document.querySelectorAll('[data-plate-pill]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function createTex(img, repeat = false) {
  const tex = new THREE.Texture(img);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  const ready = () => {
    tex.needsUpdate = true;
    renderer.render(scene, camera);
  };
  if (img.complete && img.naturalWidth > 0) ready();
  else img.addEventListener('load', ready, { once: true });
  return tex;
}

const fromTex = createTex(fromImg, false);
const toTex = createTex(toImg, false);
const noiseTex = createTex(noiseImg, true);

const uniforms = {
  uFrom: { value: fromTex },
  uTo: { value: toTex },
  uNoise: { value: noiseTex },
  uProgress: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uDisplace: { value: DISPLACEMENT },
  uRippleFreq: { value: RIPPLE_FREQ },
  uCaustic: { value: CAUSTIC_GLOW },
  uSwirlScale: { value: SWIRL_SCALE },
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

    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform sampler2D uNoise;
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec2 uImageSize;
    uniform float uDisplace;
    uniform float uRippleFreq;
    uniform float uCaustic;
    uniform float uSwirlScale;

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

    void main() {
      vec2 uv = coverUv(vUv, uRes, uImageSize);
      float p = clamp(uProgress, 0.0, 1.0);

      // Peak displacement envelope at midpoint, returning to zero at both resting plates.
      float env = sin(p * 3.14159265);

      // Two counter-drifting noise layers build a fluid curl displacement vector.
      vec2 flowA = vUv * uSwirlScale + vec2(p * 0.42, -p * 0.28);
      vec2 flowB = vUv * (uSwirlScale * 1.45) + vec2(-p * 0.34, p * 0.46) + vec2(0.31, 0.67);
      float n1 = texture2D(uNoise, flowA).r - 0.5;
      float n2 = texture2D(uNoise, flowB).r - 0.5;

      // Concentric water ripple expanding outward from the center of the canvas.
      vec2 centered = vUv - 0.5;
      centered.x *= uRes.x / max(uRes.y, 1.0);
      float dist = length(centered);
      vec2 radialDir = dist > 0.001 ? centered / dist : vec2(0.0);
      float ripple = sin(dist * uRippleFreq - p * 7.5) * exp(-dist * 1.4);

      vec2 liquidVec = vec2(n1 * 1.15 + n2 * 0.65, n2 * 1.15 - n1 * 0.65) + radialDir * ripple * 0.38;

      // Outgoing and incoming plates warp in opposite fluid directions as they crossfade.
      vec2 uvFrom = clamp(uv + liquidVec * uDisplace * p * (0.45 + 0.55 * env), 0.002, 0.998);
      vec2 uvTo = clamp(uv - liquidVec * uDisplace * (1.0 - p) * (0.45 + 0.55 * env), 0.002, 0.998);

      // Subtle liquid dispersion along the wave crests.
      float disp = env * 0.012;
      vec3 colFrom = vec3(
        texture2D(uFrom, clamp(uvFrom + liquidVec * disp, 0.002, 0.998)).r,
        texture2D(uFrom, uvFrom).g,
        texture2D(uFrom, clamp(uvFrom - liquidVec * disp, 0.002, 0.998)).b
      );
      vec3 colTo = vec3(
        texture2D(uTo, clamp(uvTo - liquidVec * disp, 0.002, 0.998)).r,
        texture2D(uTo, uvTo).g,
        texture2D(uTo, clamp(uvTo + liquidVec * disp, 0.002, 0.998)).b
      );

      // Organic fluid mask shifts the blend frontier with the displaced noise field.
      float blendMask = smoothstep(-0.22, 0.22, p - 0.5 + (n1 * 0.32 + n2 * 0.22 + ripple * 0.14) * env);
      vec3 col = mix(colFrom, colTo, blendMask);

      // Luminous liquid caustic highlight tracing high-curvature wave crests.
      float ridge = smoothstep(0.18, 0.72, abs(n1 - n2) * 1.55 + abs(ripple) * 0.55);
      col += vec3(0.74, 0.89, 1.0) * ridge * env * uCaustic;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Initial caption visibility set outside the scrubbed timeline so scroll 0 renders immediately.
gsap.set(chapters[0], { autoAlpha: 1, y: 0 });
gsap.set(chapters[1], { autoAlpha: 0, y: 16 });
gsap.set(chapters[2], { autoAlpha: 0, y: 16 });

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
      pills[0].dataset.active = self.progress < 0.5 ? 'true' : 'false';
      pills[1].dataset.active = self.progress >= 0.5 ? 'true' : 'false';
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
      renderer.render(scene, camera);
    },
  },
  0
);

timeline
  .to(chapters[0], { autoAlpha: 0, y: -14, duration: 0.14, ease: 'power2.in' }, 0.2)
  .to(chapters[1], { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.28)
  .to(chapters[1], { autoAlpha: 0, y: -14, duration: 0.14, ease: 'power2.in' }, 0.68)
  .to(chapters[2], { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.76);

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
