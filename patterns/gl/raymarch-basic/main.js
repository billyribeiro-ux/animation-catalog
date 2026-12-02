/**
 * Raymarch basics.
 *
 * A full-screen quad runs one fragment shader. For every pixel it casts a ray and sphere-
 * traces a signed distance field: four spheres melted together with a smooth minimum, a
 * rounded box and a torus, standing on an analytic floor. Shading is soft by construction:
 * a wrapped key light with a soft shadow, a cool fill, sky and bounce ambient with
 * ambient occlusion, and a fresnel rim. Scroll orbits the camera; the pointer adds a little
 * parallax on top.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 72; // maximum sphere-tracing steps per ray
const SHADOW_STEPS = 16; // maximum steps along each shadow ray
const RENDER_SCALE = 0.7; // internal resolution as a fraction of CSS pixels; raymarching is costly
const ORBIT = [-0.62, 0.95]; // camera azimuth at the top and the end of the scroll, in radians
const ELEVATION = [0.3, 0.14]; // camera elevation at the top and the end of the scroll
const DISTANCE = [8.8, 7.3]; // camera distance from the target at the top and the end of the scroll
const TARGET = [0.2, 0.8, 0]; // the point the camera orbits
const FOV = 32; // vertical field of view, in degrees
const FRAMING = [0.2, 0.02]; // shifts the subject in the frame (x right, y up), in viewport heights
const POINTER = 0.16; // radians of extra orbit from the pointer
const SCRUB = 1.1; // seconds the camera lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readout = document.querySelector('[data-readout]');
const dial = document.querySelector('[data-dial]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRo: { value: new THREE.Vector3() },
  uRight: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3() },
  uForward: { value: new THREE.Vector3() },
  uResolution: { value: new THREE.Vector2() },
  uFrame: { value: new THREE.Vector2(...FRAMING) },
  uFocal: { value: 1 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2) },
  uClay: { value: new THREE.Color('#c4552b') },
  uSand: { value: new THREE.Color('#e9c9a4') },
  uBone: { value: new THREE.Color('#f1ebdf') },
  uSlate: { value: new THREE.Color('#2f3a46') },
  uFloor: { value: new THREE.Color('#d8d0c2') },
  uSkyLow: { value: new THREE.Color('#e4ddd1') },
  uSkyHigh: { value: new THREE.Color('#f6f3ed') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STEPS, SHADOW_STEPS },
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
    uniform vec3 uClay;
    uniform vec3 uSand;
    uniform vec3 uBone;
    uniform vec3 uSlate;
    uniform vec3 uFloor;
    uniform vec3 uSkyLow;
    uniform vec3 uSkyHigh;

    // Normalised light directions and the bounds of the set.
    const vec3 KEY = vec3(-0.557, 0.647, 0.521);
    const vec3 FILL = vec3(0.868, 0.271, 0.434);
    const vec3 PIVOT = vec3(0.2, 0.8, 0.0);
    const float BOUND = 3.75;
    const float FLOOR_Y = -1.02;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Primitives.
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

    // Smooth minimum: blends two distances, and so the two surfaces, across a band of width k.
    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    // The scene. x is the distance, y the material: 1 clay, 2 bone, 3 slate.
    vec2 map(vec3 p) {
      float s1 = sdSphere(p - vec3(-1.05, 0.5, 0.25), 0.98);
      float s2 = sdSphere(p - vec3(0.4, 0.66, -0.35), 0.86);
      float s3 = sdSphere(p - vec3(-0.3, 1.66, -0.15), 0.7);
      float s4 = sdSphere(p - vec3(0.74, 1.3, 0.4), 0.5);
      float blob = smin(smin(s1, s2, 0.55), smin(s3, s4, 0.45), 0.5);

      float box = sdRoundBox(p - vec3(0.2, -0.62, 0.0), vec3(2.05, 0.4, 1.3), 0.1);

      vec3 q = p - vec3(2.55, 0.02, 0.75);
      q.yz *= rot(1.2);
      q.xz *= rot(-0.55);
      float ring = sdTorus(q, 0.88, 0.2);

      vec2 hit = vec2(blob, 1.0);
      if (box < hit.x) hit = vec2(box, 2.0);
      if (ring < hit.x) hit = vec2(ring, 3.0);
      return hit;
    }

    // Entry and exit distance of the ray through a sphere, or (-1) when it misses.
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
        k.xyy * map(p + k.xyy * h).x +
        k.yyx * map(p + k.yyx * h).x +
        k.yxy * map(p + k.yxy * h).x +
        k.xxx * map(p + k.xxx * h).x
      );
    }

    // Ambient occlusion from how much the field disagrees with the distance along the normal.
    float calcAO(vec3 p, vec3 n) {
      float occlusion = 0.0;
      float weight = 1.0;
      for (int i = 0; i < 4; i++) {
        float h = 0.03 + 0.12 * float(i);
        float d = map(p + n * h).x;
        occlusion += (h - d) * weight;
        weight *= 0.85;
      }
      return clamp(1.0 - 1.6 * occlusion, 0.0, 1.0);
    }

    // Soft shadow: the narrowest cone from the point to the field along the light direction.
    float softShadow(vec3 ro, vec3 rd) {
      float shade = 1.0;
      float t = 0.03;
      for (int i = 0; i < SHADOW_STEPS; i++) {
        float h = map(ro + rd * t).x;
        shade = min(shade, 11.0 * h / t);
        t += clamp(h, 0.05, 0.4);
        if (shade < 0.004 || t > 7.0) break;
      }
      return clamp(shade, 0.0, 1.0);
    }

    vec3 albedoFor(float id, vec3 p) {
      if (id < 1.5) {
        // Dipped glaze: clay below a gently waving line, sand above it.
        float dip = smoothstep(-0.05, 0.05, p.y - 0.95 - 0.1 * sin(p.x * 3.2 + p.z * 2.4));
        return mix(uClay, uSand, dip);
      }
      return id < 2.5 ? uBone : uSlate;
    }

    vec3 sky(vec3 rd) {
      float h = smoothstep(-0.05, 0.6, rd.y);
      return mix(uSkyLow, uSkyHigh, h);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y - uFrame;
      vec3 ro = uRo;
      vec3 rd = normalize(uForward * uFocal + uRight * uv.x + uUp * uv.y);

      // The floor is analytic, so only the objects need marching, and only inside their bounds.
      float tFloor = rd.y < -0.0001 ? (FLOOR_Y - ro.y) / rd.y : 1e5;
      float tObject = 1e5;
      float id = 0.0;
      vec2 bound = sphereBounds(ro, rd, PIVOT, BOUND);
      if (bound.y > 0.0 && bound.x < tFloor) {
        float t = max(bound.x, 0.0);
        for (int i = 0; i < STEPS; i++) {
          vec2 h = map(ro + rd * t);
          if (h.x < 0.001 * t) {
            tObject = t;
            id = h.y;
            break;
          }
          t += h.x;
          if (t > min(bound.y, tFloor)) break;
        }
      }

      vec3 color;
      if (id > 0.0) {
        vec3 p = ro + rd * tObject;
        vec3 n = calcNormal(p);
        float ao = calcAO(p, n);
        float shade = softShadow(p + n * 0.012, KEY);
        vec3 albedo = albedoFor(id, p);

        // Wrapped diffuse terms keep the shadow sides from going flat.
        float key = clamp((dot(n, KEY) + 0.25) / 1.25, 0.0, 1.0);
        float fill = clamp((dot(n, FILL) + 0.5) / 1.5, 0.0, 1.0);
        float skyPart = 0.5 + 0.5 * n.y;
        float bounce = clamp(-n.y, 0.0, 1.0);
        vec3 ambient = mix(uFloor * 0.9, uSkyHigh, skyPart);

        color = albedo * (vec3(1.0, 0.96, 0.9) * key * shade * 0.7 + vec3(0.86, 0.9, 1.0) * fill * 0.2 + ambient * 0.36 * ao + uFloor * bounce * 0.14 * ao);

        float gloss = id > 2.5 ? 0.3 : (id > 1.5 ? 0.16 : 0.07);
        float specular = pow(clamp(dot(n, normalize(KEY - rd)), 0.0, 1.0), 44.0) * shade * gloss;
        float fresnel = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0);
        color += vec3(1.0, 0.97, 0.92) * specular + uSkyHigh * fresnel * 0.16 * ao;
        color = mix(color, sky(rd), smoothstep(18.0, 40.0, tObject));
      } else if (tFloor < 1e4) {
        vec3 p = ro + rd * tFloor;
        float shade = softShadow(p + vec3(0.0, 0.012, 0.0), KEY);
        float contact = clamp(map(p + vec3(0.0, 0.3, 0.0)).x / 0.3, 0.0, 1.0);
        float pool = 1.0 - 0.3 * smoothstep(2.0, 15.0, length(p.xz - PIVOT.xz));

        color = uFloor * pool * (vec3(1.0, 0.96, 0.9) * 0.62 * mix(0.4, 1.0, shade) + vec3(0.86, 0.9, 1.0) * 0.18 + uSkyHigh * 0.3);
        color *= mix(0.74, 1.0, contact);
        color = mix(color, sky(rd), smoothstep(9.0, 42.0, tFloor));
      } else {
        color = sky(rd);
      }

      color = min(color, 1.0);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
      // A little dither hides banding in the long gradients of the sky and floor.
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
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

// Chapters hold at each framing of the set and crossfade while the camera travels.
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

// Pointer parallax: eased so it never snaps.
const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
window.addEventListener(
  'pointermove',
  (event) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = (event.clientY / window.innerHeight) * 2 - 1;
  },
  { passive: true },
);

const target = new THREE.Vector3(...TARGET);
const worldUp = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();
const size = new THREE.Vector2();

renderer.setAnimationLoop(() => {
  const eased = smooth(state.progress);
  pointer.x += (pointer.targetX - pointer.x) * 0.06;
  pointer.y += (pointer.targetY - pointer.y) * 0.06;

  const azimuth = THREE.MathUtils.lerp(ORBIT[0], ORBIT[1], eased) + pointer.x * POINTER;
  const elevation = THREE.MathUtils.lerp(ELEVATION[0], ELEVATION[1], eased) - pointer.y * POINTER * 0.4;
  const distance = THREE.MathUtils.lerp(DISTANCE[0], DISTANCE[1], eased);
  uniforms.uRo.value.set(
    target.x + distance * Math.sin(azimuth) * Math.cos(elevation),
    target.y + distance * Math.sin(elevation),
    target.z + distance * Math.cos(azimuth) * Math.cos(elevation),
  );
  forward.subVectors(target, uniforms.uRo.value).normalize();
  right.crossVectors(forward, worldUp).normalize();
  up.crossVectors(right, forward);
  uniforms.uRight.value.copy(right);
  uniforms.uUp.value.copy(up);
  uniforms.uForward.value.copy(forward);
  renderer.getDrawingBufferSize(size);
  uniforms.uResolution.value.copy(size);

  const degrees = Math.round(((azimuth * 180) / Math.PI + 360) % 360);
  readout.textContent = String(degrees).padStart(3, '0');
  dial.setAttribute('transform', 'rotate(' + ((azimuth * 180) / Math.PI) + ' 22 22)');

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
