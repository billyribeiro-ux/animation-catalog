/**
 * Domain warping. A field of fractal noise is sampled twice: first through an offset
 * built from the field itself (q), then again through an offset built from q (r). Feeding
 * the noise back into its own domain is what turns flat clouds into marbled, eddying
 * pigment. The whole image is one fullscreen fragment shader; the clock only slides the
 * sample domain, so the motion loops seamlessly and never repeats a frame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.34; // how fast the field drifts
const WARP = 3.6;   // how hard each fold bends the domain; higher gives sharper marbling
const ZOOM = 2.3;   // how many fold structures fit on screen
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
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
  uniform float uSpeed;
  uniform float uWarp;
  uniform float uZoom;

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
    for (int i = 0; i < 5; i++) {
      v += amp * noise(p);
      p = m * p;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float t = uTime * uSpeed;
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uZoom;

    // First fold: the field offsets its own domain.
    vec2 q = vec2(fbm(p + t * 0.22), fbm(p + vec2(5.2, 1.3) - t * 0.18));
    // Second fold: through an offset built from the first.
    vec2 r = vec2(
      fbm(p + uWarp * q + vec2(1.7, 9.2) + t * 0.26),
      fbm(p + uWarp * q + vec2(8.3, 2.8) - t * 0.22)
    );
    float f = fbm(p + uWarp * r);

    vec3 paper = vec3(0.962, 0.941, 0.902);
    vec3 sage  = vec3(0.586, 0.743, 0.678);
    vec3 coral = vec3(0.884, 0.478, 0.376);
    vec3 plum  = vec3(0.274, 0.208, 0.322);

    vec3 col = paper;
    col = mix(col, sage, smoothstep(0.32, 0.78, f) * 0.85);
    col = mix(col, coral, smoothstep(0.42, 0.86, clamp(q.y * 1.35 + 0.08, 0.0, 1.0)) * 0.7);
    col = mix(col, plum, smoothstep(0.48, 0.94, clamp(r.x * r.x * 1.9, 0.0, 1.0)) * 0.5);
    col = mix(col, paper, smoothstep(0.55, 0.95, clamp(f * q.x * 1.6, 0.0, 1.0)) * 0.35);

    float grain = hash(gl_FragCoord.xy * 0.61 + 7.0);
    col += (grain - 0.5) * 0.016;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: FRAG,
  uniforms: {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uSpeed: { value: SPEED },
    uWarp: { value: WARP },
    uZoom: { value: ZOOM },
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
