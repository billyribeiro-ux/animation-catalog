/**
 * Engraving line etching, printed by scroll.
 *
 * A full-screen quad renders the photograph as a banknote etching: fine lines run across
 * the frame, bow around local luminance slopes, and swell or thin with brightness, so
 * shadows merge into dense ink while highlights stay in sparse strokes. A faint
 * cross-hatch family reinforces the deep shadows with paper grain over everything.
 * Scroll progress pulls the impression: the ink sweeps left to right past a soft wet
 * edge while the line flow slides, and the un-etched remainder shows the flat photograph.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINES = 210; // etching lines across the frame height
const SWELL = 0.44; // how far line width follows luminance (0 sparse, 1 solid shadows)
const CURVE = 5.5; // how strongly lines bow around luminance slopes
const CROSSHATCH = 0.62; // strength of the secondary hatch in deep shadow
const FLOW = 14; // line-flow slides this many line periods across the scroll range
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const impressionEl = document.querySelector('[data-impression]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
blank.needsUpdate = true;

const uniforms = {
  uTex: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uProgress: { value: 0 },
  uLines: { value: LINES },
  uSwell: { value: SWELL },
  uCurve: { value: CURVE },
  uCross: { value: CROSSHATCH },
  uFlow: { value: FLOW },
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
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uCover;
    uniform float uAspect;
    uniform float uProgress;
    uniform float uLines;
    uniform float uSwell;
    uniform float uCurve;
    uniform float uCross;
    uniform float uFlow;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    // Ink coverage of one line family; phase carries the line pattern, w its half width.
    float lineInk(float phase, float w) {
      float f = fract(phase);
      float d = abs(f - 0.5);
      float aa = 0.09 + fwidth(phase) * 0.55;
      return 1.0 - smoothstep(w - aa, w + aa, d);
    }

    void main() {
      vec2 cuv = clamp((vUv - 0.5) * uCover + 0.5, 0.0, 1.0);
      float lum = texture2D(uTex, cuv).r;

      vec2 p = vUv * vec2(uAspect, 1.0);

      // Luminance slope bends the lines around the forms of the picture.
      float slope = texture2D(uTex, clamp(cuv + vec2(0.0, 0.016), 0.0, 1.0)).r
                  - texture2D(uTex, clamp(cuv - vec2(0.0, 0.016), 0.0, 1.0)).r;

      float flow = uProgress * uFlow;
      float phase = p.y * uLines + p.x * 1.6 + slope * uCurve * 6.2831853 + flow;
      float w = mix(0.05, 0.5, pow(lum, 1.35) * uSwell + lum * (1.0 - uSwell) * 0.35);
      float ink = lineInk(phase, w);

      // Secondary hatch at -75 degrees, living only in the deep shadows.
      float phase2 = (p.x * 0.2588 + p.y * -0.9659) * uLines * 1.45 + flow * 0.6 + 0.35;
      float w2 = mix(0.04, 0.42, (1.0 - lum) * uSwell);
      float hatch = lineInk(phase2, w2) * smoothstep(0.42, 0.16, lum) * uCross;
      ink = max(ink, hatch);

      // Paper and ink.
      vec3 paper = vec3(0.937, 0.91, 0.847);
      vec3 inkc = vec3(0.106, 0.157, 0.129);
      vec3 etch = mix(paper, inkc, ink * 0.92);
      etch *= 0.965 + 0.05 * hash(vUv * 820.0); // static paper grain

      // Flat photograph where the press has not yet printed, held toward paper so its
      // deep shadows read as a pale ghost print and never pool into a black blotch
      // under the copy before the etching arrives.
      float pl = mix(0.72, 1.0, pow(lum, 0.8));
      vec3 plain = vec3(pl) * vec3(0.98, 0.97, 0.94);
      plain *= 0.9 + 0.1 * hash(vUv * 820.0 + 3.7);

      // The impression sweeps in from the left past a soft wet edge.
      float edge = uProgress * 1.3 - 0.08;
      float printed = smoothstep(edge + 0.1, edge - 0.1, vUv.x);
      vec3 col = mix(plain, etch, printed);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function computeCover(tex) {
  const ia = tex.image.width / tex.image.height;
  const va = stage.clientWidth / stage.clientHeight;
  uniforms.uCover.value.set(va > ia ? 1 : va / ia, va > ia ? ia / va : 1);
}

new THREE.TextureLoader().load('/assets/depth-map.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  computeCover(tex);
  applyProgress(0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  uniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  if (uniforms.uTex.value.image) computeCover(uniforms.uTex.value);
});

function applyProgress(progress) {
  uniforms.uProgress.value = progress;
  impressionEl.textContent = String(Math.round(progress * 247)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + progress.toFixed(3) + ')';
  renderer.render(scene, camera);
}

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    applyProgress(self.progress);
  },
});

applyProgress(0);
