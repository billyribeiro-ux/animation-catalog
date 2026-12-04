/**
 * Apollonian gasket orbit. Every ray marches the classic Apollonian distance estimator —
 * eight sphere inversions per step — while the camera slowly orbits and the packing constant
 * breathes, so the gasket rotates and re-tightens on its own. Ambient occlusion comes for
 * free from the estimator's orbit trap: crevice points keep a small minimum radius and are
 * shaded dark. Time-driven, no scroll, no post.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.45;      // internal render scale (software WebGL budget)
const MAPLO = 1.55;    // lowest packing constant of the breathing cycle
const MAPHI = 1.85;    // highest packing constant of the breathing cycle
const MAPSPEED = 0.16; // radians per second of the packing breath
const ORBITSPEED = 0.16; // radians per second of the camera orbit
const STEPS = 72;      // raymarch steps
const MAX_DIST = 6.0;  // far clip of the march
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const packing = document.querySelector('[data-packing]');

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
    varying vec2 vUv;

    const int ITER = 8;      // sphere inversions per evaluation
    const int STEPS = 72;
    const float MAX_DIST = 6.0;

    vec4 gOrb;               // orbit trap: crevice points keep a small minimum radius

    float mapScene(vec3 p) {
      float s = 1.55 + 0.15 * sin(uTime * 0.16);
      gOrb = vec4(100.0);
      float scale = 1.0;
      for (int i = 0; i < ITER; i++) {
        p = -1.0 + 2.0 * fract(0.5 * p + 0.5);
        float r2 = dot(p, p);
        gOrb = min(gOrb, vec4(abs(p), r2));
        float k = s / r2;
        p *= k;
        scale *= k;
      }
      return 0.25 * abs(p.y) / scale;
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0006;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      float ang = uTime * 0.16;
      vec3 ro = vec3(cos(ang) * 1.85, 0.35 + 0.3 * sin(uTime * 0.11), sin(ang) * 1.85);
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.6 + rt * uv.x + up * uv.y);

      vec3 bg = vec3(0.086, 0.068, 0.052);
      float travel = 0.02;
      float hit = 0.0;
      float ao = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0004 + travel * 0.0004) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.9;
        if (travel > MAX_DIST) break;
      }

      vec3 col = bg;
      if (hit > 0.5) {
        vec3 sp = ro + rd * travel;
        vec3 n = mapNormal(sp);
        mapScene(sp); // refresh the orbit trap at the exact hit point
        float crev = clamp(gOrb.w * 1.5, 0.04, 1.0);
        float ao2 = ao * crev;
        vec3 lkey = normalize(vec3(-0.45, 0.7, 0.55));
        vec3 lsky = normalize(vec3(0.3, 1.0, -0.35));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float sky = clamp(dot(n, lsky), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 30.0);
        vec3 albedo = mix(vec3(0.32, 0.24, 0.2), vec3(0.88, 0.7, 0.48), clamp(gOrb.x * 1.4, 0.0, 1.0));
        vec3 shade = albedo * (0.16 + dif * vec3(1.15, 0.9, 0.66) + sky * vec3(0.2, 0.17, 0.14)) * (0.25 + 0.75 * ao2);
        shade += spe * vec3(1.2, 0.95, 0.7) * 0.5 * ao2;
        float fogv = exp(-travel * 0.5);
        col = mix(bg, shade, fogv);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  uniforms.uTime.value = time;
  renderer.render(scene, camera);
  readout.textContent = `${String(Math.round((time * ORBITSPEED * 57.29578) % 360)).padStart(3, '0')}°`;
  packing.textContent = (MAPLO + (MAPHI - MAPLO) * (0.5 + 0.5 * Math.sin(time * MAPSPEED))).toFixed(2);
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
