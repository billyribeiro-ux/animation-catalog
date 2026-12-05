/**
 * Gyroid lattice flythrough. The whole scene is one distance-estimated raymarch in a
 * fullscreen fragment shader: a scroll-scrubbed progress value flies the camera along a
 * winding path through the void channels of a gyroid minimal surface. A JS mirror of the
 * field pushes the camera off the walls along the field's own gradient, so the flight never
 * clips into the solid, and a squared depth fog settles the far chambers into haze.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;   // seconds the camera lags behind the scroll
const RES = 0.7;     // internal render scale (software WebGL budget)
const TRAVEL = 22;   // world units flown over the full scroll
const SWAY = 0.5;    // amplitude of the camera sway across the channel
const MARGIN = 0.6;  // how far the field gradient pushes the camera off the walls
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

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
  uProg: { value: 0 },
  uCam: { value: new THREE.Vector3(0, 1.15, 0) },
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
    uniform vec3 uCam;
    uniform float uProg;
    varying vec2 vUv;

    const float LSCALE = 2.0;     // spatial frequency of the gyroid
    const float THICK = 0.28;     // wall half-thickness
    const int STEPS = 72;
    const float MAX_DIST = 26.0;
    const float FOG = 0.002;      // squared depth-fog falloff

    float gyroid(vec3 p) {
      return dot(sin(p), cos(p.zxy));
    }

    float mapScene(vec3 p) {
      return (abs(gyroid(p * LSCALE)) - THICK) / (LSCALE * 1.55);
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0022;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      float t = uProg;
      vec3 ro = uCam;
      vec3 fw = normalize(vec3(sin(t * 1.35) * 0.38, sin(t * 0.95) * 0.3 - 0.18, 1.0));
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.35 + rt * uv.x + up * uv.y);

      vec3 bg = vec3(0.043, 0.047, 0.06);
      float travel = 0.02;
      float hit = 0.0;
      float ao = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0012 + travel * 0.0016) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.85;
        if (travel > MAX_DIST) break;
      }

      vec3 col = bg;
      if (hit > 0.5) {
        vec3 sp = ro + rd * travel;
        vec3 n = mapNormal(sp);
        vec3 lkey = normalize(vec3(0.5, 0.72, -0.45));
        vec3 lfill = normalize(vec3(-0.65, -0.25, 0.7));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float bnc = clamp(dot(n, lfill), 0.0, 1.0);
        float head = clamp(dot(n, -rd), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 90.0);
        float spe2 = pow(clamp(dot(reflect(rd, n), lfill), 0.0, 1.0), 26.0);
        float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.5);
        vec3 albedo = vec3(0.52, 0.49, 0.44);
        // A finer gyroid banding on the wall itself: the repeating pattern is what
        // lets the eye read the lattice instead of an unstructured haze.
        float fine = gyroid(sp * (LSCALE * 3.0));
        albedo *= 0.6 + 0.42 * smoothstep(-1.0, 1.0, fine);
        vec3 keyCol = vec3(1.25, 0.85, 0.52);
        vec3 filCol = vec3(0.36, 0.45, 0.62);
        vec3 shade = albedo * (0.42 * ao + 0.34 * head + dif * keyCol * 1.5 + bnc * filCol * 0.3);
        // Cheap cavity term: crevices of the field go dark, ridges stay lit.
        float cav = clamp(mapScene(sp + n * 0.55) / 0.55, 0.0, 1.0);
        shade *= 0.3 + 0.7 * cav;
        shade += spe * keyCol * 0.9 * (0.35 + 0.65 * ao);
        shade += spe2 * filCol * 0.5;
        shade += fre * vec3(0.9, 0.5, 0.3) * 0.42;
        float fogv = exp(-travel * travel * FOG);
        col = mix(bg + vec3(0.02, 0.012, 0.006), shade, fogv);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// JS mirror of the shader's gyroid field: keeps the camera in the void channels by pushing
// it along the gradient whenever the planned path would clip a wall.
const LS = 2.0;
const TH = 0.28;
const gyroidAt = (x, y, z) =>
  Math.sin(x * LS) * Math.cos(z * LS) +
  Math.sin(y * LS) * Math.cos(x * LS) +
  Math.sin(z * LS) * Math.cos(y * LS);

function cameraPosition(t) {
  let px = Math.sin(t * 1.7) * SWAY * 1.4;
  let py = Math.cos(t * 1.25) * SWAY * 1.2;
  const pz = t * TRAVEL;
  const e = 0.01;
  const g0 = gyroidAt(px, py, pz);
  const over = TH + MARGIN - Math.abs(g0);
  if (over > 0) {
    const gx = gyroidAt(px + e, py, pz) - gyroidAt(px - e, py, pz);
    const gy = gyroidAt(px, py + e, pz) - gyroidAt(px, py - e, pz);
    const gz = gyroidAt(px, py, pz + e) - gyroidAt(px, py, pz - e);
    const len = Math.hypot(gx, gy, gz) || 1;
    const push = (over / len) * (g0 >= 0 ? 1 : -1);
    px += gx * push;
    py += gy * push;
  }
  return [px, py, pz];
}

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const driver = { progress: 0 };

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * TRAVEL)).padStart(3, '0')} m`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(driver, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera is on a stop and crossfade while it travels.
gsap.set(captions, { autoAlpha: 0 });
timeline
  .to(captions[0], { autoAlpha: 1, duration: 0.05 }, 0.02)
  .to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.2)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.4)
  .to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.62)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.82);

renderer.setAnimationLoop(() => {
  const [cx, cy, cz] = cameraPosition(driver.progress);
  uniforms.uProg.value = driver.progress;
  uniforms.uCam.value.set(cx, cy, cz);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
