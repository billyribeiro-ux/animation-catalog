/**
 * Raymarched volumetric fireball with 3D FBM turbulence and a blackbody temperature color ramp.
 *
 * A single fullscreen fragment shader marches rays through a bounding sphere, displacing the
 * density shell with upward-convecting multi-octave noise. Front-to-back emission and absorption
 * produce glowing plasma filaments framed by cooler dark smoke wisps.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.65; // internal resolution multiplier for smooth raymarching
const RAY_STEPS = 56; // volumetric samples through the bounding sphere
const TURBULENCE = 0.62; // amplitude of 3D FBM shell displacement
const RISE_SPEED = 1.05; // upward convection speed of plasma plumes
const CORE_HEAT = 1.05; // thermal intensity scaling the blackbody ramp
const ABSORPTION = 3.4; // optical density of cooler outer smoke
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempOut = document.querySelector('[data-temp]');
const fluxOut = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uPointer;
  uniform float uTurbulence;
  uniform float uRiseSpeed;
  uniform float uCoreHeat;
  uniform float uAbsorption;

  const int MARCH_STEPS = ${RAY_STEPS};

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash31(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);

    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
  }

  float fbm3(vec3 p) {
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      sum += amp * vnoise3(p);
      p.xz = rot2(0.62) * p.xz;
      p = p * 2.04 + vec3(1.7, -2.3, 1.1);
      amp *= 0.5;
    }
    return sum;
  }

  // Physically inspired blackbody ramp from 900K dark ember to 6500K incandescent core.
  vec3 blackbodyRamp(float t) {
    vec3 c0 = vec3(0.05, 0.012, 0.01);
    vec3 c1 = vec3(0.55, 0.045, 0.008);
    vec3 c2 = vec3(1.18, 0.28, 0.02);
    vec3 c3 = vec3(1.55, 0.78, 0.14);
    vec3 c4 = vec3(2.1, 1.82, 1.28);

    vec3 col = mix(c0, c1, smoothstep(0.06, 0.3, t));
    col = mix(col, c2, smoothstep(0.28, 0.56, t));
    col = mix(col, c3, smoothstep(0.54, 0.82, t));
    col = mix(col, c4, smoothstep(0.8, 1.18, t));
    return col;
  }

  vec2 intersectSphere(vec3 ro, vec3 rd, float rad) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - rad * rad;
    float h = b * b - c;
    if (h < 0.0) return vec2(-1.0);
    h = sqrt(h);
    return vec2(-b - h, -b + h);
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    // Offset fireball right and frame with breathing room inside the viewport.
    vec2 pScreen = uv - vec2(0.24, 0.0);

    float yaw = uTime * 0.32 + uPointer.x * 0.55;
    float pitch = sin(uTime * 0.24) * 0.14 + uPointer.y * 0.35;

    vec3 ro = vec3(0.0, 0.0, 4.45);
    vec3 rd = normalize(vec3(pScreen, -1.85));

    ro.yz = rot2(pitch) * ro.yz;
    rd.yz = rot2(pitch) * rd.yz;
    ro.xz = rot2(yaw) * ro.xz;
    rd.xz = rot2(yaw) * rd.xz;

    // Deep volcanic background with subtle thermal atmospheric glow.
    float bgRad = length(pScreen);
    vec3 col = vec3(0.022, 0.011, 0.013);
    col += vec3(0.24, 0.055, 0.014) * exp(-bgRad * 3.1) * (0.88 + 0.12 * sin(uTime * 2.6));
    col += vec3(0.09, 0.02, 0.008) * exp(-bgRad * 1.45);

    float boundRad = 1.78;
    vec2 hit = intersectSphere(ro, rd, boundRad);

    if (hit.y > 0.0) {
      float tStart = max(hit.x, 0.0);
      float tEnd = hit.y;
      float dt = (tEnd - tStart) / float(MARCH_STEPS);

      // Subtle per-pixel hash jitter breaks stepping bands.
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      float t = tStart + dt * jitter;

      vec3 accum = vec3(0.0);
      float trans = 1.0;
      vec3 drift = vec3(0.0, -uTime * uRiseSpeed, uTime * 0.28);

      for (int i = 0; i < MARCH_STEPS; i++) {
        if (trans < 0.02) break;

        vec3 pos = ro + rd * t;
        float r = length(pos);

        // Domain-warped convective turbulence for billowing plumes and dark smoky folds.
        vec3 q = pos * 1.85 + drift;
        float n1 = fbm3(q);
        float n2 = fbm3(q * 2.15 + vec3(n1 * 1.75, -uTime * 0.72, n1 * 1.15));
        float disp = (n1 * 0.58 + n2 * 0.42 - 0.5) * 2.15;

        // Slightly elongated flame envelope rising upward.
        vec3 shaped = pos * vec3(1.04, 0.92, 1.04);
        float shellDist = length(shaped) - (0.96 + disp * uTurbulence);
        float density = smoothstep(0.28, -0.36, shellDist);

        // Soft fade near bounding sphere to avoid clipping artifacts.
        density *= smoothstep(boundRad, boundRad * 0.74, r);

        if (density > 0.003) {
          // Sharp contrast between glowing plasma crevices and cooler dark volcanic smoke caps.
          float coreMask = smoothstep(1.22, 0.12, r);
          float filament = smoothstep(0.32, 0.84, n2) * smoothstep(0.22, 0.76, n1);
          float outerCool = smoothstep(0.55, 1.38, r);
          float temp = coreMask * 0.62 + filament * 0.72 - outerCool * 0.52;
          temp = max(0.0, temp) * uCoreHeat;

          vec3 emit = blackbodyRamp(temp) * (0.35 + 1.35 * pow(clamp(temp, 0.0, 1.3), 1.65));
          // Cooler billowing smoke caps absorb light as dark charcoal soot for dramatic 3D contrast.
          vec3 smokeTint = vec3(0.032, 0.014, 0.013);
          vec3 localColor = mix(smokeTint, emit, smoothstep(0.14, 0.46, temp));

          float alpha = 1.0 - exp(-density * dt * uAbsorption);
          accum += trans * localColor * alpha * 1.12;
          trans *= (1.0 - alpha);
        }

        t += dt;
      }

      col = col * trans + accum;
    }

    // Subtle rising ember sparks in screen space.
    vec2 sparkUv = pScreen * 3.8 + vec2(0.0, -uTime * 0.65);
    vec2 cell = floor(sparkUv);
    vec2 fCell = fract(sparkUv) - 0.5;
    float sh = hash31(vec3(cell, 7.3));
    if (sh > 0.74 && bgRad < 0.78) {
      vec2 jitterPos = vec2(sin(uTime * 1.8 + sh * 25.0) * 0.28, fract(sh * 13.7) - 0.5);
      float dSpark = length(fCell - jitterPos);
      float ember = smoothstep(0.055, 0.0, dSpark) * smoothstep(0.78, 0.22, bgRad);
      col += vec3(1.5, 0.52, 0.12) * ember;
    }

    col = acesTone(col * 1.08);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 1.4 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uTurbulence: { value: TURBULENCE },
  uRiseSpeed: { value: RISE_SPEED },
  uCoreHeat: { value: CORE_HEAT },
  uAbsorption: { value: ABSORPTION },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointerTarget = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  uniforms.uRes.value.set(width, height);
}

window.addEventListener('resize', resize);
resize();

// Render once synchronously so the earliest frame is never blank under software WebGL.
const startTime = performance.now() * 0.001;
renderer.render(scene, camera);

function frame() {
  const elapsed = performance.now() * 0.001 - startTime;
  uniforms.uTime.value = 1.4 + elapsed;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.06;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.06;

  const kelvin = Math.round(5780 + Math.sin(elapsed * 2.1) * 145 + Math.cos(elapsed * 3.7) * 65);
  const flux = (1.38 + Math.sin(elapsed * 1.7 + 0.8) * 0.14).toFixed(2);
  tempOut.textContent = `${kelvin.toLocaleString('en-US')} K`;
  fluxOut.textContent = `${flux} MW/m²`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
