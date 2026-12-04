/**
 * Crumpled paper flatten. The print lives on a subdivided plane. A procedural fold field
 * scrunches it toward its centre, jitters the mesh into a wad and lights the creases through
 * a pseudo-normal computed from the same field, so shading and geometry always agree. Scroll
 * scrubs uCrumple from 1 (a tight ball of paper) to 0 (the flat photograph, creases relaxed).
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = [110, 68]; // plane subdivisions
const BALL_SCALE = 0.34; // how small the sheet wads at full crumple
const CORNER_PULL = 0.62; // how hard corners are pulled in (rounds the wad)
const JITTER = 0.07; // amplitude of the fold displacement on the silhouette
const LIGHT = [-0.42, 0.58, 0.7]; // key light direction
const SCRUB = 0.7; // seconds the sheet trails the scroll
// ---------------------------------------------------------------------------------------------

const NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.17 + vec2(19.19);
    a *= 0.5;
  }
  return v;
}
float foldField(vec2 p) {
  float f = sin(dot(p, vec2(2.31, 1.17)) + 1.2) * 0.55;
  f += sin(dot(p, vec2(-1.53, 2.87)) + 4.1) * 0.45;
  f += sin(dot(p, vec2(3.71, -2.04)) + 2.6) * 0.32;
  f += (fbm2(p * 1.9) - 0.5) * 1.15;
  return f;
}
`;

const vertexShader = /* glsl */ `
uniform float uCrumple;
varying vec2 vUv;
${NOISE}
void main() {
  float k = uCrumple;
  vec2 p = (uv - 0.5) * 2.0;
  float rr = clamp(length(p) / 1.42, 0.0, 1.0);
  float scale = mix(1.0, ${BALL_SCALE}, k);
  float pull = 1.0 - k * ${CORNER_PULL} * pow(rr, 1.5);
  vec2 pos = position.xy * scale * pull;
  pos += k * ${JITTER} * vec2(
    foldField(p * 2.3 + vec2(9.2, 1.4)),
    foldField(p * 2.3 + vec2(4.8, 8.6))
  );
  gl_Position = vec4(pos, 0.0, 1.0);
  vUv = uv;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uTex;
uniform float uCrumple;
varying vec2 vUv;
${NOISE}
void main() {
  float k = uCrumple;
  vec2 p = (vUv - 0.5) * 2.0;
  vec3 photo = texture2D(uTex, vUv).rgb;
  vec2 field = p * 1.6 + vec2(2.7, 5.1);
  float f0 = foldField(field);
  float e = 0.03;
  float fx = foldField(field + vec2(e, 0.0)) - foldField(field - vec2(e, 0.0));
  float fy = foldField(field + vec2(0.0, e)) - foldField(field - vec2(0.0, e));
  vec3 n = normalize(vec3(-fx * 4.5 * k, -fy * 4.5 * k, 1.0));
  vec3 l = normalize(vec3(${LIGHT[0]}, ${LIGHT[1]}, ${LIGHT[2]}));
  float diff = clamp(dot(n, l), 0.0, 1.0);
  float sheen = pow(diff, 16.0);
  float crease = smoothstep(0.35, 1.15, abs(f0));
  vec3 col = photo * (0.62 + 0.54 * diff);
  col *= 1.0 - 0.34 * k * crease;
  col += vec3(1.0, 0.97, 0.9) * sheen * k * 0.38;
  col *= 1.0 - 0.16 * k;
  gl_FragColor = vec4(col, 1.0);
}
`;

const mount = document.querySelector('[data-mount]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(mount.clientWidth, mount.clientHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: null },
  uCrumple: { value: 1 },
};

const loader = new THREE.TextureLoader();
const texture = loader.load('/assets/abstract-01.jpg', () => {
  texture.colorSpace = THREE.SRGBColorSpace;
  renderer.render(scene, camera);
  refreshReadout();
});

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2, SEGMENTS[0], SEGMENTS[1]),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

function refreshReadout() {
  readout.textContent = `${String(Math.round(uniforms.uCrumple.value * 100)).padStart(2, '0')}%`;
}

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderer.render(scene, camera);
      refreshReadout();
    },
  },
});
tl.to(uniforms.uCrumple, { value: 0, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  renderer.setSize(mount.clientWidth, mount.clientHeight, false);
  renderer.render(scene, camera);
});
