/**
 * Vertex twist. The whole deformation lives in the vertex shader: each horizontal slice
 * of the column rotates around the vertical axis by an angle that grows with height, so
 * the base stays planted and the free end winds the farthest, and the surface normal
 * rotates with its section so the shading stays coherent. Scroll progress drives the
 * total angle through a scrubbed timeline; the camera arcs a few degrees with the same
 * progress so the three captured moments read as three views of one sculpture.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the deformation lags behind the scroll
const TWIST_MAX = Math.PI; // radians of twist at the free end when the scroll completes
const CAM_DIST = 14.5;
const CAM_HEIGHT = 1.6;
const CAM_ORBIT = 0.5; // radians the camera arcs across the scroll
const CAM_TARGET = [-1.9, 0.1, 0]; // pushing the target left sets the column right of centre
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutValue = document.querySelector('[data-value]');
const readoutFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);

const uniforms = {
  uProgress: { value: 0 },
  uTwistMax: { value: TWIST_MAX },
  uBase: { value: new THREE.Color('#d9d0bf') },
  uRim: { value: new THREE.Color('#b4502a') },
};

// Height is 8.6, so the mid height the shader divides by is 4.3.
const geometry = new THREE.BoxGeometry(2.3, 8.6, 2.3, 18, 96, 18);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uProgress;
    uniform float uTwistMax;
    varying vec3 vN;
    varying vec3 vV;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      float t = uProgress * uProgress * (3.0 - 2.0 * uProgress);
      float v = clamp(position.y / 4.3 * 0.5 + 0.5, 0.0, 1.0);
      float a = t * uTwistMax * v;
      float c = cos(a);
      float s = sin(a);
      vec3 p = position;
      p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
      vec3 n = normal;
      n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
      vN = normalMatrix * n;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uBase;
    uniform vec3 uRim;
    varying vec3 vN;
    varying vec3 vV;
    varying vec2 vUv;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(vV);
      vec3 L = normalize(vec3(0.5, 0.72, 0.6));
      float diff = max(dot(N, L), 0.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      vec3 col = uBase * (0.44 + 0.6 * diff);
      col += uRim * fres * 0.75;
      vec3 H = normalize(L + V);
      col += vec3(1.0, 0.96, 0.9) * pow(max(dot(N, H), 0.0), 44.0) * 0.3;
      col *= 0.88 + 0.2 * vUv.y;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const column = new THREE.Mesh(geometry, material);
column.frustumCulled = false;
scene.add(column);

const ease = (x) => x * x * (3 - 2 * x);

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const degrees = Math.round((ease(self.progress) * TWIST_MAX * 180) / Math.PI);
      readoutValue.textContent = String(degrees).padStart(3, '0') + '°';
      gsap.set(readoutFill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.fromTo('.shadow', { scaleX: 0.72, opacity: 0.55 }, { scaleX: 1.06, opacity: 0.85 }, 0);

function updateCamera(p) {
  const azimuth = -0.26 + p * CAM_ORBIT;
  camera.position.set(Math.sin(azimuth) * CAM_DIST, CAM_HEIGHT, Math.cos(azimuth) * CAM_DIST);
  camera.lookAt(CAM_TARGET[0], CAM_TARGET[1], CAM_TARGET[2]);
}

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.p;
  updateCamera(state.p);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
