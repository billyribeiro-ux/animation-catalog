/**
 * Spotlight Oval Darkroom: a warm tungsten elliptical beam pans steadily across a low-key
 * darkroom photograph in WebGL, recovering shadow detail and warm highlights inside its soft
 * penumbra cone while responding gently to pointer movement when hovered.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const SWEEP_PERIOD = 6.0; // seconds for the oval beam to complete a full darkroom figure-eight
const OVAL_RX = 0.25; // horizontal beam radius in normalized viewport space
const OVAL_RY = 0.34; // vertical beam radius (aspect-corrected to a subtle tilted oval)
const OVAL_TILT = -0.32; // beam cone rotation in radians
const SHADOW_FLOOR = 0.16; // ambient darkroom visibility outside the cone
const BEAM_GAIN = 1.48; // peak exposure lift inside the warm tungsten cone
// ---------------------------------------------------------------------------------------------

const darkroom = document.querySelector('[data-darkroom]');
const stage = document.querySelector('[data-stage]');
const axisEl = document.querySelector('[data-axis]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uBeam: { value: new THREE.Vector2(0.32, 0.52) },
  uRadii: { value: new THREE.Vector2(OVAL_RX, OVAL_RY) },
  uTilt: { value: OVAL_TILT },
  uFloor: { value: SHADOW_FLOOR },
  uGain: { value: BEAM_GAIN },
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
  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform vec2 uBeam;
  uniform vec2 uRadii;
  uniform float uTilt;
  uniform float uFloor;
  uniform float uGain;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = viewAspect > imgAspect
      ? vec2(1.0, imgAspect / viewAspect)
      : vec2(viewAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 uv = coverUv(vUv);
    vec3 src = texture2D(uMap, uv).rgb;
    float lumaVal = dot(src, vec3(0.299, 0.587, 0.114));

    // Low-key darkroom base: desaturated cool charcoal silhouette outside the spotlight.
    vec3 coolShadow = mix(vec3(lumaVal), src, 0.32) * vec3(0.76, 0.82, 0.94);
    vec3 darkBase = pow(coolShadow, vec3(1.38)) * uFloor;

    // Aspect-corrected rotated elliptical spotlight distance.
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 delta = vUv - uBeam;
    delta.x *= aspect;
    float c = cos(uTilt);
    float s = sin(uTilt);
    vec2 rotDelta = vec2(delta.x * c - delta.y * s, delta.x * s + delta.y * c);
    vec2 normD = rotDelta / vec2(uRadii.x * aspect * 0.72, uRadii.y);
    float dist = length(normD);

    // Core beam + soft penumbra falloff + faint optical rim bloom.
    float core = exp(-dist * dist * 1.45);
    float penumbra = 1.0 - smoothstep(0.45, 1.38, dist);
    float cone = clamp(core * 0.72 + penumbra * 0.52, 0.0, 1.0);

    // Lifted warm tungsten exposure inside the spotlight cone.
    vec3 lifted = pow(max(src, vec3(0.001)), vec3(0.78)) * vec3(1.12, 0.98, 0.80) * uGain;
    vec3 warmHaze = vec3(0.11, 0.075, 0.04) * core * 0.65;
    vec3 color = mix(darkBase, lifted, cone) + warmHaze;

    // Gentle darkroom edge vignette keeps frame anchored.
    vec2 edge = vUv * 2.0 - 1.0;
    color *= 1.0 - dot(edge, edge) * 0.18;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let pointerActive = false;
const pointer = { x: 0.5, y: 0.5 };
const current = { x: 0.28, y: 0.52 };

darkroom.addEventListener('pointermove', (e) => {
  const rect = darkroom.getBoundingClientRect();
  pointerActive = true;
  pointer.x = (e.clientX - rect.left) / Math.max(rect.width, 1);
  pointer.y = 1 - (e.clientY - rect.top) / Math.max(rect.height, 1);
});
darkroom.addEventListener('pointerleave', () => {
  pointerActive = false;
});

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
}

const startTime = performance.now();

function targetAt(elapsedSec) {
  const angle = (elapsedSec / SWEEP_PERIOD) * Math.PI * 2 + 0.55;
  return {
    x: 0.5 + Math.cos(angle) * 0.30,
    y: 0.46 + Math.sin(angle * 2) * 0.16,
  };
}

function renderAt(elapsedSec, snap = false) {
  const target = pointerActive ? pointer : targetAt(elapsedSec);
  if (snap) {
    current.x = target.x;
    current.y = target.y;
  } else {
    current.x += (target.x - current.x) * 0.18;
    current.y += (target.y - current.y) * 0.18;
  }
  uniforms.uBeam.value.set(current.x, current.y);
  axisEl.textContent = `${current.x.toFixed(2)} · ${current.y.toFixed(2)}`;
  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
const texture = loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uImageSize.value.set(tex.image.width || 1600, tex.image.height || 1000);
  uniforms.uMap.value = tex;
  resize();
  renderAt((performance.now() - startTime) / 1000, true);
});
uniforms.uMap.value = texture;

resize();
renderAt(0, true);

new ResizeObserver(() => {
  resize();
  renderAt((performance.now() - startTime) / 1000, true);
}).observe(stage);

function tick(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
