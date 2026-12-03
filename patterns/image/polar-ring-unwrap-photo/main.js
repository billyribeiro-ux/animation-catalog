/**
 * Polar ring unwrap photo.
 * A WebGL shader performs a continuous conformal arc projection that transforms a closed
 * 360-degree circular ring-mapped photograph through a centered open arch into a crisp
 * rectilinear studio plate.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the projection unwrap lags behind scroll
const RING_INNER = 0.13; // inner hole radius of the initial polar ring
const RING_OUTER = 0.37; // outer radius of the initial polar ring
const PLATE_MARGIN = 0.68; // fraction of viewport height occupied by the unwrapped studio plate
const RING_ROTATION = 0.28; // gentle rotation radians added at full polar wrap
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sweepOut = document.querySelector('[data-sweep]');
const modeOut = document.querySelector('[data-mode]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex: { value: null },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgSize: { value: new THREE.Vector2(1600, 1000) },
  uRingInner: { value: RING_INNER },
  uRingOuter: { value: RING_OUTER },
  uPlateMargin: { value: PLATE_MARGIN },
  uRingRot: { value: RING_ROTATION },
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
    uniform sampler2D uTex;
    uniform float uProgress;
    uniform vec2 uResolution;
    uniform vec2 uImgSize;
    uniform float uRingInner;
    uniform float uRingOuter;
    uniform float uPlateMargin;
    uniform float uRingRot;

    void main() {
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

      float bgDist = length(p);
      vec3 bgCol = mix(vec3(0.085, 0.095, 0.118), vec3(0.045, 0.05, 0.065), clamp(bgDist * 1.15, 0.0, 1.0));

      float t = smoothstep(0.0, 1.0, clamp(uProgress, 0.0, 1.0));
      float imgAspect = uImgSize.x / max(uImgSize.y, 1.0);
      float plateH = uPlateMargin;
      float plateW = min(aspect * 0.8, plateH * imgAspect);
      plateH = plateW / imgAspect;

      float twoPi = 6.28318530718;
      float halfPi = 1.57079632679;
      float sweep = mix(twoPi, 0.001, t);
      float ringThick = uRingOuter - uRingInner;
      float ringMid = (uRingInner + uRingOuter) * 0.5;
      float thickness = mix(ringThick, plateH, t);
      float arcLen = mix(ringMid * twoPi, plateW, t);
      float rMid = arcLen / sweep;

      // Keep the vertical bounding box of the unbending arc centered at y = 0 for all t.
      float halfSweep = min(sweep * 0.5, 3.14159265);
      float rIn = max(0.0, rMid - thickness * 0.5);
      float rOut = rMid + thickness * 0.5;
      float yTop = rOut;
      float yBot = halfSweep > halfPi ? rOut * cos(halfSweep) : rIn * cos(halfSweep);
      float centerY = -0.5 * (yTop + yBot);

      vec2 q = vec2(p.x, p.y - centerY);
      float ang = atan(q.x, q.y);
      float rad = length(q);

      float uRaw = ang / sweep + 0.5;
      float vRaw = (rad - (rMid - thickness * 0.5)) / thickness;

      float seamRot = (1.0 - t) * uRingRot;
      float uSample = mix(fract(uRaw + seamRot), uRaw, smoothstep(0.0, 0.08, t));
      float vSample = clamp(vRaw, 0.0, 1.0);

      float aa = 0.006;
      float inV = smoothstep(-aa, aa, vRaw) * smoothstep(1.0 + aa, 1.0 - aa, vRaw);
      float inU = mix(1.0, smoothstep(-aa, aa, uRaw) * smoothstep(1.0 + aa, 1.0 - aa, uRaw), smoothstep(0.0, 0.05, t));
      float mask = inU * inV;

      vec3 photo = texture2D(uTex, vec2(uSample, vSample)).rgb;

      float borderV = smoothstep(0.014, 0.0, abs(vRaw)) + smoothstep(0.014, 0.0, abs(1.0 - vRaw));
      float borderU = (smoothstep(0.01, 0.0, abs(uRaw)) + smoothstep(0.01, 0.0, abs(1.0 - uRaw))) * smoothstep(0.0, 0.08, t);
      float rim = clamp(borderV + borderU, 0.0, 1.0) * mask * 0.28;

      vec3 col = mix(bgCol, photo + vec3(0.95, 0.78, 0.52) * rim, mask);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const loader = new THREE.TextureLoader();
uniforms.uTex.value = loader.load('/assets/abstract-04.jpg', (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uImgSize.value.set(tex.image.width, tex.image.height);
  renderer.render(scene, camera);
});

const state = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const deg = Math.round(360 * (1 - p));
      sweepOut.textContent = `${String(deg).padStart(3, '0')}°`;
      modeOut.textContent = p > 0.94 ? 'RECTILINEAR' : p < 0.06 ? 'POLAR RING' : 'UNWRAPPING';
    },
  },
});

tl.to(state, { progress: 1, duration: 1, ease: 'none' }, 0);

renderer.render(scene, camera);

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});
