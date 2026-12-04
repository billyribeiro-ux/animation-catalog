/**
 * Raymarched translucent ice crystal with deep cyan subsurface scattering.
 *
 * A faceted glacial crystal SDF is sphere-traced in a single fragment shader. At each surface hit,
 * thickness is sampled through the volume along the refracted ray and toward an orbiting backlight,
 * attenuating red fastest via Beer-Lambert absorption to reveal luminous turquoise-cyan ice depth.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.7; // internal canvas resolution multiplier
const MARCH_STEPS = 60; // maximum sphere-tracing iterations
const SPIN_SPEED = 0.58; // radians per second for crystal rotation
const LIGHT_ORBIT = 1.05; // angular speed of the orbiting polar backlight
const SSS_STRENGTH = 0.92; // intensity of internal cyan subsurface glow
const ABSORB_RGB = [2.6, 0.52, 0.18]; // Beer-Lambert RGB extinction coefficients
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const azOut = document.querySelector('[data-az]');
const sssOut = document.querySelector('[data-sss]');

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
  uniform float uSpinSpeed;
  uniform float uLightOrbit;
  uniform float uSssStrength;
  uniform vec3 uAbsorb;

  const int STEPS = ${MARCH_STEPS};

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
    float a = mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), u.x);
    float b = mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x);
    float c = mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x);
    float d = mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x);
    return mix(mix(a, b, u.y), mix(c, d, u.y), u.z);
  }

  float ridgeNoise(vec3 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      float n = 1.0 - abs(vnoise3(p) * 2.0 - 1.0);
      v += n * n * amp;
      p = p * 2.15 + vec3(2.3, -1.7, 1.1);
      amp *= 0.48;
    }
    return v;
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  // Faceted crystal prism carved by sharp diamond-like cleavage planes.
  float crystalShard(vec3 p, vec3 size) {
    vec3 q = p / size;
    // Taper smoothly toward an angled crystalline summit and submerged keel.
    float taper = 1.0 + q.y * 0.32;
    vec2 xz = q.xz * taper;
    float d = abs(xz.x) * 0.78 + abs(xz.y) * 0.78 - 0.74;
    d = max(d, abs(xz.x * 0.88 + xz.y * 0.47) - 0.62);
    d = max(d, abs(xz.x * 0.42 - xz.y * 0.91) - 0.64);
    d = max(d, (q.y - 0.92 + abs(xz.x) * 0.45 + abs(xz.y) * 0.35) * 0.82);
    d = max(d, (-q.y - 0.84 + abs(xz.x) * 0.38 + abs(xz.y) * 0.42) * 0.82);
    return d * min(size.x, min(size.y, size.z));
  }

  float mapIce(vec3 p) {
    vec3 q = p;
    q.y -= sin(uTime * 0.85) * 0.08;
    q.xz = rot2(uTime * uSpinSpeed + uPointer.x * 0.65) * q.xz;
    q.yz = rot2(0.2 + uPointer.y * 0.3) * q.yz;

    // Primary faceted glacial spire + two angled satellite crystal clusters.
    float mainSpire = crystalShard(q, vec3(0.86, 1.38, 0.82));

    vec3 q2 = q - vec3(0.54, -0.32, 0.22);
    q2.xy = rot2(-0.42) * q2.xy;
    q2.xz = rot2(0.6) * q2.xz;
    float shard2 = crystalShard(q2, vec3(0.46, 0.82, 0.44));

    vec3 q3 = q - vec3(-0.52, -0.24, -0.2);
    q3.xy = rot2(0.46) * q3.xy;
    q3.yz = rot2(-0.3) * q3.yz;
    float shard3 = crystalShard(q3, vec3(0.44, 0.76, 0.46));

    float d = smin(mainSpire, shard2, 0.08);
    d = smin(d, shard3, 0.09);

    // Subtle crisp glacial chiseled relief while preserving sharp planar facets.
    float chisel = (vnoise3(q * 3.8) - 0.5) * 0.042 + (ridgeNoise(q * 2.6) - 0.5) * 0.025;
    return (d + chisel) * 0.84;
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.003, -0.003);
    return normalize(
      e.xyy * mapIce(p + e.xyy) +
      e.yyx * mapIce(p + e.yyx) +
      e.yxy * mapIce(p + e.yxy) +
      e.xxx * mapIce(p + e.xxx)
    );
  }

  // Estimate internal thickness along a ray entering the crystal for subsurface scattering.
  float sampleThickness(vec3 p, vec3 dir) {
    float acc = 0.0;
    float stepD = 0.22;
    for (int i = 1; i <= 5; i++) {
      float dist = stepD * float(i);
      float s = mapIce(p + dir * dist);
      acc += clamp(-s, 0.0, stepD) * (1.0 / (0.65 + dist));
    }
    return acc;
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
    // Place iceberg cleanly left of center with generous top/bottom margin.
    vec2 pScreen = uv + vec2(0.28, 0.0);

    vec3 ro = vec3(0.0, 0.12, 5.65);
    vec3 rd = normalize(vec3(pScreen, -1.92));

    // Deep polar abyss backdrop with subtle submerged cerulean glow.
    float rad = length(pScreen);
    vec3 bg = mix(vec3(0.008, 0.022, 0.044), vec3(0.016, 0.068, 0.112), smoothstep(0.85, -0.45, uv.y));
    bg += vec3(0.02, 0.18, 0.28) * exp(-rad * 2.6);

    // Orbiting key light and strong translucent rim backlight.
    float la = uTime * uLightOrbit;
    vec3 keyDir = normalize(vec3(cos(la) * 1.15, 0.62, sin(la) * 1.15));
    vec3 backDir = normalize(vec3(-cos(la) * 0.9, -0.15, -0.95));

    // Subtle polar caustic shaft behind the spire.
    float beam = pow(max(dot(rd, normalize(vec3(-0.32 + cos(la) * 0.18, 0.12, -1.0))), 0.0), 12.0);
    vec3 col = bg + vec3(0.03, 0.28, 0.38) * beam * 0.42;

    float t = 0.0;
    bool hit = false;
    for (int i = 0; i < STEPS; i++) {
      vec3 pos = ro + rd * t;
      float d = mapIce(pos);
      if (d < 0.0025) {
        hit = true;
        break;
      }
      t += max(d, 0.015);
      if (t > 10.5) break;
    }

    if (hit) {
      vec3 pos = ro + rd * t;
      vec3 n = calcNormal(pos);
      vec3 v = -rd;

      // Refracted ray inside ice (IOR 1.309).
      vec3 refr = refract(rd, n, 1.0 / 1.309);
      vec3 refl = reflect(rd, n);

      float fresnel = pow(1.0 - max(dot(n, v), 0.0), 4.2);
      fresnel = 0.04 + 0.96 * fresnel;

      // Thickness along refracted view and toward both lights.
      float thickView = sampleThickness(pos - n * 0.02, refr);
      float thickBack = sampleThickness(pos - n * 0.02, normalize(backDir + n * 0.28));
      float thickKey = sampleThickness(pos - n * 0.02, normalize(keyDir - n * 0.18));

      // Beer-Lambert optical absorption: deep sapphire core, electric cyan thin edges.
      vec3 beerView = exp(-thickView * uAbsorb * 2.8);
      vec3 beerBack = exp(-thickBack * uAbsorb * 2.2);

      // Internal fractured crystal veins sampled along refracted depth.
      vec3 innerPos = pos + refr * 0.55;
      innerPos.xz = rot2(uTime * uSpinSpeed + uPointer.x * 0.65) * innerPos.xz;
      float veins = ridgeNoise(innerPos * 3.8);
      float microCaustic = pow(veins, 2.8);

      // Faceted direct lighting + back-lit subsurface transmission.
      float diffKey = max(dot(n, keyDir), 0.0);
      float wrapLight = clamp((dot(n, keyDir) + 0.35) / 1.35, 0.0, 1.0);
      float backScatter = pow(clamp(dot(v, -keyDir + n * 0.42), 0.0, 1.0), 3.0);
      float rimGlow = pow(1.0 - max(dot(n, v), 0.0), 2.4);

      vec3 deepCore = vec3(0.008, 0.085, 0.185) * (0.35 + 0.65 * wrapLight);
      vec3 sssCyan = vec3(0.05, 0.68, 0.94) * beerView * (0.36 + 0.85 * backScatter + 0.72 * microCaustic);
      vec3 sssBack = vec3(0.14, 0.88, 1.0) * beerBack * (0.3 + 0.95 * rimGlow);
      vec3 sssKey = vec3(0.32, 0.85, 1.0) * exp(-thickKey * uAbsorb * 1.8) * 0.34;

      // Crisp glacial specular facet highlights.
      vec3 hKey = normalize(keyDir + v);
      float spec = pow(max(dot(n, hKey), 0.0), 72.0) * 1.55 + pow(max(dot(n, hKey), 0.0), 16.0) * 0.24;
      vec3 envRefl = mix(vec3(0.02, 0.12, 0.22), vec3(0.55, 0.88, 1.0), smoothstep(-0.15, 0.8, refl.y));

      // Subtle snow rime along sharpest upward crests.
      float frost = smoothstep(0.68, 0.96, n.y) * 0.16;

      vec3 iceCol = deepCore;
      iceCol += (sssCyan + sssBack + sssKey) * uSssStrength;
      iceCol += vec3(0.45, 0.82, 0.96) * (diffKey * 0.2 + frost);
      iceCol = mix(iceCol, envRefl, fresnel * 0.58);
      iceCol += vec3(0.86, 0.97, 1.0) * spec;

      // Subtle distance blend into polar abyss.
      float fog = 1.0 - exp(-max(t - 4.2, 0.0) * 0.14);
      col = mix(iceCol, bg, clamp(fog, 0.0, 0.55));
    }

    // Subtle floating ice-crystal dust motes.
    vec2 moteUv = pScreen * 5.2 + vec2(uTime * 0.08, -uTime * 0.14);
    vec2 mc = floor(moteUv);
    float mh = hash31(vec3(mc, 11.4));
    if (mh > 0.82) {
      vec2 mp = fract(moteUv) - vec2(0.5 + sin(uTime + mh * 19.0) * 0.22, 0.5);
      float mote = smoothstep(0.045, 0.0, length(mp));
      col += vec3(0.45, 0.92, 1.0) * mote * 0.55;
    }

    col = acesTone(col * 1.05);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTime: { value: 0.6 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uSpinSpeed: { value: SPIN_SPEED },
  uLightOrbit: { value: LIGHT_ORBIT },
  uSssStrength: { value: SSS_STRENGTH },
  uAbsorb: { value: new THREE.Vector3(...ABSORB_RGB) },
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

const startTime = performance.now() * 0.001;
renderer.render(scene, camera);

function frame() {
  const elapsed = performance.now() * 0.001 - startTime;
  const t = 0.6 + elapsed;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.x += (pointerTarget.x - uniforms.uPointer.value.x) * 0.06;
  uniforms.uPointer.value.y += (pointerTarget.y - uniforms.uPointer.value.y) * 0.06;

  const deg = Math.round(((t * LIGHT_ORBIT * 180) / Math.PI) % 360);
  const pct = Math.round(70 + Math.sin(t * 1.4) * 14);
  azOut.textContent = `${String(deg).padStart(3, '0')}°`;
  sssOut.textContent = `${pct}%`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
