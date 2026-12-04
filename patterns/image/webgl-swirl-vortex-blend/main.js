/**
 * Swirl vortex blend. Two photographs sit on one full-screen plane. Scroll drives a spiral
 * vortex that rotates the UVs of both plates at different phase (the incoming plate trails
 * the outgoing one by one spiral arm) and crossfades between them along a radial band, so
 * the second photograph appears to be spun into register.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the vortex lags behind the scroll
const TWIST = 5.6; // radians the plate turns at mid-transition, at the centre
const ARM = 1.5; // spiral phase offset between outgoing and incoming plate
const PULL = 0.08; // how far the vortex pulls samples toward the centre
const SPIRAL = 0.35; // how much the blend line bends with radius
const FEATHER = 0.16; // softness of the blend band
const IMG_ASPECT = 1.6; // the archive plates are all 1600x1000
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0d0b08, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// 1x1 stand-ins so the shader is never bound to an empty texture.
const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([13, 11, 8, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tA: { value: blank() },
  tB: { value: blank() },
  uProgress: { value: 0 },
  uAspect: { value: 1 },
  uCover: { value: new THREE.Vector2(1, 1) },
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
    uniform sampler2D tA;
    uniform sampler2D tB;
    uniform float uProgress;
    uniform float uAspect;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float PI_ = 3.141592653589793;

    vec2 coverUv(vec2 v) {
      return 0.5 + (v - 0.5) * uCover;
    }

    void main() {
      vec2 p = vUv - 0.5;
      p.x *= uAspect;
      float r = length(p);
      float ang = atan(p.y, p.x);
      float env = sin(uProgress * PI_);
      float damp = 1.0 - smoothstep(0.0, 0.92, r);
      float twistA = env * ${TWIST.toFixed(2)} * damp;
      float twistB = twistA - env * ${ARM.toFixed(2)} * damp;
      float pull = 1.0 - ${PULL.toFixed(2)} * env * damp;
      vec2 pa = vec2(cos(ang + twistA), sin(ang + twistA)) * r * pull;
      vec2 pb = vec2(cos(ang + twistB), sin(ang + twistB)) * r * pull;
      pa.x /= uAspect;
      pb.x /= uAspect;
      vec3 ca = texture2D(tA, coverUv(pa)).rgb;
      vec3 cb = texture2D(tB, coverUv(pb)).rgb;
      float m = smoothstep(0.5 - ${FEATHER.toFixed(2)}, 0.5 + ${FEATHER.toFixed(2)}, uProgress + (r - 0.45) * ${SPIRAL.toFixed(2)} * env);
      vec3 col = mix(ca, cb, m);
      float seam = (1.0 - smoothstep(0.0, 0.16, abs(m - 0.5))) * env;
      col += vec3(1.0, 0.68, 0.30) * seam * 0.12;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function setCover() {
  const va = window.innerWidth / window.innerHeight;
  uniforms.uAspect.value = va;
  uniforms.uCover.value.set(Math.min(1, va / IMG_ASPECT), Math.min(1, IMG_ASPECT / va));
}
setCover();

const loader = new THREE.TextureLoader();
const load = (url) =>
  new Promise((resolve) => {
    loader.load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      resolve(t);
    });
  });

Promise.all([load('/assets/abstract-03.jpg'), load('/assets/abstract-05.jpg')]).then(([a, b]) => {
  uniforms.tA.value = a;
  uniforms.tB.value = b;
});

// Progress lives on a plain object so ScrollTrigger can scrub it.
const state = { p: 0 };
const pad = (v) => String(Math.round(v)).padStart(3, '0');

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = pad(self.progress * 100);
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.p;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
