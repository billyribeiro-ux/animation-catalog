/**
 * Neon tube cage. Two box frames, a rotated inner frame and a spinning ring are one SDF;
 * every march step accumulates coloured emission that falls off exponentially with the
 * distance to the tubes, so the neon carries a volumetric halo and bloom with no
 * post-processing. Hue runs magenta at the floor to cyan at the ceiling and the whole cage
 * pulses gently. An emissive core shades the tube surface itself.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 72;
const GLOW_GAIN = 0.013; // emission picked up per step at the tube surface
const GLOW_FALLOFF = 7.0; // 1/world units; higher = tighter halo
const SPIN_X = 0.21; // cage tumble around x, radians per second
const SPIN_Y = 0.32; // cage spin around y, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0x050507, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: 1 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;

    const int STEPS = ${MARCH_STEPS};
    const float GLOW_GAIN = ${GLOW_GAIN.toFixed(4)};
    const float GLOW_FALLOFF = ${GLOW_FALLOFF.toFixed(2)};
    const float SPIN_X = ${SPIN_X.toFixed(3)};
    const float SPIN_Y = ${SPIN_Y.toFixed(3)};

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdBoxFrame(vec3 p, vec3 b, float e) {
      p = abs(p) - b;
      vec3 q = abs(p + e) - e;
      return min(
        min(
          length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, 0.0), 0.0),
          length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(p.y, 0.0), 0.0)
        ),
        length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(p.z, 0.0), 0.0)
      );
    }

    float sdTorus(vec3 p, vec2 t) {
      vec2 q = vec2(length(p.xz) - t.x, p.y);
      return length(q) - t.y;
    }

    vec3 neonColor(vec3 p) {
      float h = clamp(p.y * 0.28 + 0.42, 0.0, 1.0);
      return mix(vec3(1.0, 0.16, 0.55), vec3(0.15, 0.72, 1.0), h);
    }

    float mapGlow(vec3 p) {
      vec3 q = p;
      q.xz *= rot2(uTime * SPIN_Y);
      q.xy *= rot2(uTime * SPIN_X + sin(uTime * 0.4) * 0.12);
      float d = sdBoxFrame(q, vec3(1.04, 1.34, 1.04), 0.065);
      vec3 q2 = q;
      q2.xy *= rot2(0.62);
      q2.yz *= rot2(0.52);
      float d2 = sdBoxFrame(q2, vec3(0.9, 0.9, 0.9), 0.055);
      vec3 q3 = q;
      q3.yz *= rot2(uTime * 0.18);
      float d3 = sdTorus(q3, vec2(1.62, 0.045));
      return min(d, min(d2, d3));
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.003;
      return normalize(
        k.xyy * mapGlow(p + k.xyy * h) +
        k.yyx * mapGlow(p + k.yyx * h) +
        k.yxy * mapGlow(p + k.yxy * h) +
        k.xxx * mapGlow(p + k.xxx * h)
      );
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      float az = 0.14 * sin(uTime * 0.23);
      float el = 0.1 + 0.03 * sin(uTime * 0.17);
      vec3 ta = vec3(-0.85, 0.0, 0.0);
      vec3 ro = ta + 5.4 * vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.8 + rt * sc.x + up * sc.y);

      float t = 0.25;
      float m = -1.0;
      vec3 glowC = vec3(0.0);
      vec3 hitP = ro;
      for (int i = 0; i < STEPS; i++) {
        vec3 p = ro + rd * t;
        float d = mapGlow(p);
        glowC += neonColor(p) * (exp(-d * GLOW_FALLOFF) * GLOW_GAIN);
        if (d < 0.0013 * t) { m = 1.0; hitP = p; break; }
        t += d * 0.85;
        if (t > 16.0) { break; }
      }

      float pulse = 0.82 + 0.18 * sin(uTime * 2.1);
      vec3 col = vec3(0.008, 0.008, 0.011);
      if (m > 0.0) {
        vec3 n = calcNormal(hitP);
        vec3 keyDir = normalize(vec3(-0.4, 0.7, 0.5));
        col = neonColor(hitP) * (1.5 + 0.7 * clamp(dot(n, keyDir), 0.0, 1.0));
      }
      col += glowC * 2.6 * pulse;
      col = pow(col, vec3(0.4545));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(Math.max(2, Math.round(w / RES_DIV)), Math.max(2, Math.round(h / RES_DIV)), false);
  uniforms.uAspect.value = w / h;
}
window.addEventListener('resize', resize);
resize();

// One synchronous frame so the shaders are compiled before the first capture.
uniforms.uTime.value = 0.5;
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  if (readout) {
    const total = 23 * 3600 + Math.floor(t);
    const hh = String(Math.floor(total / 3600) % 24).padStart(2, '0');
    const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    readout.textContent = `${hh}:${mm}:${ss}`;
  }
  renderer.render(scene, camera);
});
