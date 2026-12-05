/**
 * Tilt-shift focus band.
 *
 * One full-screen quad samples the photograph with a two-ring poisson disc blur whose
 * radius grows with distance from a horizontal band of focus. The band's centre eases
 * toward the pointer's height every frame, so it is always travelling a moment after the
 * pointer moves and settles gently when the pointer rests. Inside the band the image
 * gains a small saturation pop, outside it blurs and desaturates like haze.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_HALF = 0.17; // half-height of the sharp band, in viewport fraction
const FEATHER = 0.17; // how far the blur ramps in past the band edge
const MAX_BLUR_PX = 44; // blur radius in pixels at full defocus
const EASE = 6.0; // band easing rate toward the pointer, per second (frame-rate independent)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bandEl = document.querySelector('[data-band]');
const valueEl = document.querySelector('[data-value]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([210, 200, 180, 255]), 1, 1);
blank.needsUpdate = true;

const uniforms = {
  uTex: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uBand: { value: 0.5 },
  uHalf: { value: BAND_HALF },
  uFeather: { value: FEATHER },
  uPx: { value: 1 / stage.clientHeight },
  uMaxBlur: { value: MAX_BLUR_PX },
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
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uCover;
    uniform float uBand;
    uniform float uHalf;
    uniform float uFeather;
    uniform float uPx;
    uniform float uMaxBlur;

    // Fine film grain: lives in the sharp band, smoothed away by the defocus outside it.
    float grain(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    // Two rings of eight taps approximate a disc blur; uCover keeps it round on screen.
    vec3 discBlur(vec2 uv, float r) {
      vec3 s = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7853982 + 0.31;
        vec2 o = vec2(cos(a), sin(a)) * r * uCover;
        s += texture2D(uTex, clamp(uv + o, 0.0, 1.0)).rgb;
        s += texture2D(uTex, clamp(uv + o * 0.5, 0.0, 1.0)).rgb;
      }
      return s / 16.0;
    }

    void main() {
      vec2 cuv = clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0);
      vec3 sharp = texture2D(uTex, cuv).rgb;
      sharp += (grain(vUv * vec2(1440.0, 810.0)) - 0.5) * 0.16; // dune grain, visible only in focus

      float d = abs(vUv.y - uBand);
      float b = smoothstep(uHalf, uHalf + uFeather, d);
      vec3 col = sharp;
      if (b > 0.001) {
        vec3 blurred = discBlur(cuv, uPx * uMaxBlur * b);
        float l = dot(blurred, vec3(0.2126, 0.7152, 0.0722));
        blurred = mix(blurred, vec3(l), 0.45);
        blurred += vec3(0.07, 0.05, 0.03) * b; // haze lifts the blacks out of focus
        col = mix(sharp, blurred, b);
      }

      // Focus pop: a touch more saturation exactly where the band is sharpest.
      float inside = 1.0 - b;
      float ls = dot(sharp, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, mix(vec3(ls), sharp, 1.14), inside * 0.45);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function computeCover(tex) {
  const ia = tex.image.width / tex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  uniforms.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
}

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  computeCover(tex);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  uniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  uniforms.uPx.value = 1 / stage.clientHeight;
  if (uniforms.uTex.value.image) computeCover(uniforms.uTex.value);
});

// The band eases toward the pointer's height; it starts centred.
let band = 0.5;
let target = 0.5;
window.addEventListener('pointermove', (event) => {
  target = 1 - event.clientY / window.innerHeight;
});

const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(0.1, clock.getDelta());
  band += (target - band) * (1 - Math.exp(-EASE * dt));
  uniforms.uBand.value = band;
  bandEl.style.top = ((band - BAND_HALF) * 100).toFixed(2) + '%';
  bandEl.style.height = (BAND_HALF * 2 * 100).toFixed(2) + '%';
  valueEl.textContent = band.toFixed(2);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
