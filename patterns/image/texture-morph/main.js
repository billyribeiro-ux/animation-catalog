/**
 * Texture morph. Two textures share one WebGL plane. Scroll scrubs a morph from each plate
 * to the next: a noise field displaces both pictures in opposite directions and tears the
 * seam of a soft blend, while the incoming plate settles from a slight zoom. Rests are still.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGES = [
  { src: '/assets/abstract-06.jpg', name: 'Glitch study' },
  { src: '/assets/abstract-08.jpg', name: 'Mosaic' },
  { src: '/assets/abstract-04.jpg', name: 'Dot matrix' },
];
const SCRUB = 1.2; // seconds the morph lags behind the scroll
const HOLD = 0.3; // share of each segment rested before the next morph begins
const DISPLACEMENT = 0.24; // UV distance each plate is pushed at the height of the morph
const NOISE_SCALE = 1.6; // scale of the noise features that tear the seam
const SOFT = 0.16; // width of the soft blend, as a share of the morph
const ZOOM = 0.08; // zoom the incoming plate settles from
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-stage]');
const titles = [...document.querySelectorAll('.title')];
const bars = [...document.querySelectorAll('.bars i')];
const current = document.querySelector('[data-current]');
const caption = document.querySelector('[data-name]');

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setClearColor(0x000000, 0);
frame.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) =>
  new Promise((resolve) =>
    new THREE.TextureLoader().load(url, (texture) => {
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      resolve(texture);
    }),
  );
const [noise, ...textures] = await Promise.all(['/assets/noise.png', ...IMAGES.map((image) => image.src)].map(load));
// Mirrored repeat keeps the field seamless wherever the displacement carries UVs past its edge.
noise.wrapS = noise.wrapT = THREE.MirroredRepeatWrapping;

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uNoise: { value: noise },
  uMix: { value: 0 },
  uAmount: { value: 0 },
  uDisplacement: { value: DISPLACEMENT },
  uNoiseScale: { value: NOISE_SCALE },
  uSoft: { value: SOFT },
  uZoom: { value: ZOOM },
  uPlaneAspect: { value: 1 },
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
    uniform float uAmount;
    uniform float uDisplacement;
    uniform float uNoiseScale;
    uniform float uSoft;
    uniform float uZoom;
    uniform float uPlaneAspect;
    uniform float uImageAspect;
    varying vec2 vUv;

    // Scale UVs so the picture covers the plane without distortion.
    vec2 cover(vec2 uv, float zoom) {
      float ratio = uPlaneAspect / uImageAspect;
      vec2 c = ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
      return (c - 0.5) / zoom + 0.5;
    }

    // Two offset reads of the noise make a two-axis displacement field.
    vec2 field(vec2 uv) {
      return vec2(texture2D(uNoise, uv * uNoiseScale).r, texture2D(uNoise, uv * uNoiseScale + 0.41).r) - 0.5;
    }

    void main() {
      vec2 n = field(vUv);
      vec2 push = n * uDisplacement * uAmount;
      vec3 from = texture2D(uFrom, cover(vUv + push, 1.0 + uZoom * uMix)).rgb;
      vec3 to = texture2D(uTo, cover(vUv - push, 1.0 + uZoom * (1.0 - uMix))).rgb;
      // The seam follows the noise, so the blend is torn rather than a plain dissolve.
      float seam = smoothstep(0.5 - uSoft, 0.5 + uSoft, uMix + n.x * uAmount);
      gl_FragColor = vec4(mix(from, to, seam), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const morph = { position: 0 };
let shown = -1;
const fade = (value, from, to) => gsap.utils.clamp(0, 1, (value - from) / (to - from));

// Map the scrubbed position to a pair of textures and a mix that rests between morphs.
const draw = () => {
  const index = Math.min(IMAGES.length - 2, Math.floor(morph.position));
  const local = morph.position - index;
  const mix = index === 0 ? local : fade(local, HOLD, 1);
  if (index !== shown) {
    shown = index;
    uniforms.uFrom.value = textures[index];
    uniforms.uTo.value = textures[index + 1];
  }
  uniforms.uMix.value = mix;
  uniforms.uAmount.value = Math.sin(mix * Math.PI);

  // The outgoing title leaves before the next one arrives, so they never overprint.
  titles.forEach((title, at) => {
    const out = at === index ? 1 - fade(mix, 0, 0.45) : 0;
    const inn = at === index + 1 ? fade(mix, 0.55, 1) : 0;
    gsap.set(title, { autoAlpha: Math.max(out, inn), y: (1 - inn) * 28 - (1 - out) * 28 });
  });
  const at = index + (mix >= 0.5 ? 1 : 0);
  current.textContent = String(at + 1).padStart(2, '0');
  caption.textContent = IMAGES[at].name;
  bars.forEach((bar, i) => bar.style.setProperty('--fill', gsap.utils.clamp(0, 1, morph.position - i + 1)));
  renderer.render(scene, camera);
};

gsap.to(morph, {
  position: IMAGES.length - 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

const resize = () => {
  const { width, height } = frame.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
  shown = -1;
  draw();
};
window.addEventListener('resize', resize);
resize();

// Redraw only while the scrubbed position is moving.
let drawn = NaN;
gsap.ticker.add(() => {
  if (morph.position === drawn) return;
  drawn = morph.position;
  draw();
});
