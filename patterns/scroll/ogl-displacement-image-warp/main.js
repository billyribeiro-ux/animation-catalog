/**
 * Displacement warp between two images on an OGL fullscreen triangle. One shared ripple
 * field displaces both plates in opposite phase; scroll raises the intensity, rotates the
 * ripple direction and crossfades plate A into plate B. A faint chromatic split rides the
 * same displacement vector. Cover-fit keeps the plates framed at any viewport aspect.
 */
import { Renderer, Camera, Program, Mesh, Triangle, TextureLoader, Vec2 } from 'ogl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const INTENSITY_MIN = 0.18; // warp strength at scroll 0
const INTENSITY_GAIN = 1.0; // extra strength added by scroll 1
const ANGLE_START = -0.9; // ripple direction at scroll 0, radians
const ANGLE_SPAN = 2.6; // how far the direction rotates over the scroll
const CHROMA = 0.3; // chromatic split, as a share of the displacement
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const warpEl = document.querySelector('[data-warp]');
const angleEl = document.querySelector('[data-angle]');

const renderer = new Renderer({ antialias: true, dpr: Math.min(window.devicePixelRatio, 1.5) });
renderer.setSize(frame.clientWidth, frame.clientHeight);
const gl = renderer.gl;
gl.clearColor(0.06, 0.06, 0.08, 1);
frame.appendChild(gl.canvas);

const camera = new Camera(gl, { fov: 35 });
camera.position.set(0, 0, 5);

const geometry = new Triangle(gl);

const vertex = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragment = /* glsl */ `
precision highp float;
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uProgress;
uniform float uTime;
uniform float uIntensity;
uniform float uAngle;
uniform vec2 uCover;
varying vec2 vUv;

float wave(vec2 uv) {
  vec2 d = vec2(cos(uAngle), sin(uAngle));
  float phase = dot(uv - 0.5, d) * 8.5 - uTime * 1.1;
  float radial = sin(length(uv - 0.5) * 10.0 - uTime * 1.6);
  return sin(phase) * 0.62 + radial * 0.38;
}

void main() {
  vec2 uv = (vUv - 0.5) * uCover + 0.5;
  float atten = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x)
              * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
  float r = wave(vUv) * atten;
  vec2 dir = vec2(cos(uAngle), sin(uAngle));
  float amp = uIntensity * 0.035 * (0.3 + 0.7 * uProgress);
  vec2 uvA = uv + dir * r * amp;
  vec2 uvB = uv - dir * r * amp;
  float ca = CHROMA_PLACEHOLDER * amp;
  vec3 colA = vec3(
    texture2D(uTexA, uvA + dir * ca).r,
    texture2D(uTexA, uvA).g,
    texture2D(uTexA, uvA - dir * ca).b);
  vec3 colB = vec3(
    texture2D(uTexB, uvB + dir * ca).r,
    texture2D(uTexB, uvB).g,
    texture2D(uTexB, uvB - dir * ca).b);
  float mixv = smoothstep(0.08, 0.92, uProgress);
  vec3 col = mix(colA, colB, mixv);
  col *= 1.0 - 0.32 * smoothstep(0.42, 0.85, length(vUv - 0.5));
  gl_FragColor = vec4(col, 1.0);
}
`.replace('CHROMA_PLACEHOLDER', String(CHROMA));

const uniforms = {
  uTexA: { value: TextureLoader.load(gl, { src: '/assets/abstract-01.jpg' }) },
  uTexB: { value: TextureLoader.load(gl, { src: '/assets/abstract-05.jpg' }) },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uIntensity: { value: INTENSITY_MIN },
  uAngle: { value: ANGLE_START },
  uCover: { value: new Vec2(1, 1) },
};

const program = new Program(gl, { vertex, fragment, uniforms });
const mesh = new Mesh(gl, { geometry, program, frustumCulled: false });

let coverDone = false;
function updateCover() {
  if (coverDone) return;
  const img = uniforms.uTexA.value.image;
  if (!img || !img.width) return;
  const imageAspect = img.width / img.height;
  const screenAspect = frame.clientWidth / Math.max(1, frame.clientHeight);
  if (imageAspect > screenAspect) uniforms.uCover.value.set(screenAspect / imageAspect, 1);
  else uniforms.uCover.value.set(1, imageAspect / screenAspect);
  coverDone = true;
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      state.p = self.progress;
      warpEl.textContent = String(Math.round((INTENSITY_MIN + state.p * INTENSITY_GAIN) * 100)).padStart(3, '0');
      const deg = Math.round((((ANGLE_START + state.p * ANGLE_SPAN) * 180) / Math.PI + 360) % 360);
      angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
    },
  },
});

function resize() {
  renderer.setSize(frame.clientWidth, frame.clientHeight);
  camera.perspective({ aspect: frame.clientWidth / Math.max(1, frame.clientHeight) });
  coverDone = false;
  updateCover();
}
window.addEventListener('resize', resize);

function tick(time) {
  uniforms.uProgress.value = state.p;
  uniforms.uIntensity.value = INTENSITY_MIN + state.p * INTENSITY_GAIN;
  uniforms.uAngle.value = ANGLE_START + state.p * ANGLE_SPAN;
  uniforms.uTime.value = time * 0.001;
  updateCover();
  renderer.render({ scene: mesh, camera });
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
