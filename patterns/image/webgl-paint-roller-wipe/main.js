/**
 * Paint-roller wipe on a fullscreen WebGL quad.
 *
 * The roller travels down the wall once. Its leading edge is scalloped by the ribs of the
 * sleeve, the band just behind the edge keeps a wet rib imprint with a specular ridge, and
 * further back the paint levels out into the next photograph. Click the wall to roll the
 * next coat.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for one full roll down the wall
const RIBS = 15; // ribs across the width of the roller
const TOOTH = 0.035; // depth of the scalloped edge, in UV units
const WET = 0.26; // height of the wet band that keeps the rib imprint
const IMAGES = [
  '/assets/abstract-02.jpg',
  '/assets/abstract-07.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-01.jpg',
];
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setClearColor('#d9d0bf');
wall.appendChild(renderer.domElement);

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

// Cover-fit against the wall element's own box, not the window.
const size = () => ({
  w: Math.max(1, wall.clientWidth),
  h: Math.max(1, wall.clientHeight),
});

const coverFor = (tex) => {
  const img = tex.image;
  const imageAspect = img.width / img.height;
  const viewAspect = size().w / size().h;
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
  uniform float uRibs;
  uniform float uTooth;
  uniform float uWet;

  const float TAU = 6.28318530718;

  void main() {
    vec2 uvF = (vUv - 0.5) * uCoverFrom + 0.5;
    vec2 uvT = (vUv - 0.5) * uCoverTo + 0.5;
    vec3 from = texture2D(uFrom, uvF).rgb;
    vec3 to = texture2D(uTo, uvT).rgb;

    float rib = 0.5 + 0.5 * sin(vUv.x * uRibs * TAU);

    // Scalloped leading edge, rolled from the top down; paint lies above the edge.
    float edge = mix(1.0 + uWet + 0.03, -0.03, uProgress) + (rib - 0.5) * uTooth;
    float mask = smoothstep(0.0, 0.0035, vUv.y - edge);

    vec3 paint = mix(from, to, mask);

    // Wet band behind the edge keeps the rib imprint, then the paint levels out.
    float depth = vUv.y - edge;
    float wet = exp(-max(depth, 0.0) * 11.0) * mask;
    float s = depth * 60.0;
    float ridge = exp(-s * s) * mask;

    paint = mix(paint, to * (0.78 + 0.5 * rib), wet * 0.75);
    paint += vec3(1.0, 0.98, 0.94) * ridge * (0.22 + 0.3 * rib);

    gl_FragColor = vec4(paint, 1.0);
  }
`;

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uCoverFrom: { value: coverFor(textures[0]) },
  uCoverTo: { value: coverFor(textures[1]) },
  uProgress: { value: 0 },
  uRibs: { value: RIBS },
  uTooth: { value: TOOTH },
  uWet: { value: WET },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const render = () => renderer.render(scene, camera);

const resize = () => {
  const { w, h } = size();
  renderer.setSize(w, h);
  uniforms.uCoverFrom.value.copy(coverFor(uniforms.uFrom.value));
  uniforms.uCoverTo.value.copy(coverFor(uniforms.uTo.value));
  render();
};

new ResizeObserver(resize).observe(wall);
resize();

let index = 0;
let animating = false;
const state = { p: 0 };

wall.addEventListener('click', () => {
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
