/**
 * Luma-window double exposure. A fullscreen quad samples two textures: image A (a dune
 * landscape, cream sky over dark ridges) holds still, image B (bold rust stripes on
 * cream) drifts on a slow orbit. The smoothstep of A's luminance mixes the two, so the
 * bright sky opens a window onto the moving stripes while the dune shadows keep the
 * original — the bands sweep across the sky like cloud shadows and are clipped exactly
 * at the ridge lines. An orthographic camera with a 2x2 plane fills the plate; cover-fit
 * is computed as uv scale/offset per texture.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SRC_A = '/assets/abstract-05.jpg'; // base frame: dunes, its bright sky is the window
const SRC_B = '/assets/abstract-03.jpg'; // drifting under-image: rust stripes on cream
const CUT = 0.62; // luminance below this stays entirely image A
const LIFT = 0.9; // luminance above this is entirely image B
const DRIFT = [0.17, 0.12]; // uv amplitude of the under-image's orbit
const DRIFT_SPEED = 0.09; // cycles per second of the orbit
const SLACK = 0.58; // zoom the under-image so drift never shows an edge
const GRAIN = 0.016; // film grain strength
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const frame = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uA: { value: null },
  uB: { value: null },
  uScaleA: { value: new THREE.Vector2(1, 1) },
  uScaleB: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uCut: { value: CUT },
  uLift: { value: LIFT },
  uDrift: { value: new THREE.Vector2(...DRIFT) },
  uSpeed: { value: DRIFT_SPEED },
  uGrain: { value: GRAIN },
  uRes: { value: new THREE.Vector2(1, 1) },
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
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uA;
    uniform sampler2D uB;
    uniform vec2 uScaleA;
    uniform vec2 uScaleB;
    uniform float uTime;
    uniform float uCut;
    uniform float uLift;
    uniform vec2 uDrift;
    uniform float uSpeed;
    uniform float uGrain;
    uniform vec2 uRes;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 uvA = (vUv - 0.5) * uScaleA + 0.5;
      vec2 wobble = uDrift * vec2(
        sin(uTime * uSpeed * 6.2831853),
        cos(uTime * uSpeed * 6.2831853 * 0.8)
      );
      vec2 uvB = (vUv - 0.5) * uScaleB + 0.5 + wobble;
      vec3 a = texture2D(uA, uvA).rgb;
      vec3 b = texture2D(uB, uvB).rgb;
      float m = smoothstep(uCut, uLift, luma(a));
      vec3 col = mix(a, b, m);
      col += (hash(vUv * uRes + fract(uTime) * 37.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function coverScale(planeAspect, imageAspect, zoom) {
  // Region of the texture that fills the plane without distortion; zoom crops further.
  const scale = planeAspect > imageAspect
    ? [1, imageAspect / planeAspect]
    : [planeAspect / imageAspect, 1];
  return new THREE.Vector2(scale[0] * zoom, scale[1] * zoom);
}

function layout() {
  const w = Math.max(1, frame.clientWidth);
  const h = Math.max(1, frame.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
  const planeAspect = w / h;
  uniforms.uScaleA.value.copy(coverScale(planeAspect, 1.6, 1));
  uniforms.uScaleB.value.copy(coverScale(planeAspect, 1.6, SLACK));
}

let loaded = 0;
const loader = new THREE.TextureLoader();
[SRC_A, SRC_B].forEach((src, index) => {
  loader.load(src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    if (index === 0) uniforms.uA.value = texture;
    else uniforms.uB.value = texture;
    loaded += 1;
  });
});

layout();
window.addEventListener('resize', layout);

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  if (loaded === 2) renderer.render(scene, camera);
});
