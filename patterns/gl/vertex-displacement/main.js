/**
 * Vertex displacement. A grid is displaced in the vertex shader by two crossing swells, two
 * scales of drifting noise and a bump that follows the pointer. Scroll progress sets the sea
 * state: wave height, chop, and how far the swell has travelled. The fragment shader prints it:
 * two blues, shading from the surface slope, a contour line every so many centimetres, and a
 * dissolve into the paper with distance.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sea state lags behind the scroll
const HEIGHT = [0.7, 2.6, 1.7]; // significant wave height in metres at the three stops
const CHOP = [0.25, 1, 1.9]; // fine-ripple strength at the three stops
const TRAVEL = 7; // radians the swell is pushed forward over the full scroll
const TEMPO = 0.55; // ambient speed of the water when nothing is scrolling
const SEGMENTS = [220, 150]; // grid subdivisions across the 44 × 30 metre plane
const LINES = 3.4; // contour lines per metre of height
const POINTER_RADIUS = 0.22; // falloff of the pointer bump
const POINTER_LIFT = 1.25; // metres the bump adds at its centre
const POINTER_MEMORY = 900; // ms the bump lingers after the pointer stops
const FOV = 38;
const CAMERA = [0, 3.4, 9];
const LOOK_AT = [0, 0.6, -4];
const CAPTION_SPAN = 0.19; // scroll progress either side of a stop over which its caption shows
const CAPTION_FADE = 0.07; // progress spent fading a caption in or out
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const ticks = document.querySelector('[data-ticks]');
const fill = document.querySelector('[data-fill]');
const marker = document.querySelector('[data-marker]');
const heightOut = document.querySelector('[data-height]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(...CAMERA);
camera.lookAt(new THREE.Vector3(...LOOK_AT));

const noise = await new THREE.TextureLoader().loadAsync('/assets/noise.png');
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
noise.minFilter = THREE.LinearFilter;
noise.generateMipmaps = false;

const uniforms = {
  uTime: { value: 0 },
  uHeight: { value: HEIGHT[0] },
  uChop: { value: CHOP[0] },
  uTravel: { value: 0 },
  uNoise: { value: noise },
  uPointer: { value: new THREE.Vector3(0, 0, 0) }, // x, z on the water and the bump's strength
  uPointerRadius: { value: POINTER_RADIUS },
  uPointerLift: { value: POINTER_LIFT },
  uLines: { value: LINES },
  uDeep: { value: new THREE.Color('#18206e') },
  uCrest: { value: new THREE.Color('#6a7dff') },
  uAccent: { value: new THREE.Color('#ff5a1f') },
  uPaper: { value: new THREE.Color('#f2ede2') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform sampler2D uNoise;
    uniform float uTime;
    uniform float uHeight;
    uniform float uChop;
    uniform float uTravel;
    uniform vec3 uPointer;
    uniform float uPointerRadius;
    uniform float uPointerLift;

    varying vec3 vNormal;
    varying vec3 vWorld;
    varying float vHeight;
    varying float vStir;

    // Height of the water in metres at a point of the plane, given in world x and z.
    float heightAt(vec2 q) {
      float swell = sin(dot(q, vec2(0.196, 0.981)) * 0.55 + uTime * 0.9 + uTravel) * 0.62
                  + sin(dot(q, vec2(-0.6, 0.8)) * 1.15 + uTime * 1.25 - uTravel * 1.4) * 0.24;
      float broad = texture2D(uNoise, q * 0.028 + vec2(uTime * 0.008, uTime * 0.016)).r - 0.5;
      float fine = texture2D(uNoise, q * 0.075 - vec2(uTime * 0.021, uTime * 0.009)).r - 0.5;
      float away = dot(q - uPointer.xy, q - uPointer.xy);
      float bump = uPointer.z * exp(-away * uPointerRadius) * uPointerLift;
      return swell * uHeight * 0.5 + (broad * 1.5 + fine * 0.9) * uChop * uHeight * 0.2 + bump;
    }

    void main() {
      // The plane is rotated flat: its local x and y are the world's x and -z.
      vec2 q = vec2(position.x, -position.y);
      float height = heightAt(q);
      float probe = 0.14;
      // The surface normal from two finite differences of the height.
      vec3 normal = normalize(vec3(height - heightAt(q + vec2(probe, 0.0)), probe, height - heightAt(q + vec2(0.0, probe))));

      vec4 world = modelMatrix * vec4(position.xy, height, 1.0);
      vWorld = world.xyz;
      vNormal = normal;
      vHeight = height;
      vStir = exp(-dot(q - uPointer.xy, q - uPointer.xy) * uPointerRadius * 0.55) * uPointer.z;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uDeep;
    uniform vec3 uCrest;
    uniform vec3 uAccent;
    uniform vec3 uPaper;
    uniform float uHeight;
    uniform float uLines;

    varying vec3 vNormal;
    varying vec3 vWorld;
    varying float vHeight;
    varying float vStir;

    void main() {
      // Two blues: troughs go deep, crests lift toward the pale one.
      float level = vHeight / max(uHeight * 0.5, 0.05);
      vec3 color = mix(uDeep, uCrest, smoothstep(-0.6, 1.0, level));

      // Shade by slope: faces turned to the light lift, those turned away sink.
      float facing = dot(normalize(vNormal), normalize(vec3(-0.45, 0.75, 0.5)));
      color *= mix(0.74, 1.12, smoothstep(0.55, 1.0, facing));

      // Contour lines, anti-aliased against how fast the height changes per pixel.
      float contours = vHeight * uLines;
      float toLine = abs(fract(contours - 0.5) - 0.5) / max(fwidth(contours), 0.0001);
      color = mix(color, uPaper, (1.0 - smoothstep(0.0, 1.3, toLine)) * 0.88);

      // The pointer warms the water it stirs.
      color = mix(color, uAccent, clamp(vStir * 1.6, 0.0, 1.0) * 0.9);

      // Dissolve into the paper with distance, so there is no horizon edge.
      float away = length(vWorld - cameraPosition);
      color = mix(color, uPaper, smoothstep(13.0, 24.0, away));

      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(44, 30, ...SEGMENTS), material);
water.rotation.x = -Math.PI / 2;
scene.add(water);

const frame = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
};
frame();
window.addEventListener('resize', frame);

// --- Scroll -----------------------------------------------------------------------------------
// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
gsap.to(move, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
const smooth = (value) => value * value * (3 - 2 * value);
// Between stops the sea state eases in and out, so each caption sits on a settled state.
const between = (keys, progress) => {
  const scaled = progress * (keys.length - 1);
  const at = Math.min(keys.length - 2, Math.floor(scaled));
  return THREE.MathUtils.lerp(keys[at], keys[at + 1], smooth(scaled - at));
};

// --- Pointer ----------------------------------------------------------------------------------
// The pointer is projected onto the water. Its position and strength are eased in the loop, so
// the bump trails the cursor and sinks a moment after it stops.
const raycaster = new THREE.Raycaster();
const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const pointer = { x: 0, z: 0, strength: 0, lastMove: -Infinity, hasMoved: false };
window.addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType === 'touch') return;
    ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(surface, hit)) return;
    pointer.x = hit.x;
    pointer.z = hit.z;
    pointer.lastMove = performance.now();
    pointer.hasMoved = true;
  },
  { passive: true },
);

// --- Readouts ---------------------------------------------------------------------------------
const SCALE_MAX = 3; // metres on the gauge
for (let metre = 0; metre <= SCALE_MAX * 2; metre++) {
  const at = `${100 - (metre / (SCALE_MAX * 2)) * 100}%`;
  const tick = document.createElement('i');
  tick.style.setProperty('--at', at);
  if (metre % 2 === 0) {
    tick.className = 'major';
    const label = document.createElement('span');
    label.style.setProperty('--at', at);
    label.textContent = String(metre / 2);
    ticks.appendChild(label);
  }
  ticks.appendChild(tick);
}

// --- Loop -------------------------------------------------------------------------------------
const started = performance.now();
let previous = started;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const delta = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const ease = 1 - Math.exp(-delta * 7);

  const height = between(HEIGHT, move.progress);
  uniforms.uHeight.value = height;
  uniforms.uChop.value = between(CHOP, move.progress);
  uniforms.uTravel.value = move.progress * TRAVEL;
  uniforms.uTime.value = ((now - started) / 1000) * TEMPO;

  const wanted = pointer.hasMoved && now - pointer.lastMove < POINTER_MEMORY ? 1 : 0;
  uniforms.uPointer.value.x += (pointer.x - uniforms.uPointer.value.x) * ease;
  uniforms.uPointer.value.y += (pointer.z - uniforms.uPointer.value.y) * ease;
  uniforms.uPointer.value.z += (wanted - uniforms.uPointer.value.z) * ease;

  // Each caption is up while the sea is on its stop and fades over the travel between stops.
  captions.forEach((caption, at) => {
    const away = move.progress - at / (captions.length - 1);
    const alpha = THREE.MathUtils.clamp((CAPTION_SPAN - Math.abs(away)) / CAPTION_FADE, 0, 1);
    gsap.set(caption, { autoAlpha: alpha, y: (1 - alpha) * -14 * Math.sign(away || -1) });
  });

  const metres = Math.min(SCALE_MAX, height);
  const level = `${(metres / SCALE_MAX) * 100}%`;
  fill.style.height = level;
  marker.style.bottom = level;
  heightOut.textContent = `${metres.toFixed(1)} m`;

  renderer.render(scene, camera);
});
