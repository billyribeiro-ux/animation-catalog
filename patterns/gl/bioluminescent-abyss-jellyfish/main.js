/**
 * Bioluminescent Abyss Jellyfish.
 *
 * A procedural deep-sea medusa rendered in Three.js with custom GLSL shaders:
 * - Translucent exumbrella & inner subumbrella deformed by a periodic contraction cycle
 * - Travelling cyan-to-violet bioluminescent pulse wave racing down the bell margin
 * - Sinusoidal trailing tentacles and ruffled oral arms with phase-lagged wake motion
 * - Drifting bathypelagic marine snow lit by the medusa's glow
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.8; // full swim cycle: rest expansion -> pulse contraction -> glide
const PULSE_STRENGTH = 1.0; // peak bioluminescent wave intensity during contraction
const TENTACLE_COUNT = 22; // trailing marginal filaments
const PLANKTON_COUNT = 700; // ambient drifting abyssal particles
const MEDUSA_OFFSET_X = 1.65; // world X offset to balance left editorial typography
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const apertureEl = document.querySelector('[data-aperture]');
const lumaEl = document.querySelector('[data-luma]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020612');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, -0.25, 11.2);
camera.lookAt(0, -0.35, 0);

// --- Deep-water atmospheric glow backdrop -----------------------------------------------------
const bgUniforms = {
  uPulse: { value: 0.2 },
  uShiftY: { value: 0.0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
};
const bgMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(42, 26),
  new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: bgUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      uniform float uShiftY;
      uniform float uAspect;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv - vec2(0.60, 0.54 + uShiftY * 0.06);
        p.x *= uAspect * 0.58;
        float d = length(p);

        vec3 abyss = vec3(0.008, 0.022, 0.065);
        vec3 deepNavy = vec3(0.024, 0.075, 0.175);
        vec3 violetHalo = vec3(0.18, 0.06, 0.34);
        vec3 cyanCore = vec3(0.04, 0.32, 0.46);

        float radial = exp(-d * 2.5);
        float tight = exp(-d * 4.8);
        vec3 col = mix(abyss, deepNavy, radial * 0.85);
        col += violetHalo * radial * (0.28 + uPulse * 0.42);
        col += cyanCore * tight * (0.24 + uPulse * 0.65);

        // Subtle vertical abyssal light shaft
        float shaft = exp(-pow((vUv.x - 0.62) * 3.8, 2.0)) * smoothstep(0.0, 1.0, vUv.y);
        col += vec3(0.02, 0.09, 0.16) * shaft * (0.35 + uPulse * 0.25);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
bgMesh.position.set(0, 0, -9);
scene.add(bgMesh);

// --- Medusa root group ------------------------------------------------------------------------
const medusa = new THREE.Group();
scene.add(medusa);

const sharedUniforms = {
  uTime: { value: 0 },
  uContract: { value: 0 },
  uWavePos: { value: -0.2 },
  uWaveAmp: { value: 0.2 },
  uGlide: { value: 0 },
};

// --- Outer translucent bell (exumbrella) ------------------------------------------------------
function createBellGeometry(radius, height, radialSegs, heightSegs) {
  const geom = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 = apex, 1 = margin
    // Smooth medusa dome profile: rounded top, wide flared margin, slight inward curl at lip
    const profileR = Math.pow(Math.sin(v * Math.PI * 0.56), 0.78) * (1.0 - 0.08 * Math.pow(v, 5.0));
    const profileY = Math.cos(v * Math.PI * 0.53) * height;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const x = Math.cos(theta) * profileR * radius;
      const z = Math.sin(theta) * profileR * radius;
      const y = profileY;

      positions.push(x, y, z);
      const n = new THREE.Vector3(x, Math.max(0.15, y * 0.85), z).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + radialSegs + 1;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

const bellMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uContract;
    uniform float uWavePos;
    uniform float uWaveAmp;

    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    varying float vWaveBand;

    void main() {
      vUv = uv;
      float v = uv.y;
      float angle = uv.x * 6.2831853;

      // Bell contraction: margin pulls radially inward while apex stretches vertically
      float marginWeight = smoothstep(0.12, 1.0, v);
      float radialScale = 1.0 - uContract * 0.34 * marginWeight;
      float verticalStretch = 1.0 + uContract * 0.26 * (1.0 - v * 0.4);

      // Subtle travelling peristaltic ripple along the dome
      float waveDist = abs(v - uWavePos);
      float waveBand = exp(-waveDist * waveDist * 26.0) * uWaveAmp;
      vWaveBand = waveBand;

      // 16-lobe organic scalloped margin
      float lobe = sin(angle * 16.0) * 0.045 * pow(v, 2.2);
      float microRuffle = sin(angle * 32.0 + uTime * 2.4) * 0.015 * pow(v, 3.0);

      vec3 pos = position;
      pos.xz *= (radialScale + lobe + microRuffle + waveBand * 0.06);
      pos.y *= verticalStretch;
      pos.y -= uContract * 0.18 * pow(v, 2.0);

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      vViewDir = normalize(-mvPosition.xyz);
      vNormalDir = normalize(normalMatrix * normal);

      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uContract;
    uniform float uWavePos;
    uniform float uWaveAmp;

    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    varying float vWaveBand;

    void main() {
      float v = vUv.y;
      float angle = vUv.x * 6.2831853;

      float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
      float fresnel = pow(1.0 - ndotv, 2.15);

      // Radial bioluminescent canals (16 primary + 16 fine)
      float ribs = pow(0.5 + 0.5 * cos(angle * 16.0), 6.0);
      float fineRibs = pow(0.5 + 0.5 * cos(angle * 32.0), 10.0);
      float canalMask = (ribs * 0.65 + fineRibs * 0.25) * smoothstep(0.04, 0.3, v);

      // Margin ring glow
      float marginGlow = smoothstep(0.76, 0.99, v);

      // Bioluminescent palette: deep abyssal blue -> electric cyan -> violet glow
      vec3 baseBlue = vec3(0.06, 0.26, 0.58);
      vec3 electricCyan = vec3(0.14, 0.94, 1.0);
      vec3 violetGlow = vec3(0.64, 0.24, 1.0);
      vec3 hotWhite = vec3(0.86, 0.99, 1.0);

      vec3 col = mix(baseBlue, violetGlow, smoothstep(0.1, 0.85, v) * 0.55);
      col += electricCyan * (fresnel * 0.82 + canalMask * 0.42 + marginGlow * 0.55);
      col += violetGlow * fresnel * 0.42;

      // Travelling bioluminescent pulse wave
      float pulseFlare = vWaveBand * (0.65 + ribs * 0.85 + marginGlow * 0.9);
      col += mix(electricCyan, hotWhite, 0.45) * pulseFlare * 1.45;
      col += violetGlow * vWaveBand * 0.55;

      // Margin bioluminescent comb nodes
      float beads = pow(0.5 + 0.5 * sin(angle * 24.0), 12.0) * smoothstep(0.86, 0.98, v);
      col += hotWhite * beads * (0.35 + uWaveAmp * 1.15);

      float alpha = clamp(0.16 + fresnel * 0.52 + canalMask * 0.16 + marginGlow * 0.22 + pulseFlare * 0.35, 0.0, 0.95);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});

const outerBell = new THREE.Mesh(createBellGeometry(2.15, 2.05, 64, 36), bellMat);
outerBell.position.y = 0.65;
medusa.add(outerBell);

// --- Inner organ dome (subumbrella / gonads) --------------------------------------------------
const innerBellMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    uniform float uContract;
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;

    void main() {
      vUv = uv;
      float angle = uv.x * 6.2831853;
      float fold = 1.0 + 0.14 * sin(angle * 4.0 + uv.y * 2.5);
      vec3 pos = position;
      pos.xz *= fold * (1.0 - uContract * 0.24 * uv.y);
      pos.y *= (1.0 + uContract * 0.18);

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      vViewDir = normalize(-mvPosition.xyz);
      vNormalDir = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uWaveAmp;
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;

    void main() {
      float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
      float fresnel = pow(1.0 - ndotv, 1.5);
      vec3 violet = vec3(0.68, 0.22, 0.98);
      vec3 cyan = vec3(0.18, 0.88, 1.0);
      vec3 col = mix(violet, cyan, vUv.y * 0.55) * (0.55 + fresnel * 0.85 + uWaveAmp * 0.55);
      float fade = smoothstep(1.0, 0.15, vUv.y);
      gl_FragColor = vec4(col, (0.28 + fresnel * 0.32) * fade);
    }
  `,
});

const innerBell = new THREE.Mesh(createBellGeometry(1.12, 1.32, 40, 22), innerBellMat);
innerBell.position.y = 0.82;
medusa.add(innerBell);

// --- 4 Ruffled central oral arms --------------------------------------------------------------
const oralArmMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uContract;
    uniform float uGlide;
    attribute float aArmIndex;

    varying vec2 vUv;
    varying float vArm;

    void main() {
      vUv = uv;
      vArm = aArmIndex;
      float t = uv.y; // 0 = top under bell, 1 = bottom tip
      vec3 pos = position;

      // Ruffled ribbon width and sinusoidal swim trail
      float phase = uTime * 2.1 - t * 4.4 + aArmIndex * 1.57;
      float swayAmp = (0.16 + uGlide * 0.34) * pow(t, 1.25);
      float ruffle = sin(t * 20.0 - uTime * 3.0 + aArmIndex) * 0.14 * (uv.x - 0.5);

      pos.x += sin(phase) * swayAmp + ruffle;
      pos.z += cos(phase * 0.85) * swayAmp * 0.7;
      // Trail slightly diagonally during glide phase
      pos.x -= uGlide * 0.55 * pow(t, 1.5);
      pos.y += uContract * 0.22 * (1.0 - t);

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uWavePos;
    uniform float uWaveAmp;
    varying vec2 vUv;

    void main() {
      float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
      float frill = smoothstep(0.0, 0.38, edge);
      float tipFade = smoothstep(1.0, 0.12, vUv.y);
      float topFade = smoothstep(0.0, 0.12, vUv.y);

      float wave = exp(-pow((vUv.y * 1.4 - uWavePos) * 3.2, 2.0)) * uWaveAmp;
      vec3 violet = vec3(0.72, 0.28, 1.0);
      vec3 cyan = vec3(0.20, 0.94, 1.0);
      vec3 col = mix(violet, cyan, vUv.y * 0.65 + (1.0 - edge) * 0.35);
      col += vec3(0.55, 0.98, 1.0) * wave * 0.85;

      float alpha = frill * tipFade * topFade * (0.42 + (1.0 - edge) * 0.35 + wave * 0.25);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});

for (let i = 0; i < 4; i++) {
  const armGeom = new THREE.PlaneGeometry(0.46, 3.6, 4, 34);
  armGeom.translate(0, -1.8, 0);
  // Flip V so 0 is top, 1 is bottom
  const uvAttr = armGeom.attributes.uv;
  for (let k = 0; k < uvAttr.count; k++) {
    uvAttr.setY(k, 1 - uvAttr.getY(k));
  }
  const armIndexAttr = new Float32Array(armGeom.attributes.position.count).fill(i);
  armGeom.setAttribute('aArmIndex', new THREE.BufferAttribute(armIndexAttr, 1));

  const arm = new THREE.Mesh(armGeom, oralArmMat);
  const angle = (i / 4) * Math.PI * 2 + 0.4;
  arm.position.set(Math.cos(angle) * 0.34, 1.15, Math.sin(angle) * 0.34);
  arm.rotation.y = angle;
  medusa.add(arm);
}

// --- Trailing sinusoidal marginal tentacles ---------------------------------------------------
function createTentaclesMesh() {
  const segsY = 30;
  const positions = [];
  const uvs = [];
  const meta = []; // (ringAngle, lengthFactor, phaseOffset)
  const indices = [];
  let vertexOffset = 0;

  for (let t = 0; t < TENTACLE_COUNT; t++) {
    const ringAngle = (t / TENTACLE_COUNT) * Math.PI * 2;
    const lenFactor = 0.78 + 0.42 * Math.sin(t * 2.71 + 0.5) * 0.5 + 0.21;
    const length = 3.6 * lenFactor;
    const halfW = 0.032;
    const phaseOff = t * 0.73;

    const rBase = 1.92;
    const bx = Math.cos(ringAngle) * rBase;
    const bz = Math.sin(ringAngle) * rBase;
    const tx = -Math.sin(ringAngle);
    const tz = Math.cos(ringAngle);

    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY;
      const taper = 1.0 - v * 0.72;
      const w = halfW * taper;
      const y = 0.65 - v * length;

      positions.push(bx - tx * w, y, bz - tz * w);
      positions.push(bx + tx * w, y, bz + tz * w);
      uvs.push(0, v, 1, v);
      meta.push(ringAngle, lenFactor, phaseOff);
      meta.push(ringAngle, lenFactor, phaseOff);
    }

    for (let iy = 0; iy < segsY; iy++) {
      const a = vertexOffset + iy * 2;
      const b = a + 2;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
    vertexOffset += (segsY + 1) * 2;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
  geom.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uContract;
      uniform float uGlide;
      attribute vec3 aMeta;

      varying vec2 vUv;
      varying float vPhase;

      void main() {
        vUv = uv;
        vPhase = aMeta.z;
        float v = uv.y;
        vec3 pos = position;

        // Attach smoothly to contracting bell margin
        float marginPull = (1.0 - uContract * 0.34) * (1.0 - v * 0.45) + v * 0.45;
        pos.xz *= marginPull;
        pos.y -= uContract * 0.16 * (1.0 - v);

        // Sinusoidal trailing filament wave
        float waveArg = uTime * 2.6 - v * 5.8 + aMeta.z;
        float amp = (0.14 + uGlide * 0.42) * pow(v, 1.35);
        pos.x += sin(waveArg) * amp - uGlide * 0.78 * pow(v, 1.45);
        pos.z += cos(waveArg * 0.82 + 0.6) * amp * 0.85;

        // Slight inward convergence during glide phase
        pos.xz *= (1.0 - uGlide * 0.18 * v);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uGlide;
      varying vec2 vUv;
      varying float vPhase;

      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float core = smoothstep(0.0, 0.7, across);
        float tipFade = smoothstep(1.0, 0.08, vUv.y);

        // Bioluminescent beads travelling down filaments
        float beadWave = pow(0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * 4.5 + vPhase), 10.0);
        vec3 cyan = vec3(0.16, 0.92, 1.0);
        vec3 violet = vec3(0.62, 0.28, 1.0);

        vec3 col = mix(cyan, violet, smoothstep(0.1, 0.9, vUv.y));
        col += vec3(0.75, 0.98, 1.0) * beadWave * (0.45 + uWaveAmp * 0.75 + uGlide * 0.55);

        float alpha = core * tipFade * (0.42 + beadWave * 0.45 + uGlide * 0.18);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return new THREE.Mesh(geom, mat);
}

medusa.add(createTentaclesMesh());

// --- Bathypelagic marine snow / plankton particles --------------------------------------------
function createPlankton() {
  const positions = new Float32Array(PLANKTON_COUNT * 3);
  const scales = new Float32Array(PLANKTON_COUNT);
  const seeds = new Float32Array(PLANKTON_COUNT);

  let s = 42;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  for (let i = 0; i < PLANKTON_COUNT; i++) {
    positions[i * 3 + 0] = (nextRand() - 0.5) * 19;
    positions[i * 3 + 1] = (nextRand() - 0.5) * 12;
    positions[i * 3 + 2] = (nextRand() - 0.5) * 10 - 1.5;
    scales[i] = 0.5 + nextRand() * 1.8;
    seeds[i] = nextRand() * 6.2831;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPulse: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aScale;
      attribute float aSeed;
      varying float vAlpha;
      varying float vHue;

      void main() {
        vec3 pos = position;
        pos.y = mod(pos.y + uTime * 0.18 + 6.0, 12.0) - 6.0;
        pos.x += sin(uTime * 0.45 + aSeed) * 0.25;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = aScale * (26.0 / max(1.0, -mvPos.z));

        vAlpha = 0.22 + 0.38 * (0.5 + 0.5 * sin(uTime * 1.4 + aSeed * 3.0));
        vHue = fract(aSeed * 1.7);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      varying float vAlpha;
      varying float vHue;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = exp(-d * d * 18.0);
        vec3 cyan = vec3(0.24, 0.92, 1.0);
        vec3 violet = vec3(0.68, 0.36, 1.0);
        vec3 col = mix(cyan, violet, step(0.62, vHue)) * (0.85 + uPulse * 0.4);
        gl_FragColor = vec4(col, glow * vAlpha);
      }
    `,
  });

  return new THREE.Points(geom, mat);
}

const plankton = createPlankton();
scene.add(plankton);

// --- Swim cycle kinematics --------------------------------------------------------------------
function updateScene(elapsedSeconds) {
  const phase = reduced ? 0.38 : (elapsedSeconds % CYCLE_SECONDS) / CYCLE_SECONDS;

  // 3 distinct swim stages across [0, 1):
  //   0.00 - 0.28 : Bell expanded at rest (calm, wide umbrella, low center)
  //   0.28 - 0.58 : Mid-contraction pulse wave bright (bell narrows, bright wave sweeps margin)
  //   0.58 - 1.00 : Glide phase (lifted higher, tilted slightly, trailing filaments sweeping)
  const contractEnv =
    Math.exp(-(((phase - 0.42) / 0.14) ** 2)) * 0.96 +
    Math.exp(-(((phase - 0.56) / 0.18) ** 2)) * 0.32;
  const contract = Math.min(1, contractEnv);

  // Travelling wave moves from apex (0.05) to margin (1.02) during contraction
  const waveNorm = THREE.MathUtils.clamp((phase - 0.18) / 0.42, 0, 1);
  const wavePos = -0.05 + waveNorm * 1.12;
  const waveAmp = PULSE_STRENGTH * Math.exp(-(((phase - 0.42) / 0.16) ** 2));

  // Glide envelope peaks around phase 0.72
  const glide = Math.exp(-(((phase - 0.74) / 0.2) ** 2));

  sharedUniforms.uTime.value = reduced ? 1.4 : elapsedSeconds;
  sharedUniforms.uContract.value = contract;
  sharedUniforms.uWavePos.value = wavePos;
  sharedUniforms.uWaveAmp.value = waveAmp;
  sharedUniforms.uGlide.value = glide;

  bgUniforms.uPulse.value = waveAmp;
  plankton.material.uniforms.uPulse.value = waveAmp;

  // Subtle vertical propulsion + organic tilt
  const aspect = window.innerWidth / window.innerHeight;
  const baseX = aspect > 1.15 ? MEDUSA_OFFSET_X : 0;
  const liftY = -0.35 + glide * 0.92 + contract * 0.22;
  medusa.position.set(baseX + glide * 0.38, liftY, 0);
  medusa.rotation.z = -0.06 - glide * 0.18 + contract * 0.08;
  medusa.rotation.y = Math.sin(phase * Math.PI * 2) * 0.18;
  bgUniforms.uShiftY.value = liftY;

  // Update telemetry HUD
  const aperturePct = Math.round((1 - contract * 0.38) * 100);
  const lumens = Math.round(310 + waveAmp * 680 + glide * 110);
  if (phase < 0.27) {
    phaseEl.textContent = 'BELL EXPANDED';
  } else if (phase < 0.6) {
    phaseEl.textContent = 'PULSE WAVE';
  } else {
    phaseEl.textContent = 'GLIDE PHASE';
  }
  apertureEl.textContent = `${aperturePct}%`;
  lumaEl.textContent = `${lumens} LM`;

  renderer.render(scene, camera);
}

// Synchronous first frame so the very first capture is never blank
updateScene(0.25);

let startMs = null;
function animate(nowMs) {
  if (startMs === null) startMs = nowMs;
  const elapsedSec = (nowMs - startMs) / 1000 + 0.25;
  updateScene(elapsedSec);
  if (!reduced) {
    requestAnimationFrame(animate);
  }
}

if (!reduced) {
  requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  bgUniforms.uAspect.value = w / h;
  renderer.setSize(w, h);
  if (reduced) updateScene(1.4);
});
