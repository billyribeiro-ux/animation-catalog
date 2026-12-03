/**
 * Mirror Kaleidoscope Pan: a 4-quadrant mirrored WebGL shader folds UV coordinates across both
 * central axes and continuously pans and rotates the underlying photograph through seamless
 * triangle-wave mirror wrapping.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const PAN_SPEED_U = 0.16; // horizontal pan speed in texture UV units per second
const PAN_SPEED_V = 0.11; // vertical pan speed in texture UV units per second
const ROTATION_SPEED = 0.14; // gentle rotation speed of the source coordinates in rad/sec
const SOURCE_ZOOM = 0.68; // magnification of the mirrored quadrant crop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const panEl = document.querySelector('[data-pan]');
const rotEl = document.querySelector('[data-rot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPan: { value: new THREE.Vector2(0.18, 0.24) },
  uRot: { value: 0 },
  uZoom: { value: SOURCE_ZOOM },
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
  uniform vec2 uPan;
  uniform float uRot;
  uniform float uZoom;

  vec2 mirrorWrap(vec2 uv) {
    // Seamless triangle-wave mirror tiling eliminates any texture border discontinuities.
    return abs(fract(uv * 0.5) * 2.0 - 1.0);
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0);

    // 4-quadrant mirror symmetry across both horizontal and vertical centerlines.
    vec2 quad = abs(centered);

    // Gently rotate and pan the source photograph underneath the mirrored prism.
    float c = cos(uRot);
    float s = sin(uRot);
    vec2 rotated = mat2(c, -s, s, c) * (quad * uZoom);
    vec2 sampleUv = mirrorWrap(rotated + uPan);

    vec3 color = texture2D(uMap, sampleUv).rgb;

    // Subtle glass prism sheen right along the central fold seams.
    float seamX = exp(-abs(centered.x) * 90.0);
    float seamY = exp(-abs(centered.y) * 90.0);
    color += vec3(0.08, 0.09, 0.11) * max(seamX, seamY);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}

const startTime = performance.now();

function renderAt(elapsedSec) {
  const panU = 0.18 + elapsedSec * PAN_SPEED_U;
  const panV = 0.24 + elapsedSec * PAN_SPEED_V + Math.sin(elapsedSec * 0.45) * 0.08;
  const rot = elapsedSec * ROTATION_SPEED;

  uniforms.uPan.value.set(panU, panV);
  uniforms.uRot.value = rot;

  panEl.textContent = `U ${(panU % 1).toFixed(2)} · V ${(panV % 1).toFixed(2)}`;
  rotEl.textContent = `${(((rot * 180) / Math.PI) % 360).toFixed(1).padStart(4, '0')}°`;

  renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
const texture = loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  resize();
  renderAt((performance.now() - startTime) / 1000);
});
uniforms.uMap.value = texture;

resize();
renderAt(0);

new ResizeObserver(() => {
  resize();
  renderAt((performance.now() - startTime) / 1000);
}).observe(stage);

function tick(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
