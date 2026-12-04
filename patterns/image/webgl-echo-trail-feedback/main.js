/**
 * Echo trail through a feedback pass.
 *
 * Two half-resolution floating-point targets ping-pong. Each frame the feedback shader
 * reads the previous frame advected by the pointer's velocity (plus a whisper of idle
 * drift so the plate never goes quite still), decays it, and folds in a small dose of the
 * photograph. Fast pointer motion therefore drags ghost copies of the image across the
 * plate — a long-exposure smear that fades over roughly a second. A second pass composites
 * the accumulated buffer over the sharp photograph with a filmic curve and warm tint.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DECAY = 0.982; // per-frame survival of the accumulated image
const EXPOSE = 0.018; // dose of fresh photograph folded in each frame
const ADVECT = 9; // how far the previous frame is dragged per unit of pointer velocity
const IDLE_DRIFT = 0.0022; // amplitude of the slow breathing drift while idle
const VEL_LERP = 0.35; // smoothing of the pointer velocity
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const exposureEl = document.querySelector('[data-exposure]');
const barEl = document.querySelector('[data-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([16, 10, 9, 255]), 1, 1);
blank.needsUpdate = true;

const shared = {
  uPhoto: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
};

const feedbackUniforms = {
  ...shared,
  uPrev: { value: null },
  uVel: { value: new THREE.Vector2(0, 0) },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uTime: { value: 0 },
  uDecay: { value: DECAY },
  uExpose: { value: EXPOSE },
  uAdvect: { value: ADVECT },
  uIdle: { value: IDLE_DRIFT },
};

const compositeUniforms = {
  ...shared,
  uTrail: { value: null },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const feedbackMaterial = new THREE.ShaderMaterial({
  uniforms: feedbackUniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPrev;
    uniform sampler2D uPhoto;
    uniform vec2 uCover;
    uniform vec2 uVel;
    uniform vec2 uPointer;
    uniform float uTime;
    uniform float uAspect;
    uniform float uDecay;
    uniform float uExpose;
    uniform float uAdvect;
    uniform float uIdle;

    void main() {
      // Advect the previous frame by pointer velocity, plus a slow idle breathing.
      vec2 adv = vUv - uVel * uAdvect;
      adv += vec2(sin(uTime * 0.21 + vUv.y * 3.0), cos(uTime * 0.17 + vUv.x * 3.0)) * uIdle;
      vec3 prev = texture2D(uPrev, clamp(adv, vec2(0.001), vec2(0.999))).rgb * uDecay;

      vec3 photo = texture2D(uPhoto, clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0)).rgb;
      vec3 acc = prev + photo * uExpose;

      // A soft ember at the pointer seeds the next echo.
      vec2 d = (vUv - uPointer) * vec2(uAspect, 1.0);
      acc += exp(-dot(d, d) * 240.0) * vec3(0.05, 0.032, 0.02);

      gl_FragColor = vec4(min(acc, vec3(6.0)), 1.0);
    }
  `,
});

const compositeMaterial = new THREE.ShaderMaterial({
  uniforms: compositeUniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTrail;
    uniform sampler2D uPhoto;
    uniform vec2 uCover;
    uniform float uAspect;

    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 trail = texture2D(uTrail, vUv).rgb;
      vec3 photo = texture2D(uPhoto, clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0)).rgb;

      vec3 smeared = aces(trail * 1.1) * vec3(1.06, 0.99, 0.94);
      vec3 col = photo * 0.52 + smeared * 0.52;

      float vig = smoothstep(1.4, 0.35, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      col *= mix(0.55, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const feedbackScene = new THREE.Scene();
const compositeScene = new THREE.Scene();
const feedbackQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), feedbackMaterial);
const compositeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compositeMaterial);
feedbackQuad.frustumCulled = false;
compositeQuad.frustumCulled = false;
feedbackScene.add(feedbackQuad);
compositeScene.add(compositeQuad);

function makeTargets() {
  const w = Math.max(2, Math.round(stage.clientWidth / 2));
  const h = Math.max(2, Math.round(stage.clientHeight / 2));
  const options = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  };
  return [new THREE.WebGLRenderTarget(w, h, options), new THREE.WebGLRenderTarget(w, h, options)];
}

let targets = makeTargets();
feedbackUniforms.uPrev.value = targets[0].texture;

function computeCover(tex) {
  const ia = tex.image.width / tex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  shared.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
}

new THREE.TextureLoader().load('/assets/abstract-06.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  shared.uPhoto.value = tex;
  computeCover(tex);
  renderer.render(compositeScene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  shared.uAspect.value = stage.clientWidth / stage.clientHeight;
  targets.forEach((target) => target.dispose());
  targets = makeTargets();
  feedbackUniforms.uPrev.value = targets[0].texture;
  if (shared.uPhoto.value.image) computeCover(shared.uPhoto.value);
});

// Pointer state: position in UV space (y up), per-frame velocity in the same space.
const pointer = new THREE.Vector2(0.5, 0.5);
const pointerTarget = new THREE.Vector2(0.5, 0.5);
const velocity = new THREE.Vector2(0, 0);
let lastEvent = null;
let exposure = 0;

window.addEventListener('pointermove', (event) => {
  const x = event.clientX / window.innerWidth;
  const y = 1 - event.clientY / window.innerHeight;
  if (lastEvent) velocity.set(velocity.x + (x - lastEvent.x - velocity.x) * VEL_LERP, velocity.y + (y - lastEvent.y - velocity.y) * VEL_LERP);
  lastEvent = { x, y };
  pointerTarget.set(x, y);
});

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();

  pointer.lerp(pointerTarget, 0.25);
  velocity.multiplyScalar(0.82);
  feedbackUniforms.uVel.value.copy(velocity);
  feedbackUniforms.uPointer.value.copy(pointer);
  feedbackUniforms.uTime.value = t;
  exposure = Math.min(4, exposure * 0.985 + velocity.length() * 2.2);
  exposureEl.textContent = exposure.toFixed(1);
  barEl.style.transform = 'scaleX(' + (exposure / 4).toFixed(3) + ')';

  // Pass 1: advect + decay into the spare target; pass 2: composite that trail to screen.
  const read = targets[0];
  const write = targets[1];
  feedbackUniforms.uPrev.value = read.texture;
  renderer.setRenderTarget(write);
  renderer.render(feedbackScene, camera);
  renderer.setRenderTarget(null);
  compositeUniforms.uTrail.value = write.texture;
  renderer.render(compositeScene, camera);
  targets = [write, read];

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
