/**
 * Raymarch morph.
 *
 * One fragment shader sphere-traces a signed distance field whose shape is blended between
 * three forms as the user scrolls: a twisted monolith, a sphere cut by a gyroid, and a ring
 * with a wavering tube. The blend interpolates the two distances and roughens the seam with
 * noise, so the surface boils while it changes; the step length is shortened mid-morph
 * because the blended field is no longer an exact distance. Shading is a dark glossy
 * material lit by an analytic studio: two soft boxes, a low strip, a warm key and an
 * iridescent fresnel tint.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 72; // maximum sphere-tracing steps per ray
const RENDER_SCALE = 0.7; // internal resolution as a fraction of CSS pixels; raymarching is costly
const MORPH_WINDOWS = [
  [0.16, 0.44],
  [0.56, 0.84],
]; // scroll ranges of the two morphs
const DISSOLVE = 0.5; // how roughly noise breaks up the seam between two forms
const TWIST = 0.5; // radians per unit of height for the monolith
const LATTICE = [3.4, 0.52]; // gyroid frequency and strut thickness of the lattice sphere
const WREATH = [1.35, 0.3, 0.09]; // ring radius, tube radius and ripple of the wreath
const SPIN = 0.1; // ambient yaw, radians per second
const TURNS = 2.2; // radians of yaw added by one full scroll
const DISTANCE = 9.6; // camera distance from the form
const FOV = 30; // vertical field of view, in degrees
const FRAMING_Y = 0.1; // shifts the form up in the frame, in viewport heights
const SCRUB = 1.1; // seconds the morph lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const words = [...document.querySelectorAll('[data-word]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRo: { value: new THREE.Vector3() },
  uRight: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3() },
  uForward: { value: new THREE.Vector3() },
  uResolution: { value: new THREE.Vector2() },
  uFocal: { value: 1 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2) },
  uFrameY: { value: FRAMING_Y },
  uStage: { value: 0 },
  uTime: { value: 0 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: {
    STEPS,
    TWIST,
    GYROID_SCALE: LATTICE[0].toFixed(1),
    GYROID_STRUT: LATTICE[1].toFixed(2),
    WREATH_RADIUS: WREATH[0].toFixed(2),
    WREATH_TUBE: WREATH[1].toFixed(2),
    WREATH_RIPPLE: WREATH[2].toFixed(2),
    DISSOLVE: DISSOLVE.toFixed(2),
  },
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
    uniform float uFocal;
    uniform float uFrameY;
    uniform float uStage;
    uniform float uTime;

    // Normalised directions of the studio lights, and the bounds of every form.
    const vec3 KEY = vec3(0.408, 0.715, 0.569);
    const vec3 BOX_SOFT = vec3(0.468, 0.702, 0.562);
    const vec3 BOX_HARD = vec3(-0.795, 0.511, 0.341);
    const vec3 STRIP = vec3(0.2, 0.05, 0.979);
    const float BOUND = 2.7;

    // Simplex noise, 3D (Ashima Arts / Ian McEwan, MIT).
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdSphere(vec3 p, float r) {
      return length(p) - r;
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdTorus(vec3 p, float R, float t) {
      vec2 q = vec2(length(p.xz) - R, p.y);
      return length(q) - t;
    }

    // Form I: a slab twisted about its vertical axis. A twist breaks the distance bound, so
    // the result is scaled down to stay safe.
    float formMonolith(vec3 p) {
      p -= vec3(0.0, 0.15, 0.0);
      p.xz = rot(p.y * TWIST) * p.xz;
      return sdRoundBox(p, vec3(0.78, 1.6, 0.3), 0.16) * 0.6;
    }

    // Form II: a sphere keeping only a shell around a gyroid surface, which leaves a lattice.
    float formLattice(vec3 p) {
      p.y -= 0.1;
      vec3 q = p * GYROID_SCALE;
      float gyroid = dot(sin(q), cos(q.zxy));
      return max(sdSphere(p, 1.75), abs(gyroid) - GYROID_STRUT) * 0.7;
    }

    // Form III: a ring facing the camera whose tube thickens and thins seven times around.
    float formWreath(vec3 p) {
      p.y -= 0.1;
      float a = atan(p.y, p.x);
      return sdTorus(p.xzy, WREATH_RADIUS, WREATH_TUBE + WREATH_RIPPLE * cos(a * 7.0));
    }

    // Blend factor between two forms, roughened by noise so the seam boils instead of sliding.
    float dissolve(vec3 p, float t) {
      float mid = sin(t * 3.14159265);
      float n = snoise(p * 2.2 + vec3(0.0, uTime * 0.25, 0.0));
      return clamp(t + n * DISSOLVE * mid, 0.0, 1.0);
    }

    // The blended field. A convex combination of two distances is still a lower bound on the
    // distance to the blended surface, but the noise is not, so steps shorten mid-morph.
    float map(vec3 p) {
      float t;
      float d;
      if (uStage < 1.0) {
        t = dissolve(p, clamp(uStage, 0.0, 1.0));
        d = mix(formMonolith(p), formLattice(p), t);
      } else {
        t = dissolve(p, clamp(uStage - 1.0, 0.0, 1.0));
        d = mix(formLattice(p), formWreath(p), t);
      }
      return d * mix(1.0, 0.7, sin(t * 3.14159265));
    }

    vec2 sphereBounds(vec3 ro, vec3 rd, vec3 c, float r) {
      vec3 oc = ro - c;
      float b = dot(oc, rd);
      float h = b * b - dot(oc, oc) + r * r;
      if (h < 0.0) return vec2(-1.0);
      h = sqrt(h);
      return vec2(-b - h, -b + h);
    }

    vec3 calcNormal(vec3 p) {
      const float h = 0.0008;
      vec2 k = vec2(1.0, -1.0);
      return normalize(
        k.xyy * map(p + k.xyy * h) +
        k.yyx * map(p + k.yyx * h) +
        k.yxy * map(p + k.yxy * h) +
        k.xxx * map(p + k.xxx * h)
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occlusion = 0.0;
      float weight = 1.0;
      for (int i = 0; i < 4; i++) {
        float h = 0.03 + 0.14 * float(i);
        float d = map(p + n * h);
        occlusion += (h - d) * weight;
        weight *= 0.85;
      }
      return clamp(1.0 - 1.6 * occlusion, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y - vec2(0.0, uFrameY);
      vec3 ro = uRo;
      vec3 rd = normalize(uForward * uFocal + uRight * uv.x + uUp * uv.y);

      float tHit = -1.0;
      vec2 bound = sphereBounds(ro, rd, vec3(0.0, 0.1, 0.0), BOUND);
      if (bound.y > 0.0) {
        float t = max(bound.x, 0.0);
        for (int i = 0; i < STEPS; i++) {
          float d = map(ro + rd * t);
          if (d < 0.001 * t) {
            tHit = t;
            break;
          }
          t += d;
          if (t > bound.y) break;
        }
      }

      // Backdrop: a soft pool of light behind the form.
      vec3 color = mix(vec3(0.010, 0.011, 0.016), vec3(0.075, 0.09, 0.135), exp(-dot(uv, uv) * 1.9));

      if (tHit > 0.0) {
        vec3 p = ro + rd * tHit;
        vec3 n = calcNormal(p);
        float ao = calcAO(p, n);
        vec3 r = reflect(rd, n);
        float fresnel = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 5.0);

        // Analytic studio: a soft gradient dome, one broad and one hard soft box, a low strip.
        float soft = smoothstep(0.8, 0.96, dot(r, BOX_SOFT));
        float hard = smoothstep(0.94, 0.995, dot(r, BOX_HARD));
        float strip = smoothstep(0.55, 0.8, dot(r, STRIP)) * (1.0 - smoothstep(0.0, 0.3, abs(r.y - 0.05)));
        vec3 dome = mix(vec3(0.015, 0.017, 0.024), vec3(0.12, 0.14, 0.19), 0.5 + 0.5 * r.y);
        vec3 environment = dome + vec3(1.0, 0.9, 0.78) * soft * 1.5 + vec3(0.8, 0.9, 1.0) * hard * 2.4 + vec3(1.0) * strip * 0.45;

        // Thin-film tint that drifts with the viewing angle.
        vec3 tint = 0.5 + 0.5 * cos(6.2831853 * (fresnel * 0.9 + vec3(0.0, 0.33, 0.67)) + uTime * 0.05);
        vec3 base = vec3(0.035, 0.036, 0.04);
        color = base * (0.25 + 0.75 * ao) + environment * mix(0.08, 0.6, fresnel) * mix(vec3(1.0), tint, 0.6) * ao;

        float key = clamp(dot(n, KEY), 0.0, 1.0);
        color += vec3(1.0, 0.86, 0.7) * key * 0.16 * ao;
        color += vec3(1.0, 0.92, 0.82) * pow(clamp(dot(n, normalize(KEY - rd)), 0.0, 1.0), 90.0) * 1.3;
      }

      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Progress lives on a plain object so one timeline can scrub the morph and every chapter.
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

// The big word, the notes and the meter all hold while a form is at rest and crossfade while
// the surface boils.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  const word = words[index];
  const show = (target) => {
    if (index > 0) {
      timeline.fromTo(target, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
    }
    if (index < chapters.length - 1) {
      timeline.to(target, { autoAlpha: 0, yPercent: -12, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
    }
  };
  show(chapter);
  show(word);
});

const worldUp = new THREE.Vector3(0, 1, 0);
const target = new THREE.Vector3(0, 0.1, 0);
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();
const size = new THREE.Vector2();

renderer.setAnimationLoop((time) => {
  const progress = state.progress;
  const seconds = time * 0.001;
  uniforms.uTime.value = seconds;

  // Two windowed ramps add up to a stage from 0 (monolith) to 2 (wreath).
  let stage = 0;
  MORPH_WINDOWS.forEach(([from, to]) => {
    stage += smooth((progress - from) / (to - from));
  });
  uniforms.uStage.value = stage;

  const azimuth = 0.45 + progress * TURNS + seconds * SPIN;
  const elevation = 0.16;
  uniforms.uRo.value.set(
    target.x + DISTANCE * Math.sin(azimuth) * Math.cos(elevation),
    target.y + DISTANCE * Math.sin(elevation),
    target.z + DISTANCE * Math.cos(azimuth) * Math.cos(elevation),
  );
  forward.subVectors(target, uniforms.uRo.value).normalize();
  right.crossVectors(forward, worldUp).normalize();
  up.crossVectors(right, forward);
  uniforms.uRight.value.copy(right);
  uniforms.uUp.value.copy(up);
  uniforms.uForward.value.copy(forward);
  renderer.getDrawingBufferSize(size);
  uniforms.uResolution.value.copy(size);

  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = 'scaleX(' + progress + ')';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
