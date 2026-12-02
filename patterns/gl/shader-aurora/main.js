/**
 * Aurora background. Three curtains hang from noise-bent lower edges. Under each edge the
 * brightness falls off upward while a fast, drifting noise along x breaks it into vertical
 * rays; colour runs from green at the edge to violet higher up. Stars twinkle above and a
 * ridge line closes the horizon. Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1; // overall speed multiplier
const INTENSITY = 1.15; // brightness of the curtains
const RAY_SHARPNESS = 5; // exponent that thins the curtains into rays
const RAY_DRIFT = 0.3; // how fast the rays travel sideways
const STAR_CELL = 7; // pixels per star candidate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const wind = document.querySelector('[data-wind]');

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
  uIntensity: { value: INTENSITY },
  uRaySharpness: { value: RAY_SHARPNESS },
  uRayDrift: { value: RAY_DRIFT },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uStarCell: { value: STAR_CELL * renderer.getPixelRatio() },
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
    uniform float uTime;
    uniform float uSpeed;
    uniform float uIntensity;
    uniform float uRaySharpness;
    uniform float uRayDrift;
    uniform float uAspect;
    uniform float uStarCell;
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
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
    }

    float fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.55;
      for (int i = 0; i < 4; i++) {
        sum += amp * noise(p);
        p = p * 2.07 + vec2(13.7, 9.1);
        amp *= 0.5;
      }
      return sum;
    }

    // One curtain: brightness, and height above its lower edge (for the colour run).
    vec2 curtain(vec2 p, float t, float scale, float drift, float base, float seed) {
      float edge = base + 0.2 * fbm(vec2(p.x * scale + seed, t * drift + seed * 3.1)) - 0.1;
      float rise = p.y - edge;
      float rays = fbm(vec2(p.x * 6.0 * scale + seed * 7.0 - t * uRayDrift, t * 0.15 + seed));
      rays = pow(rays * 1.4, uRaySharpness);
      float body = smoothstep(-0.005, 0.025, rise) * exp(-max(rise, 0.0) * 3.2);
      float fringe = smoothstep(-0.005, 0.01, rise) * exp(-max(rise, 0.0) * 34.0) * 0.9;
      return vec2((body * 0.8 + fringe) * rays, rise);
    }

    void main() {
      vec2 p = vec2(vUv.x * uAspect, vUv.y);
      float t = uTime * uSpeed;
      vec3 colour = mix(vec3(0.07, 0.11, 0.2), vec3(0.012, 0.02, 0.06), smoothstep(0.0, 0.8, p.y));

      // One star candidate per cell, twinkling, thinning toward the horizon.
      vec2 cell = floor(gl_FragCoord.xy / uStarCell);
      vec2 local = fract(gl_FragCoord.xy / uStarCell) - 0.5;
      float seed = hash(cell);
      float twinkle = 0.5 + 0.5 * sin(uTime * (1.2 + seed * 2.5) + seed * 40.0);
      colour += vec3(0.9, 0.94, 1.0) * step(0.962, seed) * smoothstep(0.5, 0.05, length(local)) * twinkle * smoothstep(0.12, 0.5, p.y) * 0.9;

      vec3 green = vec3(0.3, 1.0, 0.62);
      vec3 violet = vec3(0.66, 0.36, 1.0);
      vec2 back = curtain(p, t, 0.75, 0.05, 0.72, 1.0);
      vec2 middle = curtain(p, t, 1.15, 0.085, 0.6, 2.0);
      vec2 front = curtain(p, t, 1.7, 0.13, 0.5, 3.0);
      colour += uIntensity * (back.x * mix(green, violet, smoothstep(0.0, 0.26, back.y)) * 0.55
        + middle.x * mix(green, violet, smoothstep(0.0, 0.2, middle.y)) * 0.9
        + front.x * mix(vec3(0.25, 0.95, 0.9), violet, smoothstep(0.0, 0.12, front.y)) * 0.7);

      // A ridge line closes the horizon; the lights stay behind it.
      float ridge = 0.09 + 0.13 * fbm(vec2(p.x * 1.5, 4.0)) + 0.035 * fbm(vec2(p.x * 7.0, 9.0));
      float land = smoothstep(0.004, -0.004, p.y - ridge);
      colour = mix(colour, vec3(0.018, 0.028, 0.05) + vec3(0.05, 0.09, 0.14) * smoothstep(0.05, 0.0, ridge - p.y), land);

      gl_FragColor = vec4(1.0 - exp(-colour * 1.3), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  uniforms.uTime.value = seconds;
  wind.textContent = `${Math.round(486 + 14 * Math.sin(seconds * 0.9))} km/s`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
