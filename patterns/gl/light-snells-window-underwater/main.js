/**
 * Snell's window. Every pixel of a fullscreen shader fires a ray from an underwater camera
 * toward the surface plane, tilts the surface normal with a field of travelling waves, and
 * refracts water-to-air. Rays inside the critical angle land on a bright sky with a sun (the
 * window); rays past it totally internally reflect the deep, which leaves a dark, wobbling
 * border and a bright caustic rim where the two cases meet.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_AMPLITUDE = 0.17; // how strongly passing waves warp the rim of the window
const SWELL_SPEED = 1.0; // multiplier on the wave field's travel speed
const RAY_STRENGTH = 0.55; // brightness of the underwater god rays
const MOTE_DENSITY = 1.0; // amount of suspended particles drifting in the light
const SUN_DIRECTION = new THREE.Vector3(0.3, 0.9, -0.26).normalize();
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const swellEl = document.querySelector('[data-swell]');
const tempEl = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uWaveAmp: { value: WAVE_AMPLITUDE },
  uSwell: { value: SWELL_SPEED },
  uIor: { value: 1.33 },
  uRay: { value: RAY_STRENGTH },
  uMotes: { value: MOTE_DENSITY },
  uSunDir: { value: SUN_DIRECTION },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAspect;
      uniform float uWaveAmp;
      uniform float uSwell;
      uniform float uIor;
      uniform float uRay;
      uniform float uMotes;
      uniform vec3 uSunDir;

      float waveH(vec2 q, float t) {
        float h = 0.0;
        h += 0.50 * sin(q.x * 2.9 + t * 1.30);
        h += 0.36 * sin(q.x * 1.6 + q.y * 2.2 + t * 1.05);
        h += 0.28 * sin(q.x * 4.3 - q.y * 1.1 - t * 1.80);
        h += 0.22 * sin(q.x * 1.3 + q.y * 5.4 + t * 2.20);
        h += 0.15 * sin(q.x * 7.9 + q.y * 7.1 + t * 3.10);
        return h;
      }

      vec3 waveN(vec2 q, float t, float amp) {
        float e = 0.05;
        float hx = waveH(q + vec2(e, 0.0), t) - waveH(q - vec2(e, 0.0), t);
        float hz = waveH(q + vec2(0.0, e), t) - waveH(q - vec2(0.0, e), t);
        return normalize(vec3(-hx / (2.0 * e) * amp, 1.0, -hz / (2.0 * e) * amp));
      }

      vec3 skyLook(vec3 d) {
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(vec3(1.00, 0.87, 0.68), vec3(0.36, 0.60, 0.86), smoothstep(0.02, 0.75, up));
        float s = max(dot(d, uSunDir), 0.0);
        c += vec3(1.00, 0.93, 0.80) * pow(s, 240.0) * 3.4;
        c += vec3(1.00, 0.86, 0.62) * pow(s, 7.0) * 0.30;
        return c;
      }

      vec3 deepLook(vec3 d) {
        float dn = clamp(0.5 - d.y * 0.6, 0.0, 1.0);
        vec3 c = mix(vec3(0.050, 0.210, 0.255), vec3(0.012, 0.075, 0.115), dn);
        float beam = pow(max(dot(d, uSunDir), 0.0), 16.0);
        float shafts = 0.55 + 0.45 * sin(atan(d.z, d.x) * 7.0 + uTime * 0.6);
        c += vec3(0.26, 0.70, 0.76) * beam * (0.30 + 0.70 * shafts) * uRay;
        return c;
      }

      float specks(vec2 uv, float scale, float t, float size) {
        vec2 g = uv * scale + vec2(sin(t * 0.30) * 0.06, -t * 0.020);
        vec2 id = floor(g);
        vec2 f = fract(g);
        float rnd = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
        vec2 c = vec2(fract(rnd * 17.13), fract(rnd * 53.71));
        float d = length(f - c);
        float tw = 0.55 + 0.45 * sin(t * (1.5 + rnd * 2.0) + rnd * 40.0);
        return smoothstep(size, 0.0, d) * tw * step(0.35, rnd);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        p.x *= uAspect;
        vec3 dir = normalize(vec3(p.x * 0.55, 1.0, p.y * 0.55 - 0.50));
        float t = uTime * uSwell;

        vec2 q = dir.xz * (1.0 / max(dir.y, 0.10)) * 0.55;
        vec3 n = waveN(q, t, uWaveAmp);
        float cosI = clamp(dot(dir, n), 0.0, 1.0);
        vec3 nDown = -n;
        vec3 refr = refract(dir, nDown, uIor);
        vec3 refl = reflect(dir, nDown);

        float cosC = 1.0 / uIor;
        float rim = 1.0 - smoothstep(0.0, 0.10, abs(cosI - cosC));

        vec3 color;
        if (dot(refr, refr) < 0.0001) {
          color = deepLook(normalize(refl));
          color += vec3(0.45, 0.78, 0.82) * rim * rim * 0.9;
        } else {
          color = skyLook(normalize(refr));
          color *= vec3(0.74, 0.94, 0.97);
          color += vec3(0.50, 0.85, 0.88) * rim * rim * 0.75;
        }
        color = mix(color, deepLook(dir), 0.06);

        float m = specks(vUv, 26.0, uTime, 0.10) * 0.20 + specks(vUv, 44.0, uTime * 1.1, 0.07) * 0.12;
        color += vec3(0.65, 0.85, 0.90) * m * uMotes;

        float vig = 1.0 - 0.40 * dot(p * 0.55, p * 0.55);
        color *= clamp(vig, 0.0, 1.0);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  })
);
quad.frustumCulled = false;
scene.add(quad);

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const t = now / 1000;
  uniforms.uTime.value = t;
  // Swells come and go: the rim warps more when a larger wave train is overhead.
  uniforms.uWaveAmp.value =
    WAVE_AMPLITUDE * (0.55 + 0.45 * Math.sin(t * 0.21) * Math.sin(t * 0.09 + 1.3));
  if (swellEl) swellEl.textContent = `${(0.52 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.55))).toFixed(2)} m`;
  if (tempEl) tempEl.textContent = `${(9.1 + 0.2 * Math.sin(t * 0.15)).toFixed(1)} °C`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
