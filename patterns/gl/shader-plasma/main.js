/**
 * Classic plasma. The field is a sum of sines: travelling plane waves plus the distance to
 * three moving centres, which is the recipe every 1990s demo used. The field folds itself
 * through a warp pass, then a hand-set ramp maps it from deep violet through magenta and
 * orange to near white. Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.85; // overall speed multiplier
const SCALE = 5.2; // spatial size of the field; higher gives more, smaller blobs
const WARP = 0.55; // how much the field folds through itself
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const bpm = document.querySelector('[data-bpm]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.8));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: SPEED },
    uScale: { value: SCALE },
    uWarp: { value: WARP },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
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
    uniform float uScale;
    uniform float uWarp;
    uniform float uAspect;
    varying vec2 vUv;

    // Plane waves along x, y and the diagonal, then ripples around three wandering centres.
    float field(vec2 p, float t) {
      float v = sin(p.x * 1.6 + t);
      v += sin((p.y + t * 0.8) * 1.9);
      v += sin((p.x + p.y) * 1.4 + t * 1.3);
      vec2 first = p + vec2(sin(t * 0.7), cos(t * 0.9)) * 0.8;
      vec2 second = p + vec2(cos(t * 0.4) * 0.9, sin(t * 1.1) * 0.7);
      vec2 third = p + vec2(cos(t * 1.3 + 2.0) * 0.5, sin(t * 0.5 + 1.0) * 0.6);
      v += sin(length(first) * 2.4);
      v += sin(length(second) * 3.1 + t);
      v += sin(length(third) * 3.8 - t * 1.2);
      return v / 7.0;
    }

    // Deep violet, magenta, hot red, orange, near white.
    vec3 ramp(float t) {
      t = clamp(t, 0.0, 1.0) * 4.0;
      vec3 colour = mix(vec3(0.1, 0.0, 0.26), vec3(0.5, 0.02, 0.56), clamp(t, 0.0, 1.0));
      colour = mix(colour, vec3(0.98, 0.12, 0.42), clamp(t - 1.0, 0.0, 1.0));
      colour = mix(colour, vec3(1.0, 0.58, 0.08), clamp(t - 2.0, 0.0, 1.0));
      return mix(colour, vec3(1.0, 0.95, 0.68), clamp(t - 3.0, 0.0, 1.0));
    }

    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
      float t = uTime * uSpeed;
      // Warp the domain with the field itself so the blobs stretch and fold.
      vec2 warp = vec2(field(p * 0.5 + 3.1, t * 0.7), field(p * 0.5 + 7.7, t * 0.7));
      gl_FragColor = vec4(ramp(field(p + warp * uWarp, t) * 0.5 + 0.5), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  material.uniforms.uTime.value = seconds;
  // The readout wobbles with the room, like a tempo track that drifts.
  bpm.textContent = String(Math.round(138 + 3 * Math.sin(seconds * 0.6)));
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  material.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
