/**
 * Reaction diffusion coral: a ping-pong WebGL Gray-Scott reaction-diffusion simulation using
 * 16-bit fixed-point RGBA packing for universal compatibility, rendered with bump-mapped
 * organic coral labyrinth relief shading.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_SIZE = 208; // square simulation grid resolution
const FEED_RATE = 0.037; // Gray-Scott chemical A feed rate (brain-coral labyrinth regime)
const KILL_RATE = 0.060; // Gray-Scott chemical B kill rate
const DIFF_A = 1.0; // diffusion coefficient of chemical A
const DIFF_B = 0.5; // diffusion coefficient of chemical B
const WARMUP_STEPS = 320; // initial synchronous iterations so frame 0 shows coral labyrinths
const STEPS_PER_SECOND = 210; // wall-clock simulation steps per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stepsEl = document.querySelector('[data-steps]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const quadGeo = new THREE.PlaneGeometry(2, 2);
const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function createTarget() {
  return new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

let rtRead = createTarget();
let rtWrite = createTarget();

// Shared 16-bit fixed-point pack/unpack helpers for precision on plain 8-bit RGBA targets
const packGlsl = /* glsl */ `
  float decode16(vec2 c) {
    return (c.x * 255.0 + c.y) / 256.0;
  }
  vec2 encode16(float val) {
    float scaled = clamp(val, 0.0, 0.9999) * 256.0;
    float hi = floor(scaled);
    float lo = fract(scaled);
    return vec2(hi / 255.0, lo);
  }
`;

// Seed shader: sets A = 1 everywhere and plants asymmetric labyrinthine coral nuclei
const seedScene = new THREE.Scene();
const seedMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    ${packGlsl}

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    void main() {
      float a = 1.0;
      float b = 0.0;

      // Asymmetric wavy filaments and speckles inside a reef cluster to jump-start coral branching
      vec2 p = vUv - vec2(0.62, 0.50);
      float cluster = length(p * vec2(1.05, 1.35));

      float wave1 = sin(vUv.x * 46.0 + sin(vUv.y * 34.0) * 2.4);
      float wave2 = cos(vUv.y * 42.0 - sin(vUv.x * 29.0) * 2.2);
      float filament = wave1 * wave2;

      float cellNoise = hash21(floor(vUv * 56.0));

      if (cluster < 0.34 && (filament > 0.38 || cellNoise > 0.89)) {
        a = 0.25;
        b = 0.72 + 0.14 * cellNoise;
      }

      // Secondary reef colony toward upper-right and lower-left
      if (length(vUv - vec2(0.84, 0.72)) < 0.14 && (filament > 0.25 || cellNoise > 0.85)) {
        a = 0.25;
        b = 0.76;
      }
      if (length(vUv - vec2(0.38, 0.26)) < 0.12 && (filament > 0.3 || cellNoise > 0.86)) {
        a = 0.25;
        b = 0.75;
      }

      gl_FragColor = vec4(encode16(a), encode16(b));
    }
  `,
});
seedScene.add(new THREE.Mesh(quadGeo, seedMat));

// Gray-Scott PDE step shader using a 9-point isotropic Laplacian stencil
const simScene = new THREE.Scene();
const simMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: null },
    uTexel: { value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE) },
    uFeed: { value: FEED_RATE },
    uKill: { value: KILL_RATE },
    uDiffA: { value: DIFF_A },
    uDiffB: { value: DIFF_B },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uState;
    uniform vec2 uTexel;
    uniform float uFeed;
    uniform float uKill;
    uniform float uDiffA;
    uniform float uDiffB;

    varying vec2 vUv;
    ${packGlsl}

    vec2 readAB(vec2 uv) {
      vec4 raw = texture2D(uState, uv);
      return vec2(decode16(raw.rg), decode16(raw.ba));
    }

    void main() {
      vec2 center = readAB(vUv);
      vec2 lap = -center;

      // Orthogonal neighbors (weight 0.2)
      lap += readAB(vUv + vec2( uTexel.x, 0.0)) * 0.2;
      lap += readAB(vUv + vec2(-uTexel.x, 0.0)) * 0.2;
      lap += readAB(vUv + vec2(0.0,  uTexel.y)) * 0.2;
      lap += readAB(vUv + vec2(0.0, -uTexel.y)) * 0.2;

      // Diagonal neighbors (weight 0.05)
      lap += readAB(vUv + vec2( uTexel.x,  uTexel.y)) * 0.05;
      lap += readAB(vUv + vec2(-uTexel.x,  uTexel.y)) * 0.05;
      lap += readAB(vUv + vec2( uTexel.x, -uTexel.y)) * 0.05;
      lap += readAB(vUv + vec2(-uTexel.x, -uTexel.y)) * 0.05;

      float a = center.x;
      float b = center.y;
      float reaction = a * b * b;

      // Gentle feed gradient creates organic labyrinth density transition across the reef
      float localFeed = uFeed + (vUv.x - 0.5) * 0.005;
      float dt = 0.92;

      float nextA = a + (uDiffA * lap.x - reaction + localFeed * (1.0 - a)) * dt;
      float nextB = b + (uDiffB * lap.y + reaction - (uKill + localFeed) * b) * dt;

      gl_FragColor = vec4(encode16(nextA), encode16(nextB));
    }
  `,
});
simScene.add(new THREE.Mesh(quadGeo, simMat));

// Display shader: manually bilinear-interpolates packed B concentration and shades coral relief
const displayScene = new THREE.Scene();
const displayMat = new THREE.ShaderMaterial({
  uniforms: {
    uState: { value: null },
    uSimSize: { value: SIM_SIZE },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uState;
    uniform float uSimSize;
    uniform vec2 uRes;

    varying vec2 vUv;
    ${packGlsl}

    float readBNearest(vec2 uv) {
      return decode16(texture2D(uState, uv).ba);
    }

    // Smooth manual bilinear decode of 16-bit packed B field
    float readBSmooth(vec2 uv) {
      vec2 grid = uv * uSimSize - 0.5;
      vec2 f = fract(grid);
      vec2 base = (floor(grid) + 0.5) / uSimSize;
      float t = 1.0 / uSimSize;

      float b00 = readBNearest(base);
      float b10 = readBNearest(base + vec2(t, 0.0));
      float b01 = readBNearest(base + vec2(0.0, t));
      float b11 = readBNearest(base + vec2(t, t));
      return mix(mix(b00, b10, f.x), mix(b01, b11, f.x), f.y);
    }

    void main() {
      float aspect = uRes.x / max(uRes.y, 1.0);
      vec2 simUv = (vUv - 0.5) * vec2(aspect > 1.0 ? 1.0 : aspect, aspect > 1.0 ? 1.0 / aspect : 1.0) + 0.5;

      float h = readBSmooth(simUv);
      float eps = 1.2 / uSimSize;
      float hx = readBSmooth(simUv + vec2(eps, 0.0)) - readBSmooth(simUv - vec2(eps, 0.0));
      float hy = readBSmooth(simUv + vec2(0.0, eps)) - readBSmooth(simUv - vec2(0.0, eps));

      // Compute 3D coral ridge surface normal
      vec3 N = normalize(vec3(-hx * 13.0, -hy * 13.0, 1.0));
      vec3 L = normalize(vec3(0.55, 0.65, 0.85));
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 H = normalize(L + V);

      float diffuse = clamp(dot(N, L), 0.0, 1.0);
      float spec = pow(max(dot(N, H), 0.0), 26.0);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);

      float ridgeMask = smoothstep(0.09, 0.24, h);
      float crestMask = smoothstep(0.24, 0.42, h);

      vec3 seabed = vec3(0.024, 0.102, 0.142);
      vec3 shadowTeal = vec3(0.045, 0.185, 0.228);
      vec3 coralBase = vec3(0.75, 0.23, 0.18);
      vec3 coralMid = vec3(0.96, 0.46, 0.34);
      vec3 coralCream = vec3(0.99, 0.85, 0.74);

      vec3 bedCol = mix(seabed, shadowTeal, smoothstep(0.0, 0.13, h));
      vec3 reefCol = mix(coralBase, coralMid, smoothstep(0.14, 0.30, h));
      reefCol = mix(reefCol, coralCream, crestMask);

      vec3 litCoral = reefCol * (0.48 + 0.68 * diffuse) + vec3(1.0, 0.93, 0.88) * spec * 0.38;
      litCoral += vec3(0.24, 0.74, 0.78) * rim * 0.24;

      float ao = 1.0 - smoothstep(0.05, 0.14, h) * (1.0 - smoothstep(0.14, 0.23, h)) * 0.48;
      vec3 finalCol = mix(bedCol * ao, litCoral, ridgeMask);

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

let totalSteps = 0;

function stepSimulation(iterations) {
  for (let i = 0; i < iterations; i++) {
    simMat.uniforms.uState.value = rtRead.texture;
    renderer.setRenderTarget(rtWrite);
    renderer.render(simScene, orthoCam);
    const tmp = rtRead;
    rtRead = rtWrite;
    rtWrite = tmp;
    totalSteps++;
  }
  renderer.setRenderTarget(null);
}

renderer.setRenderTarget(rtRead);
renderer.render(seedScene, orthoCam);
renderer.setRenderTarget(null);
stepSimulation(WARMUP_STEPS);

function renderDisplay() {
  displayMat.uniforms.uState.value = rtRead.texture;
  renderer.render(displayScene, orthoCam);
  stepsEl.textContent = `ITERATION ${String(totalSteps).padStart(4, '0')}`;
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  displayMat.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  renderDisplay();
});

const startMs = performance.now();
let targetSteps = WARMUP_STEPS;

renderDisplay();

function frame(nowMs) {
  const elapsed = (nowMs - startMs) * 0.001;
  const desired = WARMUP_STEPS + Math.floor(elapsed * STEPS_PER_SECOND);
  const delta = Math.max(0, Math.min(54, desired - targetSteps));
  if (delta > 0) {
    stepSimulation(delta);
    targetSteps += delta;
  }
  renderDisplay();
}

renderer.setAnimationLoop(frame);
