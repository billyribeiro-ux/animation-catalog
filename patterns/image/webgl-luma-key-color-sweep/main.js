/**
 * Luma-key colour sweep on a fullscreen WebGL quad.
 *
 * A threshold front sweeps left to right across the plane. Each pixel compares its own
 * luminance against the front: bright pixels cross it early, dark ones late, so the swap
 * edge breaks up along the photograph's luminance instead of being a straight line. The
 * key colour rides just ahead of the front like a light bar, then the next photograph is
 * simply there. Click anywhere to run the key against the next image in the set.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds the key takes to cross the frame
const LEAD = 0.22; // how far luminance shifts a pixel's threshold
const SOFT = 0.05; // softness of the key boundary, in UV units
const TINT = 0.85; // strength of the key-colour bar riding the front
const KEY_COLOR = '#d6ff4f';
const IMAGES = [
  '/assets/abstract-03.jpg',
  '/assets/abstract-06.jpg',
  '/assets/abstract-01.jpg',
  '/assets/abstract-04.jpg',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#101014');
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

// Cover-fit: crop the 1.6-aspect photograph so it fills the viewport without distortion.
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
  uniform float uLead;
  uniform float uSoft;
  uniform float uTint;
  uniform vec3 uKeyColor;

  float luma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    vec2 uvF = (vUv - 0.5) * uCoverFrom + 0.5;
    vec2 uvT = (vUv - 0.5) * uCoverTo + 0.5;
    vec3 from = texture2D(uFrom, uvF).rgb;
    vec3 to = texture2D(uTo, uvT).rgb;

    float l = luma(from);
    float margin = uSoft * 0.5 + uLead * 0.6;
    float front = mix(1.0 + margin, -margin, uProgress);
    float d = vUv.x - front + (l - 0.5) * uLead;
    float mask = smoothstep(0.0, uSoft, d);

    vec3 keyed = mix(from, to, mask);

    // The key colour rides just ahead of the front like a light bar.
    float s = (d + 0.045) * 22.0;
    float band = exp(-s * s);
    keyed = mix(keyed, uKeyColor * (0.5 + 0.5 * l), band * uTint);
    keyed += uKeyColor * mask * 0.02;

    gl_FragColor = vec4(keyed, 1.0);
  }
`;

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uCoverFrom: { value: coverFor(textures[0]) },
  uCoverTo: { value: coverFor(textures[1]) },
  uProgress: { value: 0 },
  uLead: { value: LEAD },
  uSoft: { value: SOFT },
  uTint: { value: TINT },
  uKeyColor: { value: new THREE.Color(KEY_COLOR) },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const render = () => renderer.render(scene, camera);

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
