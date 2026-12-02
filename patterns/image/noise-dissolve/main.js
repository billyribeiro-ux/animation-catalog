/**
 * Noise dissolve. A WebGL plane holds two textures. Scroll raises a threshold through a field
 * of noise: wherever the noise is below the threshold the next plate shows, so the change
 * arrives in islands rather than along a line. The frontier splits the colour channels for a
 * moment, and both plates are perfectly still at rest.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGES = ['/assets/abstract-01.jpg', '/assets/abstract-08.jpg', '/assets/abstract-05.jpg', '/assets/abstract-06.jpg'];
const SCRUB = 1.2; // seconds the dissolve lags behind the scroll
const HOLD = 0.3; // share of each segment spent resting before and after its dissolve
const SOFT = 0.07; // half-width of the dissolve's soft edge, in noise units
const DISPERSION = 0.012; // channel split along the frontier at its widest, as a fraction of height
const NOISE_SCALE = [1.7, 3.9]; // tiles of coarse and fine noise across the stage
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const chapters = gsap.utils.toArray('.chapter');
const plates = gsap.utils.toArray('.plate');
const bars = gsap.utils.toArray('.bars i');
const current = document.querySelector('[data-current]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) => new Promise((resolve, reject) =>
  new THREE.TextureLoader().load(url, (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    resolve(texture);
  }, undefined, reject),
);
const noise = await load('/assets/noise.png');
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
const textures = await Promise.all(IMAGES.map(load));

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uNoise: { value: noise },
  uMix: { value: 0 },
  uSoft: { value: SOFT },
  uDispersion: { value: DISPERSION },
  uScale: { value: new THREE.Vector2(...NOISE_SCALE) },
  uPlaneAspect: { value: stage.clientWidth / stage.clientHeight },
  uImageAspect: { value: textures[0].image.width / textures[0].image.height },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform sampler2D uNoise;
    uniform float uMix;
    uniform float uSoft;
    uniform float uDispersion;
    uniform vec2 uScale;
    uniform float uPlaneAspect;
    uniform float uImageAspect;
    varying vec2 vUv;

    // Scale UVs so the image covers the plane.
    vec2 cover(vec2 uv) {
      float ratio = uPlaneAspect / uImageAspect;
      return ratio > 1.0
        ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5)
        : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
    }

    // Two octaves of the noise texture, sampled in scene-height units so blobs stay round.
    float field(vec2 p) {
      return texture2D(uNoise, p * uScale.x + 0.17).r * 0.68 + texture2D(uNoise, p * uScale.y + 0.53).r * 0.32;
    }

    vec3 split(sampler2D image, vec2 uv, vec2 offset) {
      return vec3(texture2D(image, uv + offset).r, texture2D(image, uv).g, texture2D(image, uv - offset).b);
    }

    void main() {
      vec2 uv = cover(vUv);
      float n = field(vec2(vUv.x * uPlaneAspect, vUv.y));
      float toMask = 1.0 - smoothstep(uMix - uSoft, uMix + uSoft, n);
      // The frontier is where the noise value sits at the threshold.
      float frontier = 1.0 - smoothstep(0.0, uSoft * 2.6, abs(n - uMix));
      vec2 offset = vec2(1.0, 0.4) * frontier * uDispersion * vec2(1.0 / uPlaneAspect, 1.0);
      gl_FragColor = vec4(mix(split(uFrom, uv, offset), split(uTo, uv, offset), toMask), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Scroll scrubs a single position across all plates.
const dissolve = { position: 0 };
gsap.to(dissolve, {
  position: IMAGES.length - 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

// Where a segment rests and where it dissolves: a hold on each side, the change in between.
const mixAt = (position) => {
  const index = Math.min(IMAGES.length - 2, Math.floor(position));
  const mix = THREE.MathUtils.clamp((position - index - HOLD / 2) / (1 - HOLD), 0, 1);
  return { index, mix };
};

renderer.setAnimationLoop(() => {
  const { index, mix } = mixAt(dissolve.position);
  if (uniforms.uFrom.value !== textures[index]) {
    uniforms.uFrom.value = textures[index];
    uniforms.uTo.value = textures[index + 1];
  }
  // Widen the range so the first islands open exactly at 0 and the last corners close at 1.
  uniforms.uMix.value = mix * (1 + SOFT * 2) - SOFT;

  // The outgoing text leaves first; the next arrives as the dissolve gets going.
  const alpha = (at) => (at === index ? 1 - Math.min(1, mix / 0.25) : at === index + 1 ? Math.min(1, mix / 0.3) : 0);
  chapters.forEach((chapter, at) => gsap.set(chapter, { autoAlpha: alpha(at), y: at === index ? 0 : (1 - alpha(at)) * 16 }));
  plates.forEach((plate, at) => gsap.set(plate, { autoAlpha: alpha(at) }));
  bars.forEach((bar, at) => bar.style.setProperty('--fill', THREE.MathUtils.clamp(dissolve.position - at + 1, 0, 1)));
  current.textContent = String(index + (mix >= 0.5 ? 1 : 0) + 1).padStart(2, '0');

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uPlaneAspect.value = stage.clientWidth / stage.clientHeight;
  renderer.setSize(stage.clientWidth, stage.clientHeight);
});
