/**
 * Raymarched turning gears.
 *
 * A full-screen quad marches a distance field of three meshed spur gears on light paper.
 * Each wheel is a polar-toothed disc: the radius is modulated by a cosine in the angle,
 * smoothstepped into trapezoidal teeth, cut with a bore and a hub, and the trio is phased so
 * the teeth interleave as they turn at a 1 : 2 : 2 ratio. Static rods pass through the bores
 * and a faint dial is drawn in screen space behind the mechanism. All motion is a pure
 * function of the clock; the buffer renders at RENDER_SCALE and CSS upscales it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_A = 0.5; // rad/s of the large wheel; the small ones run at twice that
const TEETH_A = 12; // teeth on the large wheel
const TEETH_B = 6; // teeth on wheel B
const TEETH_C = 6; // teeth on wheel C
const RADIUS_A = 1.18; // pitch radius of wheel A
const RADIUS_B = 0.63; // pitch radius of wheels B and C
const TOOTH = 0.13; // tooth height above the pitch radius
const DEPTH = 0.3; // half thickness of each wheel
const STEPS = 60; // raymarch step budget
const RENDER_SCALE = 0.45; // raymarch buffer scale; CSS upscales the canvas
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const angReadout = document.querySelector('[data-ang]');

// Lay the wheels out on a triangle and phase them so teeth meet valleys.
const thetaAB = 0.35;
const thetaBC = 2.55;
const distAB = RADIUS_A + RADIUS_B - TOOTH * 0.9;
const distBC = RADIUS_B + RADIUS_B - TOOTH * 0.9;
const A = { x: -0.55, y: -0.28 };
const B = { x: A.x + distAB * Math.cos(thetaAB), y: A.y + distAB * Math.sin(thetaAB) };
const C = { x: B.x + distBC * Math.cos(thetaBC), y: B.y + distBC * Math.sin(thetaBC) };
const PHASE_B = thetaAB + (Math.PI * 5) / 6;
const PHASE_C = thetaBC + (Math.PI * 5) / 6 + PHASE_B;

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
stage.appendChild(renderer.domElement);

const uniforms = {
  uRes: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uPosA: { value: new THREE.Vector3(A.x, A.y, 0) },
  uPosB: { value: new THREE.Vector3(B.x, B.y, 0) },
  uPosC: { value: new THREE.Vector3(C.x, C.y, 0) },
  uAngA: { value: 0 },
  uAngB: { value: 0 },
  uAngC: { value: 0 },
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
    uniform vec3 uPosA;
    uniform vec3 uPosB;
    uniform vec3 uPosC;
    uniform float uAngA;
    uniform float uAngB;
    uniform float uAngC;
    const float RA = ${RADIUS_A.toFixed(2)};
    const float RB = ${RADIUS_B.toFixed(2)};
    const float RC = ${RADIUS_B.toFixed(2)};
    const float TA = ${TEETH_A.toFixed(1)};
    const float TB = ${TEETH_B.toFixed(1)};
    const float TC = ${TEETH_C.toFixed(1)};
    const float TOOTH = ${TOOTH.toFixed(2)};
    const float DEPTH = ${DEPTH.toFixed(2)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdGear(vec3 p, float rad, float teeth, float ang) {
      p.xy = rot(ang) * p.xy;
      float r = length(p.xy);
      float a = atan(p.y, p.x);
      float outer = rad + TOOTH * smoothstep(-0.25, 0.25, cos(a * teeth));
      float d2 = r - outer;
      float dz = abs(p.z) - DEPTH;
      float hub = max(r - 0.52, abs(p.z) - DEPTH - 0.09);
      float d = min(max(d2, dz), hub);
      return max(d, 0.34 - r);
    }

    float rod(vec3 p, vec2 c) {
      return max(length(p.xy - c) - 0.15, abs(p.z) - 0.6);
    }

    float map(vec3 p, out float mid) {
      mid = 0.0;
      vec3 qa = p - uPosA;
      float ba = length(qa.xy) - 1.42;
      float d;
      if (ba > 0.5) {
        d = ba;
      } else {
        d = sdGear(qa, RA, TA, uAngA);
      }
      vec3 qb = p - uPosB;
      float bb = length(qb.xy) - 0.87;
      if (bb < d) {
        if (bb > 0.5) {
          d = bb;
        } else {
          d = sdGear(qb, RB, TB, uAngB);
          mid = 1.0;
        }
      }
      vec3 qc = p - uPosC;
      float bc = length(qc.xy) - 0.87;
      if (bc < d) {
        if (bc > 0.5) {
          d = bc;
        } else {
          d = sdGear(qc, RC, TC, uAngC);
          mid = 2.0;
        }
      }
      float rd3 = min(rod(p, uPosA.xy), min(rod(p, uPosB.xy), rod(p, uPosC.xy)));
      if (rd3 < d) { d = rd3; mid = 3.0; }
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
        float h = 0.05 + 0.16 * float(i);
        occ += (h - map(p + n * h, m)) * sca;
        sca *= 0.65;
      }
      return clamp(1.0 - 1.4 * occ, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(0.30 + 0.22 * sin(uTime * 0.18), 0.42 + 0.14 * sin(uTime * 0.13), 4.9);
      vec3 fw = normalize(vec3(-0.35, 0.02, 0.0) - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.55 * fw);
      float t = 0.0;
      float mid = -1.0;
      float m;
      for (int i = 0; i < ${STEPS}; i++) {
        float d = map(ro + rd * t, m);
        if (d < 0.0012 * t + 0.0008) { mid = m; break; }
        t += d * 0.95;
        if (t > 14.0) break;
      }
      // Paper backdrop with a faint dial drawn in screen space.
      vec2 suv = uv - vec2(0.04, 0.08);
      float rr = length(suv);
      vec3 bg = mix(vec3(0.902, 0.878, 0.824), vec3(0.794, 0.765, 0.702), smoothstep(0.15, 1.7, rr));
      float ang = atan(suv.y, suv.x);
      float ring = smoothstep(0.020, 0.008, abs(rr - 1.44));
      float ticks = smoothstep(0.034, 0.018, abs(rr - 1.44)) * step(0.966, cos(ang * 48.0));
      bg *= 1.0 - 0.18 * ring - 0.10 * ticks;
      vec3 col = bg;
      if (mid > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = normalAt(pos);
        float occ = ao(pos, n);
        vec3 ld = normalize(vec3(-0.42, 0.82, 0.50));
        float dif = clamp(dot(n, ld), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), ld), 0.0, 1.0), 30.0);
        vec3 alb = mid < 0.5 ? vec3(0.135, 0.140, 0.155)
                 : mid < 1.5 ? vec3(0.565, 0.315, 0.145)
                 : mid < 2.5 ? vec3(0.290, 0.275, 0.250)
                 : vec3(0.500, 0.485, 0.450);
        float gloss = mid < 0.5 ? 0.50 : (mid < 1.5 ? 0.90 : (mid < 2.5 ? 0.30 : 0.45));
        vec3 lin = vec3(1.00, 0.98, 0.92) * (0.40 + 0.60 * dif) + vec3(0.86, 0.90, 1.00) * (0.5 + 0.5 * n.y) * 0.22;
        lin *= occ;
        col = alb * lin + vec3(1.00, 0.95, 0.85) * spe * gloss * occ;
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
  uniforms.uAngA.value = t * SPEED_A;
  uniforms.uAngB.value = PHASE_B - (t * SPEED_A * TEETH_A) / TEETH_B;
  uniforms.uAngC.value = -(uniforms.uAngB.value * TEETH_B) / TEETH_C + PHASE_C;
  angReadout.textContent = `${String(Math.round((uniforms.uAngA.value * 180 / Math.PI) % 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});
