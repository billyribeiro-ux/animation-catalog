/**
 * Torus-knot metaball blend. Seven metaballs ride a (2,3) trefoil path while their radii
 * breathe; the field is the smooth minimum of the seven spheres, so the beads fuse into a
 * braided rope wherever they come close and pull apart again as they travel. The whole knot is
 * one distance-estimated raymarch in a fullscreen fragment shader, with a bounding-sphere
 * acceleration so empty space marches fast. Time-driven — the camera orbits slowly.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;        // internal render scale (software WebGL budget)
const MAJ = 2.1;        // trefoil major radius
const SEC = 0.75;       // trefoil minor radius
const BALL = 0.85;      // base metaball radius; must overlap the spacing to fuse into rope
const BLENDK = 0.4;     // smooth-min blending distance
const RIDESPEED = 0.45; // radians per second along the knot path
const STEPS = 64;       // raymarch steps
const MAX_DIST = 12.0;  // far clip of the march
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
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

    const float MAJ = 2.1;
    const float SEC = 0.75;
    const float BALL = 0.85;
    const float BLENDK = 0.4;
    const int NBALLS = 12;
    const int STEPS = 64;
    const float MAX_DIST = 16.0;
    const float TAU = 6.28318530718;

    vec3 knotPos(float t) {
      float r = MAJ + SEC * cos(3.0 * t);
      return vec3(r * cos(2.0 * t), SEC * sin(3.0 * t) * 1.15, r * sin(2.0 * t));
    }

    float sminf(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float mapScene(vec3 p) {
      // bounding sphere acceleration: distance to the container is a safe under-estimate
      float bnd = length(p) - 4.05;
      if (bnd > 0.5) return bnd;
      float d = 1e9;
      for (int i = 0; i < NBALLS; i++) {
        float fi = float(i);
        float t = uTime * 0.5 + fi * TAU / float(NBALLS);
        float br = BALL * (0.85 + 0.15 * sin(uTime * 0.6 + fi * 2.07));
        d = sminf(d, length(p - knotPos(t)) - br, BLENDK);
      }
      return d;
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0015;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      float ang = uTime * 0.1;
      vec3 ro = vec3(cos(ang) * 10.2, 1.4 + 0.7 * sin(uTime * 0.13), sin(ang) * 10.2);
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.5 + rt * uv.x + up * uv.y);

      vec3 bg = vec3(0.075, 0.05, 0.078);
      float travel = 0.05;
      float hit = 0.0;
      float ao = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0015) {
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
        vec3 lkey = normalize(vec3(0.5, 0.75, 0.42));
        vec3 lrim = normalize(vec3(-0.6, -0.15, -0.75));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float rim = clamp(dot(n, lrim), 0.0, 1.0) * 0.35;
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 90.0);
        float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
        vec3 albedo = vec3(0.82, 0.5, 0.3);
        vec3 shade = albedo * (0.18 + dif * vec3(1.2, 0.95, 0.78)) * (0.4 + 0.6 * ao);
        shade += rim * vec3(0.55, 0.32, 0.6);
        shade += spe * vec3(1.3, 1.1, 0.95) * 1.6 * (0.3 + 0.7 * ao);
        shade += fre * vec3(0.95, 0.62, 0.45) * 0.4;
        float fogv = exp(-travel * 0.07);
        col = mix(bg + vec3(0.02, 0.01, 0.02), shade, fogv);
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
  readout.textContent = `${String(Math.round((time * RIDESPEED * 57.29578) % 360)).padStart(3, '0')}°`;
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
