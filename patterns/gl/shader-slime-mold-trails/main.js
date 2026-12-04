/**
 * Physarum slime-mold trail diffusion and chemo-taxis feedback shader.
 * Agents steer by sampling a low-res chemo-taxis field and deposit into a GPU ping-pong FBO
 * that diffuses and decays the golden pheromone network.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_W = 256; // horizontal trail framebuffer resolution
const TRAIL_H = 144; // vertical trail framebuffer resolution
const AGENT_COUNT = 4096; // number of slime-mold agents
const DECAY = 0.91; // per-step trail evaporation factor
const SPEED = 0.24; // agent travel speed in normalized viewport units per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.autoClear = false;
stage.appendChild(renderer.domElement);

const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

function makeTarget() {
  return new THREE.WebGLRenderTarget(TRAIL_W, TRAIL_H, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

let rtA = makeTarget();
let rtB = makeTarget();

// Lightweight CPU chemo-taxis field for fast, extension-free sensor sampling.
const fieldW = 128;
const fieldH = 72;
const field = new Float32Array(fieldW * fieldH);

// Deterministic ring initialization of Physarum agents.
const posX = new Float32Array(AGENT_COUNT);
const posY = new Float32Array(AGENT_COUNT);
const heading = new Float32Array(AGENT_COUNT);
const positions = new Float32Array(AGENT_COUNT * 3);

let rng = 9001;
const nextRand = () => {
  rng = (rng * 16807) % 2147483647;
  return rng / 2147483647;
};

for (let i = 0; i < AGENT_COUNT; i++) {
  posX[i] = nextRand();
  posY[i] = nextRand();
  heading[i] = nextRand() * Math.PI * 2;
}

const agentGeo = new THREE.BufferGeometry();
agentGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

const agentMat = new THREE.ShaderMaterial({
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0);
      gl_PointSize = 1.5;
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    void main() {
      gl_FragColor = vec4(0.08, 0.06, 0.015, 1.0);
    }
  `,
});

const agentScene = new THREE.Scene();
agentScene.add(new THREE.Points(agentGeo, agentMat));

const vertShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const diffuseMat = new THREE.ShaderMaterial({
  uniforms: {
    uTrail: { value: rtA.texture },
    uTexel: { value: new THREE.Vector2(1 / TRAIL_W, 1 / TRAIL_H) },
    uDecay: { value: DECAY },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTrail;
    uniform vec2 uTexel;
    uniform float uDecay;

    void main() {
      vec3 sum = vec3(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          sum += texture2D(uTrail, vUv + vec2(float(i), float(j)) * uTexel).rgb;
        }
      }
      vec3 blurred = (sum / 9.0) * uDecay;
      gl_FragColor = vec4(blurred, 1.0);
    }
  `,
});

const displayMat = new THREE.ShaderMaterial({
  uniforms: {
    uTrail: { value: rtA.texture },
  },
  vertexShader: vertShader,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTrail;

    void main() {
      float t = clamp(texture2D(uTrail, vUv).r * 1.45, 0.0, 1.0);
      vec3 bg = vec3(0.031, 0.027, 0.016);
      vec3 amber = vec3(0.58, 0.36, 0.06);
      vec3 gold = vec3(0.97, 0.82, 0.28);
      vec3 bright = vec3(1.0, 0.97, 0.84);

      vec3 col = bg;
      col = mix(col, amber, smoothstep(0.02, 0.35, t));
      col = mix(col, gold, smoothstep(0.30, 0.72, t));
      col = mix(col, bright, smoothstep(0.72, 1.0, t));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const diffuseScene = new THREE.Scene();
diffuseScene.add(new THREE.Mesh(quadGeo, diffuseMat));

const displayScene = new THREE.Scene();
displayScene.add(new THREE.Mesh(quadGeo, displayMat));

function sampleField(x, y) {
  const ix = ((Math.floor(x * fieldW) % fieldW) + fieldW) % fieldW;
  const iy = ((Math.floor(y * fieldH) % fieldH) + fieldH) % fieldH;
  return field[iy * fieldW + ix];
}

function stepSim(dt) {
  const sensorDist = 0.018;
  const sensorAngle = 0.42;
  const turnSpeed = 3.8 * dt;
  const moveStep = SPEED * dt;

  for (let i = 0; i < AGENT_COUNT; i++) {
    const x = posX[i];
    const y = posY[i];
    let a = heading[i];

    const fL = sampleField(x + Math.cos(a - sensorAngle) * sensorDist, y + Math.sin(a - sensorAngle) * sensorDist);
    const fC = sampleField(x + Math.cos(a) * sensorDist, y + Math.sin(a) * sensorDist);
    const fR = sampleField(x + Math.cos(a + sensorAngle) * sensorDist, y + Math.sin(a + sensorAngle) * sensorDist);

    if (fC > fL && fC > fR) {
      // keep heading
    } else if (fC < fL && fC < fR) {
      a += (nextRand() - 0.5) * 2.0 * turnSpeed;
    } else if (fL > fR) {
      a -= turnSpeed;
    } else if (fR > fL) {
      a += turnSpeed;
    }

    let nx = (x + Math.cos(a) * moveStep + 1.0) % 1.0;
    let ny = (y + Math.sin(a) * moveStep + 1.0) % 1.0;
    posX[i] = nx;
    posY[i] = ny;
    heading[i] = a;

    positions[i * 3] = nx;
    positions[i * 3 + 1] = ny;
    positions[i * 3 + 2] = 0;

    const ix = Math.floor(nx * fieldW) % fieldW;
    const iy = Math.floor(ny * fieldH) % fieldH;
    field[iy * fieldW + ix] = Math.min(1, field[iy * fieldW + ix] + 0.35);
  }

  for (let i = 0; i < field.length; i++) {
    field[i] *= 0.94;
  }

  agentGeo.attributes.position.needsUpdate = true;

  // Diffuse & decay previous trail into rtB, then deposit current agents onto rtB.
  diffuseMat.uniforms.uTrail.value = rtA.texture;
  renderer.setRenderTarget(rtB);
  renderer.clear();
  renderer.render(diffuseScene, orthoCam);
  renderer.render(agentScene, orthoCam);
  renderer.setRenderTarget(null);

  const tmp = rtA;
  rtA = rtB;
  rtB = tmp;
}

// Clear targets and warm up 35 steps so branching veins are already visible on frame 0.
renderer.setRenderTarget(rtA);
renderer.clear();
renderer.setRenderTarget(rtB);
renderer.clear();
renderer.setRenderTarget(null);

for (let i = 0; i < 35; i++) stepSim(1 / 30);
displayMat.uniforms.uTrail.value = rtA.texture;
renderer.clear();
renderer.render(displayScene, orthoCam);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.08, (now - lastTime) * 0.001);
  lastTime = now;

  stepSim(dt);
  displayMat.uniforms.uTrail.value = rtA.texture;
  renderer.clear();
  renderer.render(displayScene, orthoCam);
}
requestAnimationFrame(animate);
