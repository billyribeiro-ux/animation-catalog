/**
 * Pencil sketch shader. Scroll scrubs one uniform from photograph to drawing. The fragment
 * shader finds contours with a Sobel kernel, then builds tone from two passes of
 * hand-wobbled hatching whose direction follows the image contours and whose density grows
 * with darkness, over grained paper. Renders into a fixed 16:9 buffer that CSS scales up.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 832;
const BUFFER_H = 468;
const SCRUB = 1.0; // seconds the drawing lags behind the scroll
const HATCH_PERIOD = 6.0; // spacing of the hatching, in buffer pixels
const IMAGE_ASPECT = 1.6; // source image is 1600 x 1000
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(BUFFER_W, BUFFER_H, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const state = { progress: 0 };

const uniforms = {
  uTex: { value: null },
  uRes: { value: new THREE.Vector2(BUFFER_W, BUFFER_H) },
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uHatch: { value: HATCH_PERIOD },
  uImageAspect: { value: IMAGE_ASPECT },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uProgress;
  uniform float uHatch;
  uniform float uImageAspect;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 coverUV(vec2 uv) {
    float bufferAspect = uRes.x / uRes.y;
    if (bufferAspect > uImageAspect) {
      uv.y = 0.5 + (uv.y - 0.5) * (uImageAspect / bufferAspect);
    } else {
      uv.x = 0.5 + (uv.x - 0.5) * (bufferAspect / uImageAspect);
    }
    return uv;
  }

  void main() {
    vec2 texel = 1.0 / uRes;
    vec2 suv = coverUV(vUv);

    // 3x3 luminance neighbourhood for the Sobel kernel
    float c00 = luma(texture2D(uTex, suv + texel * vec2(-1.0, 1.0)).rgb);
    float c10 = luma(texture2D(uTex, suv + texel * vec2(0.0, 1.0)).rgb);
    float c20 = luma(texture2D(uTex, suv + texel * vec2(1.0, 1.0)).rgb);
    float c01 = luma(texture2D(uTex, suv + texel * vec2(-1.0, 0.0)).rgb);
    float c21 = luma(texture2D(uTex, suv + texel * vec2(1.0, 0.0)).rgb);
    float c02 = luma(texture2D(uTex, suv + texel * vec2(-1.0, -1.0)).rgb);
    float c12 = luma(texture2D(uTex, suv + texel * vec2(0.0, -1.0)).rgb);
    float c22 = luma(texture2D(uTex, suv + texel * vec2(1.0, -1.0)).rgb);
    float gx = (c20 + 2.0 * c21 + c22) - (c00 + 2.0 * c01 + c02);
    float gy = (c02 + 2.0 * c12 + c22) - (c00 + 2.0 * c10 + c20);
    float edge = length(vec2(gx, gy));

    vec3 photo = texture2D(uTex, suv).rgb;
    float tone = 1.0 - luma(photo);

    // drawing space: hatch direction follows the contours and wobbles like a hand
    vec2 px = vUv * uRes;
    float grain = hash12(px) - 0.5;
    float wobble = sin(px.x * 0.019 + 1.7) + sin(px.y * 0.015 - 0.6) + 0.6 * sin((px.x + px.y) * 0.009 + uTime * 0.1);
    float gradientAngle = atan(gy, gx + 0.001);
    float dirMix = smoothstep(0.06, 0.5, edge);
    float angleA = mix(0.72, gradientAngle, dirMix) + wobble * 0.24 + grain * 0.3;
    float projA = px.x * cos(angleA) + px.y * sin(angleA);
    float hatchA = smoothstep(1.05 - tone * 2.1, 1.28 - tone * 2.1, sin(projA * 6.28318 / uHatch) + grain * 0.6);

    // second pass, crossed over the first, only where the tone is deep
    float angleB = angleA + 1.85 + wobble * 0.18;
    float projB = px.x * cos(angleB) + px.y * sin(angleB);
    float hatchB = smoothstep(1.25 - tone * 2.6, 1.45 - tone * 2.6, sin(projB * 6.28318 / uHatch) - grain * 0.5);
    hatchB *= smoothstep(0.42, 0.72, tone);

    float outline = smoothstep(0.08, 0.5, edge);

    float graphite = hatchA * 0.6 + hatchB * 0.52 + outline * 0.85 + tone * 0.14;
    graphite *= 0.78 + 0.44 * hash12(px * 1.71 + 4.2);
    graphite = clamp(graphite, 0.0, 1.0);

    vec3 paper = vec3(0.952, 0.933, 0.894);
    paper *= 0.975 + 0.05 * hash12(px * 0.53);
    vec3 pencilCol = vec3(0.22, 0.21, 0.25);
    vec3 sketch = mix(paper, pencilCol, graphite);

    // the photograph cools toward monochrome as the drawing takes over
    vec3 monochrome = mix(photo, vec3(luma(photo)), 0.4 * uProgress);
    vec3 col = mix(monochrome, sketch, smoothstep(0.02, 0.98, uProgress));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (texture) => {
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  uniforms.uTex.value = texture;
  renderer.render(scene, camera); // one synchronous frame so the canvas is never blank
});

// One timeline spans the whole scroll range: progress 0-1 plus the caption windows.
gsap.set(captions[0], { autoAlpha: 1 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(state, { progress: 1, duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -12, duration: 0.08, ease: 'power2.in' }, 0.26);
timeline.fromTo(captions[1], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.36);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -12, duration: 0.08, ease: 'power2.in' }, 0.6);
timeline.fromTo(captions[2], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.72);

function frame(timeMs) {
  uniforms.uTime.value = timeMs / 1000;
  uniforms.uProgress.value = state.progress;
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);
