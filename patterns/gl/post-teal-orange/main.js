/**
 * Teal and orange blockbuster grade as a post pass.
 *
 * A night scene is lit on purpose: cold moonlight for the shadows, amber practicals for the
 * highlights. A ShaderPass between the RenderPass and the OutputPass tints the dark pixels
 * toward teal and the bright pixels toward orange with luminance-weighted multipliers, then
 * adds contrast and saturation — and the scroll mixes the graded look in from zero, so the
 * neutral frame and the genre frame are the same shot.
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
const TEAL_TINT = [0.66, 1.06, 1.2];    // multiplies the shadow range at full strength
const ORANGE_TINT = [1.3, 1.04, 0.72];  // multiplies the highlight range at full strength
const CONTRAST = 0.72;                  // S-curve share at full strength
const SATURATION = 1.14;                // saturation multiplier at full strength
const PRACTICAL_COUNT = 5;              // amber posts along the run
const DRIFT = 0.1;                      // slow sway of the hull, radians over time
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const notes = [...document.querySelectorAll('[data-note]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b10');
scene.fog = new THREE.FogExp2('#070b10', 0.06);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 1.8, 9.2);

// Wet street, a chrome hull, amber practicals on posts — lit for the split before grading it.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshStandardMaterial({ color: 0x0e141b, roughness: 0.3, metalness: 0.6, envMapIntensity: 0.4 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const hull = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.0, 2.0), new THREE.MeshStandardMaterial({ color: 0xaeb6bd, metalness: 1, roughness: 0.16, envMapIntensity: 0.9 }));
body.position.y = 0.55;
const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.5, 1.5), new THREE.MeshStandardMaterial({ color: 0x10161d, metalness: 0.9, roughness: 0.08, envMapIntensity: 0.8 }));
canopy.position.set(0, 1.3, -0.1);
hull.add(body, canopy);
hull.rotation.y = 0.35;
scene.add(hull);

const postGeometry = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8);
const orbGeometry = new THREE.SphereGeometry(0.16, 16, 12);
const postMaterial = new THREE.MeshStandardMaterial({ color: 0x1a222b, roughness: 0.6, metalness: 0.4 });
const orbMaterial = new THREE.MeshStandardMaterial({ color: 0x241005, emissive: 0xff8a3d, emissiveIntensity: 3.4, roughness: 0.4 });
for (let index = 0; index < PRACTICAL_COUNT; index++) {
  const z = -8 + index * 4;
  const post = new THREE.Mesh(postGeometry, postMaterial);
  post.position.set(3.7, 0.55, z);
  const orb = new THREE.Mesh(orbGeometry, orbMaterial);
  orb.position.set(3.7, 1.16, z);
  scene.add(post, orb);
  if (index % 2 === 0) {
    const lamp = new THREE.PointLight(0xff8a3d, 28, 17, 2);
    lamp.position.set(3.5, 1.3, z);
    scene.add(lamp);
  }
}

const moon = new THREE.DirectionalLight(0x7fa8c8, 1.0);
moon.position.set(-6, 9, -7);
scene.add(moon);
scene.add(new THREE.AmbientLight(0x141c26, 1.2));

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const TealOrangeShader = {
  name: 'TealOrangeShader',
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
    uTeal: { value: new THREE.Vector3(...TEAL_TINT) },
    uOrange: { value: new THREE.Vector3(...ORANGE_TINT) },
    uContrast: { value: CONTRAST },
    uSaturation: { value: SATURATION },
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
    uniform float uStrength;
    uniform vec3 uTeal;
    uniform vec3 uOrange;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 c = texel.rgb;
      float l = luma(c);

      // Luminance-weighted split tone: teal into the darks, orange into the brights.
      vec3 graded = c;
      graded *= mix(vec3(1.0), uTeal, 1.0 - smoothstep(0.0, 0.52, l));
      graded *= mix(vec3(1.0), uOrange, smoothstep(0.42, 1.1, l));

      // Contrast and saturation finish the genre.
      vec3 s = clamp(graded, vec3(0.0), vec3(1.0));
      graded = mix(graded, s * s * (3.0 - 2.0 * s), uContrast);
      graded = mix(vec3(luma(graded)), graded, uSaturation);

      gl_FragColor = vec4(mix(c, graded, uStrength), texel.a);
    }
  `,
};
const gradePass = new ShaderPass(TealOrangeShader);
composer.addPass(gradePass);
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
    note.style.transform = `translateY(${((1 - alpha) * 10).toFixed(2)}px)`;
  });
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const progress = move.progress;
  gradePass.uniforms.uStrength.value = progress;
  hull.rotation.y = 0.35 + Math.sin(t * 0.2) * DRIFT;
  camera.position.x = Math.sin(t * 0.14) * 0.4;
  camera.lookAt(0, 0.9, -1);
  applyNotes(progress);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
