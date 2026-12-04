/**
 * Truchet tile wipe. The print is a WebGL plane running a truchet shader: a grid of square
 * tiles, each carrying two quarter-circle pipes in a hash-chosen orientation, etched faintly
 * over the photograph. A click floods a diagonal tide across the grid — tiles flip to the
 * next photograph in scan order with per-tile jitter, and the pipes glow vermilion inside
 * the band of tiles that is currently crossing. gsap tweens uProgress over ~2.4 seconds.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOOD = 2.4; // seconds for the tide to cross the grid
const EASE = 'power1.inOut';
const GRID_X = 24; // tiles across
const GRID_Y = 15; // tiles down
const PIPE_WIDTH = 0.075; // radius of the pipes, in tile units
const JITTER = 0.16; // per-tile randomness of the flood line
const PHOTOS = ['/assets/abstract-07.jpg', '/assets/abstract-03.jpg', '/assets/abstract-05.jpg'];
const TEX_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const fragmentShader = /* glsl */ `
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uProgress;
uniform float uTime;
uniform float uAspect;
uniform vec2 uGrid;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
vec2 coverUv(vec2 uv, float sa, float ta) {
  vec2 s = sa > ta ? vec2(1.0, ta / sa) : vec2(sa / ta, 1.0);
  return 0.5 + (uv - 0.5) * s;
}

void main() {
  vec2 tuv = coverUv(vUv, uAspect, ${TEX_ASPECT});
  vec2 p = tuv * uGrid;
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float h = hash21(cell);
  float d0 = min(abs(length(f) - 0.5), abs(length(f - vec2(1.0)) - 0.5));
  float d1 = min(abs(length(f - vec2(1.0, 0.0)) - 0.5), abs(length(f - vec2(0.0, 1.0)) - 0.5));
  float d = mix(d0, d1, step(0.5, h));
  float pipe = 1.0 - smoothstep(${PIPE_WIDTH}, ${PIPE_WIDTH} + 0.035, d);
  float sj = (cell.x + cell.y) / (uGrid.x + uGrid.y) + (hash21(cell + 7.3) - 0.5) * ${JITTER};
  float front = uProgress * 1.2 - 0.08;
  float state = step(sj, front);
  float band = smoothstep(front - 0.16, front - 0.12, sj) * (1.0 - smoothstep(front - 0.03, front, sj));
  vec3 photo = mix(texture2D(uTexA, tuv), texture2D(uTexB, tuv), state).rgb;
  vec3 col = mix(photo, vec3(0.09, 0.07, 0.05), pipe * 0.08);
  vec3 accent = vec3(0.79, 0.27, 0.11) * (1.05 + 0.35 * sin(uTime * 3.0 + h * 21.0));
  col = mix(col, accent, pipe * band * 0.95);
  gl_FragColor = vec4(col, 1.0);
}
`;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const mount = document.querySelector('[data-mount]');
const page = document.querySelector('[data-page]');
const canvas = document.querySelector('[data-canvas]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(mount.clientWidth, mount.clientHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexA: { value: null },
  uTexB: { value: null },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uAspect: { value: mount.clientWidth / mount.clientHeight },
  uGrid: { value: new THREE.Vector2(GRID_X, GRID_Y) },
};

const loader = new THREE.TextureLoader();
const textures = [];
let loaded = 0;
PHOTOS.forEach((src, index) => {
  loader.load(src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    textures[index] = texture;
    loaded++;
    if (loaded === PHOTOS.length) {
      uniforms.uTexA.value = textures[0];
      uniforms.uTexB.value = textures[1];
      renderer.render(scene, camera);
    }
  });
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })));

// Compile the shader up front so the first textured frame is cheap.
renderer.render(scene, camera);

let busy = false;
let cur = 0;
function flood() {
  if (busy || !uniforms.uTexA.value) return;
  busy = true;
  const next = (cur + 1) % textures.length;
  uniforms.uTexA.value = textures[cur];
  uniforms.uTexB.value = textures[next];
  uniforms.uProgress.value = 0;
  counter.innerHTML = `${pad(cur + 1)} <b>→</b> ${pad(next + 1)} / ${pad(textures.length)}`;
  gsap.to(uniforms.uProgress, {
    value: 1,
    duration: FLOOD,
    ease: EASE,
    onComplete() {
      cur = next;
      uniforms.uTexA.value = textures[cur];
      uniforms.uProgress.value = 0;
      busy = false;
      counter.innerHTML = `${pad(cur + 1)} <b>→</b> ${pad(((cur + 1) % textures.length) + 1)} / ${pad(textures.length)}`;
    },
  });
}
page.addEventListener('click', flood);

window.addEventListener('resize', () => {
  renderer.setSize(mount.clientWidth, mount.clientHeight, false);
  uniforms.uAspect.value = mount.clientWidth / mount.clientHeight;
  renderer.render(scene, camera);
});

renderer.setAnimationLoop((time) => {
  if (!uniforms.uTexA.value) return;
  uniforms.uTime.value = time / 1000;
  renderer.render(scene, camera);
});
