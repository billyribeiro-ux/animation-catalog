/**
 * Film-style colour grade as a post pass.
 *
 * The scene renders clean into the composer; a ShaderPass between the RenderPass and the
 * OutputPass builds a graded copy in linear light — teal-lifted shadows, warm highlight
 * gain, an S-curve for contrast, a saturation lift and a vignette — and the scroll blends
 * raw toward graded in three staggered stages so each part of the grade reads on its own.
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
const LIFT = [-0.015, 0.008, 0.05]; // shadow lift as linear RGB offsets; -R +B cools the floor
const GAIN = [1.13, 1.0, 0.82];     // highlight gain; red above one, blue below warms the highs
const CONTRAST = 0.68;              // share of the S-curve that mixes in at full strength
const SATURATION = 1.18;            // saturation multiplier at full strength
const VIGNETTE = 0.6;               // corner falloff strength at full grade
const SHADOWS_AT = [0.0, 0.52];     // progress window over which the shadow lift arrives
const HIGHLIGHTS_AT = [0.3, 0.86];  // progress window over which the highlight gain arrives
const FINISH_AT = [0.52, 1.0];      // progress window over which contrast, saturation, vignette arrive
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0a0e');
scene.fog = new THREE.FogExp2('#0c0a0e', 0.058);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// A cyc-wall glow behind the subject, so the grade plays on a gradient rather than flat black.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 256;
glowCanvas.height = 128;
const glowCtx = glowCanvas.getContext('2d');
const glowGradient = glowCtx.createRadialGradient(150, 74, 8, 150, 74, 150);
glowGradient.addColorStop(0, '#382315');
glowGradient.addColorStop(0.55, '#161019');
glowGradient.addColorStop(1, '#0c0a0e');
glowCtx.fillStyle = glowGradient;
glowCtx.fillRect(0, 0, 256, 128);
const glowTexture = new THREE.CanvasTexture(glowCanvas);
glowTexture.colorSpace = THREE.SRGBColorSpace;
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(64, 28), new THREE.MeshBasicMaterial({ map: glowTexture, fog: false }));
backdrop.position.set(-1.5, 6.5, -12.5);
scene.add(backdrop);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0.5, 1.7, 6.8);

// The set: a thrown clay vessel right of centre, a dark-glazed companion left, on a wide stage.
const clay = new THREE.MeshStandardMaterial({ color: 0xcdbca6, roughness: 0.34, metalness: 0.04, envMapIntensity: 0.35 });
const glaze = new THREE.MeshStandardMaterial({ color: 0x2e3a3d, roughness: 0.22, metalness: 0.1, envMapIntensity: 0.6 });
const profile = [
  [0.02, 0], [0.5, 0.02], [0.72, 0.16], [0.82, 0.44], [0.72, 0.78],
  [0.46, 1.06], [0.4, 1.34], [0.52, 1.62], [0.6, 1.8], [0.55, 1.92], [0.44, 1.96],
].map(([x, y]) => new THREE.Vector2(x, y));
const vessel = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), clay);
scene.add(vessel);
const companion = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glaze);
companion.scale.setScalar(0.58);
companion.position.set(-2.7, 0, -1.3);
scene.add(companion);

const floor = new THREE.Mesh(new THREE.CircleGeometry(42, 48), new THREE.MeshStandardMaterial({ color: 0x181320, roughness: 0.42, metalness: 0.15, envMapIntensity: 0.3 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Soft contact pool under the vessel.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const shadowCtx = shadowCanvas.getContext('2d');
const shadowGradient = shadowCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
shadowGradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
shadowGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
shadowCtx.fillStyle = shadowGradient;
shadowCtx.fillRect(0, 0, 128, 128);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
contact.rotation.x = -Math.PI / 2;
contact.position.y = 0.012;
scene.add(contact);

const key = new THREE.DirectionalLight(0xffd7ae, 3.2);
key.position.set(4.2, 6.2, 3.4);
scene.add(key);
const pool = new THREE.SpotLight(0xffe2bd, 150, 32, 0.6, 0.7, 1.8);
pool.position.set(1.6, 7.6, 2.6);
pool.target.position.set(-0.3, 0, 0);
scene.add(pool, pool.target);
const rim = new THREE.PointLight(0x3fbfb2, 46, 30, 2);
rim.position.set(-5.2, 3.4, -4.2);
scene.add(rim);
const coolFill = new THREE.DirectionalLight(0x93a2c4, 0.55);
coolFill.position.set(-3.4, 2.2, 4.6);
scene.add(coolFill);
scene.add(new THREE.AmbientLight(0x241d2c, 1.7));

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uShadows: { value: 0 },
    uHighlights: { value: 0 },
    uFinish: { value: 0 },
    uLift: { value: new THREE.Vector3(...LIFT) },
    uGain: { value: new THREE.Vector3(...GAIN) },
    uContrast: { value: CONTRAST },
    uSaturation: { value: SATURATION },
    uVignette: { value: VIGNETTE },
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
    uniform float uShadows;
    uniform float uHighlights;
    uniform float uFinish;
    uniform vec3 uLift;
    uniform vec3 uGain;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 c = texel.rgb;

      // Lifted, cool shadows and warmed highlights, applied in linear light.
      vec3 graded = c + uLift * (1.0 - min(c, vec3(1.0))) * uShadows;
      float l = luma(clamp(graded, vec3(0.0), vec3(6.0)));
      graded *= mix(vec3(1.0), uGain, uHighlights * smoothstep(0.3, 1.15, l));

      // Soft S-curve for contrast, then a gentle saturation lift.
      vec3 s = clamp(graded, vec3(0.0), vec3(1.0));
      graded = mix(graded, s * s * (3.0 - 2.0 * s), uFinish * uContrast);
      graded = mix(vec3(luma(graded)), graded, 1.0 + uFinish * (uSaturation - 1.0));

      // Vignette closes the frame.
      vec2 d = vUv - 0.5;
      graded *= 1.0 - uFinish * uVignette * dot(d, d) * 1.9;

      gl_FragColor = vec4(graded, texel.a);
    }
  `,
};
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
composer.addPass(new OutputPass());

// Scroll drives one progress value; everything reads off it, so the stops are exact.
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
    note.style.transform = `translateY(${((1 - alpha) * 10).toFixed(2)}px)`;
  });
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const progress = move.progress;
  gradePass.uniforms.uShadows.value = smooth01((progress - SHADOWS_AT[0]) / (SHADOWS_AT[1] - SHADOWS_AT[0]));
  gradePass.uniforms.uHighlights.value = smooth01((progress - HIGHLIGHTS_AT[0]) / (HIGHLIGHTS_AT[1] - HIGHLIGHTS_AT[0]));
  gradePass.uniforms.uFinish.value = smooth01((progress - FINISH_AT[0]) / (FINISH_AT[1] - FINISH_AT[0]));
  vessel.rotation.y = -0.5 + Math.sin(t * 0.21) * 0.16;
  companion.rotation.y = 0.9 + Math.sin(t * 0.17 + 1.4) * 0.1;
  key.position.x = 4.2 + Math.sin(t * 0.27) * 0.7;
  rim.intensity = 46 + Math.sin(t * 1.7) * 5;
  camera.position.x = 0.5 + Math.sin(t * 0.16) * 0.15;
  camera.lookAt(-0.7, 1.0, 0);
  applyNotes(progress);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
