/**
 * Raymarched SDF gears. One fullscreen fragment shader sphere-traces three extruded gear
 * profiles: tooth counts 12, 24 and 8, all sharing the same module, so the wheel turns at
 * half the pinion's rate and the idler at one and a half, with phases chosen so teeth enter
 * gaps. Shading is metallic (procedural studio environment reflection) with a soft-shadow
 * march toward the key light that gives contact shadows where the teeth and the floor meet.
 *
 * Rendered at reduced internal resolution and scaled by CSS — the pixel budget of software
 * WebGL does not cover full-resolution raymarching.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DRIVE_RATE = 1.0; // rad/s of the 12-tooth pinion
const RES_SCALE = 0.45; // internal render scale; CSS scales the canvas back up
const STEPS = 56; // sphere-tracing steps along the primary ray
const SHADOW_STEPS = 10; // steps of the soft contact-shadow march
const TEETH_A = 12; // drive pinion
const TEETH_B = 24; // driven wheel — half the pinion speed
const TEETH_C = 8; // idler — one and a half times the pinion speed
const MODULE = 0.2; // pitch radius = MODULE * teeth / 2
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
const size = () => ({
  w: Math.max(2, Math.round(window.innerWidth * RES_SCALE)),
  h: Math.max(2, Math.round(window.innerHeight * RES_SCALE)),
});
renderer.setSize(size().w, size().h, false);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(size().w, size().h) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;

    const float TAU = 6.28318530718;

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float toothWave(float ang, float teeth, float phase) {
      float w = cos(ang * teeth + phase);
      return smoothstep(-0.3, 0.3, w) - 0.5;
    }

    // One extruded gear: pitch circle plus square-ish teeth, a bore and a hub boss.
    float gear(vec3 p, vec3 c, float rotA, float teeth, float rPitch, float toothH, float halfW, float phase) {
      vec3 q = p - c;
      q.xy = rot2(rotA) * q.xy;
      float ang = atan(q.y, q.x);
      float r = length(q.xy);
      float prof = r - (rPitch + toothH * toothWave(ang, teeth, phase));
      float slab = abs(q.z) - halfW;
      float d = max(prof, slab);
      d = max(d, 0.16 - r);
      float hub = max(r - 0.34, abs(q.z) - (halfW + 0.16));
      return min(d, hub);
    }

    float axle(vec3 p, vec3 c, float rad, float halfLen) {
      vec3 q = p - c;
      return max(length(q.xy) - rad, abs(q.z) - halfLen);
    }

    // x: distance, y: material id (1 brass, 2 steel, 3 copper, 4 axle, 5 floor)
    vec2 mapScene(vec3 p) {
      float aA = uTime * ${DRIVE_RATE.toFixed(3)};
      float aB = -uTime * ${(DRIVE_RATE / 2).toFixed(3)};
      float aC = -uTime * ${(DRIVE_RATE * 1.5).toFixed(3)};
      float rA = ${(MODULE * TEETH_A / 2).toFixed(3)};
      float rB = ${(MODULE * TEETH_B / 2).toFixed(3)};
      float rC = ${(MODULE * TEETH_C / 2).toFixed(3)};
      float dA = gear(p, vec3(-1.8, -0.1, 0.0), aA, ${TEETH_A}.0, rA, 0.24, 0.16, 0.0);
      float dB = gear(p, vec3(1.8, -0.1, 0.0), aB, ${TEETH_B}.0, rB, 0.26, 0.15, 3.14159);
      float dC = gear(p, vec3(-1.8, 1.9, 0.0), aC, ${TEETH_C}.0, rC, 0.22, 0.13, 3.14159);
      vec2 out2 = vec2(dA, 1.0);
      if (dB < out2.x) out2 = vec2(dB, 2.0);
      if (dC < out2.x) out2 = vec2(dC, 3.0);
      float dx1 = axle(p, vec3(-1.8, -0.1, 0.0), 0.1, 0.42);
      if (dx1 < out2.x) out2 = vec2(dx1, 4.0);
      float dx2 = axle(p, vec3(1.8, -0.1, 0.0), 0.1, 0.4);
      if (dx2 < out2.x) out2 = vec2(dx2, 4.0);
      float dx3 = axle(p, vec3(-1.8, 1.9, 0.0), 0.09, 0.36);
      if (dx3 < out2.x) out2 = vec2(dx3, 4.0);
      float dFl = p.y + 1.35;
      if (dFl < out2.x) out2 = vec2(dFl, 5.0);
      return out2;
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0016, -0.0016);
      float d1 = mapScene(p + e.xyy).x;
      float d2 = mapScene(p + e.yyx).x;
      float d3 = mapScene(p + e.yxy).x;
      float d4 = mapScene(p + e.xxx).x;
      return normalize(e.xyy * d1 + e.yyx * d2 + e.yxy * d3 + e.xxx * d4);
    }

    float softShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.06;
      for (int i = 0; i < ${SHADOW_STEPS}; i++) {
        float h = mapScene(ro + rd * t).x;
        res = min(res, 9.0 * h / t);
        t += clamp(h, 0.03, 0.4);
        if (res < 0.04 || t > 6.5) break;
      }
      return clamp(res, 0.0, 1.0);
    }

    float calcAO(vec3 p, vec3 n) {
      float a = clamp(mapScene(p + n * 0.09).x / 0.09, 0.0, 1.0);
      float b = clamp(mapScene(p + n * 0.3).x / 0.3, 0.0, 1.0);
      float c = clamp(mapScene(p + n * 0.75).x / 0.75, 0.0, 1.0);
      return 0.25 + 0.75 * (0.5 * a + 0.3 * b + 0.2 * c);
    }

    vec3 envLight(vec3 d) {
      float up = smoothstep(-0.9, 0.9, d.y);
      vec3 c = mix(vec3(0.085, 0.09, 0.11), vec3(0.24, 0.25, 0.28), up);
      // softbox behind the viewer so camera-facing metal reads bright metal
      c += vec3(0.34, 0.36, 0.4) * smoothstep(-0.25, 0.85, d.z);
      float strip = smoothstep(0.4, 0.5, d.y) * smoothstep(0.78, 0.66, d.y);
      strip *= smoothstep(-1.0, -0.1, d.x) * smoothstep(1.0, 0.15, d.x);
      c += vec3(1.0, 0.96, 0.9) * strip * 2.1;
      c += vec3(1.0, 0.85, 0.6) * smoothstep(0.72, 0.97, dot(d, normalize(vec3(-0.5, 0.6, 0.45)))) * 2.0;
      c += vec3(0.45, 0.62, 0.95) * smoothstep(0.8, 0.98, dot(d, normalize(vec3(0.7, 0.25, -0.55)))) * 1.2;
      return c;
    }

    void main() {
      vec2 sc = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(sin(uTime * 0.09) * 2.2, 1.7 + 0.3 * sin(uTime * 0.06), 7.3 - 0.5 * sin(uTime * 0.05));
      vec3 ta = vec3(0.0, 0.5, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 ri = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, ri);
      vec3 rd = normalize(fw * 1.75 + ri * sc.x + up * sc.y);

      float t = 0.1;
      float id = -1.0;
      float steps = 0.0;
      for (int i = 0; i < ${STEPS}; i++) {
        vec3 p = ro + rd * t;
        vec2 h = mapScene(p);
        if (h.x < 0.0012 * t + 0.0008) {
          id = h.y;
          break;
        }
        t += h.x * 0.75;
        steps += 1.0;
        if (t > 16.0) break;
      }

      vec3 col;
      if (id > 0.0) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
        float ao = calcAO(p, n);
        float fres = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
        vec3 R = reflect(rd, n);
        vec3 env = envLight(normalize(R));
        if (id > 4.5) {
          float shadow = softShadow(p + n * 0.02, L);
          float key = max(dot(n, L), 0.0) * shadow;
          col = vec3(0.16, 0.17, 0.2) * (0.3 + key * 1.1) * ao + envLight(normalize(n + vec3(0.0, 0.4, 0.0))) * 0.05;
        } else {
          vec3 alb = id < 1.5 ? vec3(0.72, 0.5, 0.2) : id < 2.5 ? vec3(0.42, 0.45, 0.5) : id < 3.5 ? vec3(0.66, 0.37, 0.22) : vec3(0.16, 0.17, 0.2);
          float shadow = softShadow(p + n * 0.02, L);
          vec3 F0 = id < 4.5 ? alb : vec3(0.05);
          vec3 spec = env * (F0 + (vec3(1.0) - F0) * fres);
          float diff = max(dot(n, L), 0.0) * shadow;
          float metal = id < 4.5 ? 1.0 : 0.0;
          col = spec * (0.55 + 0.45 * ao) + alb * diff * (1.0 - metal * 0.62) * vec3(1.0, 0.9, 0.76) * 0.85 * ao + envLight(normalize(n + vec3(0.0, 0.5, 0.0))) * 0.045 * ao;
        }
      } else {
        float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
        col = mix(vec3(0.05, 0.055, 0.07), vec3(0.13, 0.14, 0.17), pow(h, 1.4));
      }

      // step-count glow rims the silhouette of the far gear
      col += vec3(0.2, 0.24, 0.32) * pow(steps / ${STEPS}.0, 2.0) * 0.3;
      col = col / (1.0 + col * 0.55);
      float vig = smoothstep(1.6, 0.4, length(vUv - 0.5));
      col *= 0.72 + 0.28 * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

const TAU_J = Math.PI * 2;
function frame(now) {
  const t = now / 1000;
  material.uniforms.uTime.value = t;
  const deg = Math.round(((t * DRIVE_RATE) % 1) * 360);
  angleEl.textContent = `${String(deg % 360).padStart(3, '0')}°`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const s = size();
  renderer.setSize(s.w, s.h, false);
  material.uniforms.uRes.value.set(s.w, s.h);
});
