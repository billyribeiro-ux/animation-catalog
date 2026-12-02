/**
 * Vertex taper. The column is an open cylinder whose horizontal radius is scaled by a
 * profile curve: the base keeps its full radius while the top narrows toward the target
 * scale as scroll progresses. The shading normal is divided by the same scale and tilted
 * by the narrowing, which approximates the sloped surface normal well enough that the
 * light reads as clay rather than as a squeezed tube. A scrubbed timeline drives the
 * taper and the camera arcs a few degrees with the same progress.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the taper lags behind the scroll
const END_SCALE = 0.14; // radius at the top when the scroll completes, relative to the base
const TAPER_SLOPE = 0.85; // how strongly the shading normal tilts as the profile narrows
const CAM_DIST = 13.5;
const CAM_HEIGHT = 1.1;
const CAM_ORBIT = 0.55; // radians the camera arcs across the scroll
const CAM_TARGET = [1.6, 0.2, 0]; // pushing the target right sets the column left of centre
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
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);

const uniforms = {
  uProgress: { value: 0 },
  uEndScale: { value: END_SCALE },
  uSlope: { value: TAPER_SLOPE },
  uBase: { value: new THREE.Color('#bd5130') },
  uRim: { value: new THREE.Color('#fff1dd') },
};

const geometry = new THREE.CylinderGeometry(1.2, 1.2, 7.4, 72, 72, true);
const material = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    uniform float uProgress;
    uniform float uEndScale;
    uniform float uSlope;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      float t = uProgress * uProgress * (3.0 - 2.0 * uProgress);
      float profile = smoothstep(0.18, 1.0, uv.y);
      float s = mix(1.0, mix(1.0, uEndScale, t), profile);
      vec3 p = position;
      p.xz *= s;
      vec3 n = normalize(vec3(
        normal.x / max(s, 0.05),
        normal.y + (1.0 - s) * uSlope,
        normal.z / max(s, 0.05)
      ));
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
    void main() {
      vec3 N = normalize(vN);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vV);
      vec3 L = normalize(vec3(0.45, 0.7, 0.55));
      float diff = max(dot(N, L), 0.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
      vec3 col = uBase * (0.46 + 0.58 * diff);
      col += uRim * fres * 0.5;
      vec3 H = normalize(L + V);
      col += vec3(1.0, 0.93, 0.82) * pow(max(dot(N, H), 0.0), 40.0) * 0.3;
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
      const eased = ease(self.progress);
      const width = Math.round((1 + (END_SCALE - 1) * eased) * 100);
      readoutValue.textContent = String(width).padStart(3, '0') + '%';
      gsap.set(readoutFill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.fromTo('.shadow', { scaleX: 1.06, opacity: 0.85 }, { scaleX: 0.7, opacity: 0.5 }, 0);

function updateCamera(p) {
  const azimuth = -0.24 + p * CAM_ORBIT;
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
