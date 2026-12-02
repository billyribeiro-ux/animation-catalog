/**
 * Raymarched Mandelbulb.
 *
 * A full-screen quad sphere-traces the Mandelbulb distance estimate. For every sample, z is
 * sent around the sphere by the power-8 map until it escapes; the escape radius and a running
 * derivative give a lower bound on the distance to the set, and the smallest radius reached on
 * the way is an orbit trap that paints the seams. A bounding sphere starts each ray at the
 * edge of the set, so most rays finish well inside the step budget. Scroll orbits the camera.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 64; // maximum sphere-tracing steps per ray
const ITERATIONS = 8; // escape-time iterations of the map per distance estimate
const POWER = 8; // exponent of the map; keep it whole or the surface splits
const RENDER_SCALE = 0.6; // internal resolution as a fraction of CSS pixels; fractals are costly
const TILT = 1; // radians the symmetry axis leans from vertical, toward the first stop
const ORBIT = [-0.55, 1.75, 3.45]; // camera azimuth at each stop, in radians
const ELEVATION = [0.32, 0.9, 0.12]; // camera elevation at each stop, in radians
const DISTANCE = [6.6, 6.3, 5.8]; // camera distance from the centre at each stop
const FOV = 34; // vertical field of view, in degrees
const FRAMING = [0.28, 0]; // shifts the bulb in the frame (x right, y up), in viewport heights
const SPIN = 0.05; // ambient yaw, radians per second
const SCRUB = 1.1; // seconds the turn lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const azimuth = document.querySelector('[data-azimuth]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRo: { value: new THREE.Vector3() },
  uRight: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3() },
  uForward: { value: new THREE.Vector3() },
  uResolution: { value: new THREE.Vector2() },
  uFrame: { value: new THREE.Vector2(...FRAMING) },
  // The screen spans -0.5 to 0.5, so the focal length for a field of view is half the tangent's inverse.
  uFocal: { value: 0.5 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2) },
  uInk: { value: new THREE.Color('#2b3058') },
  uSeam: { value: new THREE.Color('#f0a040') },
  uPaper: { value: new THREE.Color('#f1ece2') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STEPS, ITERATIONS, POWER: POWER.toFixed(1), TILT: TILT.toFixed(2) },
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uRo;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform vec3 uForward;
    uniform vec2 uResolution;
    uniform vec2 uFrame;
    uniform float uFocal;
    uniform vec3 uInk;
    uniform vec3 uSeam;
    uniform vec3 uPaper;

    // Unit vectors toward the key and fill lights, and the radius of the set's bounding sphere.
    const vec3 KEY = vec3(-0.485, 0.622, 0.616);
    const vec3 FILL = vec3(0.707, -0.3, 0.642);
    const float BOUND = 1.35;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, s, -s, c);
    }

    // Entry and exit distance of the ray through a sphere at the origin, or (-1) when it misses.
    vec2 sphereBounds(vec3 ro, vec3 rd, float r) {
      float b = dot(ro, rd);
      float h = b * b - dot(ro, ro) + r * r;
      if (h < 0.0) return vec2(-1.0);
      h = sqrt(h);
      return vec2(-b - h, -b + h);
    }

    // Mandelbulb distance estimate. x: a lower bound on the distance to the set. y: the orbit
    // trap, the smallest radius reached while iterating, which paints the seams.
    vec2 bulb(vec3 p) {
      p.yz = rot(-TILT) * p.yz;
      vec3 z = p;
      float dr = 1.0;
      float r = 0.0;
      float trap = 1e9;
      for (int i = 0; i < ITERATIONS; i++) {
        r = length(z);
        trap = min(trap, r);
        if (r > 2.0) break;
        float theta = acos(clamp(z.z / max(r, 1e-6), -1.0, 1.0)) * POWER;
        float phi = atan(z.y, z.x) * POWER;
        dr = pow(r, POWER - 1.0) * POWER * dr + 1.0;
        float zr = pow(r, POWER);
        float st = sin(theta);
        z = zr * vec3(st * cos(phi), sin(phi) * st, cos(theta)) + p;
      }
      return vec2(0.5 * log(max(r, 1e-6)) * r / dr, trap);
    }

    vec3 calcNormal(vec3 p) {
      const float h = 0.0015;
      vec2 k = vec2(1.0, -1.0);
      return normalize(
        k.xyy * bulb(p + k.xyy * h).x +
        k.yyx * bulb(p + k.yyx * h).x +
        k.yxy * bulb(p + k.yxy * h).x +
        k.xxx * bulb(p + k.xxx * h).x
      );
    }

    // Ambient occlusion from how far the field falls short of the distance along the normal.
    float calcAO(vec3 p, vec3 n) {
      float occlusion = 0.0;
      float weight = 1.0;
      for (int i = 0; i < 5; i++) {
        float h = 0.008 + 0.07 * float(i);
        occlusion += (h - bulb(p + n * h).x) * weight;
        weight *= 0.82;
      }
      return clamp(1.0 - 1.9 * occlusion, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y - uFrame;
      vec3 ro = uRo;
      vec3 rd = normalize(uForward * uFocal + uRight * uv.x + uUp * uv.y);

      float tHit = -1.0;
      vec2 last = vec2(1e9);
      vec2 bound = sphereBounds(ro, rd, BOUND);
      if (bound.y > 0.0) {
        float t = max(bound.x, 0.0);
        for (int i = 0; i < STEPS; i++) {
          vec2 h = bulb(ro + rd * t);
          if (h.x < 0.0012 * t) {
            tHit = t;
            last = h;
            break;
          }
          t += h.x;
          last = h;
          if (t > bound.y) break;
        }
        // A ray that spent its steps within touching distance is on the surface as well.
        if (tHit < 0.0 && last.x < 0.02) tHit = t;
      }

      // Paper, a soft pool of shade and a drop shadow under the set.
      float pool = exp(-length(uv * vec2(1.0, 1.3)) * 1.7);
      float shadow = exp(-length((uv - vec2(0.0, -0.46)) * vec2(1.0, 2.6)) * 4.0);
      vec3 colour = uPaper * (1.0 - 0.1 * pool - 0.18 * shadow);

      if (tHit > 0.0) {
        vec3 p = ro + rd * tHit;
        vec3 n = calcNormal(p);
        float ao = calcAO(p, n);

        // The orbit trap: orbits that came close to the origin take the seam colour.
        float vein = 1.0 - smoothstep(0.25, 0.72, last.y);
        vec3 albedo = mix(uInk, uSeam, vein * vein);

        // A warm key, a cool fill and a neutral sky, with the creases sunk into shadow.
        float key = clamp(dot(n, KEY), 0.0, 1.0) * mix(0.3, 1.0, ao);
        float fill = clamp(dot(n, FILL), 0.0, 1.0);
        float bounce = clamp(-n.y, 0.0, 1.0);
        vec3 ambient = mix(vec3(0.3, 0.32, 0.42), vec3(0.78, 0.76, 0.74), 0.5 + 0.5 * n.y);
        colour = albedo * (vec3(1.0, 0.96, 0.9) * key * 1.25 + vec3(0.86, 0.9, 1.0) * fill * 0.3 + ambient * 0.6 * ao + uPaper * bounce * 0.15 * ao);

        // A soft sheen rather than a wet highlight, a warm rim, and seams that hold a little light of their own.
        float fresnel = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0);
        float specular = pow(clamp(dot(n, normalize(KEY - rd)), 0.0, 1.0), 22.0);
        colour += vec3(1.0, 0.97, 0.92) * specular * 0.22 + uSeam * fresnel * 0.5 * ao;
        colour += uSeam * vein * vein * 0.45;
      }

      gl_FragColor = vec4(min(colour, 1.0), 1.0);
      #include <colorspace_fragment>
      // A little dither hides banding in the pool of shade.
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Progress lives on a plain object so one timeline can scrub the camera and every chapter.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Chapters hold at each framing and crossfade while the camera travels.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -10, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

// Dwell easing: the camera eases in and out between stops, so it lingers on each framing.
const keyAt = (keys, progress) => {
  const scaled = THREE.MathUtils.clamp(progress, 0, 1) * (keys.length - 1);
  const index = Math.min(keys.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return THREE.MathUtils.lerp(keys[index], keys[index + 1], local * local * (3 - 2 * local));
};

const worldUp = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();

renderer.setAnimationLoop((time) => {
  const turn = keyAt(ORBIT, state.progress) + time * 0.001 * SPIN;
  const rise = keyAt(ELEVATION, state.progress);
  const distance = keyAt(DISTANCE, state.progress);

  uniforms.uRo.value.set(
    distance * Math.sin(turn) * Math.cos(rise),
    distance * Math.sin(rise),
    distance * Math.cos(turn) * Math.cos(rise),
  );
  forward.copy(uniforms.uRo.value).negate().normalize();
  right.crossVectors(forward, worldUp).normalize();
  up.crossVectors(right, forward);
  uniforms.uRight.value.copy(right);
  uniforms.uUp.value.copy(up);
  uniforms.uForward.value.copy(forward);
  renderer.getDrawingBufferSize(uniforms.uResolution.value);

  const degrees = Math.round((((turn * 180) / Math.PI) % 360 + 360) % 360);
  azimuth.textContent = String(degrees).padStart(3, '0');
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  // On a narrow screen the bulb sits centred above the captions instead of beside them.
  uniforms.uFrame.value.set(window.innerWidth < 720 ? 0 : FRAMING[0], FRAMING[1]);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
