/**
 * Burning Ship fractal glowing in an ember-orange escape-time palette.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CENTER_X = -1.755; // western mini-ship real coordinate
const CENTER_Y = -0.028; // western mini-ship imaginary coordinate
const ZOOM_SPEED = 0.45; // exponential zoom rate per second
const MAX_ITER = 112; // maximum escape-time iterations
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
    uZoom: { value: 12.0 },
    uTime: { value: 0 },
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

    vec3 emberPalette(float t) {
      vec3 c0 = vec3(0.035, 0.012, 0.008);
      vec3 c1 = vec3(0.45, 0.06, 0.01);
      vec3 c2 = vec3(0.95, 0.32, 0.04);
      vec3 c3 = vec3(1.0, 0.78, 0.25);
      vec3 c4 = vec3(1.0, 0.96, 0.82);

      float x = fract(t);
      vec3 col = mix(c0, c1, smoothstep(0.0, 0.28, x));
      col = mix(col, c2, smoothstep(0.25, 0.58, x));
      col = mix(col, c3, smoothstep(0.55, 0.84, x));
      col = mix(col, c4, smoothstep(0.82, 1.0, x));
      return col;
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      // Flip vertical axis so the ship hull and masts sit upright.
      vec2 p = vec2((vUv.x - 0.5) * 2.0 * aspect.x, (0.5 - vUv.y) * 2.0);
      vec2 c = uCenter + p / uZoom;

      vec2 z = vec2(0.0);
      float iter = 0.0;
      const float MAX_IT = ${MAX_ITER}.0;

      for (int i = 0; i < ${MAX_ITER}; i++) {
        z = vec2(abs(z.x), abs(z.y));
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        if (dot(z, z) > 256.0) break;
        iter += 1.0;
      }

      if (iter >= MAX_IT) {
        gl_FragColor = vec4(0.025, 0.01, 0.006, 1.0);
        return;
      }

      float smoothVal = iter - log2(log2(dot(z, z))) + 4.0;
      float t = pow(smoothVal / MAX_IT, 0.65) * 2.2 + uTime * 0.03;
      vec3 col = emberPalette(t);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function updateUniforms(seconds) {
  const cycle = 16.0;
  const phase = (seconds % cycle) / cycle;
  const tri = phase < 0.5 ? phase * 2.0 : (1.0 - phase) * 2.0;
  const expZoom = Math.pow(2.0, 2.6 + tri * 7.5 * ZOOM_SPEED * 1.4);
  material.uniforms.uZoom.value = expZoom;
  material.uniforms.uTime.value = seconds;
  zoomReadout.textContent = `${expZoom.toFixed(1)}×`;
}

updateUniforms(0.6);
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  updateUniforms((now - start) * 0.001 + 0.6);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
