/**
 * Endless tunnel of additive glowing rings rushing toward the camera along a softly curving
 * path with harmonic pulsing radius and streaming depth motes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 54; // glowing rings evenly distributed along the tunnel depth
const TUNNEL_DEPTH = 64.0; // total repeating Z loop length
const FLY_SPEED = 18.0; // forward travel speed toward the camera (units/sec)
const BASE_RADIUS = 3.2; // nominal radius of each glowing ring
const PULSE_AMP = 0.34; // fractional radius breathing amplitude
const PULSE_SPEED = 4.2; // speed of the harmonic radius wave along the tunnel
const CURVE_SWAY = 2.4; // lateral sinusoidal curvature of the tunnel centerline
const MOTE_COUNT = 320; // additive warp-speed light streaks inside the tunnel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const hzEl = document.querySelector('[data-hz]');
const velEl = document.querySelector('[data-vel]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04030a');

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 110);
camera.position.set(0, 0, 3.6);

const uTime = { value: 0 };

// 1. GPU-instanced additive glow rings with shader-rendered hot core + wide neon bloom halo.
// Radial UVs map v = 0 at inner edge, v = 0.5 at exact ring filament, v = 1 at outer halo edge.
const buildHaloRingGeo = (innerR, outerR, segs = 72) => {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const ang = frac * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);

    const v0 = i * 2;
    positions[v0 * 3 + 0] = c * innerR;
    positions[v0 * 3 + 1] = s * innerR;
    positions[v0 * 3 + 2] = 0;
    uvs[v0 * 2 + 0] = frac;
    uvs[v0 * 2 + 1] = 0;

    const v1 = v0 + 1;
    positions[v1 * 3 + 0] = c * outerR;
    positions[v1 * 3 + 1] = s * outerR;
    positions[v1 * 3 + 2] = 0;
    uvs[v1 * 2 + 0] = frac;
    uvs[v1 * 2 + 1] = 1;

    if (i < segs) {
      const n0 = (i + 1) * 2;
      const n1 = n0 + 1;
      indices.push(v0, v1, n0, n0, v1, n1);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
};

const baseRing = buildHaloRingGeo(0.56, 1.44, 72);
const ringGeo = new THREE.InstancedBufferGeometry();
ringGeo.instanceCount = RING_COUNT;
ringGeo.index = baseRing.index;
ringGeo.setAttribute('position', baseRing.attributes.position);
ringGeo.setAttribute('uv', baseRing.attributes.uv);

const ringIndices = new Float32Array(RING_COUNT);
const ringSeeds = new Float32Array(RING_COUNT);
for (let i = 0; i < RING_COUNT; i++) {
  ringIndices[i] = i / RING_COUNT;
  ringSeeds[i] = (i * 0.6180339) % 1;
}
ringGeo.setAttribute('aRingFrac', new THREE.InstancedBufferAttribute(ringIndices, 1));
ringGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(ringSeeds, 1));

const ringMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime,
    uDepth: { value: TUNNEL_DEPTH },
    uSpeed: { value: FLY_SPEED },
    uBaseRadius: { value: BASE_RADIUS },
    uPulseAmp: { value: PULSE_AMP },
    uPulseSpeed: { value: PULSE_SPEED },
    uSway: { value: CURVE_SWAY },
  },
  vertexShader: /* glsl */ `
    attribute float aRingFrac;
    attribute float aSeed;

    uniform float uTime;
    uniform float uDepth;
    uniform float uSpeed;
    uniform float uBaseRadius;
    uniform float uPulseAmp;
    uniform float uPulseSpeed;
    uniform float uSway;

    varying vec2 vUv;
    varying float vDepthNorm;
    varying float vPulse;
    varying float vSeed;

    void main() {
      // Endless Z wrap from far depth (-uDepth + 5.0) surging smoothly past the camera (+5.0)
      float travel = fract(aRingFrac + uTime * (uSpeed / uDepth));
      float z = -uDepth + travel * (uDepth + 5.0);
      float distFromCam = max(0.0, 4.5 - z);
      float depthNorm = clamp(distFromCam / uDepth, 0.0, 1.0);

      // Harmonic pulsing radius wave racing along the tunnel
      float waveA = sin(depthNorm * 16.0 - uTime * uPulseSpeed);
      float waveB = cos(depthNorm * 7.0 + uTime * (uPulseSpeed * 0.65));
      float pulse = 0.5 + 0.5 * waveA;
      float rad = uBaseRadius * (1.0 + (waveA * 0.72 + waveB * 0.28) * uPulseAmp);

      // Gentle curving tunnel centerline so depth reads dramatically
      float curveAmt = pow(depthNorm, 1.45) * uSway;
      vec2 center = vec2(
        sin(depthNorm * 5.2 + uTime * 0.95) * curveAmt,
        cos(depthNorm * 4.4 - uTime * 0.78) * curveAmt * 0.75
      );

      // Slight twist rotation per ring
      float twist = uTime * 0.55 + depthNorm * 3.8 + aSeed * 6.28318;
      float ct = cos(twist);
      float st = sin(twist);
      vec2 rotPos = vec2(position.x * ct - position.y * st, position.x * st + position.y * ct);

      vec3 worldPos = vec3(rotPos * rad + center, z);

      vUv = uv;
      vDepthNorm = depthNorm;
      vPulse = pulse;
      vSeed = aSeed;

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;

    varying vec2 vUv;
    varying float vDepthNorm;
    varying float vPulse;
    varying float vSeed;

    void main() {
      float dr = abs(vUv.y - 0.5) * 2.0; // 0 at filament core, 1 at halo edges

      // Razor-hot filament core + dual additive bloom skirts
      float core = exp(-pow(dr / 0.065, 2.0));
      float midGlow = exp(-pow(dr / 0.22, 2.0)) * 0.52;
      float outerHalo = exp(-pow(dr / 0.56, 2.0)) * 0.16;

      // Rotating segmented energy modulation around each ring
      float ang = vUv.x * 6.2831853;
      float arcPulse = 0.72 + 0.28 * sin(ang * 6.0 + uTime * 3.2 + vSeed * 12.0);
      float dash = 0.8 + 0.2 * smoothstep(-0.2, 0.5, cos(ang * 12.0 - uTime * 4.5));

      // Neon palette cycling across depth & radius pulse: violet -> electric cyan -> hot magenta
      vec3 cyanCol = vec3(0.14, 0.92, 1.0);
      vec3 magentaCol = vec3(1.0, 0.20, 0.62);
      vec3 violetCol = vec3(0.52, 0.24, 1.0);

      float colorMix = 0.5 + 0.5 * sin(vDepthNorm * 8.5 - uTime * 1.8 + vSeed * 2.0);
      vec3 ringCol = mix(cyanCol, magentaCol, colorMix);
      ringCol = mix(ringCol, violetCol, smoothstep(0.45, 0.95, vDepthNorm) * 0.65);

      // Fade cleanly into infinity and gently out right before passing the lens
      float farFade = smoothstep(1.0, 0.12, vDepthNorm);
      float nearFade = smoothstep(0.0, 0.065, vDepthNorm);
      float visibility = farFade * nearFade * (0.72 + 0.45 * vPulse);

      vec3 col = ringCol * (midGlow * 0.85 + outerHalo * 0.8) * arcPulse + mix(ringCol, vec3(1.0), 0.56) * core * dash * 0.96;
      gl_FragColor = vec4(col * visibility * 0.58, 1.0);
    }
  `,
});

const ringTunnel = new THREE.Mesh(ringGeo, ringMat);
ringTunnel.frustumCulled = false;
scene.add(ringTunnel);

// 2. Central distant vanishing-point glow nebula anchoring the infinite tunnel core.
const coreGlowGeo = new THREE.PlaneGeometry(26, 26);
const coreGlowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime },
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
      float r = length(vUv - 0.5) * 2.0;
      float glow = exp(-r * r * 5.2);
      float pulse = 0.8 + 0.2 * sin(uTime * 4.2);
      vec3 col = mix(vec3(0.45, 0.16, 0.95), vec3(0.18, 0.82, 1.0), 0.5 + 0.5 * sin(uTime * 1.3));
      gl_FragColor = vec4(col * glow * pulse * 0.48, 1.0);
    }
  `,
});
const coreGlow = new THREE.Mesh(coreGlowGeo, coreGlowMat);
coreGlow.position.set(0, 0, -TUNNEL_DEPTH * 0.95);
scene.add(coreGlow);

// 3. Additive speed-mote line streaks streaming through the tunnel centerline.
const moteGeo = new THREE.InstancedBufferGeometry();
moteGeo.instanceCount = MOTE_COUNT;
moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -1]), 3));

const moteData = new Float32Array(MOTE_COUNT * 4);
let seed = 9187;
const rand01 = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
for (let i = 0; i < MOTE_COUNT; i++) {
  moteData[i * 4 + 0] = rand01() * Math.PI * 2; // angle around tunnel wall
  moteData[i * 4 + 1] = 0.55 + rand01() * 0.65; // radial fraction
  moteData[i * 4 + 2] = rand01(); // Z loop phase
  moteData[i * 4 + 3] = 0.8 + rand01() * 1.6; // streak length
}
moteGeo.setAttribute('aMote', new THREE.InstancedBufferAttribute(moteData, 4));

const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime,
    uDepth: { value: TUNNEL_DEPTH },
    uSpeed: { value: FLY_SPEED * 1.45 },
    uBaseRadius: { value: BASE_RADIUS },
    uSway: { value: CURVE_SWAY },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aMote;
    uniform float uTime;
    uniform float uDepth;
    uniform float uSpeed;
    uniform float uBaseRadius;
    uniform float uSway;

    varying float vFade;
    varying float vEnd;

    void main() {
      float travel = fract(aMote.z + uTime * (uSpeed / uDepth));
      float z = -uDepth + travel * (uDepth + 4.0) + position.z * aMote.w;
      float depthNorm = clamp(max(0.0, 4.0 - z) / uDepth, 0.0, 1.0);

      float curveAmt = pow(depthNorm, 1.45) * uSway;
      vec2 center = vec2(
        sin(depthNorm * 5.2 + uTime * 0.95) * curveAmt,
        cos(depthNorm * 4.4 - uTime * 0.78) * curveAmt * 0.75
      );
      float r = uBaseRadius * aMote.y;
      vec3 worldPos = vec3(cos(aMote.x) * r + center.x, sin(aMote.x) * r + center.y, z);

      vFade = smoothstep(1.0, 0.2, depthNorm) * smoothstep(0.0, 0.08, depthNorm);
      vEnd = -position.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vFade;
    varying float vEnd;
    void main() {
      vec3 col = mix(vec3(0.45, 0.95, 1.0), vec3(1.0, 0.36, 0.78), vEnd);
      gl_FragColor = vec4(col * (1.0 - vEnd * 0.75) * vFade * 0.72, 1.0);
    }
  `,
});
const motes = new THREE.LineSegments(moteGeo, moteMat);
motes.frustumCulled = false;
scene.add(motes);

const updateScene = (sec) => {
  const t = sec + 1.5;
  uTime.value = t;

  // Keep vanishing core aligned with the far curve end
  coreGlow.position.x = Math.sin(5.2 + t * 0.95) * CURVE_SWAY;
  coreGlow.position.y = Math.cos(4.4 - t * 0.78) * CURVE_SWAY * 0.75;

  // Slight bank roll for hypnotic forward flight
  camera.rotation.z = Math.sin(t * 0.65) * 0.14;
  camera.position.x = Math.sin(t * 0.95) * 0.35;
  camera.position.y = Math.cos(t * 0.78) * 0.26;

  const pulseVal = Math.round(124 + Math.sin(t * PULSE_SPEED) * 8);
  hzEl.textContent = `${pulseVal} BPM`;
  velEl.textContent = `${(FLY_SPEED + Math.cos(t * 1.4) * 1.2).toFixed(1)} u/s`;

  renderer.render(scene, camera);
};

updateScene(0);
renderer.setAnimationLoop((time) => {
  updateScene(time * 0.001);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
