/**
 * VHS tracking glitch pass. A broadcast title card is drawn once to an offscreen canvas and
 * used as the scene background; the pass then re-rolls per-line tear noise six times a second,
 * sweeps two tracking bands across the frame pulling horizontal tears, splits the colour
 * channels inside the band and dusts the picture with static, dropout specks and a tape wobble.
 * Every artefact is a pure function of the wall clock, so the tape loops cleanly.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_SPEED = 0.21; // sweeps of the main tracking band per second
const BAND_WIDTH = 0.12; // softness of the tracking band
const TEAR = 0.055; // strongest horizontal tear inside the band
const NOISE = 0.055; // resting static over the whole frame
const WOBBLE = 0.0016; // resting tape wobble amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// The plate: a title card drawn to a canvas, later used as the scene background so the pass
// can tear the lettering itself.
const card = document.createElement('canvas');
card.width = 1600;
card.height = 900;

function drawCard() {
  const g = card.getContext('2d');
  g.fillStyle = '#0a0e1c';
  g.fillRect(0, 0, 1600, 900);
  const glow = g.createRadialGradient(800, 400, 120, 800, 430, 950);
  glow.addColorStop(0, 'rgba(38, 52, 96, 0.55)');
  glow.addColorStop(1, 'rgba(38, 52, 96, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 1600, 900);
  g.strokeStyle = 'rgba(214, 226, 255, 0.22)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(96, 172);
  g.lineTo(1504, 172);
  g.moveTo(96, 738);
  g.lineTo(1504, 738);
  g.stroke();
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#c9d6f2';
  g.font = '500 30px "Inter Var"';
  g.letterSpacing = '10px';
  g.fillText('CHANNEL 03', 96, 126);
  g.fillStyle = '#ff3b30';
  g.beginPath();
  g.arc(1408, 114, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e8eefc';
  g.fillText('REC', 1440, 126);
  g.textAlign = 'center';
  g.fillStyle = '#f2f6ff';
  g.font = '700 148px "Mona Sans Var"';
  g.letterSpacing = '4px';
  g.fillText('AFTER HOURS', 800, 452);
  g.font = 'italic 400 40px "Lora Var"';
  g.letterSpacing = '1px';
  g.fillStyle = '#9fb4e6';
  g.fillText('a late-night broadcast, recorded off-air', 800, 542);
  g.textAlign = 'left';
  g.fillStyle = '#e8eefc';
  g.font = '500 44px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.letterSpacing = '6px';
  g.fillText('00:13:37:04', 96, 816);
  g.fillStyle = '#8fa4d8';
  g.font = '600 26px "Inter Var"';
  g.letterSpacing = '4px';
  g.fillText('SP · Hi-Fi STEREO', 96, 862);
  g.textAlign = 'right';
  g.fillText('TAPE 114 · JUL 1994', 1504, 862);
}

drawCard();
const plate = new THREE.CanvasTexture(card);
plate.colorSpace = THREE.SRGBColorSpace;
plate.anisotropy = 4;
document.fonts.ready.then(() => {
  drawCard();
  plate.needsUpdate = true;
});

const tape = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uBandSpeed: { value: BAND_SPEED },
    uBandWidth: { value: BAND_WIDTH },
    uTear: { value: TEAR },
    uNoise: { value: NOISE },
    uWobble: { value: WOBBLE },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uBandSpeed;
    uniform float uBandWidth;
    uniform float uTear;
    uniform float uNoise;
    uniform float uWobble;

    float hash(vec2 v) {
      return fract(sin(dot(v, vec2(41.31, 289.17))) * 45758.5453);
    }

    void main() {
      float t = uTime;
      vec2 uv = vUv;
      float roll = floor(t * 6.0);
      float bc = 1.0 - fract(t * uBandSpeed);
      float band = smoothstep(uBandWidth, 0.0, abs(uv.y - bc));
      float bc2 = fract(t * 0.3 + 0.4);
      float band2 = smoothstep(0.05, 0.0, abs(uv.y - bc2));
      float lineNoise = hash(vec2(floor(uv.y * 240.0), roll));
      float shift = (lineNoise - 0.5) * (0.004 + band * uTear + band2 * 0.016);
      shift += sin(uv.y * 9.0 + t * 3.1) * uWobble;
      uv.x = fract(uv.x + shift);
      uv.y += band * 0.006 * sin(uv.x * 42.0 + t * 18.0);
      float ca = 0.0018 + band * 0.011;
      vec3 col;
      col.r = texture2D(tDiffuse, fract(uv + vec2(ca, 0.0))).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, fract(uv - vec2(ca, 0.0))).b;
      float n = hash(vUv * uRes * 0.75 + vec2(fract(t * 7.3) * 91.0, fract(t * 5.1) * 53.0));
      col = mix(col, vec3(n), clamp(uNoise + band * 0.35, 0.0, 1.0));
      col += vec3(0.55, 0.58, 0.62) * band * band * (0.1 + 0.25 * lineNoise);
      col *= 0.9 + 0.1 * sin(vUv.y * 720.0);
      float speck = step(0.9985, hash(vUv * vec2(311.0, 197.0) + roll)) * band2;
      col = mix(col, vec3(0.9), speck * 0.8);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const scene = new THREE.Scene();
scene.background = plate;
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const tapePass = new ShaderPass(tape);
composer.addPass(tapePass);
composer.addPass(new OutputPass());

renderer.setAnimationLoop((ms) => {
  tapePass.uniforms.uTime.value = ms / 1000;
  composer.render();
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  tape.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
