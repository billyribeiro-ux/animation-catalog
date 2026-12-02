/**
 * Procedural fire.
 *
 * A rising fBm field is sheared more the higher it climbs, so the flames tear into tongues as
 * they go. Height above the hearth is subtracted to give the flame body, and a blackbody ramp
 * takes it from deep red through orange and yellow to white-hot. Embers are hashed cells, each
 * on its own clock, rising through its cell and fading. Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1; // overall speed multiplier
const REACH = 0.36; // share of the viewport height the flames climb to
const SCALE = 3; // spatial size of the field; higher gives finer flames
const EMBERS = 16; // spark cells per viewport height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const hearth = document.querySelector('[data-hearth]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.85));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uSpeed: { value: SPEED },
  uReach: { value: REACH },
  uScale: { value: SCALE },
  uEmbers: { value: EMBERS },
  uAspect: { value: window.innerWidth / window.innerHeight },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uReach;
    uniform float uScale;
    uniform float uEmbers;
    uniform float uAspect;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    // Fractional Brownian motion: octaves of noise, each smaller, turned and half as loud.
    float fbm(vec2 p) {
      float sum = 0.0;
      float amplitude = 0.53;
      for (int i = 0; i < 4; i++) {
        sum += amplitude * noise(p);
        p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 17.0;
        amplitude *= 0.5;
      }
      return sum;
    }

    // Black, deep red, orange, yellow and white-hot.
    vec3 flame(float f) {
      vec3 c = vec3(0.62, 0.04, 0.01) * smoothstep(0.0, 0.3, f);
      c = mix(c, vec3(1.0, 0.36, 0.03), smoothstep(0.22, 0.52, f));
      c = mix(c, vec3(1.0, 0.74, 0.22), smoothstep(0.5, 0.8, f));
      return mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.8, 1.0, f));
    }

    void main() {
      vec2 uv = vec2(vUv.x * uAspect, vUv.y);
      float t = uTime * uSpeed;
      float h = uv.y / uReach; // 0 at the hearth, 1 where the flames give out

      // The field rises, and is sheared more the higher it goes, so tongues tear apart as they climb.
      vec2 p = vec2(uv.x, h * 0.8) * uScale + vec2(0.0, -t * 1.5);
      float a = fbm(p * 1.1 + vec2(0.0, t * 0.3));
      float b = fbm(p * 1.1 + vec2(4.7, 2.3) - vec2(t * 0.22, 0.0));
      vec2 w = p + (0.3 + 0.9 * h) * vec2(a - 0.5, b - 0.5) * 2.4;
      float n = fbm(w * 1.3);
      float f = 1.12 - h * 1.2 + (n - 0.5) * 1.5 + (1.0 - smoothstep(0.0, 0.1, h)) * 0.3;

      // Charcoal above, a red haze near the bed, then the flame itself.
      vec3 colour = vec3(0.03, 0.024, 0.021) + vec3(0.5, 0.08, 0.01) * exp(-h * 3.2) * 0.5;
      colour += flame(f) * 1.7;

      // Embers: one spark per cell, each on its own clock, rising through its cell and fading.
      vec2 g = uv * uEmbers;
      float rnd = hash(floor(g));
      float life = fract(t * (0.45 + 0.35 * rnd) + rnd * 9.0);
      vec2 at = vec2(0.15 + 0.7 * fract(rnd * 31.7) + 0.2 * sin(life * 6.2831853 + rnd * 20.0), life);
      float d = length(fract(g) - at);
      float spark = (1.0 - smoothstep(0.0, 0.07, d)) * smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.6, 1.0, life));
      spark *= step(0.74, fract(rnd * 7.31)) * (1.0 - smoothstep(0.2, 1.0, h)) * step(0.02, h);
      colour += mix(vec3(1.0, 0.4, 0.05), vec3(1.0, 0.85, 0.4), rnd) * spark * 1.6;

      colour = 1.0 - exp(-colour * 1.15); // a soft shoulder, so the core rolls off to white
      gl_FragColor = vec4(colour, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  uniforms.uTime.value = seconds;
  // The hearth breathes with the flames.
  hearth.textContent = String(Math.round(412 + 9 * Math.sin(seconds * 2.3) + 4 * Math.sin(seconds * 5.1)));
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
