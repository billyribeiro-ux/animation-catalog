/**
 * Black-hole lensing in one fullscreen pass. Scroll feeds mass into the hole: the shadow
 * radius, the 1/r light-bending of the procedural starfield, the photon ring and the
 * accretion disk all key off the same value. The disk is a tilted ellipse whose back half
 * is occluded by the shadow while its front half crosses in front of it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MASS_MIN = 0.18; // mass parameter at the top of the scroll
const MASS_MAX = 1.0; // mass parameter at the bottom
const HOLE_POS = [0.5, 0.6]; // screen position of the singularity, uv
const MASS_READ_MIN = 4.3; // solar masses ×10⁶ shown at scroll 0
const MASS_READ_SPAN = 2.4; // extra solar masses ×10⁶ by scroll 1
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const massEl = document.querySelector('[data-mass]');
const rsEl = document.querySelector('[data-rs]');
const tempEl = document.querySelector('[data-temp]');
const phases = [...document.querySelectorAll('[data-phase]')];

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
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
    uniform float uProgress;
    uniform float uTime;
    uniform vec2 uRes;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p) {
      return vnoise(p) * 0.55 + vnoise(p * 2.13) * 0.28 + vnoise(p * 4.7) * 0.17;
    }
    float stars(vec2 uv, float scale, float thresh, float t) {
      vec2 g = uv * scale;
      vec2 id = floor(g);
      vec2 f = fract(g);
      float h = hash(id);
      vec2 sp = vec2(hash(id + 1.3), hash(id + 2.7)) * 0.8 + 0.1;
      float d = length(f - sp);
      float tw = 0.65 + 0.35 * sin(t * 2.2 + h * 40.0);
      return smoothstep(0.09, 0.0, d) * step(thresh, h) * tw;
    }

    void main() {
      float aspect = uRes.x / uRes.y;
      vec2 c = vec2(${HOLE_POS[0]}, ${HOLE_POS[1]});
      vec2 p = vUv - c;
      p.x *= aspect;
      float r = length(p);
      vec2 dir = p / max(r, 0.0001);

      float mass = mix(${MASS_MIN.toFixed(2)}, ${MASS_MAX.toFixed(2)}, uProgress);
      float rs = 0.05 + 0.135 * mass;

      // Light bending: screen-space 1/r deflection of the background sample.
      float bend = clamp(0.03 * mass / max(r - rs * 0.7, 0.018), 0.0, 0.4);
      vec2 back = vUv + vec2(dir.x / aspect, dir.y) * bend;

      vec3 col = vec3(0.012, 0.015, 0.03);
      col += vec3(0.10, 0.13, 0.24) * fbm(back * 3.0 + vec2(1.7, 9.2)) * 0.5;
      col += vec3(0.9, 0.95, 1.0) * (stars(back + vec2(0.13, 0.07), 22.0, 0.82, uTime) * 0.9
                                   + stars(back * 1.7 + 4.0, 34.0, 0.9, uTime * 1.3) * 0.55);

      // The shadow: nothing shows inside the horizon.
      col *= smoothstep(rs * 0.96, rs * 1.04, r);

      // Accretion disk: tilted ellipse, streaked, doppler-brightened on one side.
      float tilt = 0.42;
      vec2 q = vec2(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt));
      vec2 dq = vec2(q.x, q.y / 0.3);
      float rd = length(dq);
      float ang = atan(dq.y, dq.x);
      float band = smoothstep(rs * 1.35, rs * 1.8, rd) * smoothstep(rs * 5.2, rs * 2.4, rd);
      float streak = vnoise(vec2(ang * 3.0 + uTime * 0.6, rd * 7.0 - uTime * 1.4));
      float doppler = 1.0 + 0.75 * sin(ang + 0.6);
      vec3 diskCol = mix(vec3(1.0, 0.86, 0.55), vec3(0.95, 0.35, 0.08), smoothstep(rs * 1.8, rs * 4.6, rd));
      vec3 disk = diskCol * band * (0.45 + 0.85 * streak) * doppler * (0.25 + mass * 1.15);
      col += disk;

      // The back half of the disk passes behind the shadow.
      col *= mix(1.0, smoothstep(rs * 0.96, rs * 1.04, r), step(q.y, 0.0));

      // Photon ring.
      float ring = exp(-abs(r - rs * 1.06) * 90.0) + exp(-abs(r - rs * 1.22) * 160.0) * 0.5;
      col += vec3(1.0, 0.75, 0.4) * ring * (0.5 + mass * 0.9);

      col *= 1.0 - 0.4 * smoothstep(0.45, 0.95, length(vUv - vec2(0.5, 0.5)));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

const state = { p: 0 };
const readout = (p) => {
  const massF = MASS_MIN + (MASS_MAX - MASS_MIN) * p;
  massEl.textContent = `${(MASS_READ_MIN + p * MASS_READ_SPAN).toFixed(2)} ×10⁶ M☉`;
  rsEl.textContent = `${massF.toFixed(2)} RS`;
  tempEl.textContent = `${(2.4 + massF * 3.8).toFixed(2)} ×10⁵ K`;
  const idx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
  phases.forEach((el, k) => el.classList.toggle('on', k === idx));
};

new ScrollTrigger({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    readout(self.progress);
  },
});
readout(0);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop((time) => {
  uniforms.uProgress.value = state.p;
  uniforms.uTime.value = time * 0.001;
  renderer.render(scene, camera);
});
