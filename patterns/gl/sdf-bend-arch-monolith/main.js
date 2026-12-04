/**
 * Bending monolith. A rounded slab is raymarched in one fragment shader; its domain is
 * bent along a sine spine that travels down the slab and fades in above the plinth, so
 * the base stays planted while the top sways. Studio void: gradient backdrop, soft key
 * light, raymarched soft shadow and contact AO, all inside the same march.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 72;
const BEND_AMP = 0.4; // how far the top of the slab swings, world units
const BEND_FREQ = 1.12; // sine spine frequency along the height
const BEND_SPEED = 0.9; // radians per second of the travelling wave
const SLAB_HALF = [0.34, 1.5, 0.52]; // half extents of the slab
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const TWO_PI = Math.PI * 2;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0xe9e4da, 1);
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
    const float BEND_AMP = ${BEND_AMP.toFixed(3)};
    const float BEND_FREQ = ${BEND_FREQ.toFixed(3)};
    const float BEND_SPEED = ${BEND_SPEED.toFixed(3)};
    const vec3 SLAB = vec3(${SLAB_HALF.map((v) => v.toFixed(3)).join(', ')});

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return length(max(q, vec3(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdMonolith(vec3 p) {
      vec3 q = p;
      float w = smoothstep(0.0, 1.25, q.y - 0.2);
      q.x += BEND_AMP * sin(q.y * BEND_FREQ - uTime * BEND_SPEED) * w;
      q.xz *= rot2(0.14 * sin(uTime * 0.47) * w);
      q.y -= 0.2 + SLAB.y;
      return sdRoundBox(q, SLAB, 0.05);
    }

    vec2 mapScene(vec3 p) {
      vec2 res = vec2(p.y, 3.0);
      float pl = sdRoundBox(p - vec3(0.0, 0.1, 0.0), vec3(1.02, 0.1, 0.94), 0.04);
      if (pl < res.x) { res = vec2(pl, 2.0); }
      float mo = sdMonolith(p);
      if (mo < res.x) { res = vec2(mo, 1.0); }
      return res;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.002;
      return normalize(
        k.xyy * mapScene(p + k.xyy * h).x +
        k.yyx * mapScene(p + k.yyx * h).x +
        k.yxy * mapScene(p + k.yxy * h).x +
        k.xxx * mapScene(p + k.xxx * h).x
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 4; i++) {
        float hh = 0.02 + 0.11 * float(i) / 3.0;
        float dd = mapScene(p + n * hh).x;
        occ += (hh - dd) * sca;
        sca *= 0.8;
      }
      return clamp(1.0 - 1.7 * occ, 0.0, 1.0);
    }

    float softShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.05;
      for (int i = 0; i < 20; i++) {
        float h = mapScene(ro + rd * t).x;
        res = min(res, 10.0 * h / t);
        t += clamp(h, 0.02, 0.4);
        if (res < 0.02 || t > 8.0) { break; }
      }
      return clamp(res, 0.0, 1.0);
    }

    vec3 backdrop(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.82, 0.79, 0.745), vec3(0.965, 0.952, 0.925), pow(up, 1.35));
      col += vec3(1.0, 0.93, 0.82) * pow(max(dot(rd, normalize(vec3(-0.55, 0.5, 0.35))), 0.0), 8.0) * 0.16;
      return col;
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      vec3 ta = vec3(0.0, 1.45, 0.0);
      float az = 0.13 * sin(uTime * 0.10);
      float el = 0.12 + 0.02 * sin(uTime * 0.073);
      vec3 ro = ta + 7.6 * vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.95 + rt * sc.x + up * sc.y);

      vec3 keyDir = normalize(vec3(-0.55, 0.62, 0.44));
      float t = 0.4;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0012 * t) { m = h.y; break; }
        t += h.x * 0.75;
        if (t > 26.0) { break; }
      }

      vec3 col;
      if (m < -0.5) {
        col = backdrop(rd);
      } else {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormal(pos);
        float ao = calcAO(pos, n);
        float sh = softShadow(pos + n * 0.01, keyDir);
        float dif = clamp(dot(n, keyDir), 0.0, 1.0);
        vec3 albedo;
        float gloss;
        if (m < 1.5) { albedo = vec3(0.16, 0.17, 0.19); gloss = 0.85; }
        else if (m < 2.5) { albedo = vec3(0.80, 0.77, 0.72); gloss = 0.3; }
        else { albedo = vec3(0.88, 0.855, 0.815); gloss = 0.16; }
        vec3 lin = vec3(0.0);
        lin += 1.3 * dif * sh * vec3(1.0, 0.94, 0.85);
        lin += 0.28 * clamp(dot(n, normalize(vec3(0.6, 0.15, -0.6))), 0.0, 1.0) * vec3(0.75, 0.8, 0.9);
        lin += 0.42 * ao;
        lin += 0.16 * clamp(n.y, 0.0, 1.0) * vec3(0.95, 0.93, 0.9);
        col = albedo * lin;
        vec3 refl = reflect(rd, n);
        float fre = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 4.0);
        float spe = pow(clamp(dot(refl, keyDir), 0.0, 1.0), 42.0) * dif * sh;
        col += (spe * gloss * 0.8 + fre * gloss * 0.3) * backdrop(refl);
        float fog = 1.0 - exp(-0.0032 * t * t);
        col = mix(col, backdrop(rd), fog);
      }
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
uniforms.uTime.value = 0.6;
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  if (readout) {
    const phase = Math.round((((t * BEND_SPEED) % TWO_PI) / TWO_PI) * 360);
    readout.textContent = String(phase).padStart(3, '0');
  }
  renderer.render(scene, camera);
});
