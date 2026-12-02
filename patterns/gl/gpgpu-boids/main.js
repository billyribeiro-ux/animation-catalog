/**
 * Boids simulated entirely on the GPU. Each of 4,096 boids is one texel in a pair of
 * half-float state textures (position, velocity). The velocity pass scans every other
 * boid, accumulates the classic separation / alignment / cohesion steering, adds an
 * elliptical containment and a slowly orbiting attractor, and writes the new velocity;
 * a second pass integrates positions. The swarm renders as additive point sprites into a
 * decaying trail buffer, so motion smears into the firefly streaks you see.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TEX = 64;                 // state texture is TEX×TEX; boid count is TEX²
const STRIDE = 2;               // neighbour scan checks every STRIDE-th boid
const NEIGHBOR_RADIUS = 0.2;    // flocking radius, in domain units (screen height = 2)
const SEP_RADIUS = 0.045;       // separation radius
const W_COH = 1.1;              // cohesion weight
const W_ALI = 1.7;              // alignment weight
const W_SEP = 0.012;            // separation weight
const W_ATT = 0.22;             // attractor pull
const MIN_SPEED = 0.16;
const MAX_SPEED = 0.62;
const STEP_RATE = 50;           // simulation steps per real second
const MAX_STEPS = 5;            // steps run per frame at most
const WARM_STEPS = 4;
const TRAIL_DECAY = 0.94;       // per-frame trail persistence
const POINT_SIZE = 4.0;         // base sprite size, px at 720p
// ---------------------------------------------------------------------------------------------

const COUNT = TEX * TEX;
const F = (x) => x.toFixed(6);

const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 1);

const camera = new THREE.Camera();
const quadScene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quad.frustumCulled = false;
quadScene.add(quad);

function pass(material, target) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(quadScene, camera);
}

const makeRT = (w, h) =>
  new THREE.WebGLRenderTarget(w, h, {
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: false,
  });

function stateRT() {
  const rt = { read: makeRT(TEX, TEX), write: makeRT(TEX, TEX) };
  rt.swap = () => {
    const t = rt.read;
    rt.read = rt.write;
    rt.write = t;
  };
  return rt;
}

const positions = stateRT();
const velocities = stateRT();

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const copyMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uImage;
    void main() {
      gl_FragColor = texture2D(uImage, vUv);
    }
  `,
  uniforms: { uImage: { value: null } },
});

const velocityMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPositions;
    uniform sampler2D uVelocities;
    uniform vec2 uAttractor;
    uniform vec2 uDomain;
    uniform float uDt;
    void main() {
      vec2 myPos = texture2D(uPositions, vUv).xy;
      vec2 myVel = texture2D(uVelocities, vUv).xy;
      vec2 cohesion = vec2(0.0);
      vec2 alignment = vec2(0.0);
      vec2 separation = vec2(0.0);
      float seen = 0.0;
      for (int i = 0; i < ${COUNT}; i += ${STRIDE}) {
        float fi = float(i);
        vec2 su = (vec2(mod(fi, ${F(TEX)}), floor(fi / ${F(TEX)})) + 0.5) / ${F(TEX)};
        vec2 p = texture2D(uPositions, su).xy;
        vec2 d = p - myPos;
        float d2 = dot(d, d);
        if (d2 > 0.000001 && d2 < ${F(NEIGHBOR_RADIUS * NEIGHBOR_RADIUS)}) {
          cohesion += p;
          alignment += texture2D(uVelocities, su).xy;
          seen += 1.0;
          if (d2 < ${F(SEP_RADIUS * SEP_RADIUS)}) separation -= d / d2;
        }
      }
      vec2 force = vec2(0.0);
      if (seen > 0.5) {
        force += (cohesion / seen - myPos) * ${F(W_COH)};
        force += (alignment / seen - myVel) * ${F(W_ALI)};
        force += separation * ${F(W_SEP)};
      }
      vec2 q = myPos / uDomain;
      float r = length(q);
      if (r > 0.88) force -= (q / max(r, 0.001)) * (r - 0.88) * 9.0;
      force += normalize(uAttractor - myPos + vec2(0.0001, 0.0002)) * ${F(W_ATT)};
      float fl = length(force);
      if (fl > 3.0) force *= 3.0 / fl;
      vec2 vel = myVel + force * uDt;
      float sp = length(vel);
      vel = sp > 0.0001 ? (vel / sp) * clamp(sp, ${F(MIN_SPEED)}, ${F(MAX_SPEED)}) : vec2(0.0, ${F(MIN_SPEED)});
      gl_FragColor = vec4(vel, 0.0, 1.0);
    }
  `,
  uniforms: {
    uPositions: { value: null },
    uVelocities: { value: null },
    uAttractor: { value: new THREE.Vector2(0.5, 0.3) },
    uDomain: { value: new THREE.Vector2(window.innerWidth / window.innerHeight, 1.0) },
    uDt: { value: 0 },
  },
});

const positionMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uPositions;
    uniform sampler2D uVelocities;
    uniform float uDt;
    void main() {
      vec2 pos = texture2D(uPositions, vUv).xy + texture2D(uVelocities, vUv).xy * uDt;
      gl_FragColor = vec4(pos, 0.0, 1.0);
    }
  `,
  uniforms: {
    uPositions: { value: null },
    uVelocities: { value: null },
    uDt: { value: 0 },
  },
});

// Initial state: four clusters, each already flying a common tangent, so the first frame
// reads as a flock instead of dust.
const posData = new Float32Array(COUNT * 4);
const velData = new Float32Array(COUNT * 4);
const clusters = 4;
const aspect0 = window.innerWidth / window.innerHeight;
for (let i = 0; i < COUNT; i++) {
  const c = i % clusters;
  const a = (c / clusters) * Math.PI * 2 + 0.5;
  const cx = Math.cos(a) * aspect0 * 0.52;
  const cy = Math.sin(a) * 0.55;
  posData[i * 4] = cx + (Math.random() + Math.random() - 1) * 0.2;
  posData[i * 4 + 1] = cy + (Math.random() + Math.random() - 1) * 0.16;
  const tx = -posData[i * 4 + 1];
  const ty = posData[i * 4];
  const tl = Math.hypot(tx, ty) || 1;
  velData[i * 4] = (tx / tl) * 0.34 + (Math.random() - 0.5) * 0.06;
  velData[i * 4 + 1] = (ty / tl) * 0.34 + (Math.random() - 0.5) * 0.06;
}
const posInit = new THREE.DataTexture(posData, TEX, TEX, THREE.RGBAFormat, THREE.FloatType);
const velInit = new THREE.DataTexture(velData, TEX, TEX, THREE.RGBAFormat, THREE.FloatType);
posInit.needsUpdate = true;
velInit.needsUpdate = true;

copyMat.uniforms.uImage.value = posInit;
pass(copyMat, positions.read);
pass(copyMat, positions.write);
copyMat.uniforms.uImage.value = velInit;
pass(copyMat, velocities.read);
pass(copyMat, velocities.write);

function simStep(dt) {
  velocityMat.uniforms.uPositions.value = positions.read.texture;
  velocityMat.uniforms.uVelocities.value = velocities.read.texture;
  velocityMat.uniforms.uDt.value = dt;
  pass(velocityMat, velocities.write);
  velocities.swap();
  positionMat.uniforms.uPositions.value = positions.read.texture;
  positionMat.uniforms.uVelocities.value = velocities.read.texture;
  positionMat.uniforms.uDt.value = dt;
  pass(positionMat, positions.write);
  positions.swap();
}

// Render: the swarm as point sprites, layered onto a decaying trail buffer.
const pointMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    attribute float aRef;
    uniform sampler2D uPositions;
    uniform sampler2D uVelocities;
    uniform vec2 uDomain;
    uniform float uSize;
    varying vec3 vColor;
    void main() {
      float fi = aRef;
      vec2 su = (vec2(mod(fi, ${F(TEX)}), floor(fi / ${F(TEX)})) + 0.5) / ${F(TEX)};
      vec2 pos = texture2D(uPositions, su).xy;
      vec2 vel = texture2D(uVelocities, su).xy;
      gl_Position = vec4(pos.x / uDomain.x, pos.y / uDomain.y, 0.0, 1.0);
      float sp = length(vel);
      gl_PointSize = uSize * (0.65 + 0.7 * fract(fi * 0.6180339)) * (0.75 + sp * 1.6);
      vColor = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.93, 0.66), clamp(sp * 1.8 - 0.25, 0.0, 1.0));
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float alpha = smoothstep(0.5, 0.12, d);
      gl_FragColor = vec4(vColor * alpha * 0.75, alpha);
    }
  `,
  uniforms: {
    uPositions: { value: null },
    uVelocities: { value: null },
    uDomain: { value: velocityMat.uniforms.uDomain.value },
    uSize: { value: POINT_SIZE },
  },
  blending: THREE.AdditiveBlending,
  transparent: true,
  depthTest: false,
  depthWrite: false,
});

const refs = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) refs[i] = i;
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('aRef', new THREE.BufferAttribute(refs, 1));
// three.js sizes the draw call from the position attribute; this shader ignores it, but
// without it the draw count is zero and the points silently never render.
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
const points = new THREE.Points(geometry, pointMat);
points.frustumCulled = false;
points.renderOrder = 1;

const fadeMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTrail;
    uniform float uDecay;
    void main() {
      vec4 c = texture2D(uTrail, vUv);
      c.rgb *= uDecay;
      c.rgb = max(c.rgb - 0.0012, vec3(0.0));
      gl_FragColor = vec4(c.rgb, 1.0);
    }
  `,
  uniforms: { uTrail: { value: null }, uDecay: { value: TRAIL_DECAY } },
  depthTest: false,
  depthWrite: false,
});

const trailQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat);
trailQuad.frustumCulled = false;
trailQuad.renderOrder = 0;
const trailScene = new THREE.Scene();
trailScene.add(trailQuad);
trailScene.add(points);

const displayMat = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uTrail;
    void main() {
      vec3 trail = texture2D(uTrail, vUv).rgb;
      vec3 col = vec3(0.035, 0.047, 0.038);
      col += 1.0 - exp(-trail * 1.6);
      vec2 q = vUv - 0.5;
      col *= 1.0 - dot(q, q) * 0.55;
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      col += (grain - 0.5) * 0.01;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  uniforms: { uTrail: { value: null } },
});

let trailRead = makeRT(window.innerWidth, window.innerHeight);
let trailWrite = makeRT(window.innerWidth, window.innerHeight);

function sizeTrail() {
  trailRead.dispose();
  trailWrite.dispose();
  trailRead = makeRT(window.innerWidth, window.innerHeight);
  trailWrite = makeRT(window.innerWidth, window.innerHeight);
}

for (let i = 0; i < WARM_STEPS; i++) simStep(1 / STEP_RATE);

let last = 0;
let owed = 0;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min((ms - last) / 1000, 0.1);
  last = ms;
  velocityMat.uniforms.uAttractor.value.set(
    Math.cos(t * 0.19) * velocityMat.uniforms.uDomain.value.x * 0.62,
    Math.sin(t * 0.25) * 0.58
  );
  owed = Math.min(owed + dt * STEP_RATE, MAX_STEPS);
  const steps = Math.floor(owed);
  owed -= steps;
  for (let i = 0; i < steps; i++) simStep(1 / STEP_RATE);

  fadeMat.uniforms.uTrail.value = trailRead.texture;
  pointMat.uniforms.uPositions.value = positions.read.texture;
  pointMat.uniforms.uVelocities.value = velocities.read.texture;
  renderer.setRenderTarget(trailWrite);
  renderer.render(trailScene, camera);

  displayMat.uniforms.uTrail.value = trailWrite.texture;
  pass(displayMat, null);

  const tswap = trailRead;
  trailRead = trailWrite;
  trailWrite = tswap;
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const aspect = window.innerWidth / window.innerHeight;
  velocityMat.uniforms.uDomain.value.set(aspect, 1.0);
  pointMat.uniforms.uDomain.value.set(aspect, 1.0);
  pointMat.uniforms.uSize.value = POINT_SIZE * (window.innerHeight / 720);
  sizeTrail();
});
