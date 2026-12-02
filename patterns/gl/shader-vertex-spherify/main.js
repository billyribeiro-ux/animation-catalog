/**
 * Vertex spherify. A heavily subdivided cube morphs into a sphere: every vertex lerps
 * from its box position to its normalized direction scaled to a target radius, so edges
 * and corners (which sit far from the centre) travel farthest while face centres only
 * bulge slightly, and the shading normal blends the same way. The fragment shader fakes
 * a studio environment from view-space reflections — a vertical gradient, a warm horizon
 * band and one hard specular spot — so the form reads as chrome without any textures or
 * post-processing. Scroll progress drives the blend through a scrubbed timeline while
 * the camera arcs gently with it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the morph lags behind the scroll
const SPHERE_RADIUS = 2.02; // radius of the target sphere the vertices travel to
const CAM_DIST = 7.4;
const CAM_HEIGHT = 0.8;
const CAM_ORBIT = 0.6; // radians the camera arcs across the scroll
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
  uRadius: { value: SPHERE_RADIUS },
};

const geometry = new THREE.BoxGeometry(3, 3, 3, 44, 44, 44);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uProgress;
    uniform float uRadius;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      float t = uProgress * uProgress * (3.0 - 2.0 * uProgress);
      vec3 spherical = normalize(position) * uRadius;
      vec3 p = mix(position, spherical, t);
      vec3 n = normalize(mix(normal, normalize(position), t));
      vN = normalMatrix * n;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(vV);
      vec3 R = reflect(-V, N);
      float up = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 low = vec3(0.05, 0.06, 0.12);
      vec3 high = vec3(0.78, 0.82, 0.94);
      vec3 col = mix(low, high, pow(up, 1.5));
      float band = smoothstep(0.42, 0.5, up) * smoothstep(0.58, 0.5, up);
      col = mix(col, vec3(0.95, 0.62, 0.38), band * 0.7);
      float spot = pow(max(dot(R, normalize(vec3(0.35, 0.65, 0.4))), 0.0), 90.0);
      col += vec3(1.0, 0.92, 0.8) * spot * 1.4;
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col += vec3(0.5, 0.6, 0.9) * fres * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const solid = new THREE.Mesh(geometry, material);
solid.frustumCulled = false;
scene.add(solid);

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
      const morph = Math.round(ease(self.progress) * 100);
      readoutValue.textContent = String(morph).padStart(3, '0');
      gsap.set(readoutFill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);

function updateCamera(p) {
  const azimuth = -0.3 + p * CAM_ORBIT;
  camera.position.set(Math.sin(azimuth) * CAM_DIST, CAM_HEIGHT, Math.cos(azimuth) * CAM_DIST);
  camera.lookAt(0, 0, 0);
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
