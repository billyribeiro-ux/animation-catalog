/**
 * Directional motion streak. A full-viewport shader plane samples the image 16 times along
 * the x axis with gaussian weights. During a transition the streak amount follows a sine
 * envelope that peaks as the two images crossfade, so each look sweeps into the next with
 * a horizontal motion blur instead of a cut or a dissolve.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGES = [
  { src: '/assets/abstract-01.jpg', title: 'Fog line' },
  { src: '/assets/abstract-04.jpg', title: 'Field signal' },
  { src: '/assets/abstract-05.jpg', title: 'Ember pass' },
];
const DURATION = 2.6; // seconds a transition runs
const MAX_STREAK = 0.016; // uv units between neighbouring taps at peak streak
const TAPS = 16; // samples along the streak axis
const IMAGE_ASPECT = 1.6; // 1600 x 1000 source assets
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const title = document.querySelector('[data-title]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
camera.position.z = 1;

const uniforms = {
  uFrom: { value: null },
  uTo: { value: null },
  uProgress: { value: 1 },
  uDir: { value: 1 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uImageAspect: { value: IMAGE_ASPECT },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    uniform float uAspect;
    uniform float uImageAspect;
    void main() {
      // Cover-fit: crop the longer relative axis so the photo fills the frame undistorted.
      vec2 centered = uv - 0.5;
      float r = uAspect / uImageAspect;
      if (r > 1.0) centered.y *= 1.0 / r; else centered.x *= r;
      vUv = centered + 0.5;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform float uProgress;
    uniform float uDir;

    vec4 streaked(sampler2D tex, vec2 uv, vec2 tapStep) {
      vec4 acc = vec4(0.0);
      float weight = 0.0;
      for (int i = 0; i < ${TAPS}; i++) {
        float t = float(i) - float(${TAPS} - 1) * 0.5;
        float w = exp(-(t * t) / 18.0);
        acc += texture2D(tex, uv + t * tapStep) * w;
        weight += w;
      }
      return acc / weight;
    }

    void main() {
      float env = pow(sin(clamp(uProgress, 0.0, 1.0) * 3.14159265), 1.1);
      vec2 tapStep = vec2(env * ${MAX_STREAK} * uDir, 0.0);
      float zoom = 1.0 + env * 0.08;
      vec2 uv = (vUv - 0.5) / zoom + 0.5;
      vec4 from = streaked(uFrom, uv, tapStep);
      vec4 to = streaked(uTo, uv, tapStep);
      gl_FragColor = mix(from, to, smoothstep(0.2, 0.8, uProgress));
    }
  `,
});

const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(plane);

const loader = new THREE.TextureLoader();
const textures = await Promise.all(IMAGES.map((look) => loader.loadAsync(look.src)));

let current = 0;
let direction = 1;
let tween = null;

function go() {
  const next = (current + 1) % textures.length;
  uniforms.uFrom.value = textures[current];
  uniforms.uTo.value = textures[next];
  uniforms.uDir.value = direction;
  direction *= -1;
  uniforms.uProgress.value = 0;
  if (tween) tween.kill();
  tween = gsap.to(uniforms.uProgress, { value: 1, duration: DURATION, ease: 'power2.inOut' });
  current = next;
  counter.textContent = `0${current + 1} / 0${textures.length}`;
  title.textContent = IMAGES[current].title;
}

document.querySelector('[data-next]').addEventListener('click', go);

uniforms.uFrom.value = textures[0];
uniforms.uTo.value = textures[0];
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

gsap.ticker.add(() => renderer.render(scene, camera));

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
