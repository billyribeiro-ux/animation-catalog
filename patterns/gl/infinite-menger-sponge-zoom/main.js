/**
 * Infinite Menger sponge zoom.
 *
 * A full-screen quad raymarches a scale-invariant Menger lattice: the folded cross
 * subtraction repeats at every power of three, so zooming by g = 3^fract(t) maps the
 * scene onto itself. Wrapping the exponent each period gives a seamless endless zoom
 * while a 90-degree barrel roll per period stays inside the lattice's cubic symmetry.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_RATE = 1 / 6.5; // powers of three per second
const ROLL_TURNS = 2.0; // quarter-turns of barrel roll per zoom period
const STEPS = 72; // raymarch steps
const LEVELS = 5; // recursion levels of the sponge
const RES_SCALE = 0.5; // internal render scale, CSS upscales the canvas
const FOG = 0.05; // exponential fog density down the tunnel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const zoomOut = document.querySelector('[data-zoom]');
const levelOut = document.querySelector('[data-level]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uZoomRate: { value: ZOOM_RATE },
    uTurns: { value: ROLL_TURNS },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uZoomRate;
    uniform float uTurns;
    varying vec2 vUv;

    const int STEPS = ${STEPS};
    const int LEVELS = ${LEVELS};

    mat2 rot2(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Folded cross subtraction at five scales: positive outside the lattice walls.
    float mapScene(vec3 p, out float trap) {
      float fr = fract(uTime * uZoomRate);
      float g = pow(3.0, fr);
      vec3 q = p / g;
      q.xz = rot2(fr * 1.5707963 * uTurns) * q.xz;
      float d = length(p) - 16.0;
      float s = 1.0;
      float trapAcc = 1e9;
      for (int m = 0; m < LEVELS; m++) {
        vec3 a = mod(q * s, 2.0) - 1.0;
        s *= 3.0;
        vec3 r = abs(1.0 - 3.0 * abs(a));
        float da = max(r.x, r.y);
        float db = max(r.y, r.z);
        float dc = max(r.z, r.x);
        float mn = min(da, min(db, dc));
        trapAcc = min(trapAcc, abs(mn - 1.0));
        d = max(d, (mn - 1.0) / s);
      }
      trap = trapAcc;
      return d;
    }

    vec3 normalAt(vec3 p, float t) {
      float e = 0.0035 * (1.0 + t * 0.5);
      float tr;
      vec2 k = vec2(1.0, -1.0);
      float d1 = mapScene(p + k.xyy * e, tr);
      float d2 = mapScene(p + k.yyx * e, tr);
      float d3 = mapScene(p + k.yxy * e, tr);
      float d4 = mapScene(p + k.xxx * e, tr);
      return normalize(k.xyy * d1 + k.yyx * d2 + k.yxy * d3 + k.xxx * d4);
    }

    void main() {
      vec2 uv = vUv * 2.0 - 1.0;
      uv.x *= uRes.x / uRes.y;
      float fr = fract(uTime * uZoomRate);
      vec3 ro = vec3(
        0.12 + 0.20 * sin(6.2831853 * fr),
        0.10 + 0.16 * sin(12.5663706 * fr + 1.7),
        2.75
      );
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.35 * fw);

      vec3 deep = vec3(0.020, 0.026, 0.043);
      vec3 haze = vec3(0.075, 0.095, 0.150);
      vec3 col = mix(deep, haze, smoothstep(-0.3, 1.0, uv.y));

      float t = 0.0;
      float trap = 1e9;
      float glow = 0.0;
      bool hit = false;
      for (int i = 0; i < STEPS; i++) {
        vec3 pos = ro + rd * t;
        float d = mapScene(pos, trap);
        glow += exp(-abs(d) * 26.0) * 0.05;
        if (d < 0.0007 * (1.0 + t * 0.6)) { hit = true; break; }
        t += d * 0.75;
        if (t > 17.0) break;
      }

      if (hit) {
        vec3 n = normalAt(ro + rd * t, t);
        vec3 key = normalize(vec3(0.45, 0.85, 0.30));
        float lambert = max(dot(n, key), 0.0);
        float bounce = max(dot(n, normalize(vec3(-0.5, -0.4, 0.6))), 0.0);
        float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
        float ao = 1.0;
        vec3 base = mix(vec3(0.115, 0.135, 0.180), vec3(0.240, 0.260, 0.320), lambert);
        base += vec3(0.980, 0.620, 0.290) * pow(bounce, 2.0) * 0.30;
        base += vec3(0.980, 0.660, 0.360) * smoothstep(0.55, 1.05, trap) * (0.55 + 0.9 * fres);
        float fogAmt = 1.0 - exp(-${FOG.toFixed(3)} * t * t * 0.14);
        col = mix(base, col, fogAmt);
        glow *= 0.35;
      } else {
        glow *= 0.12;
      }

      col += vec3(0.850, 0.520, 0.260) * min(glow, 0.55);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function layout() {
  const w = Math.max(2, window.innerWidth);
  const h = Math.max(2, window.innerHeight);
  renderer.setSize(Math.round(w * RES_SCALE), Math.round(h * RES_SCALE), false);
  material.uniforms.uRes.value.set(w, h);
}
window.addEventListener('resize', layout);
layout();

function formatZoom(value) {
  if (value < 1e6) return '×' + value.toFixed(1);
  return '×' + value.toExponential(2);
}

let lastZoomText = '';
renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  material.uniforms.uTime.value = seconds;
  const level = seconds * ZOOM_RATE;
  const text = formatZoom(Math.pow(3, level));
  if (text !== lastZoomText) {
    lastZoomText = text;
    zoomOut.textContent = text;
    levelOut.textContent = '3^' + level.toFixed(2);
  }
  renderer.render(scene, camera);
});

// One synchronous frame so the very first capture shows the scene, not a compiling shader.
material.uniforms.uTime.value = 0.2;
renderer.render(scene, camera);
