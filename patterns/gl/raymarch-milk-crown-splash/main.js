/**
 * Raymarched milk crown splash.
 *
 * One fullscreen raymarch that is a pure function of the wall clock: a cream droplet falls,
 * strikes a milk surface, and a crown of nine spikes rises, leans outward and droops back
 * into the liquid while ripple rings run out. The whole scene lives in a signed distance
 * field, so the sequence can be seeked, warm-started and looped without keeping any state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 5.2; // seconds for the whole splash to play before it restarts
const IMPACT = 0.78; // seconds after loop start when the droplet strikes the milk
const RES_SCALE = 0.75; // internal render scale (software WebGL budget)
const MAX_STEPS = 80; // raymarch step budget
const SPIKES = 12.0; // spikes in the crown
const CROWN_H = 1.15; // peak spike height above the milk
const DROP_R = 0.17; // falling droplet radius
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const fragment = /* glsl */ `
  uniform vec2 uRes;
  uniform float uTime;

  float spikeHash(float n) {
    return fract(sin(n * 127.13) * 43758.55);
  }

  float rippleField(vec2 xz, float ti) {
    float r = length(xz);
    float a = sin(19.0 * r - ti * 9.5) * exp(-2.6 * abs(r - ti * 0.85)) * exp(-0.5 * ti);
    a += sin(27.0 * r - ti * 14.0) * exp(-3.6 * abs(r - ti * 0.62)) * exp(-0.85 * ti);
    return a * 0.02;
  }

  float cap2(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }

  // Returns (distance, material id): 1 milk surface, 2 crown and satellites, 3 falling drop.
  vec2 mapScene(vec3 p) {
    float ti = uTime - ${IMPACT.toFixed(3)};
    if (ti < 0.0) ti = 0.0;
    float d = p.y - rippleField(p.xz, ti);
    float id = 1.0;

    if (ti > 0.0 && ti < 4.4) {
      // Crown wall: a sinking torus at the rim of the splash.
      float wallShrink = 1.0 - smoothstep(3.0, 4.3, ti);
      float rr = 0.55 + 0.06 * smoothstep(0.0, 1.0, ti);
      float wall = length(vec2(length(p.xz) - rr, p.y - 0.07 * smoothstep(2.6, 4.2, ti))) - 0.09 * wallShrink;

      // Spikes: capsules from the rim to a tip that rises, leans out, then droops under.
      float seg = 6.2831853 / ${SPIKES.toFixed(3)};
      float ang = atan(p.z, p.x);
      float kn = ang / seg;
      float fi = floor(kn + 0.5);
      float h01 = spikeHash(fi + 3.7);
      float droopD = 1.1 + 0.6 * h01;
      float droop = smoothstep(droopD, droopD + 2.0, ti);
      float rise = smoothstep(0.02, 0.42, ti);
      float lean = 0.42 * smoothstep(0.12, 0.9, ti);
      float tipY = (0.8 + 0.26 * h01) * rise - (1.15 + 0.26 * h01 + 0.3) * droop * droop;
      vec2 tip = vec2(0.5 + lean + 0.35 * droop * droop, tipY);
      float rad = (0.055 + 0.02 * h01) * (1.0 - smoothstep(3.3, 4.1, ti));
      // exact 3D capsule for each spike: a segment in the spike's own radial plane,
      // so a ray drifting between sectors cannot phantom-hit the 2D profile
      float sn = fi * seg;
      vec3 sr = vec3(cos(sn), 0.0, sin(sn));
      vec3 pa3 = p - sr * 0.5;
      vec3 ba3 = sr * (tip.x - 0.5) + vec3(0.0, tip.y, 0.0);
      float h3 = clamp(dot(pa3, ba3) / max(dot(ba3, ba3), 1e-5), 0.0, 1.0);
      float spike = length(pa3 - ba3 * h3) - rad;
      float crown = min(wall, spike);
      if (crown < d) { d = crown; id = 2.0; }

      // Satellite droplets on ballistic arcs, launched in a spread across the droop.
      for (int i = 0; i < 5; i++) {
        float tt = ti - (0.5 + 0.22 * float(i));
        if (tt > 0.0) {
          float hsh = spikeHash(float(i) + 11.3);
          float a2 = 1.2566 * float(i) + 0.5 + 0.6 * hsh;
          float y2 = (1.5 + 0.3 * hsh) * tt - 2.5 * tt * tt;
          float r2 = 0.55 + (0.6 + 0.25 * hsh) * tt;
          float ds = length(p - vec3(cos(a2) * r2, y2, sin(a2) * r2)) - (0.03 + 0.012 * hsh);
          if (y2 > -0.04 && ds < d) { d = ds; id = 2.0; }
        }
      }
    }

    // Falling droplet: visible while descending, including the tail that wraps the loop.
    float phase = mod(uTime, ${LOOP.toFixed(3)});
    float u;
    if (phase < ${IMPACT.toFixed(3)}) {
      u = phase / ${IMPACT.toFixed(3)};
    } else if (phase > ${LOOP.toFixed(3)} - ${IMPACT.toFixed(3)}) {
      u = (phase - (${LOOP.toFixed(3)} - ${IMPACT.toFixed(3)})) / ${IMPACT.toFixed(3)};
    } else {
      u = -1.0;
    }
    if (u >= 0.0) {
      float yd = mix(2.5, ${DROP_R.toFixed(3)}, u * u);
      float dd = length(vec3(p.x, (p.y - yd) * 0.8, p.z)) - ${DROP_R.toFixed(3)};
      if (dd < d) { d = dd; id = 3.0; }
    }
    return vec2(d, id);
  }

  vec2 trace(vec3 ro, vec3 rd) {
    float tt = 0.02;
    float lastD = 1e9;
    float lastId = 1.0;
    float nearT = 0.0;
    float nearD = 1e9;
    float nearId = 1.0;
    for (int i = 0; i < ${MAX_STEPS.toFixed(0)}; i++) {
      vec2 h = mapScene(ro + rd * tt);
      // hit once the surface is inside roughly one pixel's footprint at this depth,
      // so silhouettes and the horizon stay smooth at reduced internal resolution
      if (h.x < 0.0035 * tt) return vec2(tt, h.y);
      if (h.x < nearD) { nearD = h.x; nearT = tt; nearId = h.y; }
      lastD = h.x;
      lastId = h.y;
      tt += h.x * 0.75;
      if (tt > 9.0) break;
    }
    // a ray that flew past the thin crown wall between samples still belongs to the
    // surface — shade it at its closest approach so the silhouette stays continuous
    if (nearD < 0.012) return vec2(nearT, nearId);
    // a ray that spent its step budget skimming the surface — along the milk horizon or
    // grazing the crown wall — still counts as a hit on whatever it was skimming,
    // so the rim and silhouette read as calm edges instead of jagged speckle
    if (tt <= 9.0 && lastD < 0.045) return vec2(tt, lastId);
    return vec2(-1.0, 0.0);
  }

  vec3 normalAt(vec3 p) {
    vec2 e = vec2(1.0, -1.0) * 0.0018;
    return normalize(
      e.xyy * mapScene(p + e.xyy).x +
      e.yyx * mapScene(p + e.yyx).x +
      e.yxy * mapScene(p + e.yxy).x +
      e.xxx * mapScene(p + e.xxx).x
    );
  }

  void main() {
    vec2 sc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
    sc.x *= uRes.x / uRes.y;

    vec3 ro = vec3(0.0, 1.35, 2.75);
    vec3 ta = vec3(0.0, 0.42, 0.0);
    vec3 fw = normalize(ta - ro);
    vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 upv = cross(rt, fw);
    vec3 rd = normalize(fw * 1.15 + rt * sc.x + upv * sc.y);

    vec2 hit = trace(ro, rd);
    vec3 col;
    if (hit.x < 0.0) {
      col = mix(vec3(0.105, 0.09, 0.078), vec3(0.05, 0.045, 0.045), sc.y * 0.5 + 0.5);
      col += vec3(0.30, 0.20, 0.12) * 0.24 * exp(-2.0 * dot(sc, sc));
    } else {
      vec3 p = ro + rd * hit.x;
      vec3 n = normalAt(p);
      vec3 base = vec3(0.93, 0.9, 0.84);
      float ao = 1.0;
      if (hit.y > 1.5 && hit.y < 2.5) {
        ao = 0.5 + 0.5 * smoothstep(-0.05, 0.3, p.y);
        base = vec3(0.95, 0.92, 0.87);
      }
      if (hit.y > 2.5) {
        base = vec3(0.97, 0.95, 0.9);
      }
      vec3 l1 = normalize(vec3(0.45, 0.85, 0.3));
      vec3 l2 = normalize(vec3(-0.6, 0.25, -0.4));
      float dif = max(dot(n, l1), 0.0);
      float fil = max(dot(n, l2), 0.0);
      float fres = 0.05 + 0.95 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      float spec = pow(max(dot(n, normalize(l1 - rd)), 0.0), 140.0);
      col = base * (0.3 + 0.62 * dif + 0.16 * fil) * ao;
      col += vec3(1.0, 0.95, 0.85) * spec * (1.8 + fres * 1.5);
      col += vec3(0.9, 0.92, 1.0) * fres * 0.18;
    }

    col *= 1.0 - 0.16 * dot(sc, sc);
    col = col / (1.0 + col);
    col = pow(col, vec3(0.4545));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uRes: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
};
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position, 1.0); }', fragmentShader: fragment, uniforms })
);
scene.add(quad);

const phaseLabel = (t) => {
  if (t < IMPACT - 0.34 || t > LOOP - IMPACT) return 'descent';
  if (t < IMPACT + 0.08) return 'strike';
  const ti = t - IMPACT;
  if (ti < 0.9) return 'crown';
  if (ti < 3.1) return 'droop';
  return 'settle';
};

const size = () => {
  const w = Math.max(2, Math.floor(window.innerWidth * RES_SCALE));
  const h = Math.max(2, Math.floor(window.innerHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
};
window.addEventListener('resize', size);
size();

const draw = (t) => {
  uniforms.uTime.value = t;
  phaseEl.textContent = phaseLabel(t);
  clockEl.textContent = `${t.toFixed(2)} s`;
  renderer.render(scene, camera);
};

draw(0.55); // one synchronous frame so the first capture is never blank

const frame = (now) => {
  draw((now / 1000) % LOOP);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
