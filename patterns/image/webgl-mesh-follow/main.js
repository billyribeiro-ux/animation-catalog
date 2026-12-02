/**
 * Pointer-following 3D image mesh.
 *
 * A subdivided 64x40 image plane deforms in the vertex shader so vertices near the pointer
 * pull toward the cursor in XY and rise forward in Z, carrying velocity shear and subtle
 * spring-orbit ripples while recomputed normals drive 3D studio shading and mesh grid lines.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-04.jpg';
const SEGMENTS_X = 64; // horizontal mesh subdivisions
const SEGMENTS_Y = 40; // vertical mesh subdivisions
const PULL_RADIUS = 0.34; // Gaussian influence radius around the pointer
const PULL_Z = 0.78; // peak forward elevation toward the viewer
const PULL_XY = 0.38; // lateral magnetic attraction toward the pointer
const VELOCITY_SHEAR = 1.45; // directional drag along pointer velocity
const WIRE_INTENSITY = 0.52; // visibility of topological mesh grid lines under stretch
const FOLLOW_RATE = 7.5; // wall-clock exponential smoothing rate for pointer tracking
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const targetEl = document.querySelector('[data-target]');
const pullEl = document.querySelector('[data-pull]');
const peakEl = document.querySelector('[data-peak]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2efe9');

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 6.2);

const placeholder = new THREE.DataTexture(new Uint8Array([28, 28, 32, 255]), 1, 1);
placeholder.needsUpdate = true;

const PLANE_W = 4.55;
const PLANE_H = 2.84;

// Soft ground shadow directly behind the interactive image plane.
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uHover: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uHover;
    uniform vec2 uPointer;
    varying vec2 vUv;
    void main() {
      vec2 p = abs(vUv - 0.5 - uPointer * 0.04 * uHover) - vec2(0.39, 0.37);
      float d = length(max(p, 0.0));
      float alpha = exp(-d * d * 95.0) * (0.14 + 0.09 * uHover);
      gl_FragColor = vec4(0.08, 0.07, 0.06, alpha);
    }
  `,
});
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_W * 1.24, PLANE_H * 1.28), shadowMat);
shadowPlane.position.set(0, -0.08, -0.24);
scene.add(shadowPlane);

const uniforms = {
  uTex: { value: placeholder },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uVel: { value: new THREE.Vector2(0, 0) },
  uHover: { value: 0 },
  uTime: { value: 0 },
  uPullRadius: { value: PULL_RADIUS },
  uPullZ: { value: PULL_Z },
  uPullXY: { value: PULL_XY },
  uVelShear: { value: VELOCITY_SHEAR },
  uWire: { value: WIRE_INTENSITY },
  uPlaneSize: { value: new THREE.Vector2(PLANE_W, PLANE_H) },
};

const vertexShader = /* glsl */ `
  uniform vec2 uPointer;
  uniform vec2 uVel;
  uniform float uHover;
  uniform float uTime;
  uniform float uPullRadius;
  uniform float uPullZ;
  uniform float uPullXY;
  uniform float uVelShear;
  uniform vec2 uPlaneSize;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying float vDisp;
  varying float vDist;

  vec3 deform(vec2 localPos) {
    vec2 normPos = localPos / uPlaneSize; // roughly [-0.5, 0.5]
    vec2 focus = uPointer;
    vec2 diff = normPos - focus;
    float aspect = uPlaneSize.x / uPlaneSize.y;
    float dist = length(diff * vec2(aspect, 1.0));

    float r = max(0.05, uPullRadius);
    float gauss = exp(-(dist * dist) / (r * r));
    float broad = exp(-(dist * dist) / (r * r * 3.8));

    // Gentle concentric elastic wave radiating from the pulled peak while hovered.
    float ripple = sin(dist * 17.0 - uTime * 4.6) * 0.075 * exp(-dist * 2.8) * uHover;

    // Vertices pull inward toward the pointer and stretch along pointer velocity.
    vec2 pullXY = (-diff * uPullXY * gauss + uVel * uVelShear * broad) * uHover;
    float pullZ = (uPullZ * gauss + ripple) * uHover;

    // Subtle whole-card tilt facing toward the active pointer.
    float tiltZ = (normPos.x * focus.x * 0.48 + normPos.y * focus.y * 0.42) * uHover;

    return vec3(localPos + pullXY * uPlaneSize, pullZ + tiltZ);
  }

  void main() {
    vUv = uv;
    vec2 basePos = position.xy;

    vec3 p0 = deform(basePos);
    float eps = 0.035;
    vec3 px = deform(basePos + vec2(eps, 0.0));
    vec3 py = deform(basePos + vec2(0.0, eps));

    vec3 tangentX = normalize(px - p0);
    vec3 tangentY = normalize(py - p0);
    vNormalDir = normalize(cross(tangentX, tangentY));

    vec2 normPos = basePos / uPlaneSize;
    float aspect = uPlaneSize.x / uPlaneSize.y;
    vDist = length((normPos - uPointer) * vec2(aspect, 1.0));
    vDisp = max(0.0, p0.z);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform float uHover;
  uniform float uWire;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying float vDisp;
  varying float vDist;

  void main() {
    vec3 texCol = texture2D(uTex, vUv).rgb;

    // Studio directional key + soft rim lighting from the deformed vertex normals.
    vec3 n = normalize(vNormalDir);
    vec3 keyLight = normalize(vec3(-0.38, 0.56, 0.74));
    vec3 fillLight = normalize(vec3(0.55, -0.35, 0.76));
    vec3 halfVec = normalize(keyLight + vec3(0.0, 0.0, 1.0));

    float diff = dot(n, keyLight) * 0.5 + 0.5;
    float fill = max(dot(n, fillLight), 0.0);
    float spec = pow(max(dot(n, halfVec), 0.0), 28.0);
    float fresnel = pow(1.0 - max(n.z, 0.0), 2.2);

    vec3 lit = texCol * mix(1.0, 0.72 + 0.42 * diff + 0.14 * fill, uHover * 0.85);
    lit += vec3(1.0, 0.96, 0.92) * spec * 0.42 * uHover;
    lit += vec3(0.95, 0.42, 0.22) * fresnel * 0.35 * uHover;

    // Illuminate mesh topology grid lines wherever vertices are pulled toward the pointer.
    vec2 cell = fract(vUv * vec2(32.0, 20.0));
    vec2 edgeDist = min(cell, 1.0 - cell);
    float line = 1.0 - smoothstep(0.022, 0.055, min(edgeDist.x, edgeDist.y));
    float stretchMask = smoothstep(0.06, 0.48, vDisp) * uHover * uWire;
    lit = mix(lit, vec3(0.98, 0.94, 0.88), line * stretchMask);

    // Subtle pointer reticle ring right on the focal pull point.
    float ring = 1.0 - smoothstep(0.0, 0.012, abs(vDist - 0.055));
    lit = mix(lit, vec3(0.95, 0.36, 0.18), ring * uHover * 0.55);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const geometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, SEGMENTS_X, SEGMENTS_Y);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

const state = {
  hovered: false,
  hoverStartMs: 0,
  hoverStrength: 0,
  rawX: 0,
  rawY: 0,
  curX: 0,
  curY: 0,
  velX: 0,
  velY: 0,
  lastMs: performance.now(),
};

function setPointerFromEvent(event) {
  const rect = targetEl.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) - 0.5;
  const ny = 0.5 - ((event.clientY - rect.top) / Math.max(1, rect.height));
  const clampedX = Math.max(-0.5, Math.min(0.5, nx));
  const clampedY = Math.max(-0.5, Math.min(0.5, ny));

  if (!state.hovered) {
    state.hovered = true;
    state.hoverStartMs = performance.now();
    // Seed initial velocity from entry edge toward center so arrival pulls visibly.
    state.velX = (clampedX - state.curX) * 0.65;
    state.velY = (clampedY - state.curY) * 0.65;
  } else {
    state.velX = Math.max(-0.35, Math.min(0.35, state.velX + (clampedX - state.rawX) * 1.6));
    state.velY = Math.max(-0.35, Math.min(0.35, state.velY + (clampedY - state.rawY) * 1.6));
  }
  state.rawX = clampedX;
  state.rawY = clampedY;
}

targetEl.addEventListener('pointerenter', setPointerFromEvent);
targetEl.addEventListener('pointermove', setPointerFromEvent);
targetEl.addEventListener('pointerleave', () => {
  state.hovered = false;
});

function renderAt(nowMs) {
  const dt = Math.max(0.001, Math.min(0.5, (nowMs - state.lastMs) / 1000));
  state.lastMs = nowMs;

  let hoverElapsed = 0;
  if (state.hovered) {
    hoverElapsed = Math.max(0, (nowMs - state.hoverStartMs) / 1000);
    // Wall-clock ramp so engagement progresses consistently even at low software-WebGL fps.
    const ramp = Math.min(1, hoverElapsed / 1.05);
    state.hoverStrength = 1 - Math.pow(1 - ramp, 2.2);
  } else {
    state.hoverStrength *= Math.exp(-5.0 * dt);
  }

  // Gentle orbital micro-drift around the hovered pointer keeps the elastic surface alive.
  const orbitX = state.hovered ? Math.cos(hoverElapsed * 2.5 - 0.4) * 0.14 * state.hoverStrength : 0;
  const orbitY = state.hovered ? Math.sin(hoverElapsed * 2.0 + 0.5) * 0.11 * state.hoverStrength : 0;

  const targetX = state.hovered ? Math.max(-0.46, Math.min(0.46, state.rawX + orbitX)) : 0;
  const targetY = state.hovered ? Math.max(-0.44, Math.min(0.44, state.rawY + orbitY)) : 0;

  const smooth = 1 - Math.exp(-FOLLOW_RATE * dt);
  state.curX += (targetX - state.curX) * smooth;
  state.curY += (targetY - state.curY) * smooth;

  const velDecay = Math.exp(-3.4 * dt);
  state.velX *= velDecay;
  state.velY *= velDecay;

  uniforms.uPointer.value.set(state.curX, state.curY);
  uniforms.uVel.value.set(state.velX, state.velY);
  uniforms.uHover.value = state.hoverStrength;
  uniforms.uTime.value = hoverElapsed;

  shadowMat.uniforms.uHover.value = state.hoverStrength;
  shadowMat.uniforms.uPointer.value.set(state.curX, state.curY);

  pullEl.textContent = `PULL ${String(Math.round(state.hoverStrength * 100)).padStart(3, '0')}%`;
  peakEl.textContent = `Z +${(state.hoverStrength * PULL_Z).toFixed(2)}`;

  renderer.render(scene, camera);
}

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  renderAt(performance.now());
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderAt(performance.now());
});

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}

renderAt(performance.now());
requestAnimationFrame(frame);
