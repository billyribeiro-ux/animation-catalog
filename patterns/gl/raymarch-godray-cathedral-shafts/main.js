/**
 * Volumetric light shafts streaming through an occluded rose window.
 *
 * The window is a plane at z = 0 carrying a procedural rose mask: a disc with a stone
 * frame, twelve lead spokes that widen toward the rim, three concentric lead rings and a
 * solid hub, all blended with smoothsteps so the edges stay soft. Light travels into the
 * room along a fixed direction; every volume sample traces its light ray back to that
 * plane and is lit only where the mask is open, so the occluder carves the shafts. The
 * glass is coloured by angle and radius, and the shafts inherit that tint, which is what
 * makes them read as stained glass rather than white fog. A drifting FBM dust term and a
 * slow flicker animate the air. The primary ray is also intersected with the window plane
 * (the glowing glass itself, with dark lead lines) and the floor (stone pools of the same
 * mask), all composited with the front-to-back transmittance of the shafts.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS upscales the canvas
const LIGHT_DIR = [0.16, -0.38, 1.0]; // direction the light travels, through the window into the room
const SHAFT_GAIN = 0.6; // overall brightness of the shafts
const DUST_AMT = 0.9; // strength of the drifting dust modulation
const FLICKER = 0.08; // depth of the slow light flicker
// STEPS, WR, FLOOR_Y, CEIL_Y and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const luxEl = document.querySelector('[data-lux]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uLightDir: { value: new THREE.Vector3(...LIGHT_DIR).normalize() },
  uGain: { value: SHAFT_GAIN },
  uDust: { value: DUST_AMT },
  uFlicker: { value: FLICKER },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec3 uLightDir;
    uniform float uGain;
    uniform float uDust;
    uniform float uFlicker;

    const int STEPS = 56;
    const float WR = 1.18;
    const vec2 WCEN = vec2(0.0, 0.22);
    const float FLOOR_Y = -1.55;
    const float CEIL_Y = 2.8;
    const float FOCAL = 1.12;
    const float TAU = 6.2831853;

    float hash12(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float vnoise2(vec2 x) {
      vec2 i = floor(x);
      vec2 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2s(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        s += a * vnoise2(p);
        p = p * 2.23 + vec2(7.3, 11.1);
        a *= 0.5;
      }
      return s;
    }

    // 1 where glass is open, 0 where stone or lead blocks the light.
    float roseMask(vec2 q) {
      vec2 d = q - WCEN;
      float r = length(d) / WR;
      if (r > 1.0) return 0.0;
      float ang = atan(d.y, d.x);
      float m = smoothstep(1.0, 0.965, r); // stone frame band
      float sect = mod(ang, TAU / 12.0) - TAU / 24.0; // distance to nearest spoke centre
      float sw = 0.016 + 0.05 * r; // spokes widen toward the rim
      float spoke = 1.0 - smoothstep(sw * 0.45, sw, abs(sect));
      float ringBar = 0.0;
      ringBar = max(ringBar, 1.0 - smoothstep(0.008, 0.02, abs(r - 0.34)));
      ringBar = max(ringBar, 1.0 - smoothstep(0.008, 0.02, abs(r - 0.62)));
      ringBar = max(ringBar, 1.0 - smoothstep(0.010, 0.024, abs(r - 0.87)));
      float hub = smoothstep(0.015, 0.05, r);
      m *= hub * (1.0 - spoke) * (1.0 - ringBar);
      return clamp(m, 0.0, 1.0);
    }

    // Stained-glass tint by angle and radius.
    vec3 glassColor(vec2 q) {
      vec2 d = q - WCEN;
      float r = length(d) / WR;
      float ang = atan(d.y, d.x);
      float k1 = 0.5 + 0.5 * cos(ang * 6.0 + r * 9.0);
      float k2 = 0.5 + 0.5 * cos(ang * 3.0 - r * 5.0 + 2.1);
      float k3 = 0.5 + 0.5 * cos(r * 14.0 - 1.3);
      vec3 c = mix(vec3(1.15, 0.75, 0.28), vec3(1.10, 0.32, 0.42), k1);
      c = mix(c, vec3(0.22, 0.70, 0.72), k2 * 0.6);
      c = mix(c, vec3(0.35, 0.45, 1.05), k3 * 0.35);
      return c;
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(0.32 * sin(uTime * 0.10), 0.22 + 0.06 * sin(uTime * 0.07), 4.15);
      vec3 ta = vec3(0.0, 0.05, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);
      vec3 sun = normalize(uLightDir);

      // Where does this ray stop: the floor, or the window plane?
      float tFloor = 1e4;
      if (rd.y < -0.0005) tFloor = (FLOOR_Y - ro.y) / rd.y;
      float tWin = 1e4;
      if (rd.z < -0.0005) tWin = (0.0 - ro.z) / rd.z;
      float tEnd = min(min(tFloor, tWin), 12.0);

      // Room volume slab, marched for the shafts.
      float tEnter = -1.0;
      float tExit = -1.0;
      if (rd.y < -0.0002) {
        float ta = (FLOOR_Y - ro.y) / rd.y;
        float tb = (CEIL_Y - ro.y) / rd.y;
        tEnter = min(ta, tb);
        tExit = max(ta, tb);
      } else if (rd.y > 0.0002) {
        float ta = (FLOOR_Y - ro.y) / rd.y;
        float tb = (CEIL_Y - ro.y) / rd.y;
        tEnter = min(ta, tb);
        tExit = max(ta, tb);
      } else {
        tEnter = 0.0;
        tExit = 1e4;
      }
      // z slab [0.02, 6.4] as well; the camera sits inside it.
      float zA = (0.02 - ro.z) / min(max(rd.z, -1e-4), 1e-4);
      float zB = (6.4 - ro.z) / min(max(rd.z, -1e-4), 1e-4);
      tEnter = max(max(tEnter, min(zA, zB)), 0.0);
      tExit = min(max(tExit, max(zA, zB)), tEnd);

      vec3 col = vec3(0.0);
      float trans = 1.0;
      if (tExit > tEnter) {
        float dt = (tExit - tEnter) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = tEnter + dt * jit;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * t;
          vec2 qw = p.xy - sun.xy * (p.z / sun.z); // the point this light came through
          float msk = roseMask(qw);
          if (msk > 0.01) {
            float spread = 1.0 / (1.0 + p.z * p.z * 0.09);
            float dust = 0.55 + uDust * fbm2s(vec2(p.x * 1.5 + p.y * 0.7, p.z * 1.5 - uTime * 0.30));
            float flick = 1.0 - uFlicker * (0.5 + 0.5 * sin(uTime * 0.8 + p.z * 0.4));
            float e = msk * msk * spread * dust * flick * dt * uGain;
            col += trans * glassColor(qw) * e;
            trans *= exp(-dt * 0.05);
          }
          t += dt;
        }
      }

      // What the ray lands on.
      if (tWin < tFloor && tWin < 12.0) {
        vec3 hitW = ro + rd * tWin;
        float r = length(hitW.xy - WCEN) / WR;
        if (r < 1.0) {
          float msk = roseMask(hitW.xy);
          col += trans * mix(vec3(0.012, 0.010, 0.012), glassColor(hitW.xy) * 1.15, msk);
        } else if (r < 1.14) {
          col += trans * vec3(0.020, 0.016, 0.014);
        } else {
          col += trans * vec3(0.014, 0.012, 0.013) * (0.7 + 0.6 * fbm2s(hitW.xy * 2.0));
        }
      } else if (tFloor < 12.0) {
        vec3 hitF = ro + rd * tFloor;
        vec2 qf = hitF.xy - sun.xy * (hitF.z / sun.z);
        float pool = roseMask(qf);
        float ripple = 0.75 + 0.5 * fbm2s(hitF.xz * 2.2 + vec2(uTime * 0.2, 0.0));
        vec3 stone = vec3(0.055, 0.048, 0.042) * (0.6 + 0.8 * fbm2s(hitF.xz * 0.8 + vec2(3.0, 7.0)));
        vec3 lit = glassColor(qf) * pool * pool * ripple * 1.9;
        col += trans * (stone * 0.45 + lit);
      } else {
        col += trans * vec3(0.008, 0.007, 0.008);
      }

      col = acesTone(col);
      col = pow(col, vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(2, hero.clientWidth);
  const h = Math.max(2, hero.clientHeight);
  renderer.setSize(Math.max(2, Math.round(w * RENDER_SCALE)), Math.max(2, Math.round(h * RENDER_SCALE)), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
}
layout();

const start = performance.now();
function draw(nowMs) {
  uniforms.uTime.value = (nowMs - start) / 1000;
  renderer.render(scene, camera);
}
draw(start); // one synchronous frame so the page is never blank while shaders compile

function frame(nowMs) {
  draw(nowMs);
  const t = (nowMs - start) / 1000;
  luxEl.textContent = String(Math.round(118 + Math.sin(t * 0.5) * 6));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
