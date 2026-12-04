/**
 * Ink-tendril photograph swap on a fullscreen WebGL quad.
 *
 * Domain-warped fbm noise is thresholded twice: the first threshold rises so swirling
 * tendrils flood in from the upper right and drown the current photograph, and once the
 * screen is fully inked the photograph underneath is swapped; the second threshold then
 * falls so the ink dissolves in the same swirls and reveals the next photograph. The
 * noise field keeps curling while the transition runs, which is what makes the tendrils
 * feel alive. Click anywhere to spill the ink.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.6; // seconds for the full consume-and-yield cycle
const SWIRL = 3.1; // spatial frequency of the ink field
const FLOW = 0.12; // how fast the field curls while the ink is moving
const IMAGES = [
  '/assets/abstract-08.jpg',
  '/assets/abstract-04.jpg',
  '/assets/abstract-02.jpg',
  '/assets/abstract-06.jpg',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#0b0a10');
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loadTexture = (url) =>
  new Promise((resolve, reject) => {
    const tex = new THREE.TextureLoader().load(url, resolve, undefined, reject);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  });

const textures = await Promise.all(IMAGES.map(loadTexture));

const coverFor = (tex) => {
  const img = tex.image;
  const imageAspect = img.width / img.height;
  const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
  return imageAspect > viewAspect
    ? new THREE.Vector2(viewAspect / imageAspect, 1)
    : new THREE.Vector2(1, imageAspect / viewAspect);
};

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec2 vUv;

  uniform sampler2D uFrom;
  uniform sampler2D uTo;
  uniform vec2 uCoverFrom;
  uniform vec2 uCoverTo;
  uniform float uProgress;
  uniform float uTime;
  uniform float uSwirl;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.03 + vec2(17.3, 9.1);
      amp *= 0.5;
    }
    return v / 0.9375;
  }

  void main() {
    vec2 uvF = (vUv - 0.5) * uCoverFrom + 0.5;
    vec2 uvT = (vUv - 0.5) * uCoverTo + 0.5;
    vec3 from = texture2D(uFrom, uvF).rgb;
    vec3 to = texture2D(uTo, uvT).rgb;
    vec3 photo = mix(from, to, smoothstep(0.42, 0.58, uProgress));

    // Two warps deep: the second reads the first, which is what curls the filaments.
    vec2 p = vec2(vUv.x * 1.78, vUv.y) * uSwirl;
    vec2 q = vec2(fbm(p + vec2(0.0, uTime * 0.9)), fbm(p + vec2(5.2, 1.3) - uTime * 0.75));
    vec2 r = vec2(
      fbm(p + 2.8 * q + vec2(1.7, 9.2) + uTime * 0.6),
      fbm(p + 2.8 * q + vec2(8.3, 2.8) - uTime * 0.5)
    );
    float n = fbm(p + 2.4 * r);

    // Cover: threshold rises, ink floods in from the upper right.
    float tA = mix(-0.35, 1.22, smoothstep(0.0, 0.52, uProgress));
    tA += (vUv.x - 0.5) * 0.5 + (0.5 - vUv.y) * 0.4;
    float inkA = 1.0 - smoothstep(tA - 0.26, tA + 0.26, n);

    // Yield: threshold falls, the ink dissolves in the same swirls.
    float tB = mix(1.30, -0.45, smoothstep(0.46, 1.0, uProgress));
    float dissolve = smoothstep(tB - 0.28, tB + 0.28, n);

    float ink = clamp(inkA * (1.0 - dissolve), 0.0, 1.0);

    vec3 inkCol = vec3(0.030, 0.028, 0.048);
    inkCol += vec3(0.10, 0.11, 0.17) * (1.0 - n) * 0.6;
    float rim = inkA * (1.0 - inkA) * 4.0 * (1.0 - dissolve);
    inkCol += vec3(0.34, 0.30, 0.50) * rim * 0.55;

    gl_FragColor = vec4(mix(photo, inkCol, ink), 1.0);
  }
`;

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uCoverFrom: { value: coverFor(textures[0]) },
  uCoverTo: { value: coverFor(textures[1]) },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uSwirl: { value: SWIRL },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const clock = new THREE.Clock();
const render = () => {
  if (animating) uniforms.uTime.value = clock.getElapsedTime() * FLOW;
  renderer.render(scene, camera);
};

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uCoverFrom.value.copy(coverFor(uniforms.uFrom.value));
  uniforms.uCoverTo.value.copy(coverFor(uniforms.uTo.value));
  render();
});

let index = 0;
let animating = false;
const state = { p: 0 };

stage.addEventListener('click', () => {
  if (animating) return;
  animating = true;
  const next = (index + 1) % textures.length;
  uniforms.uFrom.value = textures[index];
  uniforms.uTo.value = textures[next];
  uniforms.uCoverFrom.value.copy(coverFor(textures[index]));
  uniforms.uCoverTo.value.copy(coverFor(textures[next]));
  counter.textContent = pad(next + 1);
  gsap.fromTo(state, { p: 0 }, {
    p: 1,
    duration: DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      uniforms.uProgress.value = state.p;
    },
    onComplete() {
      index = next;
      uniforms.uFrom.value = textures[index];
      uniforms.uCoverFrom.value.copy(coverFor(textures[index]));
      uniforms.uTo.value = textures[(index + 1) % textures.length];
      uniforms.uCoverTo.value.copy(coverFor(uniforms.uTo.value));
      uniforms.uProgress.value = 0;
      animating = false;
      render();
    },
  });
});

renderer.setAnimationLoop(render);
render();
