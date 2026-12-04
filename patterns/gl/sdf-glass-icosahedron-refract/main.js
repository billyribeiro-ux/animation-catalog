/**
 * Refractive glass icosahedron. The solid is the exact intersection of ten icosahedral face
 * planes, traced with one sphere march. At the entry hit a refracted ray marches through the
 * interior to the exit face, then the exit is split into three chromatic rays (ior 1.425 /
 * 1.450 / 1.480) that sample the backdrop per channel — dispersion. Fresnel reflection,
 * absorption over the interior path, tight caustic speculars and animated caustic rings on
 * the floor finish the glass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 64;
const INNER_STEPS = 24; // interior march to the exit face
const IOR = 1.45; // mean index of refraction
const DISP = 0.03; // half-spread of the chromatic exit split
const GLASS_R = 1.28; // icosahedron circumradius
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0x0b0710, 1);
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
    const int INNER = ${INNER_STEPS};
    const float IOR = ${IOR.toFixed(3)};
    const float DISP = ${DISP.toFixed(3)};
    const float PHI = 1.61803398875;
    const float GLASS_R = ${GLASS_R.toFixed(3)};

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdIcosa(vec3 p, float r) {
      vec3 a = abs(p);
      float d1 = dot(a, normalize(vec3(1.0, 1.0, 1.0)));
      float d2 = dot(a, normalize(vec3(0.0, 1.0 / PHI, PHI)));
      float d3 = dot(a, normalize(vec3(1.0 / PHI, PHI, 0.0)));
      float d4 = dot(a, normalize(vec3(PHI, 0.0, 1.0 / PHI)));
      return max(max(d1, d2), max(d3, d4)) - r;
    }

    float dGlass(vec3 p) {
      vec3 q = p;
      q.xz *= rot2(uTime * 0.22);
      q.yz *= rot2(0.38 * sin(uTime * 0.13));
      return sdIcosa(q, GLASS_R);
    }

    vec2 mapScene(vec3 p) {
      vec2 res = vec2(max(p.y + 1.75, length(p.xz) - 3.6), 2.0);
      float g = dGlass(p);
      if (g < res.x) { res = vec2(g, 1.0); }
      return res;
    }

    vec3 calcNormalGlass(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.002;
      return normalize(
        k.xyy * dGlass(p + k.xyy * h) +
        k.yyx * dGlass(p + k.yyx * h) +
        k.yxy * dGlass(p + k.yxy * h) +
        k.xxx * dGlass(p + k.xxx * h)
      );
    }

    vec3 bgEnv(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.10, 0.07, 0.13), vec3(0.30, 0.24, 0.32), up);
      col += vec3(1.0, 0.72, 0.42) * exp(-((up - 0.74) * (up - 0.74)) / 0.004) * 1.8;
      col += vec3(0.4, 0.8, 0.9) * pow(max(dot(rd, normalize(vec3(0.3, -0.4, 0.6))), 0.0), 12.0) * 0.6;
      float stripes = 0.5 + 0.5 * sin(atan(rd.x, rd.z) * 9.0);
      col += vec3(0.30, 0.27, 0.36) * stripes * smoothstep(0.3, 0.62, up) * 0.5;
      return col;
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      vec3 ro = vec3(0.25 * sin(uTime * 0.07), 0.55, 5.0);
      vec3 ta = vec3(0.0, -0.05, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.85 + rt * sc.x + up * sc.y);

      float t = 0.3;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0012 * t) { m = h.y; break; }
        t += h.x * 0.9;
        if (t > 14.0) { break; }
      }

      vec3 col;
      if (m < -0.5) {
        col = bgEnv(rd);
      } else if (m < 1.5) {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormalGlass(pos);
        float ndv = clamp(dot(-rd, n), 0.0, 1.0);
        float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
        vec3 dir = refract(rd, n, 1.0 / IOR);
        if (dot(dir, dir) < 0.5) { dir = reflect(rd, n); }
        vec3 q = pos + dir * 0.02;
        float path = 0.02;
        vec3 n2 = n;
        for (int i = 0; i < INNER; i++) {
          float di = dGlass(q);
          if (di > 0.004) { n2 = calcNormalGlass(q); break; }
          float st = max(-di, 0.01);
          q += dir * st;
          path += st;
        }
        vec3 outR = refract(dir, n2, IOR - DISP * 0.5);
        vec3 outG = refract(dir, n2, IOR);
        vec3 outB = refract(dir, n2, IOR + DISP);
        if (dot(outR, outR) < 0.5) { outR = reflect(dir, n2); }
        if (dot(outG, outG) < 0.5) { outG = reflect(dir, n2); }
        if (dot(outB, outB) < 0.5) { outB = reflect(dir, n2); }
        vec3 refr = vec3(bgEnv(outR).r, bgEnv(outG).g, bgEnv(outB).b);
        refr *= exp(-path * vec3(0.05, 0.015, 0.03));
        vec3 reflCol = bgEnv(reflect(rd, n));
        col = mix(refr, reflCol, fres);
        vec3 keyDir = normalize(vec3(cos(uTime * 0.26) * 0.9, 0.8, sin(uTime * 0.26) * 0.9));
        col += vec3(1.0, 0.95, 0.9) * pow(clamp(dot(reflect(rd, n), keyDir), 0.0, 1.0), 220.0) * 2.4;
        col += vec3(0.8, 0.9, 1.0) * pow(clamp(dot(reflect(rd, n), normalize(vec3(-0.55, 0.4, -0.6))), 0.0, 1.0), 48.0) * 0.5;
      } else {
        vec2 xz = (ro + rd * t).xz;
        float r2 = dot(xz, xz);
        float shadow = exp(-r2 * 1.1) * 0.7;
        float rings = pow(0.5 + 0.5 * sin(xz.x * 6.3 + uTime * 0.8) * sin(xz.y * 5.7 - uTime * 0.6)
          * sin((xz.x + xz.y) * 2.4 + uTime * 0.5), 3.0);
        float pool = exp(-r2 * 0.16);
        vec3 colf = vec3(0.07, 0.055, 0.085) * (1.0 - shadow);
        colf += vec3(0.24, 0.19, 0.29) * pool * 0.5;
        colf += vec3(0.35, 0.85, 0.9) * rings * pool * 0.9;
        col = mix(colf, bgEnv(rd), smoothstep(2.2, 3.6, length(xz)));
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
uniforms.uTime.value = 0.5;
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});
