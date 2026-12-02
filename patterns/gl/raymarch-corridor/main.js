/**
 * An endless raymarched corridor.
 *
 * A full-screen quad marches a distance field of rectangular rib frames repeated along z
 * with a modulus, so the corridor is infinite with no geometry to maintain: the whole world
 * slides toward the camera at SPEED and each module turns by TWIST radians, winding the
 * passage into a slow helix. Two interleaved frame sets give the walls depth; cyan chase
 * strips and sparse red service lamps are emissive bands on the main ribs. Fog to black is
 * what sells the endlessness. Everything is a pure function of the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 5.5; // metres per second the spine slides past the camera
const MODULE = 4.0; // spacing between main ribs
const TWIST = 0.16; // radians each module turns, winding the corridor into a helix
const PULSE = 4.0; // chase-light cycles per second
const STEPS = 56; // raymarch step budget
const RENDER_SCALE = 0.45; // raymarch buffer scale; CSS upscales the canvas
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rib = document.querySelector('[data-rib]');

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
stage.appendChild(renderer.domElement);

const uniforms = {
  uRes: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uOffset: { value: 0 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uOffset;
    const float MODULE = ${MODULE.toFixed(1)};
    const float TWIST = ${TWIST.toFixed(2)};
    const float PULSE = ${PULSE.toFixed(1)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float hash11(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }

    float sdBoxFrame(vec3 p, vec3 b, float e) {
      p = abs(p) - b;
      vec3 q = abs(p + e) - e;
      float d1 = length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0);
      float d2 = length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0);
      float d3 = length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0);
      return min(d1, min(d2, d3));
    }

    float rib(vec3 p, float shift, vec3 b, float e) {
      float z = p.z + uOffset + shift;
      float idx = floor(z / MODULE);
      vec3 q = p;
      q.z = mod(z, MODULE) - MODULE * 0.5;
      q.xy = rot(idx * TWIST) * q.xy;
      return sdBoxFrame(q, b, e);
    }

    float map(vec3 p, out float mid) {
      mid = 0.0;
      float d = rib(p, 0.0, vec3(1.42, 1.78, 0.12), 0.15);
      float d2 = rib(p, MODULE * 0.5, vec3(1.50, 1.84, 0.09), 0.075) - 0.012;
      if (d2 < d) { d = d2; mid = 1.0; }
      return d;
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.002, -0.002);
      float m;
      return normalize(e.xyy * map(p + e.xyy, m) + e.yyx * map(p + e.yyx, m) + e.yxy * map(p + e.yxy, m) + e.xxx * map(p + e.xxx, m));
    }

    float ao(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      float m;
      for (int i = 0; i < 3; i++) {
        float h = 0.06 + 0.22 * float(i);
        occ += (h - map(p + n * h, m)) * sca;
        sca *= 0.62;
      }
      return clamp(1.0 - 1.35 * occ, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      uv.xy = rot(sin(uTime * 0.15) * 0.16) * uv;
      vec3 ro = vec3(sin(uTime * 0.40) * 0.20, cos(uTime * 0.31) * 0.14, 0.0);
      float yaw = sin(uTime * 0.23) * 0.26;
      float pit = sin(uTime * 0.17) * 0.10;
      vec3 fw = normalize(vec3(sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.5 * fw);
      float t = 0.0;
      float mid = -1.0;
      float m;
      for (int i = 0; i < ${STEPS}; i++) {
        float d = map(ro + rd * t, m);
        if (d < 0.0014 * t + 0.0008) { mid = m; break; }
        t += d * 0.95;
        if (t > 42.0) break;
      }
      vec3 col = vec3(0.006, 0.007, 0.010);
      if (mid > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = normalAt(pos);
        float occ = ao(pos, n);
        // Emissive bands recompute the main rib's local frame.
        float z = pos.z + uOffset;
        float idx = floor(z / MODULE);
        vec3 q = pos;
        q.z = mod(z, MODULE) - MODULE * 0.5;
        q.xy = rot(idx * TWIST) * q.xy;
        float band = smoothstep(0.12, 0.03, abs(abs(q.y) - 1.60)) * step(abs(q.x), 1.26) * step(abs(q.z), 0.32);
        float chase = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * PULSE * 6.2831 - idx * 1.25));
        vec3 emis = vec3(0.55, 0.85, 1.0) * band * chase * 1.7;
        float corner = length(vec2(abs(q.x) - 1.28, abs(q.y) - 1.66));
        float lamp = smoothstep(0.09, 0.02, corner) * step(hash11(idx), 0.45) * step(abs(q.z), 0.12);
        emis += vec3(1.0, 0.14, 0.10) * lamp * (0.55 + 0.45 * sin(uTime * 3.0 + idx * 2.0));
        float hl = clamp(dot(n, -rd), 0.0, 1.0);
        float att = 1.0 / (1.0 + 0.045 * t * t);
        vec3 alb = mid < 0.5 ? vec3(0.155, 0.160, 0.175) : vec3(0.100, 0.105, 0.120);
        col = alb * (vec3(0.50, 0.60, 0.78) * hl * att * 1.5 + vec3(0.05, 0.06, 0.085)) * occ;
        col += emis * (0.45 + 0.55 * occ);
        float fog = 1.0 - exp(-0.026 * t * t);
        col = mix(col, vec3(0.006, 0.007, 0.010), clamp(fog, 0.0, 1.0));
        col += emis * exp(-0.06 * t) * 0.35;
        col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
      }
      col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function layout() {
  const w = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
}
window.addEventListener('resize', layout);
layout();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  uniforms.uOffset.value = t * SPEED;
  rib.textContent = String(Math.floor(t * SPEED / MODULE)).padStart(3, '0');
  renderer.render(scene, camera);
});
