/**
 * Silk curtain wave.
 *
 * A subdivided plane pinned at its head rail is displaced along its normal by three
 * superposed sine waves whose amplitude grows toward the free bottom edge. The normal is
 * rebuilt analytically from the wave derivatives each frame, so the fragment shader can
 * light the silk as it moves: a diffuse term from a raking key light, a tight Blinn
 * specular that runs along the folds, and a sheen rim where the silk turns away from the
 * camera. The photograph is cover-fitted into the plane's UVs.
 */

import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 0.085;        // wave amplitude, as a share of the plane's half height
const SPEED = 1.0;        // multiplies wave time
const SPEC_POWER = 42;    // tightness of the Blinn highlight running along the folds
const SPEC_GAIN = 0.72;   // strength of that highlight
const SHEEN = 0.24;       // rim sheen where the silk turns away from the camera
const SHEEN_POWER = 2.6;  // falloff of the rim sheen
const FOV = 26;           // camera field of view
const FIT = 1.08;         // framing margin around the plane
const DPI = Math.min(window.devicePixelRatio || 1, 1.5);
const IMAGE_ASPECT = 1.6; // the vendored plates are all 1600 x 1000
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(DPI);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
camera.position.z = FIT / Math.tan((FOV * Math.PI) / 360);

const uniforms = {
  uTime: { value: 0 },
  uAmp: { value: AMP },
  uTex: { value: null },
  uCoverScale: { value: new THREE.Vector2(1, 1) },
  uLight: { value: new THREE.Vector3(-0.35, 0.55, 0.75) },
  uSheen: { value: new THREE.Color('#ffe6bd') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uAmp;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPos;

    void main() {
      vUv = uv;
      vec3 p = position;
      float hang = mix(1.0, 0.16, uv.y); // pinned at the head rail, free at the hem
      float amp = uAmp * hang;
      float t = uTime;
      float x = p.x;
      float y = p.y;
      float a1 = x * 2.2 + t * 0.9;
      float a2 = y * 2.8 - t * 1.2 + x * 1.2;
      float a3 = (x + y) * 3.4 + t * 1.8;
      p.z += amp * (0.55 * sin(a1) + 0.30 * sin(a2) + 0.15 * sin(a3));
      float dx = amp * (1.21 * cos(a1) + 0.36 * cos(a2) + 0.51 * cos(a3));
      float dy = amp * (0.84 * cos(a2) + 0.51 * cos(a3));
      vNormal = normalize(vec3(-dx, -dy, 1.0));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vViewPos = mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex;
    uniform vec2 uCoverScale;
    uniform vec3 uLight;
    uniform vec3 uSheen;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewPos;

    void main() {
      vec2 uvT = (vUv - 0.5) * uCoverScale + 0.5;
      vec3 tex = texture2D(uTex, uvT).rgb;
      vec3 N = normalize(vNormal);
      vec3 V = normalize(-vViewPos);
      vec3 L = normalize(uLight);
      float diff = 0.3 + 0.7 * max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), ${SPEC_POWER.toFixed(1)}) * ${SPEC_GAIN.toFixed(2)};
      float sheen = pow(1.0 - max(dot(N, V), 0.0), ${SHEEN_POWER.toFixed(1)}) * ${SHEEN.toFixed(2)};
      vec3 col = tex * diff + uSheen * (spec + sheen);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 110, 70), material);
scene.add(mesh);

const loader = new THREE.TextureLoader();
loader.load(
  '/assets/abstract-07.jpg',
  (texture) => {
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    uniforms.uTex.value = texture;
    fit();
    renderer.render(scene, camera); // one synchronous frame so the page is never blank
  },
  undefined,
  () => {
    // the plate failed to load: still light the bare silk so the page is not empty
    const flat = new THREE.DataTexture(new Uint8Array([210, 200, 180, 255]), 1, 1);
    flat.needsUpdate = true;
    uniforms.uTex.value = flat;
    fit();
    renderer.render(scene, camera);
  }
);

function fit() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  renderer.setSize(w, h);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  mesh.scale.set(aspect, 1, 1);
  const cover =
    aspect > IMAGE_ASPECT
      ? new THREE.Vector2(1, IMAGE_ASPECT / aspect)
      : new THREE.Vector2(aspect / IMAGE_ASPECT, 1);
  uniforms.uCoverScale.value.copy(cover);
}

fit();
new ResizeObserver(fit).observe(stage);

renderer.setAnimationLoop((timeMs) => {
  uniforms.uTime.value = (timeMs / 1000) * SPEED;
  if (uniforms.uTex.value) renderer.render(scene, camera);
});
