/**
 * A raymarched city of towers.
 *
 * A full-screen quad marches an endless night city: every three-metre grid cell hashes into
 * a tower with its own height, footprint and offset, and the ground plane closes the scene.
 * Shading lights the facades with cold moonlight and adds emissive window grids and pulsing
 * red roof beacons; fog takes the district into a sky that carries stars and a band of light
 * pollution. The camera is a drone that flies forward forever, so every frame is a pure
 * function of the clock and the flight never repeats a view.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FLY_SPEED = 5.2; // world units per second the drone flies forward
const CAM_HEIGHT = 10.6; // drone altitude
const CELL = 3.0; // city grid spacing
const STEPS = 64; // raymarch step budget
const RENDER_SCALE = 0.5; // raymarch buffer scale; CSS upscales the canvas
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sector = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RENDER_SCALE), Math.round(window.innerHeight * RENDER_SCALE), false);
stage.appendChild(renderer.domElement);

const uniforms = {
  uRes: { value: new THREE.Vector2() },
  uTime: { value: 0 },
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
    const float CELL = ${CELL.toFixed(1)};
    const float FLY = ${FLY_SPEED.toFixed(1)};
    const float HEIGHT = ${CAM_HEIGHT.toFixed(1)};

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }

    float map(vec3 p, out float mid) {
      mid = 0.0;
      float d = p.y;
      vec2 cell = floor(p.xz / CELL + 0.5);
      vec2 q = mod(p.xz + CELL * 0.5, CELL) - CELL * 0.5;
      float h = hash21(cell);
      float hgt = 0.9 + h * h * 8.4;
      vec2 off = (vec2(hash21(cell + 7.31), hash21(cell + 3.17)) - 0.5) * 0.55;
      float w = 0.52 + hash21(cell + 1.71) * 0.62;
      vec3 l = vec3(q.x + off.x, p.y - hgt * 0.5, q.y + off.y);
      float bd = sdBox(l, vec3(w, hgt * 0.5, w));
      if (bd < d) { d = bd; mid = 1.0; }
      return d;
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.0025, -0.0025);
      float m;
      return normalize(e.xyy * map(p + e.xyy, m) + e.yyx * map(p + e.yyx, m) + e.yxy * map(p + e.yxy, m) + e.xxx * map(p + e.xxx, m));
    }

    float ao(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      float m;
      for (int i = 0; i < 3; i++) {
        float h = 0.1 + 0.35 * float(i);
        occ += (h - map(p + n * h, m)) * sca;
        sca *= 0.6;
      }
      return clamp(1.0 - 1.2 * occ, 0.0, 1.0);
    }

    vec3 sky(vec3 rd) {
      float horizon = pow(1.0 - clamp(abs(rd.y), 0.0, 1.0), 6.0);
      vec3 col = mix(vec3(0.010, 0.016, 0.038), vec3(0.030, 0.075, 0.105), horizon);
      col += vec3(0.30, 0.16, 0.05) * horizon * 0.20;
      vec2 sp = rd.xz / (abs(rd.y) * 1.4 + 0.3);
      float st = hash21(floor(sp * 42.0));
      col += vec3(0.8, 0.9, 1.0) * step(0.995, st) * smoothstep(0.08, 0.4, rd.y) * 0.6;
      return col;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(sin(uTime * 0.07) * 1.6, HEIGHT + sin(uTime * 0.13) * 0.5, uTime * FLY - 20.0);
      vec3 fw = normalize(vec3(sin(uTime * 0.10) * 0.12, -0.40, 1.0));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + 1.5 * fw);
      float t = 0.0;
      float mid = -1.0;
      float m;
      for (int i = 0; i < ${STEPS}; i++) {
        float d = map(ro + rd * t, m);
        if (d < 0.0016 * t + 0.0010) { mid = m; break; }
        t += d;
        if (t > 60.0) break;
      }
      vec3 skyc = sky(rd);
      vec3 col = skyc;
      if (mid > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = normalAt(pos);
        float occ = ao(pos, n);
        vec3 alb;
        vec3 emis = vec3(0.0);
        if (mid < 0.5) {
          alb = vec3(0.045, 0.052, 0.070);
        } else {
          alb = vec3(0.085, 0.100, 0.130);
          vec2 cell = floor(pos.xz / CELL + 0.5);
          vec2 q = mod(pos.xz + CELL * 0.5, CELL) - CELL * 0.5;
          float h = hash21(cell);
          float hgt = 0.9 + h * h * 8.4;
          vec2 off = (vec2(hash21(cell + 7.31), hash21(cell + 3.17)) - 0.5) * 0.55;
          float w = 0.52 + hash21(cell + 1.71) * 0.62;
          vec3 l = vec3(q.x + off.x, pos.y - hgt * 0.5, q.y + off.y);
          if (abs(n.y) < 0.5) {
            vec2 fc = abs(n.x) > 0.5 ? vec2(l.z, l.y) : vec2(l.x, l.y);
            vec2 grid = floor(vec2(fc.x * 3.2, fc.y * 2.4));
            float cellHash = hash21(grid + cell * 13.7);
            if (cellHash > 0.72) {
              float pick = hash21(grid + cell * 5.19);
              vec3 wc = pick > 0.80 ? vec3(0.45, 0.75, 0.95) : vec3(1.0, 0.62, 0.22);
              float flick = 0.75 + 0.25 * sin(uTime * 1.7 + cellHash * 40.0);
              emis = wc * flick * (0.55 + 0.45 * step(0.86, pick));
            }
          } else if (n.y > 0.5 && h > 0.92) {
            float bl = length(l.xz);
            float blink = 0.5 + 0.5 * sin(uTime * 2.6 + dot(cell, vec2(3.0, 7.0)));
            emis = vec3(1.0, 0.16, 0.10) * smoothstep(0.14, 0.03, bl) * blink * 2.0;
          }
        }
        vec3 ld = normalize(vec3(0.30, 0.80, -0.25));
        float dif = clamp(dot(n, ld), 0.0, 1.0);
        col = alb * (vec3(0.20, 0.28, 0.42) * (0.40 + 0.60 * dif) * occ);
        col += emis * (0.40 + 0.60 * occ);
        float fog = 1.0 - exp(-0.0038 * t * t);
        col = mix(col, skyc, clamp(fog, 0.0, 1.0));
        col += emis * exp(-0.012 * t) * 0.25;
      }
      col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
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
  sector.textContent = String(Math.max(0, Math.floor((t * FLY_SPEED) / CELL))).padStart(3, '0');
  renderer.render(scene, camera);
});
