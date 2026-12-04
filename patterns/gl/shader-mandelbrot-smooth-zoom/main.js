/**
 * Smooth-colored Mandelbrot set zooming into Seahorse Valley.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CENTER_X = -0.7436438; // Seahorse Valley real coordinate
const CENTER_Y = 0.1318259; // Seahorse Valley imaginary coordinate
const ZOOM_SPEED = 0.55; // exponential zoom rate per second
const MAX_ITER = 128; // maximum escape-time iterations
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const zoomReadout = document.querySelector('[data-zoom]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uCenter: { value: new THREE.Vector2(CENTER_X, CENTER_Y) },
    uZoom: { value: 1.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uResolution;
    uniform vec2 uCenter;
    uniform float uZoom;
    uniform float uTime;

    vec3 palette(float t) {
      vec3 a = vec3(0.08, 0.14, 0.30);
      vec3 b = vec3(0.42, 0.40, 0.45);
      vec3 c = vec3(1.0, 1.0, 0.85);
      vec3 d = vec3(0.02, 0.18, 0.44);
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      vec2 p = (vUv - 0.5) * 2.0 * aspect;
      vec2 c = uCenter + p / uZoom;

      vec2 z = vec2(0.0);
      float iter = 0.0;
      const float MAX_IT = ${MAX_ITER}.0;

      for (int i = 0; i < ${MAX_ITER}; i++) {
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        if (dot(z, z) > 256.0) break;
        iter += 1.0;
      }

      if (iter >= MAX_IT) {
        gl_FragColor = vec4(0.018, 0.028, 0.07, 1.0);
        return;
      }

      float smoothVal = iter - log2(log2(dot(z, z))) + 4.0;
      float t = smoothVal * 0.026 + uTime * 0.04;
      vec3 col = palette(t);
      // Warm gold accent along high-iteration filaments.
      float glow = smoothstep(18.0, MAX_IT * 0.85, smoothVal);
      col = mix(col, vec3(1.0, 0.86, 0.52), glow * 0.55);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function updateUniforms(seconds) {
  // Smooth ping-pong exponential zoom within float32 precision bounds.
  const cycle = 16.0;
  const phase = (seconds % cycle) / cycle;
  const tri = phase < 0.5 ? phase * 2.0 : (1.0 - phase) * 2.0;
  const expZoom = Math.pow(2.0, 1.5 + tri * 11.5 * ZOOM_SPEED * 1.4);
  material.uniforms.uZoom.value = expZoom;
  material.uniforms.uTime.value = seconds;
  zoomReadout.textContent = `${expZoom.toFixed(1)}×`;
}

updateUniforms(0.8);
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const seconds = (now - start) * 0.001 + 0.8;
  updateUniforms(seconds);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
