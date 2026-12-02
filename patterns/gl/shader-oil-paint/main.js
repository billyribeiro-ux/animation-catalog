/**
 * Oil paint shader. A generalized Kuwahara filter runs in the fragment shader: every texel
 * is re-coloured with the mean of its least-variance quadrant, which flattens detail into
 * paint-like cells. A soft brush region follows the pointer (and drifts on its own before
 * the pointer arrives), so the canvas gets painted stroke by stroke. The filter only runs
 * inside the brush, and the whole effect renders into a fixed 16:9 buffer that CSS scales
 * up, which keeps the software renderer comfortable.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 768;
const BUFFER_H = 432;
const STROKE_RADIUS = 7.0; // Kuwahara neighbourhood in texels; bigger means broader strokes
const AMBIENT_RADIUS = 0.16; // brush size of the idle drift before the pointer arrives
const HOVER_RADIUS = 0.36; // brush size while the pointer paints
const FOLLOW = 4.2; // how quickly the brush chases the pointer
const DRIFT = 0.11; // how far the idle brush wanders around the centre
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-brush]');

// Under software WebGL the context can be dropped mid-session; preventing the default lets
// three.js restore it and carry on rendering instead of freezing on the last frame.
canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(BUFFER_W, BUFFER_H, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: null },
  uRes: { value: new THREE.Vector2(BUFFER_W, BUFFER_H) },
  uTime: { value: 0 },
  uBrushX: { value: 0.5 },
  uBrushY: { value: 0.52 },
  uBrushR: { value: AMBIENT_RADIUS },
  uStroke: { value: STROKE_RADIUS },
  uImageAspect: { value: 1.6 },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uBrushX;
  uniform float uBrushY;
  uniform float uBrushR;
  uniform float uStroke;
  uniform float uImageAspect;

  const int SAMPLES = 3;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 coverUV(vec2 uv) {
    float bufferAspect = uRes.x / uRes.y;
    if (bufferAspect > uImageAspect) {
      uv.y = 0.5 + (uv.y - 0.5) * (uImageAspect / bufferAspect);
    } else {
      uv.x = 0.5 + (uv.x - 0.5) * (bufferAspect / uImageAspect);
    }
    return uv;
  }

  void main() {
    vec2 texel = 1.0 / uRes;
    vec2 suv = coverUV(vUv);
    vec3 photo = texture2D(uTex, suv).rgb;

    // brush distance in height units, with a lumpy hand-painted edge
    vec2 d = (vUv - vec2(uBrushX, uBrushY)) * vec2(uRes.x / uRes.y, 1.0);
    float dist = length(d);
    float angle = atan(d.y, d.x + 0.0001);
    float lumpy = 0.93 + 0.07 * (0.6 * sin(angle * 5.0 + uTime * 0.7) + 0.4 * sin(angle * 9.0 - uTime * 0.4));
    float edge = uBrushR * lumpy;

    if (dist > edge + 0.09) {
      vec3 unpainted = mix(photo, vec3(dot(photo, vec3(0.299, 0.587, 0.114))), 0.38) * 0.8;
      gl_FragColor = vec4(unpainted, 1.0);
      return;
    }

    // gentle warp so the paint cells are laid by hand, not on a grid
    vec2 warp = vec2(
      sin(suv.y * 34.0 + uTime * 0.5) + sin(suv.y * 9.0 - uTime * 0.23),
      cos(suv.x * 31.0 - uTime * 0.42) + cos(suv.x * 7.0 + uTime * 0.31)
    ) * 0.0016;
    vec2 wuv = suv + warp;

    // generalized Kuwahara: keep the mean colour of the least-variance quadrant
    vec3 paint = photo;
    float bestSpread = 1e9;
    for (int q = 0; q < 4; q++) {
      vec2 dir = vec2(((q == 0 || q == 3) ? -1.0 : 1.0), (q < 2 ? 1.0 : -1.0));
      vec3 sum = vec3(0.0);
      vec3 sq = vec3(0.0);
      for (int i = 0; i < SAMPLES; i++) {
        for (int j = 0; j < SAMPLES; j++) {
          vec2 step01 = (vec2(float(i), float(j)) + 0.5) / float(SAMPLES);
          vec2 jitter = vec2(
            hash12(gl_FragCoord.xy + vec2(float(i) * 13.7, float(j) * 7.1)),
            hash12(gl_FragCoord.yx * 1.31 + vec2(float(i) * 3.3, float(j) * 17.9))
          ) - 0.5;
          vec3 c = texture2D(uTex, wuv + dir * step01 * uStroke * texel + jitter * texel * 1.5).rgb;
          sum += c;
          sq += c * c;
        }
      }
      float inv = 1.0 / float(SAMPLES * SAMPLES);
      vec3 mean = sum * inv;
      vec3 variance = abs(sq * inv - mean * mean);
      float spread = variance.r + variance.g + variance.b;
      if (spread < bestSpread) {
        bestSpread = spread;
        paint = mean;
      }
    }

    // impasto: recess the paint where the neighbourhood is busy, a canvas weave, and a
    // gentle saturation lift so the painted region reads vivid but natural
    float relief = clamp(bestSpread * 9.0, 0.0, 1.0);
    paint *= 0.88 + 0.22 * relief;
    paint *= 1.0 + 0.045 * sin(suv.y * uRes.y * 2.4) * sin(suv.x * uRes.x * 2.4);
    paint = mix(vec3(dot(paint, vec3(0.299, 0.587, 0.114))), paint, 1.2);
    paint *= 1.05;

    float mask = 1.0 - smoothstep(edge - 0.14, edge, dist);
    vec3 unpainted = mix(photo, vec3(dot(photo, vec3(0.299, 0.587, 0.114))), 0.38) * 0.8;
    vec3 col = mix(unpainted, paint, mask);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// The brush: it drifts on its own until the pointer moves, then chases the pointer.
const brush = { x: 0.5, y: 0.52, r: AMBIENT_RADIUS };
const aim = { x: 0.5, y: 0.52, r: AMBIENT_RADIUS };
let lastPointerAt = -10;

window.addEventListener('pointermove', (event) => {
  aim.x = event.clientX / window.innerWidth;
  aim.y = 1 - event.clientY / window.innerHeight;
  aim.r = HOVER_RADIUS;
  lastPointerAt = performance.now() / 1000;
});

let previous = 0;
let shown = -1;

function frame(timeMs) {
  const t = timeMs / 1000;
  const dt = previous ? Math.min(0.05, t - previous) : 0.016;
  previous = t;

  if (t - lastPointerAt > 5) {
    aim.x = 0.5 + Math.sin(t * 0.21) * DRIFT;
    aim.y = 0.52 + Math.cos(t * 0.16) * DRIFT * 0.7;
    aim.r = AMBIENT_RADIUS;
  }

  const chase = 1 - Math.exp(-dt * FOLLOW);
  brush.x += (aim.x - brush.x) * chase;
  brush.y += (aim.y - brush.y) * chase;
  brush.r += (aim.r - brush.r) * (1 - Math.exp(-dt * 2.6));

  uniforms.uTime.value = t;
  uniforms.uBrushX.value = brush.x;
  uniforms.uBrushY.value = brush.y;
  uniforms.uBrushR.value = brush.r;

  const value = Math.round(brush.r * 100);
  if (value !== shown) {
    shown = value;
    readout.textContent = String(value).padStart(3, '0');
  }

  renderer.render(scene, camera);
}

new THREE.TextureLoader().load('/assets/depth-color.jpg', (texture) => {
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  uniforms.uTex.value = texture;
  renderer.render(scene, camera); // one synchronous frame so the canvas is never blank
  renderer.setAnimationLoop(frame);
});
