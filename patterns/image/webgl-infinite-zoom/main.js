/**
 * WebGL infinite recursive zoom shader.
 *
 * Eight exponentially scaled image portals are composited back-to-front in a single fragment
 * shader. Each layer keeps a stable integer id so its artwork, drop shadow, and subtle
 * rotational twist never pop as zoom depth crosses whole cycles.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the zoom depth lags behind the scroll
const START_ZOOM = 0.35; // initial zoom depth at scroll top
const END_ZOOM = 3.85; // zoom depth reached at scroll bottom (3.5 exponential cycles)
const ZOOM_RATIO = 2.15; // scale factor between adjacent nested portals
const TWIST_RAD = 0.14; // radians each successive inner portal twists relative to its parent
const TEXTURE_URLS = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-02.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-07.jpg',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cycleEl = document.querySelector('[data-depth-level]');
const magEl = document.querySelector('[data-mag]');
const twistEl = document.querySelector('[data-twist]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTex0: { value: null },
  uTex1: { value: null },
  uTex2: { value: null },
  uTex3: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uZoom: { value: START_ZOOM },
  uZoomRatio: { value: ZOOM_RATIO },
  uTwist: { value: TWIST_RAD },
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

  uniform sampler2D uTex0;
  uniform sampler2D uTex1;
  uniform sampler2D uTex2;
  uniform sampler2D uTex3;
  uniform vec2 uResolution;
  uniform float uZoom;
  uniform float uZoomRatio;
  uniform float uTwist;

  varying vec2 vUv;

  mat2 rot2d(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec3 sampleLayer(int idx, vec2 uv) {
    if (idx == 0) return texture2D(uTex0, uv).rgb;
    if (idx == 1) return texture2D(uTex1, uv).rgb;
    if (idx == 2) return texture2D(uTex2, uv).rgb;
    return texture2D(uTex3, uv).rgb;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float aa = 1.5 / max(uResolution.y, 1.0);

    vec3 color = vec3(0.035, 0.039, 0.055);
    float baseId = floor(uZoom);
    float fracZoom = fract(uZoom);

    // Composite from largest outer frame (k = -2) to deepest nested portal (k = 5).
    for (int k = -2; k <= 5; k++) {
      float fk = float(k);
      float layerId = baseId + fk;
      float depth = fracZoom - fk;
      float scale = pow(uZoomRatio, depth);

      // Gentle progressive twist makes each recursive portal feel architectural.
      vec2 rp = rot2d(-depth * uTwist) * p;
      vec2 halfSize = vec2(0.56, 0.35) * scale;
      float radius = 0.036 * scale;
      float d = sdRoundBox(rp, halfSize, radius);

      // Soft drop shadow cast onto the surrounding parent portal.
      float shadow = smoothstep(0.095 * scale, 0.0, d) * step(0.0, d);
      float emerge = smoothstep(-4.8, -3.1, depth);
      color *= 1.0 - shadow * 0.45 * emerge;

      if (d < aa) {
        vec2 uv = rp / (halfSize * 2.0) + 0.5;
        int texIdx = int(mod(layerId + 400.0, 4.0));
        vec3 tex = sampleLayer(texIdx, clamp(uv, 0.0, 1.0));

        // Subtle tunnel darkening toward the distant vanishing core.
        float depthShade = mix(0.32, 1.0, smoothstep(-4.6, -0.4, depth));
        tex *= depthShade;

        // Crisp warm-gold hairline bezel framing each nested aperture.
        float rim = smoothstep(-0.008 * max(scale, 0.25), -0.001, d);
        vec3 gold = vec3(0.92, 0.72, 0.44);
        tex = mix(tex, gold, rim * 0.72);

        float alpha = (1.0 - smoothstep(-aa, aa, d)) * emerge;
        color = mix(color, tex, alpha);
      }
    }

    // Subtle warm glow at the vanishing core.
    float coreDist = length(p);
    color += vec3(0.9, 0.66, 0.37) * exp(-(coreDist * coreDist) * 140.0) * 0.24;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const loader = new THREE.TextureLoader();
TEXTURE_URLS.forEach((url, idx) => {
  loader.load(url, (tex) => {
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    uniforms[`uTex${idx}`].value = tex;
    renderer.render(scene, camera);
  });
});

const state = { progress: 0 };

function applyProgress(p) {
  const zoom = START_ZOOM + (END_ZOOM - START_ZOOM) * p;
  uniforms.uZoom.value = zoom;

  const magnification = Math.pow(ZOOM_RATIO, zoom - START_ZOOM);
  const twistDeg = ((zoom - START_ZOOM) * TWIST_RAD * 180) / Math.PI;

  cycleEl.textContent = `Cycle ${zoom.toFixed(2)}`;
  magEl.textContent = magnification >= 10 ? `${magnification.toFixed(1)}x` : `${magnification.toFixed(2)}x`;
  twistEl.textContent = `${twistDeg.toFixed(1)} deg`;

  renderer.render(scene, camera);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyProgress(state.progress),
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});

applyProgress(0);
