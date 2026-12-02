/**
 * Cross-zoom blur: a WebGL radial zoom-blur shader pulls the outgoing scene gently inward
 * with optical radial streaks while the incoming scene settles from slightly enlarged,
 * paired with matching DOM typography scale and crossfade.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the full cross-zoom radial blur transition
const ZOOM_OUT = 0.24; // inward zoom amount applied to the outgoing scene
const ZOOM_IN = 0.22; // initial enlargement the incoming scene settles down from
const BLUR_STRENGTH = 0.16; // radial blur streak length at peak transition velocity
const EASE = 'power2.inOut'; // optical ramp easing curve
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const copies = [...document.querySelectorAll('[data-copy]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const focal = document.querySelector('[data-focal]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const textures = [
  loader.load('/assets/abstract-05.jpg', onTextureReady),
  loader.load('/assets/abstract-01.jpg', onTextureReady),
];
textures.forEach((tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
});

const uniforms = {
  uTexFrom: { value: textures[0] },
  uTexTo: { value: textures[1] },
  uProg: { value: 0 },
  uZoomOut: { value: ZOOM_OUT },
  uZoomIn: { value: ZOOM_IN },
  uBlur: { value: BLUR_STRENGTH },
  uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
  uTexAspect: { value: 1600 / 1000 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTexFrom;
    uniform sampler2D uTexTo;
    uniform float uProg;
    uniform float uZoomOut;
    uniform float uZoomIn;
    uniform float uBlur;
    uniform float uAspect;
    uniform float uTexAspect;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv) {
      vec2 ratio = vec2(
        min(uAspect / uTexAspect, 1.0),
        min(uTexAspect / uAspect, 1.0)
      );
      return (uv - 0.5) * ratio + 0.5;
    }

    vec3 radialBlur(sampler2D tex, vec2 uv, float zoomScale, float blurAmt) {
      vec2 centered = (uv - 0.5) / zoomScale;
      vec2 baseUv = centered + 0.5;
      vec2 dir = centered * blurAmt;
      vec3 acc = vec3(0.0);
      float total = 0.0;
      for (int i = 0; i < 12; i++) {
        float k = float(i) / 11.0;
        float w = 1.0 - k * 0.65;
        vec2 tap = clamp(coverUv(baseUv - dir * k), 0.002, 0.998);
        acc += texture2D(tex, tap).rgb * w;
        total += w;
      }
      return acc / total;
    }

    void main() {
      float p = clamp(uProg, 0.0, 1.0);
      float peak = sin(p * 3.14159265);
      float blurNow = peak * peak * uBlur;

      // Outgoing zooms gently inward; incoming settles smoothly from slightly enlarged.
      float scaleFrom = 1.0 + p * uZoomOut;
      float scaleTo = 1.0 + (1.0 - p) * uZoomIn;

      vec3 colFrom = radialBlur(uTexFrom, vUv, scaleFrom, blurNow * 1.1);
      vec3 colTo = radialBlur(uTexTo, vUv, scaleTo, blurNow * 0.95);

      float blend = smoothstep(0.18, 0.82, p);
      vec3 color = mix(colFrom, colTo, blend);

      // Subtle optical brightness lift at peak velocity.
      color += vec3(0.04, 0.045, 0.055) * peak * peak;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

function renderNow() {
  renderer.render(scene, camera);
}

function onTextureReady() {
  renderNow();
}

// Render synchronously at startup so the first frame is always populated.
renderNow();

let activeIndex = 0;
let tween = null;

function crossZoomTo(nextIndex) {
  if (tween) tween.kill();

  const fromIdx = activeIndex;
  uniforms.uTexFrom.value = textures[fromIdx];
  uniforms.uTexTo.value = textures[nextIndex];
  uniforms.uProg.value = 0;

  const outCopy = copies[fromIdx];
  const inCopy = copies[nextIndex];
  gsap.set(outCopy, { autoAlpha: 1, scale: 1 });
  gsap.set(inCopy, { autoAlpha: 0, scale: 1 + ZOOM_IN * 0.8 });

  const state = { progress: 0 };
  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = state.progress;
      uniforms.uProg.value = p;
      renderNow();

      const outOpacity = Math.max(0, 1 - p * 1.75);
      const inOpacity = Math.max(0, Math.min(1, (p - 0.32) / 0.56));
      gsap.set(outCopy, {
        autoAlpha: outOpacity,
        scale: 1 + p * ZOOM_OUT * 0.85,
      });
      gsap.set(inCopy, {
        autoAlpha: inOpacity,
        scale: 1 + (1 - p) * ZOOM_IN * 0.8,
      });

      const zoomDisplay = 1 + Math.sin(p * Math.PI) * ZOOM_OUT;
      focal.textContent = `ZOOM ${zoomDisplay.toFixed(2)}×`;
    },
    onComplete() {
      activeIndex = nextIndex;
      uniforms.uTexFrom.value = textures[activeIndex];
      uniforms.uTexTo.value = textures[1 - activeIndex];
      uniforms.uProg.value = 0;
      renderNow();

      gsap.set(inCopy, { autoAlpha: 1, scale: 1 });
      gsap.set(outCopy, { autoAlpha: 0, scale: 1 });
      label.textContent = activeIndex === 0 ? 'Cross-Zoom to Horizon' : 'Cross-Zoom to Solaris';
      focal.textContent = 'ZOOM 1.00×';
      tween = null;
    },
  });
}

trigger.addEventListener('click', () => {
  crossZoomTo(1 - activeIndex);
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  uniforms.uAspect.value = w / h;
  renderer.setSize(w, h);
  renderNow();
});
