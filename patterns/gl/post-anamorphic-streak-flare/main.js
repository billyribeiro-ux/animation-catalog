/**
 * Anamorphic streak flare. The night scene renders into a small target; a bright pass at
 * low resolution smears every highlight horizontally with an exponential kernel tinted
 * cobalt (the oval front element of a 2x anamorphic lens), and a composite adds the streak
 * back over the frame. Scroll drives a lateral dolly; the streak breathes in length along
 * the pass and trails the direction of the move while scrolling.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;             // seconds the dolly lags behind the scroll
const STREAK_LENGTH = 0.34;    // streak half-length as a fraction of frame width
const BRIGHT_THRESHOLD = 0.6;  // display-space luma where the streak picks a highlight up
const GAIN = 2.6;              // streak intensity
const BREATHE = 0.3;           // how far the streak grows and shrinks over the pass
const DOLLY = 5.6;             // metres the camera travels sideways
const TINT = '#4f7dff';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const streakEl = document.querySelector('[data-streak]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060c');
scene.fog = new THREE.FogExp2('#04060c', 0.05);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);

const hot = (hex) => new THREE.MeshBasicMaterial({ color: hex });
const body = new THREE.MeshStandardMaterial({ color: 0x0b0e16, metalness: 0.5, roughness: 0.35 });

// A dark monolith with one white-hot slit, plus practicable lamps on thin poles: the point
// sources the dolly sweeps past and the streaks drag out of.
const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.6, 0.95), body);
monolith.position.set(0, 2.8, 0);
scene.add(monolith);
const slit = new THREE.Mesh(new THREE.BoxGeometry(0.07, 4.9, 0.12), hot(0xdfe9ff));
slit.position.set(0, 2.75, 0.52);
scene.add(slit);

[[-3.4, 1.5, 0xfff1d0], [-5.8, 2.2, 0xe8f0ff], [3.6, 1.9, 0xfff1d0], [6.1, 1.3, 0xdfe9ff], [8.4, 2.4, 0xfff1d0]].forEach(([x, h, hex]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 8), body);
  pole.position.set(x, h / 2, 1.4);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), hot(hex));
  bulb.position.set(x, h + 0.12, 1.4);
  scene.add(pole, bulb);
});

const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), new THREE.MeshStandardMaterial({ color: 0x05070d, metalness: 0.4, roughness: 0.45 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

scene.add(new THREE.AmbientLight(0x1c2334, 0.8));
const cool = new THREE.PointLight(0x2e4cff, 30, 40, 2);
cool.position.set(-4, 5, 7);
scene.add(cool);
const warm = new THREE.PointLight(0xffb37a, 12, 30, 2);
warm.position.set(6, 3, 6);
scene.add(warm);

// Two small targets: the scene at 60%, the streak field at 32%, then one cheap composite.
function makeRT(scale) {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(renderer.domElement.width * scale)),
    Math.max(2, Math.round(renderer.domElement.height * scale)),
  );
}
let rtScene = makeRT(0.6);
let rtStreak = makeRT(0.32);

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const streakU = {
  tScene: { value: rtScene.texture },
  uTexel: { value: new THREE.Vector2(1 / rtScene.width, 1 / rtScene.height) },
  uStreak: { value: STREAK_LENGTH },
  uThreshold: { value: Math.pow(BRIGHT_THRESHOLD, 2.2) },
  uGain: { value: GAIN },
  uTint: { value: new THREE.Color(TINT) },
  uDrag: { value: 0 },
};
const passScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
passScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: streakU,
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform vec2 uTexel;
    uniform float uStreak;
    uniform float uThreshold;
    uniform float uGain;
    uniform vec3 uTint;
    uniform float uDrag;

    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      vec3 streak = vec3(0.0);
      float wsum = 0.0;
      for (int i = -16; i <= 16; i++) {
        float t = float(i) / 16.0;
        float skew = t - uDrag * 0.34 * (1.0 - t * t);
        float w = exp(-t * t * 2.4);
        vec3 c = texture2D(tScene, vUv + vec2(skew * uStreak, 0.0) * uTexel).rgb;
        streak += uTint * max(luma(c) - uThreshold, 0.0) * w;
        wsum += w;
      }
      gl_FragColor = vec4(streak / wsum * uGain, 1.0);
    }
  `,
})));

const compU = {
  tScene: { value: rtScene.texture },
  tStreak: { value: rtStreak.texture },
  uTint: { value: new THREE.Color(TINT) },
};
const compScene = new THREE.Scene();
compScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: compU,
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform sampler2D tStreak;
    uniform vec3 uTint;

    void main() {
      vec3 base = pow(texture2D(tScene, vUv).rgb, vec3(0.4545));
      vec3 streak = texture2D(tStreak, vUv).rgb;
      float bl = dot(base, vec3(0.33));
      vec3 col = base + streak * (0.55 + 0.9 * bl) + uTint * 0.02 * (1.0 - bl);
      col = col / (1.0 + col * 0.12); // gentle shoulder so hot cores roll off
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
      const breathe = Math.sin(self.progress * Math.PI * 2 + 1.1);
      const width = Math.round(28 * (0.9 + BREATHE * breathe));
      streakEl.textContent = String(width).padStart(3, '0');
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

let lastP = 0;
let lastNow = 0;
let drag = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  const p = move.progress;
  const vel = (p - lastP) / dt;
  lastP = p;
  drag += (THREE.MathUtils.clamp(-vel * 2.4, -1, 1) - drag) * Math.min(1, dt * 5);

  camera.position.set(-DOLLY / 2 + p * DOLLY, 2.1 + Math.sin(p * Math.PI) * 0.35, 8.6);
  camera.lookAt(0, 2.6, 0);

  const breathe = Math.sin(p * Math.PI * 2 + 1.1);
  streakU.uStreak.value = STREAK_LENGTH * (0.9 + BREATHE * breathe);
  streakU.uGain.value = GAIN * (0.95 + BREATHE * 0.5 * Math.sin(p * Math.PI * 2 + 2.2));
  streakU.uDrag.value = drag;

  renderer.setRenderTarget(rtScene);
  renderer.render(scene, camera);
  renderer.setRenderTarget(rtStreak);
  renderer.render(passScene, postCam);
  renderer.setRenderTarget(null);
  renderer.render(compScene, postCam);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rtScene.dispose();
  rtStreak.dispose();
  rtScene = makeRT(0.6);
  rtStreak = makeRT(0.32);
  streakU.tScene.value = rtScene.texture;
  streakU.uTexel.value.set(1 / rtScene.width, 1 / rtScene.height);
  compU.tScene.value = rtScene.texture;
  compU.tStreak.value = rtStreak.texture;
});
