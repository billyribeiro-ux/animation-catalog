/**
 * Ripple crossfade. A click drops a stone into the current photograph: a concentric water
 * ripple expands from the click point, displacing the UVs of both plates while a soft
 * circular wipe behind the wavefront hands the frame to the next photograph.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for the wavefront to cross the frame
const RIPPLE_AMP = 0.05; // peak UV displacement at the crest, in screen units
const WAVE_W = 0.17; // width of the wave packet
const RIPPLE_K = 42.0; // spatial frequency of the ripple crests
const FEATHER = 0.08; // softness of the circular wipe behind the front
const EASE = 'power2.inOut';
const IMG_ASPECT = 1.6; // all plates are 1600x1000
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const titleEl = document.querySelector('[data-title]');
const metaEl = document.querySelector('[data-meta]');
const button = document.querySelector('[data-next]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xf3efe7, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const PHOTOS = [
  { file: '/assets/abstract-01.jpg', title: 'Gradient field', meta: '01 · pigment on field' },
  { file: '/assets/abstract-04.jpg', title: 'Dot register', meta: '02 · dot grid, second pass' },
  { file: '/assets/abstract-07.jpg', title: 'Circles at rest', meta: '03 · circles, late plate' },
];

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([243, 239, 231, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tFrom: { value: blank() },
  tTo: { value: blank() },
  uPhase: { value: 0 },
  uOrigin: { value: new THREE.Vector2(0.5, 0.5) },
  uAspect: { value: 1 },
  uMaxR: { value: 1 },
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
    uniform sampler2D tFrom;
    uniform sampler2D tTo;
    uniform float uPhase;
    uniform vec2 uOrigin;
    uniform float uAspect;
    uniform float uMaxR;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float PI_ = 3.141592653589793;
    const float RIPPLE_AMP = ${RIPPLE_AMP.toFixed(3)};
    const float WAVE_W = ${WAVE_W.toFixed(3)};
    const float RIPPLE_K = ${RIPPLE_K.toFixed(1)};
    const float FEATHER = ${FEATHER.toFixed(3)};

    float sq(float x) { return x * x; }

    vec2 coverUv(vec2 v) {
      return 0.5 + (v - 0.5) * uCover;
    }

    void main() {
      vec2 p = vUv - uOrigin;
      p.x *= uAspect;
      float r = length(p) / uMaxR;
      float front = uPhase * (1.0 + FEATHER * 2.0);
      float d = r - front;
      float env = sin(uPhase * PI_);
      vec2 dir = r > 0.0001 ? p / (r * uMaxR) : vec2(0.0);
      float ring = env * exp(-sq(d / WAVE_W)) * sin(d * RIPPLE_K);
      float trail = env * exp(-sq((d + 0.22) / WAVE_W)) * sin((d + 0.22) * RIPPLE_K) * 0.5;
      vec2 off = dir * (ring + trail) * RIPPLE_AMP;
      vec3 cFrom = texture2D(tFrom, coverUv(vUv + off)).rgb;
      vec3 cTo = texture2D(tTo, coverUv(vUv + off * 0.55)).rgb;
      float m = smoothstep(-FEATHER, FEATHER, -d);
      vec3 col = mix(cFrom, cTo, m);
      float crest = env * exp(-sq(d / (WAVE_W * 0.45)));
      col += vec3(0.95, 0.97, 0.93) * crest * 0.16;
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
const photos = PHOTOS.map((photo) => ({ ...photo, tex: null }));

Promise.all(
  photos.map(
    (photo) =>
      new Promise((resolve) => {
        loader.load(photo.file, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        });
      })
  )
).then((loaded) => {
  loaded.forEach((tex, index) => {
    photos[index].tex = tex;
  });
  uniforms.tFrom.value = photos[0].tex;
  renderer.render(scene, camera);
});

let current = 0;
let busy = false;
const ripple = { phase: 0 };

function swapTo(next, originX, originY) {
  if (busy || !photos[next].tex) return;
  busy = true;
  button.dataset.busy = 'true';
  uniforms.uOrigin.value.set(originX, 1 - originY);
  const ax = Math.max(originX, 1 - originX) * (window.innerWidth / window.innerHeight);
  const ay = Math.max(originY, 1 - originY);
  uniforms.uMaxR.value = Math.hypot(ax, ay);
  uniforms.tFrom.value = photos[current].tex;
  uniforms.tTo.value = photos[next].tex;
  ripple.phase = 0;
  gsap.to(ripple, {
    phase: 1,
    duration: DURATION,
    ease: EASE,
    onComplete() {
      current = next;
      uniforms.tFrom.value = photos[current].tex;
      ripple.phase = 0;
      titleEl.textContent = photos[current].title;
      metaEl.textContent = `${photos[current].meta} — click the plate to ripple through`;
      busy = false;
      button.dataset.busy = 'false';
    },
  });
}

stage.addEventListener('click', (event) => {
  const box = stage.getBoundingClientRect();
  swapTo(
    (current + 1) % photos.length,
    (event.clientX - box.left) / box.width,
    (event.clientY - box.top) / box.height
  );
});

button.addEventListener('click', () => {
  swapTo((current + 1) % photos.length, 0.72, 0.78);
});

renderer.setAnimationLoop(() => {
  uniforms.uPhase.value = ripple.phase;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCover();
});
