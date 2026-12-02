/**
 * A watercolor wash shader. Five pigment blooms are modeled as radius fields pushed through
 * fbm noise, so each edge wobbles like a wet boundary. Coverage fades in as each wash
 * spreads, pigment darkens in a band at the drying edge, granulates with high-frequency
 * noise, and deepens multiplicatively where washes overlap. Paper is procedural: stretched
 * fiber noise plus fine grain. Every wash grows on its own staggered clock, so the painting
 * assembles itself over the first few seconds and then breathes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 2.8;  // seconds one wash takes to spread
const ZOOM = 2.4;  // how much of the field fits on screen
const BLOOMS = [
  // x, y in field units; delay in seconds; variant seeds the per-bloom randomness
  { x: 1.05, y: 0.4, delay: 0.0, variant: 0.13, color: [0.753, 0.353, 0.345] }, // madder
  { x: 1.6, y: -0.16, delay: 0.5, variant: 0.39, color: [0.302, 0.365, 0.514] }, // indigo
  { x: 0.5, y: -0.52, delay: 1.0, variant: 0.57, color: [0.816, 0.596, 0.29] },  // ochre
  { x: -0.1, y: 0.3, delay: 1.5, variant: 0.71, color: [0.522, 0.615, 0.502] },  // sage
  { x: 1.1, y: 0.02, delay: 2.0, variant: 0.88, color: [0.416, 0.278, 0.38] },   // plum
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.Camera();
const scene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quad.frustumCulled = false;
scene.add(quad);

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uAspect;
  uniform vec4 uBlooms[5];
  uniform vec3 uPigments[5];

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = m * p;
      amp *= 0.5;
    }
    return v;
  }

  float easeOut(float x) {
    x = clamp(x, 0.0, 1.0);
    return 1.0 - pow(1.0 - x, 3.0);
  }

  void main() {
    float t = uTime;
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.4;

    // Soaked paper: stretched fibers plus fine tooth.
    float fiber = noise(vec2(p.x * 140.0, p.y * 900.0)) * 0.6 + noise(p * 220.0) * 0.4;
    vec3 col = vec3(0.952, 0.934, 0.897) * (0.962 + fiber * 0.06);

    // One shared wetness field drives every bloom's edge.
    vec2 warp = vec2(fbm(p * 2.1 + t * 0.05), fbm(p * 2.1 + vec2(4.7, 9.3) - t * 0.045)) - 0.5;
    float gran = noise(p * 34.0 + 11.0);

    for (int i = 0; i < 5; i++) {
      vec4 b = uBlooms[i];
      float grow = easeOut((t - b.z) / 2.8);
      float radius = mix(0.28, 0.55, fract(b.w * 7.31)) * grow;
      vec2 drift = vec2(sin(t * 0.1 + b.w * 21.0), cos(t * 0.085 + b.w * 17.0)) * 0.025;
      vec2 d = p - b.xy - drift;
      float field = length(d) + dot(warp, vec2(0.55, -0.4)) * (0.3 + 0.45 * fract(b.w * 5.7)) - radius;
      float cov = smoothstep(0.055, -0.06, field) * min(grow * 5.0, 1.0);
      float edge = smoothstep(0.06, 0.004, abs(field + 0.028));
      vec3 pig = uPigments[i];
      col = mix(col, pig, cov * mix(0.34, 0.6, fract(b.w * 3.3)) * (0.72 + 0.5 * gran));
      col *= 1.0 - edge * cov * 0.22;
      col = mix(col, col * pig * 2.3, cov * 0.18);
    }

    vec2 vq = vUv - 0.5;
    col *= 1.0 - dot(vq, vq) * 0.16;
    float grain = hash(vUv * 913.7 + 3.1);
    col += (grain - 0.5) * 0.012;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: FRAG,
  uniforms: {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uBlooms: {
      value: BLOOMS.map((b) => new THREE.Vector4(b.x, b.y, b.delay, b.variant)),
    },
    uPigments: {
      value: BLOOMS.map((b) => new THREE.Vector3(b.color[0], b.color[1], b.color[2])),
    },
  },
});
quad.material = material;

renderer.setAnimationLoop((ms) => {
  material.uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  material.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
