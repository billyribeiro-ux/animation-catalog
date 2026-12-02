/**
 * Flowmap distortion trailing pointer velocity.
 *
 * A low-resolution ping-pong pair of render targets stores the flow field: each frame the
 * update pass decays the previous field toward rest (0.5 grey) and stamps the smoothed
 * pointer velocity into a gaussian splat under the cursor. The display pass reads the field,
 * expands it back to signed vectors, and smears the photograph along it with a slight
 * per-channel lag. Movement is tracked on the window (hover is derived by hit-testing the
 * plate), and a slow ambient brush keeps feeding the field whenever the pointer rests or
 * stays away, so the surface never goes dead.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_SIZE = 256; // resolution of the flow field render targets
const FIELD_DECAY = 0.55; // per-second rate the field relaxes toward rest
const STAMP_RADIUS = 0.1; // gaussian splat radius of the brush, in uv units
const STAMP_GAIN = 0.45; // how much pointer velocity is written into the field
const DISPLACE = 0.26; // uv displacement per unit of decoded flow
const VEL_SMOOTH = 0.55; // lerp factor applied to incoming pointer velocity
const VEL_DECAY = 5.0; // per-second decay of the raw velocity once the pointer stops
const ORBIT_PERIOD = 1.6; // seconds per revolution of the idle orbit around a parked pointer
const ORBIT_RADIUS = 0.085; // uv radius of the idle orbit around the resting pointer
const AMBIENT_RADIUS = [0.17, 0.13]; // uv extent of the ambient brush wander off-hover
const AMBIENT_STRENGTH = 0.5; // decoded flow magnitude the ambient brush writes
const IMAGE = '/assets/abstract-04.jpg';
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-target]');
const stage = document.querySelector('[data-stage]');
const vxEl = document.querySelector('[data-vx]');
const vyEl = document.querySelector('[data-vy]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setClearColor(0x161821, 1);
stage.appendChild(renderer.domElement);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.PlaneGeometry(2, 2);

const clockStart = performance.now();
const now = () => (performance.now() - clockStart) / 1000;

// --- Flow field update pass -------------------------------------------------------------------
const flowUniforms = {
  uPrev: { value: null },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uVelocity: { value: new THREE.Vector2(0, 0) },
  uActive: { value: 0 },
  uDt: { value: 0.016 },
  uAspect: { value: 1 },
  uRadius: { value: STAMP_RADIUS },
  uDecay: { value: FIELD_DECAY },
  uGain: { value: STAMP_GAIN },
};

const flowScene = new THREE.Scene();
flowScene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
  uniforms: flowUniforms,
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

    uniform sampler2D uPrev;
    uniform vec2 uPointer;
    uniform vec2 uVelocity;
    uniform float uActive;
    uniform float uDt;
    uniform float uAspect;
    uniform float uRadius;
    uniform float uDecay;
    uniform float uGain;

    void main() {
      vec2 prev = texture2D(uPrev, vUv).xy;
      prev = mix(prev, vec2(0.5), min(1.0, uDt * uDecay));

      vec2 d = vUv - uPointer;
      d.x *= uAspect;
      float fall = exp(-dot(d, d) / (uRadius * uRadius));
      vec2 stamped = clamp(vec2(0.5) + uVelocity * uGain, vec2(0.0), vec2(1.0));

      gl_FragColor = vec4(mix(prev, stamped, fall * uActive), 0.0, 1.0);
    }
  `,
})));

// --- Display pass -----------------------------------------------------------------------------
const imageUniforms = {
  uTex: { value: null },
  uFlow: { value: null },
  uAspect: { value: 1 },
  uImageAspect: { value: 1.6 },
  uStrength: { value: DISPLACE },
};

const imageScene = new THREE.Scene();
imageScene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
  uniforms: imageUniforms,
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
    uniform sampler2D uFlow;
    uniform float uAspect;
    uniform float uImageAspect;
    uniform float uStrength;

    vec2 coverUv(vec2 uv) {
      vec2 st = uv - 0.5;
      if (uAspect > uImageAspect) st.y *= uImageAspect / uAspect;
      else st.x *= uAspect / uImageAspect;
      return st + 0.5;
    }

    void main() {
      vec2 flow = texture2D(uFlow, vUv).xy * 2.0 - 1.0;
      float mag = length(flow);

      vec2 disp = flow * uStrength;
      disp.x /= uAspect;

      vec3 col;
      col.r = texture2D(uTex, coverUv(vUv + disp * 1.16)).r;
      col.g = texture2D(uTex, coverUv(vUv + disp)).g;
      col.b = texture2D(uTex, coverUv(vUv + disp * 0.84)).b;
      col += mag * 0.1 * vec3(0.9, 0.95, 1.05);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

// --- Ping-pong targets ------------------------------------------------------------------------
const targetOpts = {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  depthBuffer: false,
  stencilBuffer: false,
};
let readTarget = new THREE.WebGLRenderTarget(FIELD_SIZE, FIELD_SIZE, targetOpts);
let writeTarget = new THREE.WebGLRenderTarget(FIELD_SIZE, FIELD_SIZE, targetOpts);

imageUniforms.uTex.value = new THREE.TextureLoader().load(IMAGE, (tex) => {
  imageUniforms.uImageAspect.value = tex.image.width / tex.image.height;
});

// --- Pointer state ----------------------------------------------------------------------------
// Movement is tracked on the window; "hovering" means the last known pointer position lies
// inside the plate. This works no matter which element the events actually target.
let insidePlate = false;
let lastMoveTime = -10;
const pointer = new THREE.Vector2(0.5, 0.5);
const velocity = new THREE.Vector2();
let prevPointer = null;
let lastEventTime = -10;

function plateUv(clientX, clientY) {
  const rect = plate.getBoundingClientRect();
  return new THREE.Vector2(
    (clientX - rect.left) / rect.width,
    1 - (clientY - rect.top) / rect.height,
  );
}

function handleMove(clientX, clientY) {
  const t = now();
  if (t - lastEventTime < 0.004) return; // pointermove + mousemove fire together
  lastEventTime = t;
  const rect = plate.getBoundingClientRect();
  const inside = clientX >= rect.left && clientX <= rect.right
    && clientY >= rect.top && clientY <= rect.bottom;
  const uv = plateUv(clientX, clientY);

  if (inside && prevPointer) {
    const dt = Math.min(0.12, Math.max(0.008, t - Math.max(lastMoveTime, t - 0.05)));
    velocity.lerp(
      new THREE.Vector2((uv.x - prevPointer.x) / dt, (uv.y - prevPointer.y) / dt),
      VEL_SMOOTH,
    );
  }
  if (inside) {
    prevPointer = uv.clone();
    pointer.copy(uv);
    lastMoveTime = t;
  }
  insidePlate = inside;
}

window.addEventListener('pointermove', (event) => handleMove(event.clientX, event.clientY), { passive: true });
window.addEventListener('mousemove', (event) => handleMove(event.clientX, event.clientY), { passive: true });
document.documentElement.addEventListener('mouseleave', () => {
  insidePlate = false;
});

// --- Frame loop -------------------------------------------------------------------------------
let lastFrameT = now();
let orbitPrev = null;
let ambientPrev = null;
let lastReadout = 0;
const stampVel = new THREE.Vector2();
const stampPos = new THREE.Vector2();

renderer.setAnimationLoop(() => {
  const t = now();
  const dt = Math.min(0.1, Math.max(0.001, t - lastFrameT));
  lastFrameT = t;
  velocity.multiplyScalar(Math.exp(-dt * VEL_DECAY));

  let active = 1;
  let mode = 'ambient';

  if (insidePlate && t - lastMoveTime <= 0.18) {
    mode = 'pointer';
    stampPos.copy(pointer);
    stampVel.copy(velocity);
    orbitPrev = null;
    ambientPrev = null;
  } else if (insidePlate) {
    mode = 'orbit';
    const ang = (t * Math.PI * 2) / ORBIT_PERIOD;
    stampPos.set(
      pointer.x + Math.cos(ang) * ORBIT_RADIUS,
      pointer.y + Math.sin(ang) * ORBIT_RADIUS * 0.7,
    );
    if (orbitPrev) stampVel.copy(stampPos).sub(orbitPrev).divideScalar(dt);
    else stampVel.set(0, 0);
    orbitPrev = stampPos.clone();
    ambientPrev = null;
  } else {
    // No pointer over the plate: a slow brush keeps wandering through the field.
    const wx = 0.5 + Math.sin(t * 0.62) * AMBIENT_RADIUS[0];
    const wy = 0.5 + Math.sin(t * 0.47 + 1.3) * AMBIENT_RADIUS[1];
    stampPos.set(wx, wy);
    if (ambientPrev) {
      stampVel.copy(stampPos).sub(ambientPrev).divideScalar(dt);
      const speed = stampVel.length();
      if (speed > 1e-4) stampVel.multiplyScalar((AMBIENT_STRENGTH / STAMP_GAIN) / speed);
    } else {
      stampVel.set(0, 0);
    }
    ambientPrev = stampPos.clone();
    orbitPrev = null;
  }

  if (stampVel.length() > 3) stampVel.setLength(3);

  flowUniforms.uPrev.value = readTarget.texture;
  flowUniforms.uPointer.value.copy(stampPos);
  flowUniforms.uVelocity.value.copy(stampVel);
  flowUniforms.uActive.value = active;
  flowUniforms.uDt.value = dt;

  renderer.setRenderTarget(writeTarget);
  renderer.render(flowScene, camera);

  imageUniforms.uFlow.value = writeTarget.texture;
  renderer.setRenderTarget(null);
  renderer.render(imageScene, camera);

  const swap = readTarget;
  readTarget = writeTarget;
  writeTarget = swap;

  if (t - lastReadout > 0.12) {
    lastReadout = t;
    vxEl.textContent = stampVel.x.toFixed(2);
    vyEl.textContent = stampVel.y.toFixed(2);
  }
});

new ResizeObserver(() => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  const aspect = w / h;
  flowUniforms.uAspect.value = aspect;
  imageUniforms.uAspect.value = aspect;
}).observe(stage);
