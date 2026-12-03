/**
 * Hover liquid mesh distort.
 *
 * A subdivided Three.js plane bends its vertices in 3D toward the pointer like a viscous
 * fluid: a Gaussian dome lifts along +Z while nearby vertices pull radially toward the cursor
 * with damped velocity wake and glossy Fresnel specular highlights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUBDIVISIONS_X = 80; // horizontal mesh segments
const SUBDIVISIONS_Y = 52; // vertical mesh segments
const BULGE_HEIGHT = 1.25; // max +Z lift of the liquid dome toward the camera
const PULL_STRENGTH = 0.42; // radial XY attraction pulling vertices toward the pointer
const INFLUENCE_RADIUS = 1.45; // world-space radius of the viscous bulge
const VISCOSITY = 0.11; // pointer lag per 60fps step (lower = thicker liquid)
const RIPPLE_FREQ = 8.5; // concentric liquid ripple frequency
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 16 / 10, 0.1, 40);
camera.position.set(0, 0, 6.1);

const PLANE_W = 5.4;
const PLANE_H = 3.25;
const geometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, SUBDIVISIONS_X, SUBDIVISIONS_Y);

const uniforms = {
  uMap: { value: null },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uVelocity: { value: new THREE.Vector2(0, 0) },
  uHover: { value: 0 },
  uTime: { value: 0 },
  uBulge: { value: BULGE_HEIGHT },
  uPull: { value: PULL_STRENGTH },
  uRadius: { value: INFLUENCE_RADIUS },
  uRippleFreq: { value: RIPPLE_FREQ },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform vec2 uPointer;
    uniform vec2 uVelocity;
    uniform float uHover;
    uniform float uTime;
    uniform float uBulge;
    uniform float uPull;
    uniform float uRadius;
    uniform float uRippleFreq;

    varying vec2 vUv;
    varying float vLift;
    varying vec2 vSlope;

    vec3 distortPoint(vec3 pos) {
      vec2 toPtr = uPointer - pos.xy;
      float dist = length(toPtr);
      float falloff = exp(-(dist * dist) / (uRadius * uRadius * 0.48));
      float rim = exp(-((dist - uRadius * 0.45) * (dist - uRadius * 0.45)) / (uRadius * uRadius * 0.18));

      float wave = sin(dist * uRippleFreq - uTime * 4.2) * 0.12 * falloff;
      float speed = clamp(length(uVelocity) * 6.0, 0.0, 1.2);
      float zLift = (falloff * uBulge + wave + rim * 0.14 * speed) * uHover;

      // Pull vertices toward the pointer like surface tension in a viscous liquid.
      vec2 dir = dist > 0.001 ? toPtr / dist : vec2(0.0);
      vec2 radialPull = dir * (falloff * dist * uPull * uHover);
      vec2 wakeDrag = uVelocity * (falloff * 1.45 * uHover);

      return vec3(pos.xy + radialPull + wakeDrag, pos.z + zLift);
    }

    void main() {
      vUv = uv;
      vec3 displaced = distortPoint(position);

      // Finite differences give smooth surface slope for specular highlights & refraction.
      float eps = 0.06;
      vec3 dx = distortPoint(position + vec3(eps, 0.0, 0.0)) - displaced;
      vec3 dy = distortPoint(position + vec3(0.0, eps, 0.0)) - displaced;
      vSlope = vec2(dx.z / eps, dy.z / eps);
      vLift = displaced.z;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uMap;
    uniform float uHover;

    varying vec2 vUv;
    varying float vLift;
    varying vec2 vSlope;

    void main() {
      vec3 normal = normalize(vec3(-vSlope.x * 1.15, -vSlope.y * 1.15, 1.0));
      vec3 lightDir = normalize(vec3(-0.35, 0.55, 0.9));
      vec3 viewDir = vec3(0.0, 0.0, 1.0);
      vec3 halfVec = normalize(lightDir + viewDir);

      // Chromatic refraction scales with liquid slope.
      vec2 refractShift = vSlope * 0.014 * uHover;
      float r = texture2D(uMap, clamp(vUv + refractShift, 0.002, 0.998)).r;
      float g = texture2D(uMap, clamp(vUv, 0.002, 0.998)).g;
      float b = texture2D(uMap, clamp(vUv - refractShift, 0.002, 0.998)).b;
      vec3 color = vec3(r, g, b);

      // Glossy wet highlight & Fresnel edge lift on the bent mesh dome.
      float spec = pow(max(dot(normal, halfVec), 0.0), 26.0) * 0.65;
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4) * 0.42;

      // Subtle mesh contour lines appear where the surface bends strongly.
      vec2 grid = abs(fract(vUv * vec2(26.0, 16.0) - 0.5) - 0.5) / 0.04;
      float gridLine = 1.0 - min(min(grid.x, grid.y), 1.0);
      float contourMask = smoothstep(0.08, 0.72, abs(vLift)) * 0.24;

      color += vec3(0.55, 0.9, 1.0) * (spec + fresnel * 0.7) * uHover;
      color = mix(color, vec3(0.76, 0.95, 1.0), gridLine * contourMask * uHover);

      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

let textureReady = false;
const state = {
  hovered: false,
  targetX: 0,
  targetY: 0,
  currX: 0,
  currY: 0,
  velX: 0,
  velY: 0,
  hoverTarget: 0,
  hoverCurr: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  if (textureReady) renderer.render(scene, camera);
}

new THREE.TextureLoader().load('/assets/abstract-02.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  uniforms.uMap.value = tex;
  textureReady = true;
  resize();
  renderer.render(scene, camera);
});

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const v = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
  state.hovered = true;
  state.hoverTarget = 1;
  state.targetX = (u - 0.5) * PLANE_W;
  state.targetY = (0.5 - v) * PLANE_H;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.hoverTarget = 0;
  state.targetX = 0;
  state.targetY = 0;
});

new ResizeObserver(resize).observe(stage);
resize();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - lastTime) / 1000);
  lastTime = now;
  const k = 1 - Math.pow(1 - VISCOSITY, dt * 60);

  const prevX = state.currX;
  const prevY = state.currY;
  state.currX += (state.targetX - state.currX) * k;
  state.currY += (state.targetY - state.currY) * k;
  state.velX += ((state.currX - prevX) * 1.8 - state.velX) * 0.22;
  state.velY += ((state.currY - prevY) * 1.8 - state.velY) * 0.22;
  state.hoverCurr += (state.hoverTarget - state.hoverCurr) * (1 - Math.pow(1 - 0.14, dt * 60));

  uniforms.uPointer.value.set(state.currX, state.currY);
  uniforms.uVelocity.value.set(state.velX, state.velY);
  uniforms.uHover.value = state.hoverCurr;
  uniforms.uTime.value = now * 0.001;

  // Gently lean the plane toward the viscous bulge.
  mesh.rotation.y = (state.currX / PLANE_W) * 0.14 * state.hoverCurr;
  mesh.rotation.x = -(state.currY / PLANE_H) * 0.12 * state.hoverCurr;

  if (state.hovered) {
    const ux = ((state.currX / PLANE_W) + 0.5).toFixed(2);
    const uy = (0.5 - (state.currY / PLANE_H)).toFixed(2);
    readout.textContent = `DISTORT · UV ${ux} / ${uy}`;
  } else {
    readout.textContent = 'SURFACE · CALM';
  }

  if (textureReady) {
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
