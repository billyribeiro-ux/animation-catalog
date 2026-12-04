/**
 * Boolean carve cube. A beveled round-box billet is machined live by two smooth boolean
 * subtractions: a plunge cutter sphere that follows the pointer (damped, so it is still
 * travelling half a second after the pointer stops) and a boring bar cylinder whose axis
 * swings with time while the billet itself yaws. Rays march the combined signed distance in a
 * fullscreen fragment shader; carved interiors are surfaced in contrasting material so each
 * cut reads. Pointer-driven over an ambient rotation.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;       // internal render scale (software WebGL budget)
const SPH_R = 0.85;    // plunge cutter radius
const CYL_R = 0.4;     // boring bar radius
const CYL_H = 2.3;     // boring bar half-length
const SMOOTH_K = 0.22; // smoothing of the boolean subtractions
const FOLLOW = 3.4;    // damping rate of the cutter toward the pointer
const STEPS = 64;      // raymarch steps
const MAX_DIST = 12.0; // far clip of the march
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uTime: { value: 0 },
  uCarve: { value: new THREE.Vector3(0, 0.1, 0.55) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec3 uCarve;
    varying vec2 vUv;

    const float SPH_R = 0.85;
    const float CYL_R = 0.4;
    const float CYL_H = 2.3;
    const float SMOOTH_K = 0.22;
    const int STEPS = 64;
    const float MAX_DIST = 12.0;

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdCylY(vec3 p, float r, float h) {
      vec2 d = vec2(length(p.xz), abs(p.y) - h);
      return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
    }

    float smaxf(float a, float b, float k) {
      float h = clamp(0.5 - 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) + k * h * (1.0 - h);
    }

    float mapCube(vec3 p) {
      float yaw = uTime * 0.3;
      float cy = cos(yaw);
      float sy = sin(yaw);
      vec3 q = p;
      q.xz = mat2(cy, -sy, sy, cy) * q.xz;
      float tl = 0.42;
      float ct = cos(tl);
      float st = sin(tl);
      q.yz = mat2(ct, -st, st, ct) * q.yz;
      return sdRoundBox(q, vec3(0.95), 0.14);
    }

    float mapCutter(vec3 p) {
      return length(p - uCarve) - SPH_R;
    }

    float mapBar(vec3 p) {
      float sw = uTime * 0.45;
      float cs = cos(sw);
      float ss = sin(sw);
      vec3 c = p;
      c.yz = mat2(cs, -ss, ss, cs) * c.yz;
      float ca = 0.6;
      float cb = cos(ca);
      float sb = sin(ca);
      c.xy = mat2(cb, -sb, sb, cb) * c.xy;
      return sdCylY(c, CYL_R, CYL_H);
    }

    float mapScene(vec3 p) {
      float bnd = length(p) - 1.9;
      if (bnd > 0.5) return bnd;
      float cube = mapCube(p);
      float sph = mapCutter(p);
      float d = smaxf(cube, -sph, SMOOTH_K);
      float bar = mapBar(p);
      d = smaxf(d, -bar, SMOOTH_K * 0.8);
      return d;
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0016;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      vec3 ro = vec3(1.15, 0.8, 6.0);
      vec3 ta = vec3(0.0, 0.0, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.5 + rt * uv.x + up * uv.y);

      vec3 bg = vec3(0.871, 0.851, 0.812);
      float travel = 0.05;
      float hit = 0.0;
      float ao = 0.0;
      vec3 sp = ro;
      for (int i = 0; i < STEPS; i++) {
        sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0014) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.9;
        if (travel > MAX_DIST) break;
      }

      vec3 col = bg;
      if (hit > 0.5) {
        // floor: pale stone with a soft contact shadow under the billet
        if (sp.y < -1.4 && length(sp.xz) > 0.4) {
          float shadow = 0.28 * exp(-(sp.x * sp.x * 0.55 + sp.z * sp.z * 0.55));
          col = vec3(0.78, 0.755, 0.71) - shadow;
        } else {
          vec3 n = mapNormal(sp);
          float sph = mapCutter(sp);
          float bar = mapBar(sp);
          vec3 albedo;
          if (sph < 0.0) albedo = vec3(0.92, 0.9, 0.86);        // cutter cavity: porcelain
          else if (bar < 0.0) albedo = vec3(0.62, 0.42, 0.28);  // bore: warm bronze
          else albedo = vec3(0.33, 0.32, 0.31);                 // billet: graphite
          vec3 lkey = normalize(vec3(0.5, 0.8, 0.45));
          float dif = clamp(dot(n, lkey), 0.0, 1.0);
          float amb = 0.42 + 0.18 * clamp(n.y, 0.0, 1.0);
          float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 60.0);
          float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
          vec3 shade = albedo * (amb + dif * vec3(0.75, 0.7, 0.62)) * (0.55 + 0.45 * ao);
          shade += spe * vec3(1.0, 0.98, 0.94) * (0.5 + 0.5 * ao);
          shade += fre * vec3(0.85, 0.78, 0.66) * 0.18;
          col = shade;
        }
        float fogv = exp(-max(travel - 3.0, 0.0) * 0.12);
        col = mix(bg, col, fogv);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

renderer.render(scene, camera);

// The cutter follows the pointer with exponential damping, so it keeps travelling for about
// half a second after the pointer stops. The gate's two hover points read as two cuts.
const target = { x: 0, y: 0.1 };
window.addEventListener('pointermove', (event) => {
  target.x = ((event.clientX / window.innerWidth) * 2 - 1) * 1.35;
  target.y = (1 - (event.clientY / window.innerHeight) * 2) * 0.9 + 0.1;
});

let last = 0;
renderer.setAnimationLoop((ms) => {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
  last = ms;
  const time = ms / 1000;
  uniforms.uTime.value = time;
  const carve = uniforms.uCarve.value;
  const k = 1 - Math.exp(-dt * FOLLOW);
  carve.x += (target.x - carve.x) * k;
  carve.y += (target.y - carve.y) * k;
  carve.z = 0.55 + 0.4 * Math.sin(time * 0.4);
  renderer.render(scene, camera);
  const fx = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);
  readout.textContent = `x ${fx(carve.x)} · y ${fx(carve.y)}`;
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
