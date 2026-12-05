/**
 * Fogged glass wipe. The scene behind the glass — a bakery window with its lettering — is
 * rasterised once to a canvas texture. A second canvas keeps the wipe mask: pointer strokes
 * stamp soft elongated brushes into it, the way a finger clears breath fog. A full-screen
 * shader mixes a heavy frost (wide blur, milky haze, drifting condensation speckle) against
 * the sharp scene, refracts the scene along the mask gradient at the wipe's edge and adds a
 * bright clearing rim where the finger has just passed.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH = 58; // wipe brush radius in mask pixels
const HAZE = 0.5; // opacity of the milky condensation layer
const REFRACT = 0.06; // scene distortion along the wipe edge
const CLEAR_SHARP = 0.45; // mask level at which the scene reads fully sharp
const SCENE_W = 1536;
const SCENE_H = 864;
const MASK_W = 640;
const MASK_H = 360;
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-glass]');
const canvas = document.querySelector('[data-scene]');

function drawSceneTexture() {
  const c = document.createElement('canvas');
  c.width = SCENE_W;
  c.height = SCENE_H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, SCENE_H);
  grad.addColorStop(0, '#6b4630');
  grad.addColorStop(0.55, '#54341f');
  grad.addColorStop(1, '#33200f');
  g.fillStyle = grad;
  g.fillRect(0, 0, SCENE_W, SCENE_H);
  const glow = g.createRadialGradient(SCENE_W * 0.42, SCENE_H * 0.46, 40, SCENE_W * 0.42, SCENE_H * 0.46, 640);
  glow.addColorStop(0, 'rgba(255, 202, 128, 0.55)');
  glow.addColorStop(1, 'rgba(255, 202, 128, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, SCENE_W, SCENE_H);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.letterSpacing = '12px';
  g.fillStyle = '#f4d3a0';
  g.font = "500 30px 'Inter Var', sans-serif";
  g.fillText('LAUGESEN & CO — BAKERS SINCE 1911', SCENE_W / 2 + 6, 205);
  g.letterSpacing = '0px';
  g.fillStyle = '#fff4dd';
  g.font = "900 250px 'Mona Sans Var', 'Inter Var', sans-serif";
  g.fillText('FRESH', SCENE_W / 2, 445);
  g.fillStyle = '#ffd9a0';
  g.font = "italic 400 58px 'Lora Var', Georgia, serif";
  g.fillText('baked before the street wakes', SCENE_W / 2, 575);
  g.fillStyle = 'rgba(255, 214, 150, 0.6)';
  g.fillRect(SCENE_W / 2 - 220, 632, 440, 2);
  g.letterSpacing = '8px';
  g.fillStyle = '#e6bd85';
  g.font = "500 26px 'Inter Var', sans-serif";
  g.fillText('OUT OF THE OVEN AT SIX', SCENE_W / 2 + 4, 700);
  const vig = g.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.3, SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.85);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4, 2, 1, 0.5)');
  g.fillStyle = vig;
  g.fillRect(0, 0, SCENE_W, SCENE_H);
  return c;
}

const sceneCanvas = drawSceneTexture();
const sceneTex = new THREE.CanvasTexture(sceneCanvas);
sceneTex.minFilter = THREE.LinearFilter;
sceneTex.generateMipmaps = false;

const maskCanvas = document.createElement('canvas');
maskCanvas.width = MASK_W;
maskCanvas.height = MASK_H;
const mg = maskCanvas.getContext('2d');
mg.fillStyle = '#000';
mg.fillRect(0, 0, MASK_W, MASK_H);
mg.globalCompositeOperation = 'lighter';
const maskTex = new THREE.CanvasTexture(maskCanvas);
maskTex.minFilter = THREE.LinearFilter;
maskTex.generateMipmaps = false;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uScene: { value: sceneTex },
  uMask: { value: maskTex },
  uTexel: { value: new THREE.Vector2(1 / SCENE_W, 1 / SCENE_H) },
  uTime: { value: 0 },
  uHaze: { value: HAZE },
  uRefract: { value: REFRACT },
  uClear: { value: CLEAR_SHARP },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uScene;
    uniform sampler2D uMask;
    uniform vec2 uTexel;
    uniform float uTime;
    uniform float uHaze;
    uniform float uRefract;
    uniform float uClear;

    float vhash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(vhash(i), vhash(i + vec2(1.0, 0.0)), u.x), mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    vec3 blurScene(vec2 uv, float r) {
      vec3 s = texture2D(uScene, uv).rgb;
      s += texture2D(uScene, uv + vec2(1.0, 0.0) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(0.71, 0.71) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(0.0, 1.0) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(-0.71, 0.71) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(-1.0, 0.0) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(-0.71, -0.71) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(0.0, -1.0) * uTexel * r).rgb;
      s += texture2D(uScene, uv + vec2(0.71, -0.71) * uTexel * r).rgb;
      return s / 9.0;
    }

    void main() {
      vec2 uv = vUv;
      float m = texture2D(uMask, uv).r;
      float mx1 = texture2D(uMask, uv + vec2(uTexel.x * 3.0, 0.0)).r;
      float mx2 = texture2D(uMask, uv - vec2(uTexel.x * 3.0, 0.0)).r;
      float my1 = texture2D(uMask, uv + vec2(0.0, uTexel.y * 3.0)).r;
      float my2 = texture2D(uMask, uv - vec2(0.0, uTexel.y * 3.0)).r;
      vec2 grad = clamp(vec2(mx1 - mx2, my1 - my2), vec2(-1.0), vec2(1.0));

      vec3 sharp = texture2D(uScene, uv + grad * uRefract).rgb;
      float r = 1.0 - m;
      vec3 bl = blurScene(uv, 10.0 + 70.0 * r);
      float speck = vhash(floor(uv * vec2(760.0, 428.0)) + floor(uTime * 2.0) * 0.617);
      float blob = vnoise(uv * vec2(5.0, 3.0) + uTime * 0.015);
      vec3 fogged = mix(bl, vec3(0.84, 0.86, 0.88), uHaze * r);
      fogged += (speck - 0.5) * 0.09 * r;
      fogged = mix(fogged, vec3(0.9, 0.91, 0.92), blob * 0.22 * r);
      float cleared = smoothstep(0.05, uClear, m);
      vec3 col = mix(fogged, sharp, cleared);
      float rim = smoothstep(0.02, 0.18, m) * (1.0 - smoothstep(0.3, 0.62, m));
      col += vec3(0.75, 0.85, 0.95) * rim * 0.22;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Finger wipe: stamp soft, motion-stretched brushes along the pointer's path.
let last = null;
window.addEventListener('pointermove', (e) => {
  const x = (e.clientX / window.innerWidth) * MASK_W;
  // The mask canvas shares the scene's orientation (drawing y 0 = top of the glass);
  // the texture upload flips v, so the stamp must use screen-down y, not flipped y.
  const y = (e.clientY / window.innerHeight) * MASK_H;
  if (!last) last = [x, y];
  const dx = x - last[0];
  const dy = y - last[1];
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 8));
  const speed = Math.min(2.4, dist / 12);
  const ang = Math.atan2(dy, dx);
  for (let i = 1; i <= steps; i++) {
    const bx = last[0] + (dx * i) / steps;
    const by = last[1] + (dy * i) / steps;
    mg.save();
    mg.translate(bx, by);
    mg.rotate(ang);
    mg.scale(1 + speed * 0.55, Math.max(0.6, 1 - speed * 0.12));
    const rg = mg.createRadialGradient(0, 0, 0, 0, 0, BRUSH);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.6, 'rgba(255,255,255,0.95)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    mg.fillStyle = rg;
    mg.beginPath();
    mg.arc(0, 0, BRUSH, 0, 6.2831853);
    mg.fill();
    mg.restore();
  }
  last = [x, y];
  maskTex.needsUpdate = true;
});
window.addEventListener('pointerleave', () => {
  last = null;
});

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  uniforms.uTime.value += dt;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
renderer.render(scene, camera);
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});
