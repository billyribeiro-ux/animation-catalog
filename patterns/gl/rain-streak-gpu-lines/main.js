/**
 * GPU line-instance rain streaks with gravitational velocity stretch and synchronized ground
 * splash rings on a wet reflective basalt surface.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STREAK_COUNT = 5200; // GPU-instanced GL line rain streaks
const RIBBON_COUNT = 420; // closer bold velocity-stretched rain streaks
const SPLASH_COUNT = 340; // expanding splash rings synchronized to ground impacts
const AREA_WIDTH = 34; // horizontal spread of the rain volume
const AREA_DEPTH = 28; // depth spread of the rain volume
const CEILING_Y = 20; // drop spawn altitude
const BASE_SPEED = 11.5; // initial downward velocity (units/sec)
const GRAVITY = 26.0; // gravitational acceleration (units/sec^2)
const VELOCITY_STRETCH = 0.055; // streak length factor multiplied by instantaneous velocity
const WIND_X = 3.2; // lateral wind velocity shaping streak slant
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rateEl = document.querySelector('[data-rate]');
const windEl = document.querySelector('[data-wind]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b12');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 3.8, 12.2);
camera.lookAt(0, 2.8, -4);

// Deterministic PRNG for reproducible spatial placement.
let seed = 4109;
const rand01 = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Shared time uniform so streaks, splashes, and wet floor stay in lockstep.
const sharedUniforms = {
  uTime: { value: 0 },
  uCeiling: { value: CEILING_Y },
  uBaseSpeed: { value: BASE_SPEED },
  uGravity: { value: GRAVITY },
  uStretch: { value: VELOCITY_STRETCH },
  uWindX: { value: WIND_X },
};

// 1. Wet dark basalt ground plane with specular puddle reflections and seamless distance fade.
const floorGeo = new THREE.PlaneGeometry(70, 70, 1, 1);
floorGeo.rotateX(-Math.PI / 2);
const floorMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: sharedUniforms.uTime,
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldPos;

    float hash2(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
        mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void main() {
      vec2 xz = vWorldPos.xz;
      float dist = length(xz - vec2(0.0, 2.0));
      float fade = exp(-dist * 0.068);

      // Subtle micro-rippled wet sheen across puddles.
      float n1 = vnoise(xz * 0.42);
      float n2 = vnoise(xz * 1.9 + vec2(uTime * 0.35, -uTime * 0.25));
      float puddle = smoothstep(0.32, 0.68, n1);

      // Reflections of a warm sodium lamp on the right and cool sky glow on the left.
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      vec3 norm = normalize(vec3((n2 - 0.5) * 0.09, 1.0, (n1 - 0.5) * 0.09));

      vec3 warmLightDir = normalize(vec3(9.5, 6.2, -10.0) - vWorldPos);
      vec3 coolLightDir = normalize(vec3(-8.0, 7.5, -8.5) - vWorldPos);

      float warmSpec = pow(max(dot(reflect(-warmLightDir, norm), viewDir), 0.0), mix(14.0, 52.0, puddle));
      float coolSpec = pow(max(dot(reflect(-coolLightDir, norm), viewDir), 0.0), mix(12.0, 44.0, puddle));

      // Subtle asphalt grid joints for architectural scale.
      vec2 tile = abs(fract(xz * 0.25 - 0.5) - 0.5) / 0.25;
      float seam = 1.0 - smoothstep(0.0, 0.06, min(tile.x, tile.y));

      vec3 bg = vec3(0.027, 0.043, 0.071);
      vec3 baseCol = vec3(0.038, 0.056, 0.088) + vec3(0.02, 0.03, 0.05) * puddle;
      baseCol -= seam * 0.015;
      baseCol += vec3(1.0, 0.66, 0.34) * warmSpec * (0.55 + 0.65 * puddle);
      baseCol += vec3(0.42, 0.72, 1.0) * coolSpec * (0.45 + 0.55 * puddle);

      vec3 col = mix(bg, baseCol, fade);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
scene.add(floorMesh);

// 2. Soft volumetric streetlamp shafts in the distance so rain catches warm & cool airglow.
const beamGeo = new THREE.PlaneGeometry(18, 22);
const beamMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: new THREE.Color('#ffaa58') },
    uTime: sharedUniforms.uTime,
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float dx = abs(vUv.x - 0.5) * 2.0;
      float cone = smoothstep(mix(0.25, 1.0, 1.0 - vUv.y), 0.0, dx);
      float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
      float shimmer = 0.92 + 0.08 * sin(uTime * 2.4 + vUv.y * 5.0);
      gl_FragColor = vec4(uColor * cone * vert * shimmer * 0.11, 1.0);
    }
  `,
});
const warmBeam = new THREE.Mesh(beamGeo, beamMat);
warmBeam.position.set(8.5, 9.0, -13.5);
warmBeam.rotation.z = -0.14;
scene.add(warmBeam);

const coolBeamMat = beamMat.clone();
coolBeamMat.uniforms = {
  uColor: { value: new THREE.Color('#5fb8ff') },
  uTime: sharedUniforms.uTime,
};
const coolBeam = new THREE.Mesh(beamGeo, coolBeamMat);
coolBeam.position.set(-7.5, 9.5, -12.0);
coolBeam.rotation.z = 0.12;
scene.add(coolBeam);

// 3. GPU-instanced LineSegments rain streaks with velocity stretch.
const lineGeo = new THREE.InstancedBufferGeometry();
lineGeo.instanceCount = STREAK_COUNT;
lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0]), 3));
lineGeo.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array([0, 1]), 1));

const lineOrigin = new Float32Array(STREAK_COUNT * 3);
const lineProps = new Float32Array(STREAK_COUNT * 4);
for (let i = 0; i < STREAK_COUNT; i++) {
  lineOrigin[i * 3 + 0] = (rand01() - 0.5) * AREA_WIDTH;
  lineOrigin[i * 3 + 1] = CEILING_Y * (0.85 + rand01() * 0.3);
  lineOrigin[i * 3 + 2] = (rand01() - 0.5) * AREA_DEPTH - 2.0;

  lineProps[i * 4 + 0] = rand01(); // initial cycle phase
  lineProps[i * 4 + 1] = 0.78 + rand01() * 0.48; // speed multiplier
  lineProps[i * 4 + 2] = 0.45 + rand01() * 0.55; // brightness
  lineProps[i * 4 + 3] = rand01(); // warm/cool tint factor
}
lineGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(lineOrigin, 3));
lineGeo.setAttribute('aProps', new THREE.InstancedBufferAttribute(lineProps, 4));

const rainLineMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aEnd;
    attribute vec3 aOrigin;
    attribute vec4 aProps;

    uniform float uTime;
    uniform float uBaseSpeed;
    uniform float uGravity;
    uniform float uStretch;
    uniform float uWindX;

    varying float vEnd;
    varying float vAlpha;
    varying float vWarmth;

    void main() {
      float ceilY = aOrigin.y;
      float v0 = uBaseSpeed * aProps.y;
      // Solve exact time to reach y = 0 under constant gravity: v0*T + 0.5*g*T^2 = ceilY
      float fallDur = (-v0 + sqrt(v0 * v0 + 2.0 * uGravity * ceilY)) / uGravity;
      float cycle = fract(aProps.x + uTime / fallDur);
      float t = cycle * fallDur;

      // Drop tip position & instantaneous velocity vector
      float y = ceilY - (v0 * t + 0.5 * uGravity * t * t);
      float windDrift = uWindX * t;
      float x = aOrigin.x + windDrift;
      float z = aOrigin.z;

      float instVel = v0 + uGravity * t;
      vec3 velDir = normalize(vec3(uWindX, -instVel, 0.0));
      float streakLen = 0.42 + instVel * uStretch;

      // Tail stretches opposite to the velocity vector
      vec3 worldPos = vec3(x, y, z) - velDir * (aEnd * streakLen);

      // Keep top above ground so streaks disappear smoothly into impact
      float groundFade = smoothstep(-0.35, 0.25, worldPos.y);
      float topFade = smoothstep(0.0, 0.08, cycle);

      vEnd = aEnd;
      vAlpha = aProps.z * groundFade * topFade;
      // Drops on the right side catch warm sodium streetlight
      vWarmth = smoothstep(-2.0, 10.0, worldPos.x) * 0.72 + aProps.w * 0.18;

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vEnd;
    varying float vAlpha;
    varying float vWarmth;

    void main() {
      // Bright leading drop tip fading smoothly up the velocity-stretched tail
      float grad = pow(1.0 - vEnd, 1.55);
      vec3 coolCol = vec3(0.58, 0.84, 1.0);
      vec3 warmCol = vec3(1.0, 0.76, 0.48);
      vec3 col = mix(coolCol, warmCol, vWarmth);
      col += vec3(0.28) * pow(1.0 - vEnd, 4.0);
      gl_FragColor = vec4(col * grad * vAlpha * 0.78, 1.0);
    }
  `,
});

const rainLines = new THREE.LineSegments(lineGeo, rainLineMat);
rainLines.frustumCulled = false;
scene.add(rainLines);

// 4. Closer hero streaks as ultra-thin screen-aligned ribbons so velocity stretch reads crisply.
const ribbonGeo = new THREE.InstancedBufferGeometry();
ribbonGeo.instanceCount = RIBBON_COUNT;
ribbonGeo.setAttribute(
  'position',
  new THREE.BufferAttribute(
    new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]),
    3
  )
);
const rOrigin = new Float32Array(RIBBON_COUNT * 3);
const rProps = new Float32Array(RIBBON_COUNT * 4);
for (let i = 0; i < RIBBON_COUNT; i++) {
  rOrigin[i * 3 + 0] = (rand01() - 0.5) * 20;
  rOrigin[i * 3 + 1] = CEILING_Y * (0.85 + rand01() * 0.25);
  rOrigin[i * 3 + 2] = (rand01() - 0.5) * 14 + 1.5;

  rProps[i * 4 + 0] = rand01();
  rProps[i * 4 + 1] = 0.85 + rand01() * 0.4;
  rProps[i * 4 + 2] = 0.55 + rand01() * 0.45;
  rProps[i * 4 + 3] = 0.012 + rand01() * 0.014; // thin ribbon half-width
}
ribbonGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(rOrigin, 3));
ribbonGeo.setAttribute('aProps', new THREE.InstancedBufferAttribute(rProps, 4));

const ribbonMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec3 aOrigin;
    attribute vec4 aProps;

    uniform float uTime;
    uniform float uBaseSpeed;
    uniform float uGravity;
    uniform float uStretch;
    uniform float uWindX;

    varying vec2 vUv;
    varying float vAlpha;
    varying float vWarmth;

    void main() {
      float ceilY = aOrigin.y;
      float v0 = uBaseSpeed * aProps.y;
      float fallDur = (-v0 + sqrt(v0 * v0 + 2.0 * uGravity * ceilY)) / uGravity;
      float cycle = fract(aProps.x + uTime / fallDur);
      float t = cycle * fallDur;

      float y = ceilY - (v0 * t + 0.5 * uGravity * t * t);
      float x = aOrigin.x + uWindX * t;
      float z = aOrigin.z;

      float instVel = v0 + uGravity * t;
      vec3 velDir = normalize(vec3(uWindX, -instVel, 0.0));
      float streakLen = 0.55 + instVel * uStretch * 1.15;

      vec3 tip = vec3(x, y, z);
      vec3 toCam = normalize(cameraPosition - tip);
      vec3 sideDir = normalize(cross(velDir, toCam));

      vec3 worldPos = tip - velDir * (position.y * streakLen) + sideDir * (position.x * aProps.w);
      vUv = vec2(position.x + 0.5, position.y);
      vAlpha = aProps.z * smoothstep(-0.2, 0.25, worldPos.y) * smoothstep(0.0, 0.08, cycle);
      vWarmth = smoothstep(-1.5, 8.5, worldPos.x);

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying float vAlpha;
    varying float vWarmth;

    void main() {
      float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
      float along = pow(1.0 - vUv.y, 1.6);
      vec3 col = mix(vec3(0.62, 0.87, 1.0), vec3(1.0, 0.78, 0.5), vWarmth * 0.75);
      col += vec3(0.32) * pow(1.0 - vUv.y, 5.0);
      gl_FragColor = vec4(col * across * along * vAlpha * 0.62, 1.0);
    }
  `,
});
const rainRibbons = new THREE.Mesh(ribbonGeo, ribbonMat);
rainRibbons.frustumCulled = false;
scene.add(rainRibbons);

// 5. GPU-instanced splash rings expanding on the wet floor right where streaks strike y = 0.
const splashBase = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
splashBase.rotateX(-Math.PI / 2);
const splashGeo = new THREE.InstancedBufferGeometry();
splashGeo.instanceCount = SPLASH_COUNT;
splashGeo.index = splashBase.index;
splashGeo.setAttribute('position', splashBase.attributes.position);
splashGeo.setAttribute('uv', splashBase.attributes.uv);

const sPos = new Float32Array(SPLASH_COUNT * 3);
const sData = new Float32Array(SPLASH_COUNT * 4);
for (let i = 0; i < SPLASH_COUNT; i++) {
  // Tie splash locations directly to matching raindrop landing coordinates!
  const dropIdx = i % STREAK_COUNT;
  const ceilY = lineOrigin[dropIdx * 3 + 1];
  const v0 = BASE_SPEED * lineProps[dropIdx * 4 + 1];
  const fallDur = (-v0 + Math.sqrt(v0 * v0 + 2 * GRAVITY * ceilY)) / GRAVITY;

  sPos[i * 3 + 0] = lineOrigin[dropIdx * 3 + 0] + WIND_X * fallDur;
  sPos[i * 3 + 1] = 0.015;
  sPos[i * 3 + 2] = lineOrigin[dropIdx * 3 + 2];

  sData[i * 4 + 0] = lineProps[dropIdx * 4 + 0]; // synchronized impact phase
  sData[i * 4 + 1] = fallDur; // exact fall period
  sData[i * 4 + 2] = 0.55 + rand01() * 0.65; // max ripple radius
  sData[i * 4 + 3] = 0.65 + rand01() * 0.35; // ring brightness
}
splashGeo.setAttribute('aSplashPos', new THREE.InstancedBufferAttribute(sPos, 3));
splashGeo.setAttribute('aSplashData', new THREE.InstancedBufferAttribute(sData, 4));

const splashMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: sharedUniforms.uTime,
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec3 aSplashPos;
    attribute vec4 aSplashData;

    uniform float uTime;

    varying vec2 vUv;
    varying float vAge;
    varying float vBright;
    varying float vWarmth;

    void main() {
      // Splash begins the instant the drop hits cycle == 0 (wrap from 1 -> 0)
      float cycle = fract(aSplashData.x + uTime / aSplashData.y);
      float age = clamp(cycle * 2.4, 0.0, 1.0);
      float maxR = aSplashData.z;
      float curR = mix(0.12, maxR, pow(age, 0.62));

      vec3 worldPos = aSplashPos + position * curR;
      vUv = uv;
      vAge = age;
      vBright = aSplashData.w * step(cycle, 0.45);
      vWarmth = smoothstep(-2.0, 9.0, aSplashPos.x);

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying float vAge;
    varying float vBright;
    varying float vWarmth;

    void main() {
      float r = length(vUv - 0.5) * 2.0;
      // Crisp primary expanding splash crest + subtle secondary inner ring + central impact flash
      float outerRing = exp(-pow((r - 0.84) / 0.085, 2.0));
      float innerRing = exp(-pow((r - 0.48) / 0.075, 2.0)) * 0.55 * smoothstep(0.08, 0.35, vAge);
      float impactPop = exp(-r * r * 14.0) * pow(1.0 - vAge, 5.0) * 1.3;

      float lifeFade = pow(1.0 - vAge, 1.75) * smoothstep(0.0, 0.04, vAge);
      float mask = (outerRing + innerRing) * lifeFade + impactPop;

      vec3 col = mix(vec3(0.55, 0.86, 1.0), vec3(1.0, 0.78, 0.5), vWarmth * 0.72);
      gl_FragColor = vec4(col * mask * vBright * 0.92, 1.0);
    }
  `,
});
const splashes = new THREE.Mesh(splashGeo, splashMat);
splashes.frustumCulled = false;
scene.add(splashes);

// Render an immediate frame synchronously so the first capture is never blank.
const updateScene = (sec) => {
  sharedUniforms.uTime.value = sec + 1.4;
  // Subtle cinematic breathing sway around the wet street corridor
  camera.position.x = Math.sin(sec * 0.38) * 1.15;
  camera.position.y = 3.55 + Math.sin(sec * 0.55) * 0.22;
  camera.lookAt(Math.sin(sec * 0.28) * 0.5, 2.1, -3.8);

  const gust = 17.6 + Math.sin(sec * 1.4) * 2.4;
  const rate = 41.8 + Math.cos(sec * 0.9) * 3.1;
  rateEl.textContent = `${rate.toFixed(1)} mm/h`;
  windEl.textContent = `${gust.toFixed(1)} kt`;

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
