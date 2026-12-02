/**
 * CRT scanlines and curvature. A fullscreen shader quad paints the content (a synthwave
 * sun over a scrolling neon floor grid) and one post pass then applies everything that makes
 * a glass tube read as a tube: pincushion curvature, chromatic aberration toward the corners,
 * scanlines, an RGB aperture grille, a rolling refresh band, flicker, grain and a dark bezel.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const CURVE = 0.16; // tube curvature strength
const LINES = 210; // scanline count across the screen height
const NOISE = 0.05; // static grain amplitude
const GRID_SPEED = 2.6; // how fast the neon floor scrolls toward the viewer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// The broadcast: a fullscreen quad whose shader draws the scene, driven purely by the clock.
const screen = {
  uniforms: {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uGridSpeed: { value: GRID_SPEED },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;
    uniform float uGridSpeed;

    float hash(vec2 v) {
      return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
      vec3 col = mix(vec3(0.07, 0.02, 0.18), vec3(0.30, 0.06, 0.40), smoothstep(-0.5, 0.10, p.y));
      float seed = hash(floor(p * vec2(46.0, 26.0)));
      float star = step(0.996, seed) * smoothstep(0.05, 0.4, p.y);
      col += vec3(0.85, 0.9, 1.0) * star * (0.25 + 0.5 * seed);

      vec2 sp = p - vec2(0.0, 0.10);
      float disc = smoothstep(0.30, 0.294, length(sp));
      float gaps = mix(1.0, step(0.40, fract(sp.y * 15.0 - uTime * 0.05)), smoothstep(0.06, -0.20, sp.y));
      vec3 sunCol = mix(vec3(1.0, 0.87, 0.36), vec3(1.0, 0.16, 0.46), smoothstep(0.28, -0.18, sp.y));
      col = mix(col, sunCol, disc * gaps);
      col += vec3(1.0, 0.28, 0.55) * exp(-abs(p.y) * 24.0) * step(0.0, p.y) * 0.5;

      if (p.y < 0.0) {
        float h = max(-p.y, 0.003);
        float depth = 0.14 / h;
        vec2 g = vec2(p.x * depth * 10.0, depth * 2.0 - uTime * uGridSpeed);
        vec2 f = abs(fract(g) - 0.5);
        float lx = 1.0 - smoothstep(0.05, 0.16, f.x);
        float lz = 1.0 - smoothstep(0.10, 0.30, f.y);
        float fade = smoothstep(0.0, 0.12, h);
        float near = 1.0 - smoothstep(0.0, 0.5, h);
        vec3 floorCol = vec3(0.03, 0.01, 0.09);
        floorCol += vec3(0.20, 0.85, 1.0) * lx * fade * (0.3 + 0.7 * near);
        floorCol += vec3(1.0, 0.20, 0.55) * lz * fade * (0.3 + 0.7 * near);
        floorCol += vec3(1.0, 0.18, 0.5) * exp(-h * 34.0) * 0.55;
        col = floorCol;
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// The tube: one pass with every CRT artefact.
const tube = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uCurve: { value: CURVE },
    uLines: { value: LINES },
    uNoise: { value: NOISE },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uCurve;
    uniform float uLines;
    uniform float uNoise;

    float hash(vec2 v) {
      return fract(sin(dot(v, vec2(41.31, 289.17))) * 45758.5453);
    }

    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      p *= 1.0 + uCurve * dot(p, p);
      float edge = max(abs(p.x), abs(p.y));
      vec3 col = vec3(0.0);
      if (edge < 1.0) {
        vec2 uv = p * 0.5 + 0.5;
        float ca = 0.0016 + 0.005 * dot(p, p);
        col.r = texture2D(tDiffuse, uv + vec2(ca, 0.0)).r;
        col.g = texture2D(tDiffuse, uv).g;
        col.b = texture2D(tDiffuse, uv - vec2(ca, 0.0)).b;
        float scan = 0.84 + 0.16 * sin(uv.y * uLines * 3.14159);
        col *= scan;
        float m = mod(gl_FragCoord.x, 3.0);
        vec3 grille = vec3(step(m, 1.0), step(1.0, m) * step(m, 2.0), step(2.0, m));
        col *= vec3(0.88) + grille * 0.24;
        float roll = fract(uv.y * 0.5 + uTime * 0.06);
        col += vec3(0.05, 0.065, 0.09) * smoothstep(0.18, 0.0, abs(roll - 0.5));
        col *= 0.965 + 0.035 * sin(uTime * 63.0);
        col += vec3((hash(vUv * vec2(919.0, 541.0) + fract(uTime * 1.7) * 37.0) - 0.5) * uNoise);
        col *= 1.0 - 0.5 * smoothstep(0.32, 1.0, dot(p, p));
        col *= smoothstep(1.0, 0.985, edge);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial(screen)));

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const tubePass = new ShaderPass(tube);
composer.addPass(tubePass);
composer.addPass(new OutputPass());

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  screen.uniforms.uTime.value = t;
  tubePass.uniforms.uTime.value = t;
  composer.render();
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  screen.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
