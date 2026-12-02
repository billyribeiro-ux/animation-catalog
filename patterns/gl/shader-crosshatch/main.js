/**
 * Crosshatch shading on a 3D object. Light on the form is sorted into tones, and each tone adds
 * a set of screen-space strokes in a new direction until four sets cross into solid chalk. The
 * pointer carries the lamp (hover to move the light) while the still life turns slowly on its own.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 9; // pixels between strokes at 720p
const WEIGHT = 1.2; // stroke half-width in pixels
const TONES = [0.14, 0.38, 0.62, 0.86]; // light level at which each stroke set begins
const ANGLES = [-0.55, 1.02, 0.25, -1.32]; // stroke directions in radians
const WOBBLE = 0.5; // how far the noise bends a stroke, as a share of the spacing
const LAMP = { azimuth: -0.85, elevation: 0.75 }; // starting lamp, upper left
const REACH = 0.7; // seconds the lamp takes to follow the pointer
const SPIN = 0.00009; // radians per millisecond the still life turns
const GROUND_TONE = 0.3; // light level of the table top before its shadows
const PAPER = '#101c18';
const CHALK = '#e9e3d0';
const BODY = '#1c2a25';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color(PAPER), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2.2, 12.5);
camera.lookAt(1.5, 1.9, 0);
camera.updateMatrixWorld();

const noise = new THREE.TextureLoader().load('/assets/noise.png');
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;

const VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec2 vUv;
  varying vec3 vObject;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -view.xyz;
    vUv = uv;
    vObject = position;
    gl_Position = projectionMatrix * view;
  }
`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uSpacing;
  uniform float uWeight;
  uniform float uTones[4];
  uniform float uAngles[4];
  uniform float uFlat;
  uniform float uGroundTone;
  uniform vec3 uLight;
  uniform vec3 uLightWorld;
  uniform vec4 uShadows[2]; // radius, x, y in table space, length
  uniform vec3 uChalk;
  uniform vec3 uBody;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec2 vUv;
  varying vec3 vObject;

  // One set of parallel strokes. Noise bends each stroke and varies its pressure, so the lines
  // read as drawn rather than printed.
  float hatch(vec2 px, float angle, float weight, vec2 wobble) {
    float across = dot(px, vec2(cos(angle), sin(angle))) + wobble.x * uSpacing * ${WOBBLE.toFixed(2)};
    float toLine = abs(fract(across / uSpacing) - 0.5) * uSpacing;
    return 1.0 - smoothstep(weight - 0.75, weight + 0.75, toLine);
  }

  void main() {
    vec2 px = gl_FragCoord.xy;
    vec2 wobble = texture2D(uNoise, px / 460.0).rg - 0.5;
    vec3 lightWorld = normalize(uLightWorld);
    float light;
    if (uFlat > 0.5) {
      // Table top: an even tone, dropped to bare paper in each object's shadow.
      vec2 away = -lightWorld.xz / max(lightWorld.y, 0.35);
      away.y = -away.y; // table space measures the second axis away from the camera
      float shade = 0.0;
      for (int i = 0; i < 2; i++) {
        float d = length(vObject.xy - (uShadows[i].yz + away * uShadows[i].w));
        shade = max(shade, 1.0 - smoothstep(uShadows[i].x * 0.55, uShadows[i].x, d));
      }
      float fade = (1.0 - smoothstep(2.0, 9.0, -vObject.y)) * smoothstep(-14.0, -4.0, vObject.y) * smoothstep(-0.5, 1.5, vObject.x);
      light = uGroundTone * (1.0 - shade) * fade;
    } else {
      // Plain Lambert across the visible hemisphere, so the four tones span the whole form.
      light = smoothstep(-0.15, 0.9, dot(normalize(vNormal), normalize(uLight)));
    }
    float ink = 0.0;
    float weight = uWeight * (0.6 + 0.8 * wobble.y);
    for (int i = 0; i < 4; i++) {
      ink = max(ink, hatch(px, uAngles[i], weight, wobble) * smoothstep(uTones[i], uTones[i] + 0.08, light));
    }
    ink = max(ink, smoothstep(0.96, 1.0, light) * 0.92);
    // A contour keeps the unlit side of the form from vanishing into the paper.
    float contour = (1.0 - smoothstep(0.22, 0.3, abs(dot(normalize(vNormal), normalize(vView))))) * (1.0 - uFlat);
    gl_FragColor = vec4(mix(uBody, uChalk, max(ink, contour * 0.75)), 1.0);
    #include <colorspace_fragment>
  }
`;

const uniforms = {
  uNoise: { value: noise },
  uSpacing: { value: SPACING },
  uWeight: { value: WEIGHT },
  uTones: { value: TONES },
  uAngles: { value: ANGLES },
  uGroundTone: { value: GROUND_TONE },
  uLight: { value: new THREE.Vector3(0, 1, 0) },
  uLightWorld: { value: new THREE.Vector3(0, 1, 0) },
  uShadows: { value: [new THREE.Vector4(1.5, 0, 0, 1.1), new THREE.Vector4(0.8, 0, 0, 0.6)] },
  uChalk: { value: new THREE.Color(CHALK) },
  uBody: { value: new THREE.Color(BODY) },
};
const material = (flat) =>
  new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFlat: { value: flat } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });

// A tilted egg and a small sphere on a turntable; the table is a plane with the same shader.
const group = new THREE.Group();
group.position.set(2.2, 0, 0);
scene.add(group);
const egg = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), material(0));
egg.scale.set(1.4, 1.8, 1.4);
egg.position.y = 1.8;
egg.rotation.z = 0.3;
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), material(0));
ball.position.set(1.7, 0.75, 0.9);
group.add(egg, ball);

const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), material(1));
table.rotation.x = -Math.PI / 2;
scene.add(table);

// The pointer is the lamp: x swings it around the still life, y raises and lowers it.
window.addEventListener('pointermove', (event) => {
  const x = (event.clientX / window.innerWidth) * 2 - 1;
  const y = (event.clientY / window.innerHeight) * 2 - 1;
  gsap.to(LAMP, {
    azimuth: x * 1.3,
    elevation: THREE.MathUtils.clamp(0.95 - y * 0.6, 0.3, 1.25),
    duration: REACH,
    ease: 'power2.out',
    overwrite: true,
  });
});

const lightWorld = new THREE.Vector3();
const placed = new THREE.Vector3();
const degrees = THREE.MathUtils.radToDeg;
let lastReadout = '';

renderer.setAnimationLoop((time) => {
  group.rotation.y = time * SPIN;
  const azimuth = LAMP.azimuth;
  const elevation = LAMP.elevation;
  lightWorld.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
  uniforms.uLight.value.copy(lightWorld).transformDirection(camera.matrixWorldInverse);
  uniforms.uLightWorld.value.copy(lightWorld);
  // Shadows follow the objects in table space (x, -z).
  const [eggShadow, ballShadow] = uniforms.uShadows.value;
  egg.getWorldPosition(placed);
  eggShadow.set(1.5, placed.x, -placed.z, 1.1);
  ball.getWorldPosition(placed);
  ballShadow.set(0.8, placed.x, -placed.z, 0.6);
  const text = `${Math.round(degrees(azimuth))}° / ${Math.round(degrees(elevation))}°`;
  if (text !== lastReadout) {
    readout.textContent = text;
    lastReadout = text;
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
