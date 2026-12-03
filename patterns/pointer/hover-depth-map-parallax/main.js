/**
 * Hover depth-map parallax.
 *
 * A WebGL fragment shader reads a grayscale depth map alongside its colour plate and
 * displaces UVs by `(depth - focus) * offset`, giving a stereoscopic shift across near and
 * far planes as the pointer moves over the frame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_STRENGTH = 0.058; // max UV displacement for near-vs-far layers
const FOCUS_PLANE = 0.42; // depth value (0 far .. 1 near) that stays anchored
const REST_OFFSET = { x: 0.68, y: -0.36 }; // subtle angled view before hover
const DAMPING = 0.14; // pointer smoothing per 60fps step
const HOVER_ZOOM = 0.055; // extra push-in while the frame is hovered
const CHROMATIC_SHIFT = 0.008; // subtle stereo RGB split on high-displacement layers
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const reticle = document.querySelector('[data-reticle]');
const stateEl = document.querySelector('[data-state]');
const vectorEl = document.querySelector('[data-vector]');
const gainEl = document.querySelector('[data-gain]');
const hudFocusEl = document.querySelector('[data-hud-focus]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uColorMap: { value: null },
  uDepthMap: { value: null },
  uOffset: { value: new THREE.Vector2(REST_OFFSET.x, REST_OFFSET.y) },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uHover: { value: 0 },
  uStrength: { value: PARALLAX_STRENGTH },
  uFocus: { value: FOCUS_PLANE },
  uChromatic: { value: CHROMATIC_SHIFT },
  uHoverZoom: { value: HOVER_ZOOM },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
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

    uniform sampler2D uColorMap;
    uniform sampler2D uDepthMap;
    uniform vec2 uOffset;
    uniform vec2 uPointer;
    uniform float uHover;
    uniform float uStrength;
    uniform float uFocus;
    uniform float uChromatic;
    uniform float uHoverZoom;
    uniform vec2 uResolution;
    uniform vec2 uImageSize;

    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 viewSize, vec2 texSize, float zoom) {
      float viewRatio = viewSize.x / max(viewSize.y, 1.0);
      float texRatio = texSize.x / max(texSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (viewRatio > texRatio) {
        scale.y = texRatio / viewRatio;
      } else {
        scale.x = viewRatio / texRatio;
      }
      return (uv - 0.5) * (scale / zoom) + 0.5;
    }

    void main() {
      float zoom = 1.0 + uStrength * 2.1 + uHover * uHoverZoom;
      vec2 baseUv = coverUv(vUv, uResolution, uImageSize, zoom);

      // Two-pass parallax lookup tightens foreground ridge silhouettes.
      float d1 = texture2D(uDepthMap, baseUv).r;
      vec2 shift1 = uOffset * (d1 - uFocus) * uStrength;
      float d2 = texture2D(uDepthMap, clamp(baseUv - shift1 * 0.55, 0.002, 0.998)).r;
      float depth = mix(d1, d2, 0.55);

      float gain = mix(0.65, 1.35, uHover);
      vec2 disp = uOffset * (depth - uFocus) * uStrength * gain;
      vec2 warpedUv = clamp(baseUv - disp, 0.002, 0.998);

      vec2 chroma = disp * uChromatic * 14.0;
      float r = texture2D(uColorMap, clamp(warpedUv + chroma, 0.002, 0.998)).r;
      float g = texture2D(uColorMap, warpedUv).g;
      float b = texture2D(uColorMap, clamp(warpedUv - chroma, 0.002, 0.998)).b;
      vec3 col = vec3(r, g, b);

      // Subtle optical spotlight and depth contrast lift while hovered.
      float dist = distance(vUv, vec2(uPointer.x, 1.0 - uPointer.y));
      float spot = smoothstep(0.55, 0.0, dist) * uHover;
      col *= 0.94 + depth * (0.12 + 0.14 * uHover);
      col += vec3(0.95, 0.58, 0.34) * spot * (0.06 + depth * 0.1);

      float vig = smoothstep(0.92, 0.32, distance(vUv, vec2(0.5)));
      col *= mix(0.76, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const state = {
  hovered: false,
  targetX: REST_OFFSET.x,
  targetY: REST_OFFSET.y,
  currX: REST_OFFSET.x,
  currY: REST_OFFSET.y,
  hoverTarget: 0,
  hoverCurr: 0,
  pointerX: 0.5,
  pointerY: 0.5,
  reticleX: 0.5,
  reticleY: 0.5,
  ready: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
  if (state.ready === 2) renderer.render(scene, camera);
}

const loader = new THREE.TextureLoader();
function onTextureLoaded(tex, isColor) {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if (isColor) {
    uniforms.uColorMap.value = tex;
    if (tex.image?.width) uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  } else {
    uniforms.uDepthMap.value = tex;
  }
  state.ready += 1;
  if (state.ready === 2) {
    resize();
    renderer.render(scene, camera);
  }
}

loader.load('/assets/depth-color.jpg', (tex) => onTextureLoaded(tex, true));
loader.load('/assets/depth-map.jpg', (tex) => onTextureLoaded(tex, false));

function updateFromPointer(event) {
  const rect = stage.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const v = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
  state.hovered = true;
  state.hoverTarget = 1;
  state.pointerX = u;
  state.pointerY = v;
  // Map pointer position onto a generous stereo offset range.
  state.targetX = (u - 0.5) * 2.1;
  state.targetY = (0.5 - v) * 2.1;
  stage.classList.add('is-hovered');
}

stage.addEventListener('pointerenter', updateFromPointer);
stage.addEventListener('pointermove', updateFromPointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.hoverTarget = 0;
  state.targetX = REST_OFFSET.x;
  state.targetY = REST_OFFSET.y;
  stage.classList.remove('is-hovered');
});

new ResizeObserver(resize).observe(stage);
resize();

let lastNow = performance.now();
function tick(now) {
  const dt = Math.min(0.08, (now - lastNow) / 1000);
  lastNow = now;
  const factor = 1 - Math.pow(1 - DAMPING, dt * 60);

  state.currX += (state.targetX - state.currX) * factor;
  state.currY += (state.targetY - state.currY) * factor;
  state.hoverCurr += (state.hoverTarget - state.hoverCurr) * factor;
  state.reticleX += (state.pointerX - state.reticleX) * factor;
  state.reticleY += (state.pointerY - state.reticleY) * factor;

  uniforms.uOffset.value.set(state.currX, state.currY);
  uniforms.uHover.value = state.hoverCurr;
  uniforms.uPointer.value.set(state.reticleX, state.reticleY);

  reticle.style.transform = `translate3d(${state.reticleX * stage.clientWidth}px, ${state.reticleY * stage.clientHeight}px, 0)`;

  const fmt = (val) => `${val >= 0 ? '+' : ''}${val.toFixed(2)}`;
  vectorEl.textContent = `${fmt(state.currX)} / ${fmt(state.currY)}`;
  gainEl.textContent = `${(0.65 + state.hoverCurr * 0.7).toFixed(2)}×`;
  stateEl.textContent = state.hovered ? 'Stereo Locked' : 'Resting Angle';
  stateEl.classList.toggle('is-active', state.hovered);
  hudFocusEl.textContent = `FOCUS PLANE · ${(FOCUS_PLANE + state.currY * 0.08).toFixed(2)}`;

  if (state.ready === 2) {
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
