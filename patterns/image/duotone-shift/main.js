/**
 * Duotone shift. A full-viewport WebGL plane maps a landscape's luminance onto two colours.
 * Scroll scrubs through three palettes — dawn, noon, night — resting on each before shadow and
 * highlight lerp to the next pair. The interface is drawn in the same two colours, so the type
 * always belongs to the picture behind it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
// Colours and texture are passed to the canvas exactly as authored, with no colour-space conversion.
THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const PALETTES = [
  { name: 'Dawn', shadow: '#1d1140', light: '#ffd6a5' },
  { name: 'Noon', shadow: '#06303a', light: '#f6efdc' },
  { name: 'Night', shadow: '#050a1f', light: '#9fb8ff' },
];
const SCRUB = 1; // seconds the colours lag behind the scroll
const HOLD = 0.34; // share of each segment spent resting on a palette before the colours move
const CONTRAST = 1.2; // stretches the luminance range before it is mapped onto the two colours
// ---------------------------------------------------------------------------------------------

const titles = [...document.querySelectorAll('.title')];
const current = document.querySelector('[data-current]');
const hexShadow = document.querySelector('[data-hex-shadow]');
const hexLight = document.querySelector('[data-hex-light]');
const dotShadow = document.querySelector('[data-dot-shadow]');
const dotLight = document.querySelector('[data-dot-light]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('.stage').appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const image = await new Promise((resolve, reject) =>
  new THREE.TextureLoader().load('/assets/depth-color.jpg', (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    resolve(texture);
  }, undefined, reject),
);

const palettes = PALETTES.map((palette) => ({ ...palette, shadow: new THREE.Color(palette.shadow), light: new THREE.Color(palette.light) }));
const uniforms = {
  uImage: { value: image },
  uShadow: { value: palettes[0].shadow.clone() },
  uLight: { value: palettes[0].light.clone() },
  uContrast: { value: CONTRAST },
  uPlaneAspect: { value: window.innerWidth / window.innerHeight },
  uImageAspect: { value: image.image.width / image.image.height },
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
    uniform sampler2D uImage;
    uniform vec3 uShadow;
    uniform vec3 uLight;
    uniform float uContrast;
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

    void main() {
      vec3 source = texture2D(uImage, cover(vUv)).rgb;
      float luma = dot(source, vec3(0.2126, 0.7152, 0.0722));
      luma = clamp((luma - 0.5) * uContrast + 0.5, 0.0, 1.0);
      luma = luma * luma * (3.0 - 2.0 * luma);
      gl_FragColor = vec4(mix(uShadow, uLight, luma), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// One tween spans the whole track: 0..(palettes - 1), one unit per palette.
const move = { position: 0 };
gsap.to(move, {
  position: palettes.length - 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

const shadow = new THREE.Color();
const light = new THREE.Color();

renderer.setAnimationLoop(() => {
  // Rest on a palette for HOLD, then blend to the next one.
  const index = Math.min(palettes.length - 2, Math.floor(move.position));
  const local = move.position - index;
  const step = THREE.MathUtils.clamp((local - HOLD / 2) / (1 - HOLD), 0, 1);
  const blend = step * step * (3 - 2 * step);
  shadow.copy(palettes[index].shadow).lerp(palettes[index + 1].shadow, blend);
  light.copy(palettes[index].light).lerp(palettes[index + 1].light, blend);
  uniforms.uShadow.value.copy(shadow);
  uniforms.uLight.value.copy(light);

  // Interface in the same two colours: labels in the shadow on the sky, titles in the light on the ridges.
  const root = document.documentElement.style;
  const shadowHex = shadow.getHexString();
  const lightHex = light.getHexString();
  root.setProperty('--shadow', '#' + shadowHex);
  root.setProperty('--light', '#' + lightHex);
  hexShadow.textContent = shadowHex.toUpperCase();
  hexLight.textContent = lightHex.toUpperCase();
  dotShadow.style.background = '#' + shadowHex;
  dotLight.style.background = '#' + lightHex;
  current.textContent = String(index + (local >= 0.5 ? 1 : 0) + 1).padStart(2, '0');

  titles.forEach((title, at) => {
    const distance = Math.abs(move.position - at);
    title.style.opacity = THREE.MathUtils.clamp(1 - (distance - 0.14) / 0.12, 0, 1).toFixed(3);
    title.style.visibility = distance > 0.3 ? 'hidden' : 'visible';
  });
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uPlaneAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
