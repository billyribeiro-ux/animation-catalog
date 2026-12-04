/**
 * Animated water caustics over an underwater-graded photograph.
 *
 * Two passes. Pass one renders the interference caustic field alone into a quarter-scale
 * render target, which keeps the nested sine warps cheap enough for software WebGL while
 * the linear upsample blurs them into soft light webs. Pass two samples the photograph
 * with a slow looping drift (the plate is over-scanned so the travel never shows an edge),
 * grades it for depth, adds the caustic web and a vignette. Everything is a pure function
 * of the clock, so the shimmer loops forever.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SCALE = 3.4; // caustic cell density across the frame
const SPEED = 0.6; // how fast the light webs crawl
const GAIN = 0.9; // brightness of the caustic highlights
const GRADE = 0.75; // strength of the teal underwater grade
const DEPTH_RANGE = [13.2, 18.6]; // bounds of the ticking depth readout, metres
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const depthEl = document.querySelector('[data-depth]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([8, 30, 38, 255]), 1, 1);
blank.needsUpdate = true;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Pass 1: the caustic field alone, at quarter resolution.
const causticUniforms = {
  uTime: { value: 0 },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uScale: { value: SCALE },
  uSpeed: { value: SPEED },
};

const causticMaterial = new THREE.ShaderMaterial({
  uniforms: causticUniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;
    uniform float uScale;
    uniform float uSpeed;

    // Web of light: three interfering sine waves make a network of curvy cells;
    // the filaments are where the waves cancel, sharpened by the pow.
    float webs(vec2 p, float t) {
      float a = sin(p.x * 1.7 + t * 1.1);
      float b = sin(p.y * 2.1 - t * 0.9 + sin(p.x * 1.3 + t * 0.6) * 1.6);
      float c = sin((p.x + p.y) * 1.5 + t * 0.7 + sin(p.y * 1.8 - t * 1.2) * 1.9);
      float s = a * b + b * c + c * a;
      float w = 1.0 - abs(s) / 3.0;
      return pow(clamp(w, 0.0, 1.0), 6.0);
    }

    void main() {
      float t = uTime * uSpeed;
      vec2 cp = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
      cp.y += uTime * 0.045;
      float w1 = webs(cp, t);
      float w2 = webs(cp * 1.9 + vec2(0.0, t * 0.2), t * 1.35 + 2.0);
      float ca = min(1.0, w1 + w2 * 0.6);
      gl_FragColor = vec4(vec3(ca), 1.0);
    }
  `,
});

const causticScene = new THREE.Scene();
const causticQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), causticMaterial);
causticQuad.frustumCulled = false;
causticScene.add(causticQuad);

const causticTarget = new THREE.WebGLRenderTarget(
  Math.max(2, Math.round(stage.clientWidth / 4)),
  Math.max(2, Math.round(stage.clientHeight / 4)),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
);

// Pass 2: photograph, grade and caustic web composited to the screen.
const compositeUniforms = {
  uTex: { value: blank },
  uCaustic: { value: causticTarget.texture },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uTime: { value: 0 },
  uGain: { value: GAIN },
  uGrade: { value: GRADE },
};

const compositeMaterial = new THREE.ShaderMaterial({
  uniforms: compositeUniforms,
  vertexShader,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform sampler2D uCaustic;
    uniform vec2 uCover;
    uniform float uAspect;
    uniform float uTime;
    uniform float uGain;
    uniform float uGrade;

    void main() {
      float t = uTime;

      // Slow looping drift of the photograph; 1.14x overscan hides the travel.
      vec2 drift = vec2(sin(t * 0.2417) * 0.014, cos(t * 0.1848) * 0.010);
      vec2 uv = (vUv - 0.5) / 1.14 + 0.5 + drift;
      vec2 cuv = clamp((uv - 0.5) * uCover + 0.5, 0.0, 1.0);
      vec3 img = texture2D(uTex, cuv).rgb;

      // Underwater grade: remap the photograph into deep teal water.
      vec3 teal = vec3(0.02, 0.16, 0.22) + img * vec3(0.22, 0.6, 0.68);
      vec3 col = mix(img, teal, uGrade);
      col *= mix(0.5, 1.15, vUv.y);
      col += vec3(0.004, 0.03, 0.045) * (1.0 - vUv.y);

      // The caustic web, brightest above centre where the sun would be.
      float ca = texture2D(uCaustic, vUv).r;
      float mask = smoothstep(1.2, 0.2, length((vUv - vec2(0.5, 0.6)) * vec2(uAspect, 1.0)));
      col += ca * uGain * mix(0.3, 1.0, mask) * vec3(0.55, 0.95, 1.0);

      float vig = smoothstep(1.4, 0.4, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      col *= mix(0.42, 1.0, vig);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const compositeScene = new THREE.Scene();
const compositeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compositeMaterial);
compositeQuad.frustumCulled = false;
compositeScene.add(compositeQuad);

function computeCover(tex) {
  const ia = tex.image.width / tex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  compositeUniforms.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
}

function renderFrame() {
  renderer.setRenderTarget(causticTarget);
  renderer.render(causticScene, camera);
  renderer.setRenderTarget(null);
  renderer.render(compositeScene, camera);
}

new THREE.TextureLoader().load('/assets/abstract-01.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  compositeUniforms.uTex.value = tex;
  computeCover(tex);
  renderFrame(); // one synchronous frame so the first capture is never blank
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  causticUniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  compositeUniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  causticTarget.setSize(
    Math.max(2, Math.round(stage.clientWidth / 4)),
    Math.max(2, Math.round(stage.clientHeight / 4))
  );
  if (compositeUniforms.uTex.value.image) computeCover(compositeUniforms.uTex.value);
});

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  causticUniforms.uTime.value = t;
  compositeUniforms.uTime.value = t;
  const depth = DEPTH_RANGE[0] + (Math.sin(t * 0.14) * 0.5 + 0.5) * (DEPTH_RANGE[1] - DEPTH_RANGE[0]);
  depthEl.textContent = depth.toFixed(1);
  renderFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
