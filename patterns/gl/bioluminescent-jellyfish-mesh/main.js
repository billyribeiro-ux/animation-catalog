/**
 * Bioluminescent Jellyfish Mesh.
 *
 * A procedural hemisphere bell is displaced in GLSL by a travelling propulsion contraction wave,
 * rendered twice: once as a translucent Fresnel bioluminescent membrane and once as a crisp
 * synchronized wireframe lattice. Flowing oral ribbons, trailing tentacles and abyssal plankton
 * complete the deep-sea scene.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_FREQ = 0.58; // bell contraction cycles per second
const BELL_RADIUS = 2.05; // resting umbrella bell radius
const TENTACLE_COUNT = 18; // trailing bioluminescent filament tentacles
const WIREFRAME_OPACITY = 0.58; // opacity of the synchronized wireframe rib lattice
const BIO_GLOW_INTENSITY = 1.35; // bioluminescent membrane gain
const PLANKTON_COUNT = 1400; // ambient deep-sea drifting plankton particles
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const depthEl = document.querySelector('[data-depth]');
const pulseEl = document.querySelector('[data-pulse]');
const cycleEl = document.querySelector('[data-cycle]');
pulseEl.textContent = `${PULSE_FREQ.toFixed(2)} HZ`;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#020816', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, -0.35, 9.6);

// Deep abyssal gradient backdrop so the water column has luminous depth.
const waterBackdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 24),
  new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.56, 0.55);
        float glow = exp(-dot(p, p) * 4.2);
        vec3 deep = vec3(0.008, 0.025, 0.075);
        vec3 mid = vec3(0.015, 0.095, 0.21);
        vec3 caustic = vec3(0.04, 0.24, 0.36) * (0.5 + 0.5 * sin(vUv.x * 7.0 + uTime * 0.7) * cos(vUv.y * 5.0 - uTime * 0.5));
        vec3 col = mix(deep, mid, smoothstep(0.0, 1.0, vUv.y) * 0.75 + glow * 0.55);
        col += caustic * glow * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
waterBackdrop.position.set(0, 0, -10);
scene.add(waterBackdrop);

const jellyGroup = new THREE.Group();
scene.add(jellyGroup);

// --- Shared GLSL Bell Contraction Kinematics --------------------------------------------------
const bellDisplacementGLSL = /* glsl */ `
  uniform float uTime;
  uniform float uPulseFreq;
  varying float vRimFactor;
  varying float vWaveEnergy;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  vec3 deformBell(vec3 pos, out float rimFactor, out float waveEnergy) {
    // theta goes from 0 at apex (top) to 1 at bell margin (bottom rim).
    float hNorm = clamp((1.0 - pos.y / ${BELL_RADIUS.toFixed(2)}), 0.0, 1.0);
    rimFactor = smoothstep(0.18, 1.0, hNorm);

    float angle = atan(pos.z, pos.x);
    float flutes = sin(angle * 16.0) * 0.055 * rimFactor;

    // Travelling peristaltic propulsion wave moving from apex toward the rim.
    float phase = uTime * uPulseFreq * 6.283185 - hNorm * 2.45;
    float pulse = sin(phase);
    float harmonic = sin(phase * 2.0 - 0.6) * 0.22;
    waveEnergy = 0.5 + 0.5 * pulse;

    float radialScale = 1.0 + (pulse * 0.23 + harmonic * 0.08) * rimFactor + flutes;
    // Slight inward curl at the very bottom skirt edge.
    float skirtCurl = smoothstep(0.75, 1.0, hNorm) * (0.14 - pulse * 0.1);
    radialScale -= skirtCurl;

    vec3 outPos = pos;
    outPos.x *= radialScale;
    outPos.z *= radialScale;
    // Vertical stretch when the bell squeezes inward, compression when it flares.
    outPos.y *= 0.86 - pulse * 0.14;
    outPos.y -= smoothstep(0.72, 1.0, hNorm) * 0.18 * (0.5 - 0.5 * pulse);
    return outPos;
  }
`;

const bellVertex = /* glsl */ `
  ${bellDisplacementGLSL}
  void main() {
    vUv = uv;
    float rimF;
    float energy;
    vec3 displaced = deformBell(position, rimF, energy);
    vRimFactor = rimF;
    vWaveEnergy = energy;

    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = wp.xyz;
    // Approximate normal shift from radial expansion for responsive Fresnel glow.
    vec3 approxNorm = normalize(normal + vec3(displaced.x, 0.0, displaced.z) * 0.12 * rimF);
    vWorldNormal = normalize(mat3(modelMatrix) * approxNorm);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Build custom bell dome geometry (slightly deeper than a hemisphere).
const bellGeom = new THREE.SphereGeometry(BELL_RADIUS, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.62);

// 1. Translucent bioluminescent membrane shader.
const membraneMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPulseFreq: { value: PULSE_FREQ },
    uGlow: { value: BIO_GLOW_INTENSITY },
  },
  vertexShader: bellVertex,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uGlow;
    varying float vRimFactor;
    varying float vWaveEnergy;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;

    void main() {
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 N = normalize(vWorldNormal);
      float fresnel = pow(1.0 - abs(dot(N, V)), 2.1);

      float ribs = pow(0.5 + 0.5 * cos(vUv.x * 16.0 * 6.283185), 5.0);
      float biopulse = 0.55 + 0.45 * sin(vRimFactor * 9.0 - uTime * 3.8);

      vec3 deepBlue = vec3(0.04, 0.24, 0.62);
      vec3 aqua = vec3(0.16, 0.94, 1.0);
      vec3 violet = vec3(0.58, 0.32, 1.0);

      vec3 col = mix(deepBlue, aqua, fresnel * 0.8 + vRimFactor * 0.35);
      col = mix(col, violet, pow(vRimFactor, 2.2) * (0.45 + 0.35 * vWaveEnergy));
      col += aqua * ribs * 0.38 * biopulse;
      col += vec3(0.65, 0.98, 1.0) * pow(fresnel, 3.0) * 0.7;

      float alpha = (0.16 + fresnel * 0.62 + ribs * 0.16 + vRimFactor * 0.18) * 0.72;
      gl_FragColor = vec4(col * uGlow * (0.72 + 0.35 * vWaveEnergy), clamp(alpha, 0.0, 0.95));
    }
  `,
});
const bellMesh = new THREE.Mesh(bellGeom, membraneMat);
bellMesh.position.y = 0.55;
jellyGroup.add(bellMesh);

// 2. Synchronized wireframe lattice hugging the undulating bell.
const wireGeom = new THREE.SphereGeometry(BELL_RADIUS * 1.006, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
const wireMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  wireframe: true,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPulseFreq: { value: PULSE_FREQ },
    uOpacity: { value: WIREFRAME_OPACITY },
  },
  vertexShader: bellVertex,
  fragmentShader: /* glsl */ `
    uniform float uOpacity;
    varying float vRimFactor;
    varying float vWaveEnergy;
    void main() {
      vec3 cyan = vec3(0.32, 0.96, 1.0);
      vec3 magenta = vec3(0.76, 0.44, 1.0);
      vec3 col = mix(cyan, magenta, vRimFactor * 0.65);
      float a = uOpacity * (0.42 + 0.58 * vWaveEnergy) * (0.45 + 0.55 * vRimFactor);
      gl_FragColor = vec4(col * 1.15, a);
    }
  `,
});
const bellWire = new THREE.Mesh(wireGeom, wireMat);
bellWire.position.y = 0.55;
jellyGroup.add(bellWire);

// 3. Glowing inner bell core / gonad cluster.
const coreMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPulseFreq: { value: PULSE_FREQ } },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPulseFreq;
    varying vec3 vNormal;
    varying vec3 vViewPos;
    void main() {
      float beat = 1.0 + 0.14 * sin(uTime * uPulseFreq * 6.283185);
      vec3 p = position * vec3(beat, 1.0 / beat, beat);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vViewPos = -mv.xyz;
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vViewPos;
    void main() {
      float f = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPos))), 1.5);
      vec3 col = mix(vec3(0.72, 0.42, 1.0), vec3(0.45, 0.96, 1.0), f);
      gl_FragColor = vec4(col * 1.1, 0.35 + f * 0.45);
    }
  `,
});
const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.78, 22, 16), coreMat);
coreMesh.scale.set(1.0, 0.72, 1.0);
coreMesh.position.y = 1.15;
jellyGroup.add(coreMesh);

// 4. Trailing bioluminescent filament tentacles.
const tentacleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPulseFreq: { value: PULSE_FREQ },
  },
  vertexShader: /* glsl */ `
    attribute float aStrand;
    attribute float aFrac;
    uniform float uTime;
    uniform float uPulseFreq;
    varying float vFrac;
    varying float vSpark;

    void main() {
      vFrac = aFrac;
      vec3 p = position;
      float phase = uTime * uPulseFreq * 6.283185;
      // Top of tentacle tracks the pulsing bell rim.
      float bellSwing = sin(phase - 2.3) * 0.22 * (1.0 - aFrac * 0.65);
      p.x *= 1.0 + bellSwing;
      p.z *= 1.0 + bellSwing;

      // Flowing ocean current wave running downward along each filament.
      float swayAmp = 0.08 + aFrac * aFrac * 0.68;
      p.x += sin(uTime * 2.1 - aFrac * 4.8 + aStrand * 6.283) * swayAmp;
      p.z += cos(uTime * 1.75 - aFrac * 4.1 + aStrand * 9.42) * swayAmp;

      vSpark = pow(0.5 + 0.5 * sin(aFrac * 14.0 - uTime * 4.5 + aStrand * 12.0), 4.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vFrac;
    varying float vSpark;
    void main() {
      vec3 aqua = vec3(0.24, 0.94, 1.0);
      vec3 violet = vec3(0.74, 0.36, 1.0);
      vec3 col = mix(aqua, violet, vFrac) + vec3(0.7, 0.98, 1.0) * vSpark * 0.75;
      float alpha = (1.0 - smoothstep(0.65, 1.0, vFrac)) * (0.45 + 0.45 * vSpark);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});

const SEGMENTS = 36;
const tentaclePositions = [];
const tentacleStrands = [];
const tentacleFracs = [];

for (let t = 0; t < TENTACLE_COUNT; t++) {
  const strandFrac = t / TENTACLE_COUNT;
  const angle = strandFrac * Math.PI * 2;
  const ringR = (t % 3 === 0 ? 0.52 : 1.48) + Math.sin(t * 2.7) * 0.14;
  const length = t % 3 === 0 ? 3.9 : 4.7 + (t % 4) * 0.42;

  for (let s = 0; s < SEGMENTS; s++) {
    const f0 = s / SEGMENTS;
    const f1 = (s + 1) / SEGMENTS;
    const y0 = 0.25 - f0 * length;
    const y1 = 0.25 - f1 * length;
    const r0 = ringR * (1.0 - f0 * 0.32);
    const r1 = ringR * (1.0 - f1 * 0.32);

    tentaclePositions.push(
      Math.cos(angle) * r0, y0, Math.sin(angle) * r0,
      Math.cos(angle) * r1, y1, Math.sin(angle) * r1
    );
    tentacleStrands.push(strandFrac, strandFrac);
    tentacleFracs.push(f0, f1);
  }
}

const tentacleGeom = new THREE.BufferGeometry();
tentacleGeom.setAttribute('position', new THREE.Float32BufferAttribute(tentaclePositions, 3));
tentacleGeom.setAttribute('aStrand', new THREE.Float32BufferAttribute(tentacleStrands, 1));
tentacleGeom.setAttribute('aFrac', new THREE.Float32BufferAttribute(tentacleFracs, 1));
jellyGroup.add(new THREE.LineSegments(tentacleGeom, tentacleMat));

// 5. Drifting abyssal plankton field.
const planktonGeom = new THREE.BufferGeometry();
const planktonPos = new Float32Array(PLANKTON_COUNT * 3);
const planktonSeed = new Float32Array(PLANKTON_COUNT * 2);
let rng = 314159;
const nextR = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};
for (let i = 0; i < PLANKTON_COUNT; i++) {
  planktonPos[i * 3] = (nextR() - 0.5) * 18.0;
  planktonPos[i * 3 + 1] = (nextR() - 0.5) * 12.0;
  planktonPos[i * 3 + 2] = (nextR() - 0.5) * 10.0 - 1.5;
  planktonSeed[i * 2] = nextR();
  planktonSeed[i * 2 + 1] = nextR();
}
planktonGeom.setAttribute('position', new THREE.BufferAttribute(planktonPos, 3));
planktonGeom.setAttribute('aSeed', new THREE.BufferAttribute(planktonSeed, 2));

const planktonMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
  },
  vertexShader: /* glsl */ `
    attribute vec2 aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vGlow;
    varying float vHue;
    void main() {
      vec3 p = position;
      p.y = mod(p.y - uTime * (0.35 + aSeed.x * 0.45) + 6.0, 12.0) - 6.0;
      p.x += sin(uTime * 0.65 + aSeed.y * 16.0) * 0.28;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vGlow = 0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * 2.6 + aSeed.x * 24.0));
      vHue = aSeed.y;
      gl_PointSize = (6.0 + aSeed.x * 10.0) * uPixelRatio / max(-mv.z, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vGlow;
    varying float vHue;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = pow(1.0 - d * 2.0, 2.2);
      vec3 col = mix(vec3(0.25, 0.92, 1.0), vec3(0.64, 0.44, 1.0), vHue);
      gl_FragColor = vec4(col * soft, soft * vGlow * 0.7);
    }
  `,
});
scene.add(new THREE.Points(planktonGeom, planktonMat));

// --- Pointer Sway & Layout --------------------------------------------------------------------
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

let baseOffsetX = 1.25;
function onResize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  baseOffsetX = aspect > 1.2 ? 1.25 : 0;
}
onResize();

const startSec = performance.now() / 1000;

function renderFrame(t) {
  pointer.sx += (pointer.x - pointer.sx) * 0.05;
  pointer.sy += (pointer.y - pointer.sy) * 0.05;

  const cycleAngle = t * PULSE_FREQ * Math.PI * 2;
  // Propulsion surge: rises gently right after each bell contraction.
  const propulsionY = Math.sin(cycleAngle - 1.1) * 0.48;
  jellyGroup.position.set(
    baseOffsetX + Math.sin(t * 0.55) * 0.25,
    0.45 + propulsionY,
    Math.cos(t * 0.42) * 0.3
  );
  jellyGroup.rotation.z = -0.24 + Math.sin(t * 0.72) * 0.14 + pointer.sx * 0.12;
  jellyGroup.rotation.x = 0.22 + Math.cos(t * 0.6) * 0.1 + pointer.sy * 0.12;
  jellyGroup.rotation.y = t * 0.28;

  membraneMat.uniforms.uTime.value = t;
  wireMat.uniforms.uTime.value = t;
  coreMat.uniforms.uTime.value = t;
  tentacleMat.uniforms.uTime.value = t;
  planktonMat.uniforms.uTime.value = t;
  waterBackdrop.material.uniforms.uTime.value = t;

  const depthVal = (4200 - propulsionY * 6.5).toFixed(1);
  depthEl.textContent = `${depthVal} M`;
  const pct = String(Math.round(((t * PULSE_FREQ) % 1) * 100)).padStart(2, '0');
  cycleEl.textContent = `${pct}%`;

  renderer.render(scene, camera);
}

renderFrame(0.35);

function loop() {
  renderFrame(performance.now() / 1000 - startSec + 0.35);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', onResize);
