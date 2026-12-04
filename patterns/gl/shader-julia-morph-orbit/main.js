/**
 * Julia set continuously morphing its complex c-parameter along a cardioid orbit.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.35; // radians per second along the cardioid
const CARDIOID_SCALE = 1.02; // slight offset from exact boundary for rich dendrites
const MAX_ITER = 112; // maximum escape-time iterations
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cReadout = document.querySelector('[data-c]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uC: { value: new THREE.Vector2(-0.7, 0.27) },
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
    uniform vec2 uC;
    uniform float uTime;

    vec3 palette(float t) {
      vec3 a = vec3(0.14, 0.06, 0.20);
      vec3 b = vec3(0.45, 0.32, 0.45);
      vec3 c = vec3(1.0, 0.85, 0.95);
      vec3 d = vec3(0.75, 0.15, 0.42);
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      vec2 z = (vUv - 0.5) * 2.55 * aspect;

      float iter = 0.0;
      float trap = 1e6;
      const float MAX_IT = ${MAX_ITER}.0;

      for (int i = 0; i < ${MAX_ITER}; i++) {
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + uC;
        float r2 = dot(z, z);
        trap = min(trap, r2);
        if (r2 > 256.0) break;
        iter += 1.0;
      }

      if (iter >= MAX_IT) {
        vec3 core = mix(vec3(0.04, 0.015, 0.07), vec3(0.42, 0.12, 0.46), exp(-trap * 3.0));
        gl_FragColor = vec4(core, 1.0);
        return;
      }

      float smoothVal = iter - log2(log2(dot(z, z))) + 4.0;
      vec3 col = palette(smoothVal * 0.032 + uTime * 0.03);
      col += vec3(1.0, 0.58, 0.82) * exp(-trap * 2.5) * 0.42;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function updateOrbit(seconds) {
  const theta = 1.9 + seconds * ORBIT_SPEED;
  const cx = (0.5 * Math.cos(theta) - 0.25 * Math.cos(2 * theta)) * CARDIOID_SCALE;
  const cy = (0.5 * Math.sin(theta) - 0.25 * Math.sin(2 * theta)) * CARDIOID_SCALE;
  material.uniforms.uC.value.set(cx, cy);
  material.uniforms.uTime.value = seconds;
  const sign = cy >= 0 ? '+' : '−';
  cReadout.textContent = `${cx.toFixed(3)} ${sign} ${Math.abs(cy).toFixed(3)}i`;
}

updateOrbit(0);
renderer.render(scene, camera);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

const start = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  updateOrbit((now - start) * 0.001);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
