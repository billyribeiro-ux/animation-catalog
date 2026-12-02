/**
 * Raymarched knots and tori.
 *
 * A full-screen quad marches a signed distance field of three interlocked tori — a chain
 * link. One ring lies horizontal; two upright rings, hoisted by LIFT, pass through its hole
 * and over its rim with a calculated clearance, so the trio reads as linked metal and each
 * torus costs one line of SDF. The whole link turns slowly about its vertical axis while the
 * camera circles it. Lighting is a warm key, cool sky fill, amber rim and a three-tap
 * ambient occlusion, fogged into the studio backdrop. Every frame is a pure function of the
 * clock; the buffer renders at RENDER_SCALE and CSS upscales it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.22; // rad/s the camera circles the link
const ORBIT_RADIUS = 6.1; // camera distance from the origin
const SELF_SPIN = 0.31; // rad/s the upright rings swing around the link's axis
const RING_R = 1.0; // major radius of every ring
const TUBE = 0.16; // tube radius of every ring
const LIFT = 0.8; // height of the upright rings' centres
const STEPS = 64; // raymarch step budget
const RENDER_SCALE = 0.45; // raymarch buffer scale; CSS upscales the canvas
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const az = document.querySelector('[data-az]');

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
stage.appendChild(renderer.domElement);

const uniforms = {
  uRes: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uYaw: { value: 0.55 },
  uPitch: { value: 0.16 },
  uSpin: { value: 0 },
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
    uniform float uYaw;
    uniform float uPitch;
    uniform float uSpin;
    const float RING_R = ${RING_R.toFixed(2)};
    const float TUBE = ${TUBE.toFixed(2)};
    const float LIFT = ${LIFT.toFixed(2)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Horizontal ring in the xy plane.
    float sdRingA(vec3 p) {
      return length(vec2(length(p.xy) - RING_R, p.z)) - TUBE;
    }

    // Upright ring in the yz plane, hoisted by LIFT so it threads the horizontal ring.
    float sdRingB(vec3 p) {
      return length(vec2(length(vec2(p.y, p.z - LIFT)) - RING_R, p.x)) - TUBE;
    }

    // Upright ring in the zx plane, hoisted the same way.
    float sdRingC(vec3 p) {
      return length(vec2(length(vec2(p.x, p.z - LIFT)) - RING_R, p.y)) - TUBE;
    }

    float map(vec3 p, out float mid) {
      vec3 k = p;
      k.xy = rot(uSpin) * k.xy;
      float bound = length(k - vec3(0.0, 0.0, LIFT * 0.5)) - 1.56;
      if (bound > 0.5) { mid = 0.0; return bound; }
      float d = sdRingA(k);
      float b = sdRingB(k);
      if (b < d) { d = b; mid = 1.0; }
      float c = sdRingC(k);
      if (c < d) { d = c; mid = 2.0; }
      return d;
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.0018, -0.0018);
      float m;
      return normalize(e.xyy * map(p + e.xyy, m) + e.yyx * map(p + e.yyx, m) + e.yxy * map(p + e.yxy, m) + e.xxx * map(p + e.xxx, m));
    }

    float ao(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      float m;
      for (int i = 0; i < 3; i++) {
        float h = 0.05 + 0.16 * float(i);
        occ += (h - map(p + n * h, m)) * sca;
        sca *= 0.65;
      }
      return clamp(1.0 - 1.4 * occ, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(cos(uPitch) * sin(uYaw), sin(uPitch), cos(uPitch) * cos(uYaw)) * ${ORBIT_RADIUS.toFixed(1)};
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.65 * fw);
      float t = 0.0;
      float mid = -1.0;
      float m;
      for (int i = 0; i < ${STEPS}; i++) {
        float d = map(ro + rd * t, m);
        if (d < 0.0013 * t + 0.0009) { mid = m; break; }
        t += d;
        if (t > 26.0) break;
      }
      float f = pow(max(0.0, 1.0 - 0.42 * length(uv)), 2.0);
      vec3 bg = mix(vec3(0.045, 0.040, 0.035), vec3(0.145, 0.125, 0.102), f);
      vec3 col = bg;
      if (mid > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = normalAt(pos);
        float occ = ao(pos, n);
        vec3 ld = normalize(vec3(0.5, 0.75, 0.42));
        float dif = clamp(dot(n, ld), 0.0, 1.0);
        float bnc = clamp(0.4 - 0.4 * n.y, 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), ld), 0.0, 1.0), 44.0);
        float rim = pow(clamp(1.0 + dot(n, rd), 0.0, 1.0), 3.0);
        vec3 alb = mid < 0.5 ? vec3(0.70, 0.47, 0.20) : (mid < 1.5 ? vec3(0.58, 0.60, 0.64) : vec3(0.64, 0.34, 0.18));
        float gloss = mid < 0.5 ? 1.0 : (mid < 1.5 ? 1.2 : 0.9);
        vec3 lin = vec3(0.0);
        lin += vec3(1.30, 1.10, 0.88) * dif * 1.05;
        lin += vec3(0.24, 0.22, 0.26) * (0.55 + 0.45 * n.y);
        lin += vec3(0.30, 0.22, 0.14) * bnc * 0.6;
        lin += vec3(1.10, 0.62, 0.30) * rim * 0.55;
        lin *= occ;
        col = alb * lin + vec3(1.25, 1.05, 0.82) * spe * gloss * occ;
        float fg = 1.0 - exp(-0.0022 * t * t);
        col = mix(col, bg, clamp(fg, 0.0, 1.0));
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
  uniforms.uYaw.value = 0.55 + t * ORBIT_SPEED;
  uniforms.uPitch.value = 0.16 + 0.09 * Math.sin(t * 0.11);
  uniforms.uSpin.value = t * SELF_SPIN;
  az.textContent = `${String(Math.round((uniforms.uYaw.value * 180 / Math.PI) % 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});
