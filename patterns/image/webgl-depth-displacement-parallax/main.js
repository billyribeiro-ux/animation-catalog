/**
 * WebGL depth-map displacement parallax.
 *
 * Samples a paired color photograph and grayscale depth map (dark = far, bright = near)
 * with an 8-step depth-aware parallax occlusion search so foreground ridges slide cleanly
 * over background valleys without rubbery edge stretching.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_STRENGTH = 0.115; // maximum UV displacement between near and far planes
const FOCUS_PLANE = 0.42; // depth value that stays stationary while near/far layers pivot
const EDGE_ZOOM = 0.82; // slight crop margin so strong parallax never touches texture edges
const FOLLOW_SPEED = 5.4; // exponential smoothing rate toward the pointer position
const REST_POINTER = [0.92, -0.58]; // initial resting viewpoint before hover moves the camera
const OCCLUSION_STEPS = 10; // depth samples along the parallax ray to keep silhouettes crisp
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const colorImg = document.querySelector('[data-color]');
const depthImg = document.querySelector('[data-depth]');
const panEl = document.querySelector('[data-pan]');
const focusEl = document.querySelector('[data-focus]');
const reticleEl = document.querySelector('[data-reticle]');
const pipDot = document.querySelector('[data-pip-dot]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const colorTex = new THREE.Texture(colorImg);
colorTex.minFilter = THREE.LinearFilter;
colorTex.magFilter = THREE.LinearFilter;
colorTex.generateMipmaps = false;

const depthTex = new THREE.Texture(depthImg);
depthTex.minFilter = THREE.LinearFilter;
depthTex.magFilter = THREE.LinearFilter;
depthTex.generateMipmaps = false;

const uniforms = {
  uColor: { value: colorTex },
  uDepth: { value: depthTex },
  uPointer: { value: new THREE.Vector2(REST_POINTER[0], REST_POINTER[1]) },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uStrength: { value: PARALLAX_STRENGTH },
  uFocus: { value: FOCUS_PLANE },
  uZoom: { value: EDGE_ZOOM },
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

    uniform sampler2D uColor;
    uniform sampler2D uDepth;
    uniform vec2 uPointer;
    uniform vec2 uRes;
    uniform vec2 uImageSize;
    uniform float uStrength;
    uniform float uFocus;
    uniform float uZoom;

    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float screenAspect = res.x / max(res.y, 1.0);
      float imgAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (screenAspect > imgAspect) {
        scale.y = imgAspect / screenAspect;
      } else {
        scale.x = screenAspect / imgAspect;
      }
      return (uv - 0.5) * scale * uZoom + 0.5;
    }

    void main() {
      vec2 baseUv = coverUv(vUv, uRes, uImageSize);
      vec2 maxOffset = uPointer * uStrength;

      // Multi-step parallax occlusion search from near (1.0) to far (0.0) so foreground
      // silhouettes stay crisp as they pass in front of distant ridges.
      vec2 bestUv = baseUv;
      float bestDepth = 0.0;
      float layerStep = 1.0 / float(${OCCLUSION_STEPS});

      for (int i = 0; i < ${OCCLUSION_STEPS}; i++) {
        float layerDepth = 1.0 - float(i) * layerStep;
        vec2 testUv = clamp(baseUv - maxOffset * (layerDepth - uFocus), 0.002, 0.998);
        float sampledDepth = texture2D(uDepth, testUv).r;
        if (sampledDepth >= layerDepth - layerStep * 0.6) {
          bestUv = clamp(baseUv - maxOffset * (sampledDepth - uFocus), 0.002, 0.998);
          bestDepth = sampledDepth;
          break;
        }
        bestUv = testUv;
        bestDepth = sampledDepth;
      }

      // Subtle atmospheric perspective and micro-chromatic rim on extreme near ridges.
      float edgeShift = (bestDepth - uFocus) * length(uPointer) * 0.004;
      vec3 col = vec3(
        texture2D(uColor, clamp(bestUv + vec2(edgeShift, 0.0), 0.002, 0.998)).r,
        texture2D(uColor, bestUv).g,
        texture2D(uColor, clamp(bestUv - vec2(edgeShift, 0.0), 0.002, 0.998)).b
      );

      // Gentle directional shading across broad elevation slopes without harsh step halos.
      float dR = texture2D(uDepth, clamp(bestUv + vec2(0.008, 0.0), 0.002, 0.998)).r;
      float dU = texture2D(uDepth, clamp(bestUv + vec2(0.0, 0.008), 0.002, 0.998)).r;
      vec2 slope = clamp(vec2(dR - bestDepth, dU - bestDepth), -0.08, 0.08);
      float relief = dot(slope, uPointer) * 0.45;
      col += vec3(0.55, 0.78, 1.0) * clamp(relief, -0.025, 0.035);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const targetPointer = new THREE.Vector2(REST_POINTER[0], REST_POINTER[1]);
const smoothPointer = new THREE.Vector2(REST_POINTER[0], REST_POINTER[1]);
const targetUvPos = new THREE.Vector2(0.82, 0.72);
const smoothUvPos = new THREE.Vector2(0.82, 0.72);

function bindImage(img, tex, trackSize = false) {
  const ready = () => {
    if (img.naturalWidth === 0) return;
    if (trackSize) uniforms.uImageSize.value.set(img.naturalWidth, img.naturalHeight);
    tex.needsUpdate = true;
    renderer.render(scene, camera);
  };
  if (img.complete && img.naturalWidth > 0) ready();
  else img.addEventListener('load', ready, { once: true });
}

bindImage(colorImg, colorTex, true);
bindImage(depthImg, depthTex, false);

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  targetUvPos.set(nx, ny);
  // Amplify normalized coordinates slightly so inner-frame points show unmistakable 3D parallax.
  targetPointer.set(
    Math.max(-1, Math.min(1, (nx - 0.5) * 3.1)),
    Math.max(-1, Math.min(1, (0.5 - ny) * 2.8))
  );
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();

const fmtSigned = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.1, Math.max(0.004, (now - lastTime) / 1000));
  lastTime = now;

  const alpha = 1 - Math.exp(-FOLLOW_SPEED * dt);
  smoothPointer.lerp(targetPointer, alpha);
  smoothUvPos.lerp(targetUvPos, alpha);

  uniforms.uPointer.value.copy(smoothPointer);
  uniforms.uFocus.value = FOCUS_PLANE + smoothPointer.y * 0.08;

  panEl.textContent = `${fmtSigned(smoothPointer.x)} / ${fmtSigned(smoothPointer.y)}`;
  focusEl.textContent = uniforms.uFocus.value.toFixed(2);
  reticleEl.style.left = `${(smoothUvPos.x * 100).toFixed(1)}%`;
  reticleEl.style.top = `${(smoothUvPos.y * 100).toFixed(1)}%`;
  pipDot.style.left = `${(smoothUvPos.x * 100).toFixed(1)}%`;
  pipDot.style.top = `${(smoothUvPos.y * 100).toFixed(1)}%`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
