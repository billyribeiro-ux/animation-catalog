/**
 * Flight-sim perspective floor grid: a Three.js camera with YXZ flight-attitude rotation
 * pitches, yaws, and banks smoothly with the pointer above an infinite scrolling shader grid
 * floor with sculpted ridge flanks and a seamless matching horizon sky, synced to an SVG HUD.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PITCH = 0.42; // maximum nose-up/nose-down pitch in radians
const MAX_YAW = 0.62; // maximum left/right yaw heading in radians
const MAX_ROLL = 0.44; // maximum banking roll angle coupled to pointer X
const CRUISE_SPEED = 11.5; // forward world units per second across the perspective grid
const REST_ATTITUDE = { pitch: 0.16, yaw: -0.3, roll: -0.18 }; // initial banked cruise angle
const DAMP_RATE = 7.5; // framerate-independent exponential stick smoothing rate (per second)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-flight-stage]');
const canvasWrap = document.querySelector('[data-canvas]');
const hudAttitude = document.querySelector('[data-hud-attitude]');
const pitchOut = document.querySelector('[data-pitch-out]');
const yawOut = document.querySelector('[data-yaw-out]');
const rollOut = document.querySelector('[data-roll-out]');
const hdgOut = document.querySelector('[data-hdg-out]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.NoToneMapping;
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 260);
camera.position.set(0, 6.4, 0);
camera.rotation.order = 'YXZ';

const horizonColor = new THREE.Color('#1c3c5a');
const zenithColor = new THREE.Color('#04070e');

// Sky dome shader fading smoothly to the exact same horizonColor used by the floor fade
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(210, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uHorizon: { value: horizonColor },
      uZenith: { value: zenithColor },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      varying vec3 vDir;

      void main() {
        float elev = clamp(vDir.y, -0.25, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(clamp(elev * 2.1, 0.0, 1.0), 0.72));
        // Thin warm-amber horizon afterglow right on the equator
        float band = exp(-pow((vDir.y - 0.015) * 18.0, 2.0));
        sky += vec3(0.42, 0.24, 0.11) * band;
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  }),
);
scene.add(skyDome);

// Procedural perspective floor grid with subtle elevated flanking ridges for dramatic yaw parallax
const floorUniforms = {
  uScroll: { value: 0 },
  uHorizon: { value: horizonColor },
};

const floorGeom = new THREE.PlaneGeometry(240, 240, 120, 120);
floorGeom.rotateX(-Math.PI * 0.5);

const floorMesh = new THREE.Mesh(
  floorGeom,
  new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    vertexShader: /* glsl */ `
      uniform float uScroll;
      varying vec2 vWorldXZ;
      varying float vElev;
      varying float vDist;

      float ridgeHeight(vec2 p) {
        float corridor = smoothstep(10.0, 34.0, abs(p.x));
        float w1 = sin(p.x * 0.09) * cos(p.y * 0.075);
        float w2 = sin(p.x * 0.19 + 1.4) * sin(p.y * 0.15);
        return corridor * max(0.0, (w1 * 0.65 + w2 * 0.35 + 0.45)) * 10.5;
      }

      void main() {
        vec3 pos = position;
        vec2 worldCoord = vec2(pos.x, pos.z - uScroll);
        float elev = ridgeHeight(worldCoord);
        pos.y += elev;
        vWorldXZ = worldCoord;
        vElev = elev;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vDist = length(mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon;
      varying vec2 vWorldXZ;
      varying float vElev;
      varying float vDist;

      float gridLine(vec2 coord, float spacing, float widthPx) {
        vec2 scaled = coord / spacing;
        vec2 grid = abs(fract(scaled - 0.5) - 0.5) / max(fwidth(scaled), vec2(0.0005));
        float lineVal = min(grid.x, grid.y);
        return 1.0 - smoothstep(0.0, widthPx, lineVal);
      }

      void main() {
        float minor = gridLine(vWorldXZ, 2.5, 1.15);
        float major = gridLine(vWorldXZ, 10.0, 1.55);

        // Amber center runway corridor ticks along X = 0
        float centerStripe = smoothstep(0.32, 0.04, abs(vWorldXZ.x)) * step(0.38, fract(vWorldXZ.y * 0.16));
        float corridorEdge = smoothstep(0.28, 0.04, abs(abs(vWorldXZ.x) - 10.0));

        vec3 floorBase = vec3(0.025, 0.045, 0.085);
        vec3 cyanLine = vec3(0.32, 0.86, 1.0);
        vec3 amberLine = vec3(1.0, 0.64, 0.2);

        vec3 col = floorBase;
        col += cyanLine * minor * 0.24;
        col += cyanLine * major * 0.85;
        col += amberLine * (centerStripe * 0.85 + corridorEdge * 0.55);
        // Subtle altitude tint on flanking terrain ridges
        col += vec3(0.18, 0.42, 0.62) * smoothstep(1.0, 9.5, vElev) * (0.28 + major * 0.6);

        float fogFactor = smoothstep(26.0, 118.0, vDist);
        col = mix(col, uHorizon, fogFactor);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }),
);
floorMesh.position.set(0, 0, -56);
scene.add(floorMesh);

// Glowing altitude beacon gates down the flight corridor for crisp perspective depth cues
const gateMat = new THREE.MeshBasicMaterial({ color: 0xff9f2e, transparent: true, opacity: 0.72 });
const gates = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), gateMat);
  postL.position.set(-10, 1.6, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), gateMat);
  postR.position.set(10, 1.6, 0);
  g.add(postL, postR);
  g.position.z = -18 - i * 22;
  scene.add(g);
  gates.push(g);
}

const state = {
  hovered: false,
  targetPitch: REST_ATTITUDE.pitch,
  targetYaw: REST_ATTITUDE.yaw,
  targetRoll: REST_ATTITUDE.roll,
  pitch: REST_ATTITUDE.pitch,
  yaw: REST_ATTITUDE.yaw,
  roll: REST_ATTITUDE.roll,
  scroll: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
  const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
  state.hovered = true;
  // Pointer down pitches nose down (revealing more grid floor); pointer left yaws and banks left
  state.targetPitch = -ny * MAX_PITCH;
  state.targetYaw = -nx * MAX_YAW;
  state.targetRoll = -nx * MAX_ROLL;
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetPitch = REST_ATTITUDE.pitch;
  state.targetYaw = REST_ATTITUDE.yaw;
  state.targetRoll = REST_ATTITUDE.roll;
});

function applyAttitude() {
  camera.rotation.y = state.yaw;
  camera.rotation.x = state.pitch;
  camera.rotation.z = state.roll;

  skyDome.position.copy(camera.position);
  floorUniforms.uScroll.value = state.scroll;

  gates.forEach((gate, i) => {
    const rawZ = ((state.scroll + i * 22) % 132) - 132;
    gate.position.z = rawZ;
  });

  // Update SVG artificial horizon pitch ladder and telemetry values
  const rollDeg = (state.roll * 180) / Math.PI;
  const pitchDeg = (state.pitch * 180) / Math.PI;
  const yawDeg = (-state.yaw * 180) / Math.PI;
  const pitchOffsetPx = state.pitch * 360;
  hudAttitude.setAttribute(
    'transform',
    `translate(640 ${(360 + pitchOffsetPx).toFixed(1)}) rotate(${rollDeg.toFixed(1)})`,
  );

  const fmtDeg = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;
  pitchOut.textContent = fmtDeg(pitchDeg);
  yawOut.textContent = fmtDeg(yawDeg);
  rollOut.textContent = fmtDeg(-rollDeg);
  const hdg = ((Math.round(yawDeg) % 360) + 360) % 360;
  hdgOut.textContent = `HDG ${String(hdg).padStart(3, '0')}°`;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMP_RATE * dt);

  state.pitch += (state.targetPitch - state.pitch) * alpha;
  state.yaw += (state.targetYaw - state.yaw) * alpha;
  state.roll += (state.targetRoll - state.roll) * alpha;
  state.scroll += dt * CRUISE_SPEED;

  applyAttitude();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

applyAttitude();
resize();
requestAnimationFrame(frame);
