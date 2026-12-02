/**
 * Raymarched tunnel.
 *
 * One distance field describes the whole tunnel: a tube whose radius swells with depth in a
 * four-unit wave, so the ribs repeat forever without any geometry, and more slowly along the
 * walk, so it passes through tight passages and wide chambers. Lamps and panel joints are read
 * from the same coordinates, and spiral because their angle is offset by depth. Scroll walks the
 * camera along the axis with a gentle sway. The fog brightens with distance instead of
 * darkening, so the far end reads as light that never comes nearer.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 72; // maximum sphere-tracing steps per ray
const RENDER_SCALE = 0.6; // internal resolution as a fraction of CSS pixels; raymarching is costly
const RADIUS = 2.4; // tunnel radius at the base of each rib
const RIB = 0.34; // how far each rib swells inward
const RING = 4; // depth of one rib, in world units
const LAMPS = 8; // lamps per ring
const TWIST = Math.PI / LAMPS / RING; // radians the lamps and joints spiral per unit of depth
const SPAN = RING * 4; // units of tunnel before the whole pattern repeats: four ribs
const BREATHE = 0.9; // how far the radius swells and shrinks along one span
const FAR = 64; // distance at which a ray is given over to the fog
const TRAVEL = 46; // units walked across the track
const DRIFT = 0.8; // units per second walked even where the scroll rests
const SWAY = [0.32, 0.26]; // how far the camera wanders off the axis, x and y
const FOV = 34; // vertical field of view, in degrees
const FRAMING = [0.21, 0.03]; // shifts the vanishing point (x right, y up), in viewport heights
const SCRUB = 1.2; // seconds the walk lags behind the scroll
// ---------------------------------------------------------------------------------------------

// Over one span the spiral turns a whole number of lamp steps and the sway completes whole
// cycles, so the walk can wrap around and the numbers never grow large enough to trouble the noise.
const PERIOD = SPAN;

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const depth = document.querySelector('[data-depth]');
const ring = document.querySelector('[data-ring]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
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
  uRadius: { value: RADIUS },
  uRib: { value: RIB },
  uRing: { value: RING },
  uTwist: { value: TWIST },
  uSpan: { value: SPAN },
  uBreathe: { value: BREATHE },
  uLampStep: { value: (Math.PI * 2) / LAMPS },
  uFar: { value: FAR },
  uConcrete: { value: new THREE.Color('#8a8478') },
  uSodium: { value: new THREE.Color('#ffb45a') },
  uGlow: { value: new THREE.Color('#6a4018') },
  uCool: { value: new THREE.Color('#6c7a94') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STEPS },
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
    uniform float uRadius;
    uniform float uRib;
    uniform float uRing;
    uniform float uTwist;
    uniform float uSpan;
    uniform float uBreathe;
    uniform float uLampStep;
    uniform float uFar;
    uniform vec3 uConcrete;
    uniform vec3 uSodium;
    uniform vec3 uGlow;
    uniform vec3 uCool;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    // x: distance to the wall. y: rib height at the sample, 0 at its base and 1 on its crown.
    // The radius itself swells and shrinks along the tunnel, so the walk passes tight passages
    // and wide chambers without ever leaving the one repeating span.
    vec2 map(vec3 p) {
      float wave = 0.5 + 0.5 * cos(p.z * 6.2831853 / uRing);
      float rib = smoothstep(0.5, 1.0, wave);
      float radius = uRadius + uBreathe * sin(p.z * 6.2831853 / uSpan);
      // Both waves tilt the surface, so the estimate is shortened to stay a lower bound.
      return vec2((radius - uRib * rib - length(p.xy)) * 0.6, rib);
    }

    vec3 calcNormal(vec3 p) {
      const float h = 0.004;
      vec2 k = vec2(1.0, -1.0);
      return normalize(
        k.xyy * map(p + k.xyy * h).x +
        k.yyx * map(p + k.yyx * h).x +
        k.yxy * map(p + k.yxy * h).x +
        k.xxx * map(p + k.xxx * h).x
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occlusion = 0.0;
      float weight = 1.0;
      for (int i = 0; i < 4; i++) {
        float h = 0.02 + 0.12 * float(i);
        occlusion += (h - map(p + n * h).x) * weight;
        weight *= 0.85;
      }
      return clamp(1.0 - 1.4 * occlusion, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y - uFrame;
      vec3 ro = uRo;
      vec3 rd = normalize(uForward * uFocal + uRight * uv.x + uUp * uv.y);

      float t = 0.0;
      float hit = 0.0;
      for (int i = 0; i < STEPS; i++) {
        float d = map(ro + rd * t).x;
        if (d < 0.001 * t) {
          hit = 1.0;
          break;
        }
        t += d;
        if (t > uFar) break;
      }
      t = min(t, uFar);

      vec3 colour = vec3(0.0);
      if (hit > 0.5) {
        vec3 p = ro + rd * t;
        float rib = map(p).y;
        vec3 n = calcNormal(p);
        float ao = calcAO(p, n);

        // Unrolled wall coordinates. The angle is turned by depth, so joints and lamps spiral.
        float around = atan(p.y, p.x);
        float angle = around + p.z * uTwist;
        float toCrown = mod(p.z + 0.5 * uRing, uRing) - 0.5 * uRing;
        float toLamp = abs(mod(angle + 0.5 * uLampStep, uLampStep) - 0.5 * uLampStep);

        // Concrete: grime stretched along the tunnel, darker in the joints, paler on the crowns.
        vec2 wall = vec2(around * uRadius, p.z);
        float grime = noise(vec2(wall.x * 2.0, wall.y * 0.5)) * 0.65 + noise(wall * 4.0) * 0.35;
        float joint = smoothstep(0.975, 1.0, 0.5 + 0.5 * cos(angle * 16.0));
        vec3 albedo = uConcrete * (0.7 + 0.6 * grime) * (0.8 + 0.4 * rib) * (1.0 - 0.5 * joint);

        // Lamps: a slim band on the near flank of every crown, eight times around.
        float lamp = (step(-0.8, toCrown) - step(-0.62, toCrown)) * (1.0 - smoothstep(0.07, 0.11, toLamp));

        // Light pools around the lamps and skims the crowns; the creases stay dark and cool.
        float pool = exp(-abs(toCrown + 0.71) * 1.3) * exp(-toLamp * toLamp * 9.0);
        float facing = clamp(dot(n, vec3(0.0, 0.0, -1.0)), 0.0, 1.0);
        float inward = clamp(dot(n, normalize(vec3(-p.x, -p.y, 0.0))), 0.0, 1.0);
        colour = albedo * (uCool * 0.7 * (0.3 + 0.7 * ao) + uSodium * pool * 3.0 * (0.2 + 0.8 * facing) * mix(0.3, 1.0, ao));
        colour += albedo * uSodium * rib * inward * 0.25 * ao;
        colour = mix(colour, uSodium * 2.2, lamp);
      }

      // Fog that brightens with distance: the far end reads as light that never comes nearer.
      float fog = 1.0 - exp(-t * 0.05);
      colour = mix(colour, uGlow, fog);
      colour += uSodium * exp(-length(uv) * 5.0) * 0.3 * fog;

      gl_FragColor = vec4(colour, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Progress lives on a plain object so one timeline can scrub the walk and every chapter.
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

// Chapters hold at each stop and crossfade while the camera walks on.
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

const worldUp = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();

renderer.setAnimationLoop((time) => {
  const walked = state.progress * TRAVEL + time * 0.001 * DRIFT;
  const loop = walked % PERIOD;

  // The camera wanders a little off the axis and glances around as it walks.
  uniforms.uRo.value.set(
    SWAY[0] * Math.sin(loop * (Math.PI / 4)),
    SWAY[1] * Math.sin(loop * (Math.PI / 2) + 1.3),
    loop,
  );
  forward.set(0.06 * Math.sin(loop * (Math.PI / 4) + 0.8), 0.05 * Math.cos(loop * (Math.PI / 2)), 1).normalize();
  right.crossVectors(forward, worldUp).normalize();
  up.crossVectors(right, forward);
  uniforms.uRight.value.copy(right);
  uniforms.uUp.value.copy(up);
  uniforms.uForward.value.copy(forward);
  renderer.getDrawingBufferSize(uniforms.uResolution.value);

  depth.textContent = String(Math.round(walked)).padStart(3, '0');
  ring.textContent = String(Math.floor(walked / RING)).padStart(3, '0');
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uFrame.value.set(window.innerWidth < 720 ? 0 : FRAMING[0], FRAMING[1]);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
