/**
 * Liquid image transition. A full-viewport WebGL plane holds two textures. Scroll scrubs a
 * "pour" from one to the other: a noise field bends the seam, displaces both images and
 * splits their colour channels while the surface is in motion. Rest states are still.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGES = ['/assets/abstract-01.jpg', '/assets/abstract-03.jpg', '/assets/abstract-05.jpg', '/assets/abstract-06.jpg'];
const SCRUB = 1.4; // seconds the pour lags behind the scroll
const HOLD = 0.5; // share of each segment spent resting before the next pour starts
const DISTORTION = 1; // strength of the bend at the height of the transition
const SEGMENTS = 110; // plane subdivisions; more gives a smoother bend
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const titles = [...document.querySelectorAll('.title')];
const bars = [...document.querySelectorAll('.rail i')];
const current = document.querySelector('[data-current]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) =>
  new Promise((resolve, reject) =>
    new THREE.TextureLoader().load(url, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      resolve(texture);
    }, undefined, reject),
  );

const noise = await load('/assets/noise.png');
const textures = await Promise.all(IMAGES.map(load));

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uNoise: { value: noise },
  uMix: { value: 0 },
  uDrift: { value: 0 },
  uDistortion: { value: DISTORTION },
  uPlaneAspect: { value: window.innerWidth / window.innerHeight },
  uImageAspect: { value: textures[0].image.width / textures[0].image.height },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform float uMix;
    uniform float uDrift;
    uniform float uDistortion;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      // The bend peaks in the middle of a pour and is zero at rest.
      float surge = sin(uMix * 3.14159265);
      float field = texture2D(uNoise, uv * 1.7 + vec2(uDrift * 0.12, uDrift * 0.2)).r - 0.5;
      vec3 bent = position + normal * field * surge * uDistortion * 0.42;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(bent, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform sampler2D uNoise;
    uniform float uMix;
    uniform float uDrift;
    uniform float uDistortion;
    uniform float uPlaneAspect;
    uniform float uImageAspect;
    varying vec2 vUv;

    // Scale UVs so the image covers the plane without cropping to the wrong axis.
    vec2 cover(vec2 uv) {
      float ratio = uPlaneAspect / uImageAspect;
      return ratio > 1.0
        ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5)
        : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
    }

    vec3 splitRgb(sampler2D image, vec2 uv, float amount) {
      return vec3(
        texture2D(image, uv + vec2(amount, 0.0)).r,
        texture2D(image, uv).g,
        texture2D(image, uv - vec2(amount, 0.0)).b
      );
    }

    void main() {
      float surge = sin(uMix * 3.14159265);
      float field = texture2D(uNoise, vUv * 1.7 + vec2(uDrift * 0.12, uDrift * 0.2)).r - 0.5;
      vec2 bend = vec2(field * 0.22, field * 0.1) * surge * uDistortion;
      vec2 uvFrom = cover(vUv + bend);
      vec2 uvTo = cover(vUv - bend);

      // The seam follows the noise field instead of a straight line.
      float seam = clamp(uMix * 1.5 - 0.25 + field * 0.9 * surge, 0.0, 1.0);
      seam = seam * seam * (3.0 - 2.0 * seam);

      float shift = field * surge * uDistortion * 0.028;
      gl_FragColor = vec4(mix(splitRgb(uFrom, uvFrom, shift), splitRgb(uTo, uvTo, shift), seam), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2, SEGMENTS, SEGMENTS), material));

// Titles and progress bars crossfade in step with the pours.
const pour = { position: 0 };
gsap.to(pour, {
  position: IMAGES.length - 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      bars.forEach((bar, index) => bar.style.setProperty('--fill', Math.min(1, Math.max(0, self.progress * (IMAGES.length - 1) - index + 1))));
    },
  },
});

// Map the scrubbed position to a pair of textures and a mix that rests between pours.
const mixAt = (position) => {
  const index = Math.min(IMAGES.length - 2, Math.floor(position));
  const local = position - index;
  const moving = index === 0 ? local : local - HOLD;
  const span = index === 0 ? 1 : 1 - HOLD;
  return { index, mix: THREE.MathUtils.clamp(moving / span, 0, 1) };
};

renderer.setAnimationLoop((time) => {
  const { index, mix } = mixAt(pour.position);
  if (uniforms.uFrom.value !== textures[index]) {
    uniforms.uFrom.value = textures[index];
    uniforms.uTo.value = textures[index + 1];
    const image = textures[index].image;
    uniforms.uImageAspect.value = image.width / image.height;
  }
  uniforms.uMix.value = mix;
  uniforms.uDrift.value = time * 0.00012;

  titles.forEach((title, at) => gsap.set(title, { autoAlpha: at === index ? 1 + -mix : at === index + 1 ? mix : 0 }));
  current.textContent = String(index + (mix >= 0.5 ? 1 : 0) + 1).padStart(2, '0');
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uPlaneAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
