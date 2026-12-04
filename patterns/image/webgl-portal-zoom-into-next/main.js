/**
 * Portal zoom into the next photograph, on a fullscreen WebGL quad.
 *
 * The current photograph is drawn with cover-fit UVs. A doorway rectangle is outlined in
 * image space with an amber line, halo and lit interior. On click a timeline pushes a
 * virtual camera in: the sampled UV window shrinks around the doorway centre while the
 * crop centre drifts from the middle of the frame to the door. At full depth a light flash
 * covers the cut, the texture is swapped to the next photograph, and the camera eases back
 * out so the new picture ends filling the viewport. Each photograph has its own doorway.
 * Click anywhere to enter.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 3.2; // how deep the camera pushes in; the doorway is exactly the final window
const IN_TIME = 1.15; // seconds pushing in
const OUT_TIME = 1.5; // seconds drawing back out of the next photograph
const GLOW = 0.9; // idle doorway glow strength
const IMAGES = [
  '/assets/abstract-02.jpg',
  '/assets/abstract-08.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-05.jpg',
];
// Doorway centre per photograph, in cover-fit image UV. The half-size is derived from the
// viewport cover and ZOOM so the doorway exactly fills the frame at full depth.
const DOORS = [
  [0.62, 0.42],
  [0.38, 0.58],
  [0.56, 0.35],
  [0.34, 0.55],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const counter = document.querySelector('[data-counter]');
const pad = (n) => String(n).padStart(2, '0');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#14110d');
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

const coverFor = () => {
  const imageAspect = 1.6;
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

  uniform sampler2D uTex;
  uniform vec2 uCover;
  uniform float uZoom;
  uniform vec2 uCenter;
  uniform vec2 uDoor;
  uniform vec2 uDoorHalf;
  uniform float uGlow;
  uniform float uFlash;
  uniform float uVig;

  void main() {
    vec2 base = (vUv - 0.5) * uCover + 0.5;
    vec2 uv = uCenter + (base - uCenter) / uZoom;
    vec3 col = texture2D(uTex, uv).rgb;

    // Doorway outline, halo and a lit interior, drawn in image space so they sit on the
    // photograph and magnify with the zoom.
    vec2 q = abs(base - uDoor) - uDoorHalf;
    float dOut = length(max(q, 0.0));
    float dIn = min(max(q.x, q.y), 0.0);
    float d = dOut + dIn;
    float s = d * 55.0;
    float line = exp(-s * s);
    float h = max(d, 0.0) * 9.0;
    float halo = exp(-h * h);
    vec3 doorCol = vec3(0.941, 0.698, 0.408);
    col += doorCol * (line * 0.9 + halo * 0.5) * uGlow;
    float inside = exp(-((d * 8.0) * (d * 8.0)));
    col = mix(col, col * 1.14 + doorCol * 0.12, inside * uGlow * 0.7);

    // Speed vignette while the camera is moving.
    float vig = smoothstep(1.1, 0.25, length(vUv - 0.5)) * uVig;
    col *= 1.0 - vig * 0.5;

    // The flash covers the cut between the two photographs.
    col = mix(col, vec3(0.98, 0.93, 0.84), uFlash * 0.92);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const cover = coverFor();
const uniforms = {
  uTex: { value: textures[0] },
  uCover: { value: cover },
  uZoom: { value: 1 },
  uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  uDoor: { value: new THREE.Vector2(...DOORS[0]) },
  uDoorHalf: { value: new THREE.Vector2((0.5 * cover.x) / ZOOM, (0.5 * cover.y) / ZOOM) },
  uGlow: { value: GLOW },
  uFlash: { value: 0 },
  uVig: { value: 0 },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// cam.t is the drift from the frame centre to the current doorway; it eases up on the
// push-in and back down on the pull-out, so the centre always reads from DOORS[index].
const cam = { k: 1, t: 0 };
const fx = { glow: GLOW, flash: 0, vig: 0 };

const render = () => {
  const door = DOORS[index];
  uniforms.uZoom.value = cam.k;
  uniforms.uCenter.value.set(0.5 + (door[0] - 0.5) * cam.t, 0.5 + (door[1] - 0.5) * cam.t);
  uniforms.uDoor.value.set(door[0], door[1]);
  uniforms.uGlow.value = fx.glow;
  uniforms.uFlash.value = fx.flash;
  uniforms.uVig.value = fx.vig;
  renderer.render(scene, camera);
};

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const c = coverFor();
  uniforms.uCover.value.copy(c);
  uniforms.uDoorHalf.value.set((0.5 * c.x) / ZOOM, (0.5 * c.y) / ZOOM);
  render();
});

let index = 0;
let animating = false;

const timeline = gsap.timeline({
  paused: true,
  onUpdate: render,
  onComplete() {
    animating = false;
    render();
  },
});
timeline
  .to(cam, { k: ZOOM, ease: 'power2.in', duration: IN_TIME }, 0)
  .to(cam, { t: 1, ease: 'power1.inOut', duration: IN_TIME }, 0)
  .to(fx, { vig: 0.55, ease: 'power2.in', duration: IN_TIME * 0.8 }, 0)
  .to(fx, { glow: 0, ease: 'power2.in', duration: IN_TIME * 0.9 }, 0.1)
  .to(fx, { flash: 1, ease: 'power2.in', duration: 0.12 }, 0.44)
  .add(() => {
    // The cut: at full depth the doorway interior has become the next photograph.
    index = (index + 1) % textures.length;
    uniforms.uTex.value = textures[index];
  }, 0.53)
  .to(fx, { flash: 0, ease: 'power2.out', duration: 0.3 }, 0.58)
  .to(cam, { k: 1, ease: 'power2.inOut', duration: OUT_TIME }, 0.56)
  .to(cam, { t: 0, ease: 'power2.inOut', duration: OUT_TIME }, 0.56)
  .to(fx, { vig: 0, ease: 'power2.out', duration: OUT_TIME * 0.6 }, 0.56)
  .to(fx, { glow: GLOW, ease: 'power2.out', duration: 0.5 }, 1.7);

stage.addEventListener('click', () => {
  if (animating) return;
  animating = true;
  counter.textContent = pad((index + 1) % textures.length + 1);
  cam.k = 1;
  cam.t = 0;
  fx.glow = GLOW;
  fx.flash = 0;
  fx.vig = 0;
  timeline.restart();
});

renderer.setAnimationLoop(render);
render();
