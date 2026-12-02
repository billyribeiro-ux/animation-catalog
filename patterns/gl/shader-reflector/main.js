/**
 * Planar mirror floor. The room renders a second time from a camera mirrored through the
 * floor plane (three's Reflector) and the floor shader samples that image with a slow
 * ripple, darkens it toward the tint of wet basalt, then fades it into the horizon colour so
 * the mirror reads as a material rather than a copy of the scene. A shader sky dome keeps
 * background and horizon tone-mapped like everything else, so no seam shows where floor
 * meets sky.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT_SPEED = 0.09; // radians per second of the camera's slow orbit
const DRIFT_RADIUS = 1.7; // metres of side-to-side drift
const EYE_HEIGHT = 1.55;
const KNOT_SPIN = 0.16; // radians per second of the sculpture's rotation
const RIPPLE_AMPLITUDE = 0.0045; // uv units of the slow surface ripple
const FADE_START = 9; // metres where the mirror starts fading into the horizon
const FADE_END = 34; // metres where the mirror is fully horizon-coloured
const HORIZON = '#191310';
const ZENITH = '#070709';
const GLOW = '#9a6136';
const MIRROR_TINT = 0x1e1e26;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, EYE_HEIGHT, 7.6);

// Sky dome: gradient plus a warm glow behind the sculpture, tone mapped with the scene.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(90, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uHorizon: { value: new THREE.Color(HORIZON) },
      uZenith: { value: new THREE.Color(ZENITH) },
      uGlow: { value: new THREE.Color(GLOW) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      uniform vec3 uGlow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = smoothstep(-0.06, 0.5, d.y);
        vec3 col = mix(uHorizon, uZenith, h);
        float glow = pow(max(dot(d, normalize(vec3(0.0, 0.06, -1.0))), 0.0), 7.0);
        col += uGlow * glow * 0.55;
        col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.25, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(sky);

// The mirror: Reflector renders the room from a mirrored camera; the custom shader adds a
// slow ripple, a wet dark tint and a distance fade into the horizon colour.
const mirrorShader = {
  name: 'WetBasaltMirror',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
    fadeColor: { value: new THREE.Color(HORIZON) },
    fadeStart: { value: FADE_START },
    fadeEnd: { value: FADE_END },
    rippleAmp: { value: RIPPLE_AMPLITUDE },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vW;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform vec3 fadeColor;
    uniform float fadeStart;
    uniform float fadeEnd;
    uniform float rippleAmp;
    varying vec4 vUv;
    varying vec3 vW;
    float blendOverlay(float base, float blend) {
      return base < 0.5 ? 2.0 * base * blend : 1.0 - 2.0 * (1.0 - base) * (1.0 - blend);
    }
    vec3 blendOverlay(vec3 base, vec3 blend) {
      return vec3(blendOverlay(base.r, blend.r), blendOverlay(base.g, blend.g), blendOverlay(base.b, blend.b));
    }
    void main() {
      float d = length(vW.xz - cameraPosition.xz);
      float fade = smoothstep(fadeStart, fadeEnd, d);
      vec2 ripple = vec2(
        sin(vW.x * 1.6 + vW.z * 0.9 + time * 0.8),
        cos(vW.x * 0.7 - vW.z * 1.9 + time * 1.1)
      ) * rippleAmp;
      vec4 uv = vUv;
      uv.xy += ripple * (1.0 - fade) * uv.w;
      vec4 base = texture2DProj(tDiffuse, uv);
      vec3 col = mix(blendOverlay(base.rgb, color), fadeColor, fade);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};
const mirror = new Reflector(new THREE.PlaneGeometry(90, 90), {
  clipBias: 0.003,
  textureWidth: 1024,
  textureHeight: 1024,
  color: MIRROR_TINT,
  shader: mirrorShader,
});
mirror.rotation.x = -Math.PI / 2;
scene.add(mirror);

// The room: one hero knot, two monoliths, a bronze slab, satellites and an emissive strip.
const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dbe2, metalness: 1, roughness: 0.16 });
const bronze = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, metalness: 0.9, roughness: 0.32 });
const matte = new THREE.MeshStandardMaterial({ color: 0x121216, metalness: 0.25, roughness: 0.5 });

const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.02, 0.32, 240, 36), chrome);
knot.position.set(0, 1.55, 0);
scene.add(knot);

[[-3.6, 1.8, -2.4, 1.1, 3.6, matte], [3.8, 1.2, -1.6, 1.3, 2.4, bronze], [2.2, 0.8, -4.8, 0.9, 1.6, matte]]
  .forEach(([x, y, z, w, h, material]) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), material);
    slab.position.set(x, h / 2, z);
    scene.add(slab);
  });

const strip = new THREE.Mesh(
  new THREE.BoxGeometry(0.1, 2.4, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x1a0d02, emissive: 0xffb35c, emissiveIntensity: 2.4 })
);
strip.position.set(-4.45, 1.2, -2.4);
scene.add(strip);

[[-2.1, 0.42, 1.5, 0.42, chrome], [1.7, 0.28, 2.3, 0.28, chrome], [0.9, 0.2, 3.6, 0.2, bronze]]
  .forEach(([x, y, z, r, material]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), material);
    ball.position.set(x, y, z);
    scene.add(ball);
  });

scene.add(new THREE.AmbientLight(0x23232d, 0.5));
const key = new THREE.DirectionalLight(0xffe4c8, 1.4);
key.position.set(6, 9, 5);
scene.add(key);
const ember = new THREE.PointLight(0xff9a5c, 26, 30, 2);
ember.position.set(-6, 2.6, 4);
scene.add(ember);

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  mirror.material.uniforms.time.value = t;
  knot.rotation.y = t * KNOT_SPIN;
  knot.rotation.x = Math.sin(t * 0.13) * 0.22;
  camera.position.set(
    Math.sin(t * DRIFT_SPEED) * DRIFT_RADIUS,
    EYE_HEIGHT + Math.sin(t * 0.071) * 0.07,
    7.6 + Math.cos(t * DRIFT_SPEED * 0.8) * 0.6
  );
  camera.lookAt(0, 1.2, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
