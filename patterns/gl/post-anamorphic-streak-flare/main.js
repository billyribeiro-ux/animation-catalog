/**
 * Anamorphic streak flare. The night scene renders into a small target; a bright pass at
 * low resolution smears every highlight horizontally with an exponential kernel tinted
 * cobalt (the oval front element of a 2x anamorphic lens), and a composite adds the streak
 * back over the frame. The kernel sweeps plus/minus STREAK_LENGTH of the frame width, so
 * every hot source drags a full-width blue bar with a white-hot core. Scroll drives a
 * lateral dolly past practicable lamps; the streak breathes in length along the pass and
 * trails the direction of the move while scrolling.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;             // seconds the dolly lags behind the scroll
const STREAK_LENGTH = 0.4;     // streak half-length as a fraction of frame width
const BRIGHT_THRESHOLD = 0.6;  // display-space luma where the streak picks a highlight up
const GAIN = 2.0;              // streak intensity
const BREATHE = 0.25;          // how far the streak grows and shrinks over the pass
const DOLLY = 6.8;             // metres the camera travels sideways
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
scene.fog = new THREE.FogExp2('#04060c', 0.032);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 90);

const hot = (hex) => new THREE.MeshBasicMaterial({ color: hex });
const body = new THREE.MeshStandardMaterial({ color: 0x0d1120, metalness: 0.45, roughness: 0.4 });

// A dark monolith with one white-hot slit, plus practicable lamps on thin poles staggered in
// depth: the point sources the dolly sweeps past and the streaks drag out of.
const monolith = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.2, 1.15), body);
monolith.position.set(0, 3.1, 0);
scene.add(monolith);
const slit = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.9, 0.14), hot(0xffffff));
slit.position.set(0, 4.75, 0.64);
scene.add(slit);
const strip = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.13, 0.22), hot(0xffffff));
strip.position.set(0, 0.14, 0.78);
scene.add(strip);

// Sky gradient far behind the set for horizon depth.
const sky = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 70),
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying float vY;
      void main() {
        vY = uv.y;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vY;
      void main() {
        vec3 col = mix(vec3(0.003, 0.004, 0.010), vec3(0.010, 0.018, 0.042), smoothstep(0.18, 0.9, vY));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    fog: false,
  })
);
sky.position.set(0, 16, -30);
scene.add(sky);

const LAMPS = [
  [-5.2, 1.6, 3.2, 0xfff1d0],
  [-2.6, 2.4, -1.5, 0xe8f0ff],
  [1.8, 1.3, 4.2, 0xfff1d0],
  [4.4, 2.6, 0.5, 0xdfe9ff],
  [7.2, 1.9, 3.6, 0xfff1d0],
];
LAMPS.forEach(([x, h, z, hex]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, h, 8), body);
  pole.position.set(x, h / 2, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), hot(hex));
  bulb.position.set(x, h + 0.14, z);
  const glowLight = new THREE.PointLight(hex, 40, 22, 2);
  glowLight.position.copy(bulb.position);
  scene.add(pole, bulb, glowLight);
});

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 70),
  new THREE.MeshStandardMaterial({ color: 0x0a0e1a, metalness: 0.35, roughness: 0.42 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

scene.add(new THREE.AmbientLight(0x1c2334, 0.7));
const rim = new THREE.SpotLight(0x3a5cff, 400, 45, 0.55, 0.7, 2);
rim.position.set(-6, 7.5, 9.5);
rim.target = monolith;
scene.add(rim);
const warm = new THREE.PointLight(0xffb37a, 25, 30, 2);
warm.position.set(7, 4, 8);
scene.add(warm);

// Two small targets: the scene at 60%, the streak field at 32%, then one cheap composite.
function makeRT(scale) {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(renderer.domElement.width * scale)),
    Math.max(2, Math.round(renderer.domElement.height * scale)),
  );
}
let rtScene = makeRT(0.6);
let rtStreak = makeRT(0.22);

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const streakU = {
  tScene: { value: rtScene.texture },
  uStreak: { value: STREAK_LENGTH },
  uThreshold: { value: BRIGHT_THRESHOLD },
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
    uniform float uStreak;
    uniform float uThreshold;
    uniform float uGain;
    uniform vec3 uTint;
    uniform float uDrag;

    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      vec3 streak = vec3(0.0);
      for (int i = -36; i <= 36; i++) {
        float t = float(i) / 36.0;
        float off = (t - uDrag * 0.55 * (1.0 - t * t)) * uStreak;
        float w = exp(-t * t * 4.0);
        vec3 c = texture2D(tScene, vUv + vec2(off, 0.0)).rgb;
        float excess = max(luma(pow(c, vec3(0.4545))) - uThreshold, 0.0);
        vec3 tint = mix(vec3(1.0), uTint, smoothstep(0.0, 0.55, abs(t)));
        streak += tint * excess * w;
      }
      vec3 e = streak * uGain;
      e += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.01;
      gl_FragColor = vec4(e / (1.0 + e * 0.85), 1.0);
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
      // small cross-shaped smoothing of the streak field: hides tap-quantisation steps
      // and softens the slab edges of tall sources
      vec3 streak = texture2D(tStreak, vUv).rgb * 0.22;
      streak += texture2D(tStreak, vUv + vec2(0.004, 0.0)).rgb * 0.18;
      streak += texture2D(tStreak, vUv - vec2(0.004, 0.0)).rgb * 0.18;
      streak += texture2D(tStreak, vUv + vec2(0.008, 0.0)).rgb * 0.12;
      streak += texture2D(tStreak, vUv - vec2(0.008, 0.0)).rgb * 0.12;
      streak += texture2D(tStreak, vUv + vec2(0.0, 0.006)).rgb * 0.09;
      streak += texture2D(tStreak, vUv - vec2(0.0, 0.006)).rgb * 0.09;
      float bl = dot(base, vec3(0.33));
      vec3 col = base + streak * (0.65 + 0.8 * bl) + uTint * 0.02 * (1.0 - bl);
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
      const width = Math.round(28 * (0.9 + BREATHE * breathe) * (STREAK_LENGTH / 0.34));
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
  camera.lookAt((p - 0.5) * 0.5, 2.7, 0);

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
  rtStreak = makeRT(0.22);
  streakU.tScene.value = rtScene.texture;
  compU.tScene.value = rtScene.texture;
  compU.tStreak.value = rtStreak.texture;
});
