/**
 * Photocopier threshold pass. The studio still life renders into a small offscreen target,
 * then one full-screen pass thresholds it into ink on paper: the scanner lamp sweeps down
 * with the scroll, scanlines jitter between roller grips, a misregistered ghost of the print
 * trails behind, and the midtones dissolve into speckle as the copies degrade.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;                   // seconds the copy lags behind the scroll
const THRESHOLD = 0.52;              // display-space luma that separates ink from paper
const DITHER = 0.24;                 // speckle amplitude in the midtones
const GHOST_OFFSET = [0.007, 0.004]; // misregistration of the faint second print
const JITTER = 0.012;                // base horizontal line jitter
const RT_SCALE = 0.62;               // resolution fraction of the copier's target
const PAPER = '#f4f1e8';
const INK = '#181410';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const scanEl = document.querySelector('[data-scan]');
const passEl = document.querySelector('[data-pass]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e7e4dc');
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.1, 8.2);

// The still life: dark ceramic pieces on a light cyclorama, plus mid-grey pieces so the
// copier has midtones to dissolve into speckle.
const still = new THREE.Group();
still.position.x = 1.35; // keep the dark pieces right of the copy column
const dark = new THREE.MeshStandardMaterial({ color: 0x23201b, roughness: 0.45, metalness: 0.05 });
const mid = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.62 });
const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 2.6, 48), dark);
shell.position.set(0.5, 1.3, 0);
const orb = new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 32), mid);
orb.position.set(1.9, 1.05, 0.6);
const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 40), dark);
cone.position.set(3.15, 1.2, -0.8);
const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.2), mid);
slab.position.set(0.2, 0.45, -2.4);
slab.rotation.y = 0.5;
still.add(shell, orb, cone, slab);
scene.add(still);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0xdcd9d0, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshStandardMaterial({ color: 0xe3e0d8, roughness: 1 }));
wall.position.set(0, 10, -13);
scene.add(wall);

scene.add(new THREE.AmbientLight(0xffffff, 1.8));
const key = new THREE.DirectionalLight(0xfff6e8, 2.6);
key.position.set(5, 8, 6);
scene.add(key);
const rim = new THREE.DirectionalLight(0xe8f0ff, 0.8);
rim.position.set(-6, 4, 3);
scene.add(rim);

// The copier's small sensor and the full-screen develop pass.
function makeRT() {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(window.innerWidth * RT_SCALE)),
    Math.max(2, Math.round(window.innerHeight * RT_SCALE)),
  );
}
let rt = makeRT();

const uniforms = {
  tScene: { value: rt.texture },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uProgress: { value: 0 },
  uThreshold: { value: THRESHOLD },
  uDither: { value: DITHER },
  uGhost: { value: new THREE.Vector2(GHOST_OFFSET[0], GHOST_OFFSET[1]) },
  uJitter: { value: JITTER },
  uScanY: { value: 1.2 },
  uPaper: { value: new THREE.Color(PAPER) },
  uInk: { value: new THREE.Color(INK) },
};
const post = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform vec2 uRes;
    uniform float uProgress;
    uniform float uThreshold;
    uniform float uDither;
    uniform vec2 uGhost;
    uniform float uJitter;
    uniform float uScanY;
    uniform vec3 uPaper;
    uniform vec3 uInk;

    float hash21(vec2 p) {
      p = fract(p * 0.3183099 + vec2(0.71, 0.113));
      p *= 17.0;
      return fract(p.x * p.y * (p.x + p.y));
    }
    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      float roll = floor(uProgress * 22.0); // the rollers re-grip as the copy advances
      vec2 uv = vUv;
      float line = floor(uv.y * uRes.y / 3.0);
      uv.x += (hash21(vec2(line, roll)) - 0.5) * uJitter * (0.4 + uProgress * 1.7);

      // the lamp lifts the paper at its bar and drags a darker, freshly-inked tail above it
      float lamp = exp(-abs(uv.y - uScanY) * 22.0) * 0.22;
      float tail = -exp(-max(uv.y - uScanY, 0.0) * 9.0) * 0.15;
      float edge = smoothstep(0.42, 0.72, length((vUv - 0.5) * vec2(1.12, 1.0))) * 0.1;

      vec3 a = pow(texture2D(tScene, uv).rgb, vec3(0.4545));
      vec3 b = pow(texture2D(tScene, uv + uGhost * (0.6 + uProgress)).rgb, vec3(0.4545));
      float ink = luma(a) + luma(b) * 0.16 + lamp + tail - edge;

      float grain = (hash21(floor(vUv * uRes * 0.75) + roll) - 0.5) * uDither;
      float white = step(uThreshold, ink + grain);
      vec3 col = mix(uInk, uPaper, white);
      col *= 0.97 + 0.05 * hash21(vUv * uRes + roll); // paper tooth
      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      scanEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      passEl.textContent = `0${Math.min(3, 1 + Math.floor(self.progress * 2.999))} / 03`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = move.progress;
  still.rotation.y = p * 0.3;
  camera.position.z = 9.0 - p * 0.7;
  camera.lookAt(0, 1.2, 0);
  uniforms.uProgress.value = p;
  uniforms.uScanY.value = 1.18 - Math.min(1, p * 1.08) * 1.4;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, postCam);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.dispose();
  rt = makeRT();
  uniforms.tScene.value = rt.texture;
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
