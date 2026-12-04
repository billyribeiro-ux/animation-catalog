/**
 * Smoke wisps drifting over a photograph.
 *
 * One full-screen quad evaluates value-noise fbm whose domain is warped by two more fbm
 * fields. The whole flow is driven around a circle in noise space (theta = time * 2pi /
 * LOOP), so the wisps wander, thicken with a breathing amplitude and return exactly to
 * their start — a seamless loop with no crossfade cost. The wisps luminate the photo
 * softly and lift its shadows where they pass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 18; // seconds for one full haze loop
const SCALE = 2.6; // noise density across the frame
const WARP = 2.4; // strength of the domain warp
const HAZE_GAIN = 0.55; // brightness of the lit wisps
const DIM = 0.22; // how much the photo dims under thick haze
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const hazeEl = document.querySelector('[data-haze]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = new THREE.DataTexture(new Uint8Array([18, 18, 22, 255]), 1, 1);
blank.needsUpdate = true;

const uniforms = {
  uTex: { value: blank },
  uCover: { value: new THREE.Vector2(1, 1) },
  uAspect: { value: stage.clientWidth / stage.clientHeight },
  uTime: { value: 0 },
  uLoop: { value: LOOP },
  uScale: { value: SCALE },
  uWarp: { value: WARP },
  uGain: { value: HAZE_GAIN },
  uDim: { value: DIM },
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
    uniform float uTime;
    uniform float uAspect;
    uniform float uLoop;
    uniform float uScale;
    uniform float uWarp;
    uniform float uGain;
    uniform float uDim;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec2(1.7, 9.2);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float t = uTime;
      float th = t * 6.2831853 / uLoop;

      // Circular drift in noise space: perfectly periodic, no seam to crossfade.
      vec2 drift = vec2(cos(th), sin(th) * 0.65) * 0.45;
      float breathe = 0.62 + 0.38 * sin(th * 2.0 + 1.2);

      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
      vec2 q = vec2(fbm(p * 1.6 + drift), fbm(p * 1.6 - drift + vec2(4.7, 2.1)));
      float f = fbm(p + q * uWarp + drift * 0.7);
      float wisps = smoothstep(0.42, 0.8, f * 0.78 + q.y * 0.32) * breathe;

      // The photograph breathes a little under the haze.
      float zoom = 1.08 + 0.02 * sin(th);
      vec2 cuv = clamp(((vUv - 0.5) / zoom * uCover) + 0.5, 0.0, 1.0);
      vec3 img = texture2D(uTex, cuv).rgb;

      vec3 col = img * (1.0 - wisps * uDim);
      col += wisps * uGain * vec3(0.74, 0.77, 0.82);

      // Cool shadow tint where the haze is dense keeps the wisps readable on dark photos.
      col += wisps * wisps * 0.06 * vec3(0.45, 0.55, 0.7);

      float vig = smoothstep(1.4, 0.42, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      col *= mix(0.42, 1.0, vig);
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

new THREE.TextureLoader().load('/assets/abstract-02.jpg', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  computeCover(tex);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  uniforms.uAspect.value = stage.clientWidth / stage.clientHeight;
  if (uniforms.uTex.value.image) computeCover(uniforms.uTex.value);
});

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  uniforms.uTime.value = t;
  const breathe = 0.62 + 0.38 * Math.sin(((t / LOOP) * Math.PI * 2) * 2.0 + 1.2);
  hazeEl.textContent = breathe.toFixed(2);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
