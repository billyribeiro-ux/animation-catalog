/**
 * Fragment-shader raymarched smooth-min metaballs orbiting in dark studio lighting
 * with Fresnel rim highlights.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PIXEL_RATIO_CAP = 1; // keep raymarching brisk under software WebGL
const ORBIT_SPEED = 0.85; // angular speed multiplier
const BLEND_K = 0.68; // smooth-min blending radius
const FRESNEL_POWER = 3.2; // grazing rim sharpness
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uBlendK: { value: BLEND_K },
  uFresnelPower: { value: FRESNEL_POWER },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uBlendK;
  uniform float uFresnelPower;
  varying vec2 vUv;

  float sminPoly(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float mapScene(vec3 p) {
    float t = uTime;
    // Shift cluster slightly right of center to balance bottom-left typography
    vec3 q = p - vec3(0.45, 0.05, 0.0);

    vec3 c0 = vec3(sin(t * 0.9) * 0.85, cos(t * 1.1) * 0.55, sin(t * 0.7) * 0.65);
    vec3 c1 = vec3(cos(t * 1.05 + 1.2) * 0.95, sin(t * 0.85 + 0.4) * 0.75, cos(t * 0.8) * 0.55);
    vec3 c2 = vec3(sin(t * 0.75 + 2.5) * 0.7, sin(t * 1.25 + 1.8) * 0.85, cos(t * 1.1 + 1.0) * 0.7);
    vec3 c3 = vec3(cos(t * 0.8 + 3.9) * 1.05, cos(t * 0.95 + 2.2) * 0.5, sin(t * 1.15 + 2.0) * 0.6);
    vec3 c4 = vec3(sin(t * 1.2 + 5.0) * 0.6, cos(t * 0.7 + 4.1) * 0.9, sin(t * 0.9 + 3.3) * 0.8);
    vec3 c5 = vec3(0.0, sin(t * 0.6) * 0.25, 0.0);

    float d = length(q - c5) - 0.62;
    d = sminPoly(d, length(q - c0) - 0.52, uBlendK);
    d = sminPoly(d, length(q - c1) - 0.48, uBlendK);
    d = sminPoly(d, length(q - c2) - 0.44, uBlendK);
    d = sminPoly(d, length(q - c3) - 0.46, uBlendK);
    d = sminPoly(d, length(q - c4) - 0.38, uBlendK);
    return d;
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0025, -0.0025);
    return normalize(
      e.xyy * mapScene(p + e.xyy) +
      e.yyx * mapScene(p + e.yyx) +
      e.yxy * mapScene(p + e.yxy) +
      e.xxx * mapScene(p + e.xxx)
    );
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);

    // Subtle dark studio gradient backdrop
    vec3 bg = mix(vec3(0.02, 0.025, 0.038), vec3(0.06, 0.055, 0.075), smoothstep(-0.8, 0.8, -uv.y));
    float halo = exp(-dot(uv - vec2(0.18, 0.02), uv - vec2(0.18, 0.02)) * 2.8);
    bg += vec3(0.16, 0.08, 0.05) * halo * 0.55;

    vec3 ro = vec3(0.0, 0.0, 4.4);
    vec3 rd = normalize(vec3(uv, -1.65));

    float totalDist = 0.0;
    bool hit = false;
    for (int i = 0; i < 64; i++) {
      vec3 p = ro + rd * totalDist;
      float d = mapScene(p);
      if (d < 0.002) {
        hit = true;
        break;
      }
      totalDist += d;
      if (totalDist > 12.0) break;
    }

    vec3 col = bg;
    if (hit) {
      vec3 p = ro + rd * totalDist;
      vec3 n = calcNormal(p);
      vec3 v = -rd;

      vec3 keyDir = normalize(vec3(0.7, 0.85, 0.6));
      vec3 fillDir = normalize(vec3(-0.8, -0.3, 0.5));
      vec3 rimDir = normalize(vec3(-0.4, 0.6, -0.8));

      float diffKey = max(dot(n, keyDir), 0.0);
      float diffFill = max(dot(n, fillDir), 0.0);
      vec3 hKey = normalize(keyDir + v);
      float specKey = pow(max(dot(n, hKey), 0.0), 64.0);
      vec3 hRim = normalize(rimDir + v);
      float specRim = pow(max(dot(n, hRim), 0.0), 24.0);

      float fresnel = pow(1.0 - max(dot(n, v), 0.0), uFresnelPower);
      float ao = clamp(mapScene(p + n * 0.25) / 0.25, 0.15, 1.0);

      vec3 baseAlbedo = vec3(0.08, 0.09, 0.12);
      col = baseAlbedo * (0.35 + 0.9 * diffKey) * ao;
      col += vec3(0.18, 0.26, 0.42) * diffFill * 0.55 * ao;
      col += vec3(1.0, 0.88, 0.78) * specKey * 0.9;
      col += vec3(1.0, 0.52, 0.28) * fresnel * 1.45;
      col += vec3(0.45, 0.65, 1.0) * pow(fresnel, 1.8) * 0.6 * (0.5 - 0.5 * n.x);
      col += vec3(1.0, 0.68, 0.46) * specRim * 0.4;
    }

    // Subtle filmic tone curve
    col = col / (col + vec3(0.65));
    col = pow(max(col, 0.0), vec3(0.92));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

function renderFrame(seconds) {
  const t = seconds * ORBIT_SPEED;
  uniforms.uTime.value = t;
  const deg = ((t * 57.2958) % 360).toFixed(1).padStart(5, '0');
  phaseEl.textContent = `PHASE ${deg}°`;
  renderer.render(scene, camera);
}

// Render first frame synchronously so initial capture is never blank
renderFrame(0.8);

const startTime = performance.now();
function loop(now) {
  const elapsed = (now - startTime) / 1000 + 0.8;
  renderFrame(elapsed);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
