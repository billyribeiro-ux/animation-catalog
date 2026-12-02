/**
 * Duotone post pass.
 *
 * A bright geometric still life renders into a framed plate; a ShaderPass maps the
 * luminance of every pixel onto a two-ink ramp — deep indigo shadows, warm sand highlights —
 * and the scroll blends the full-colour render toward the print. The plate holds beside a
 * column of notes for the whole scrub, like a figure pinned while the story runs past.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHADOW_INK = '#211c46';    // the dark plate of the ramp
const HIGHLIGHT_INK = '#f4d7a8'; // the light plate of the ramp
const SOFT = 0.82;               // S-curve mixed into the tone before it picks up ink
const EXPOSURE = 1.0;            // renderer exposure; the plate reads like a lit studio
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = EXPOSURE;
plate.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8d1c3');
scene.fog = new THREE.FogExp2('#d8d1c3', 0.045);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 90);
camera.position.set(0, 2.4, 7.6);
camera.lookAt(0, 0.85, 0);

// Cyclorama: the floor shares the background colour so the seam never shows.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0xd8d1c3, roughness: 0.94, envMapIntensity: 0.25 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// A small Bauhaus still: primary colours so the loss of hue reads loudly.
const still = new THREE.Group();
const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.95, 48, 32), new THREE.MeshStandardMaterial({ color: 0xb23a2c, roughness: 0.36, envMapIntensity: 0.5 }));
sphere.position.set(-1.75, 0.95, 0.3);
const cube = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), new THREE.MeshStandardMaterial({ color: 0x2e4f9e, roughness: 0.4, envMapIntensity: 0.5 }));
cube.position.set(0.4, 0.675, -0.8);
cube.rotation.y = 0.52;
const cone = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.75, 48), new THREE.MeshStandardMaterial({ color: 0xd98e2b, roughness: 0.42, envMapIntensity: 0.5 }));
cone.position.set(1.95, 0.875, 0.2);
const finial = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 16, 48), new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.5, envMapIntensity: 0.5 }));
finial.position.set(0.4, 1.82, -0.8);
finial.rotation.x = Math.PI / 2;
still.add(sphere, cube, cone, finial);
scene.add(still);

// Soft contact shadows anchor the shapes to the floor.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shadowGradient = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
shadowGradient.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
shadowGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
shadowCtx.fillStyle = shadowGradient;
shadowCtx.fillRect(0, 0, 128, 128);
const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
[
  [-1.75, 0.3, 3.2],
  [0.4, -0.8, 3.0],
  [1.95, 0.2, 2.8],
].forEach(([x, z, size]) => {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = Math.random() * Math.PI;
  shadow.position.set(x, 0.012, z);
  scene.add(shadow);
});

const hemi = new THREE.HemisphereLight(0xfff7ea, 0xb6ab98, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
sun.position.set(4.6, 7, 3.6);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.addPass(new RenderPass(scene, camera));

const DuotoneShader = {
  name: 'DuotoneShader',
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 },
    uShadow: { value: new THREE.Color(SHADOW_INK) },
    uHighlight: { value: new THREE.Color(HIGHLIGHT_INK) },
    uSoft: { value: SOFT },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    uniform vec3 uShadow;
    uniform vec3 uHighlight;
    uniform float uSoft;
    varying vec2 vUv;

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float tone = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float t = clamp((tone - 0.03) / 0.9, 0.0, 1.0);
      t = mix(t, t * t * (3.0 - 2.0 * t), uSoft);
      vec3 duo = mix(uShadow, uHighlight, t);
      gl_FragColor = vec4(mix(c, duo, uAmount), 1.0);
    }
  `,
};
const duotonePass = new ShaderPass(DuotoneShader);
composer.addPass(duotonePass);
composer.addPass(new OutputPass());

const move = { progress: 0 };
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    move.progress = self.progress;
  },
});

const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const FADE = 0.07;
const WINDOWS = [
  [-1, 0.38],
  [0.42, 0.92],
  [0.93, 3],
];
function applyNotes(progress) {
  notes.forEach((note, index) => {
    const [inn, out] = WINDOWS[index];
    const alpha = Math.min(smooth01((progress - inn) / FADE), 1 - smooth01((progress - out) / FADE));
    note.style.opacity = alpha.toFixed(3);
    note.style.transform = `translateY(${((1 - alpha) * 8).toFixed(2)}px)`;
  });
  readout.textContent = `INK ${String(Math.round(progress * 100)).padStart(3, '0')}`;
}

function layout() {
  const width = Math.max(2, plate.clientWidth);
  const height = Math.max(2, plate.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
}
new ResizeObserver(layout).observe(plate);
layout();

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const progress = move.progress;
  duotonePass.uniforms.uAmount.value = progress;
  sun.position.x = 4.6 + Math.sin(t * 0.2) * 0.6;
  finial.rotation.z = t * 0.25;
  applyNotes(progress);
  composer.render();
});
