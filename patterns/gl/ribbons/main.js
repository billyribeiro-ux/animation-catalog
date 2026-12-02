/**
 * Flowing ribbon trails, entirely in a vertex shader. Each ribbon is a triangle strip
 * whose centre line is sampled from a layered trig flow field at a distance that keeps
 * advancing with the clock — the head always leads into fresh field and the tail follows
 * through where the head has been, so the ribbons read as comet trails. Ribbons are
 * billboarded: the strip's width runs perpendicular to the tangent and the view vector.
 * There is no simulation state at all; every frame is a pure function of time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBONS = 220;        // ribbon count
const SEGS = 90;            // segments per ribbon; triangles = RIBBONS * SEGS * 2
const TRAIL = 14.0;         // field-distance each ribbon spans head to tail
const SPEED = 2.2;          // how fast heads advance through the field
const WIDTH = 0.12;         // half-width at the head, world units
const SPREAD = 4.2;         // world extent the flock occupies; keeps ribbons apart
const Y_BIAS = -1.35;       // sits the flock below the headline copy
const CAM_Z = 12.5;         // camera distance
const DRIFT = 1.4;          // camera sway amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#0b0a08', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.2, CAM_Z);
camera.lookAt(0, 0, 0);

// Strip topology: two vertices per segment step, one seed per ribbon.
const verts = RIBBONS * (SEGS + 1) * 2;
const aU = new Float32Array(verts);
const aV = new Float32Array(verts);
const aSeed = new Float32Array(verts);
const positions = new Float32Array(verts * 3);
const indices = [];
let v = 0;
for (let r = 0; r < RIBBONS; r++) {
  const seed = r / RIBBONS;
  for (let i = 0; i <= SEGS; i++) {
    aU[v] = i / SEGS;
    aV[v] = -1;
    aSeed[v] = seed;
    v++;
    aU[v] = i / SEGS;
    aV[v] = 1;
    aSeed[v] = seed;
    v++;
  }
}
for (let r = 0; r < RIBBONS; r++) {
  const base = r * (SEGS + 1) * 2;
  for (let i = 0; i < SEGS; i++) {
    const a = base + i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geo.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
geo.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
geo.setIndex(indices);

const uniforms = {
  uTime: { value: 0 },
  // Raw sRGB-ish components; the shader writes straight to the framebuffer.
  uColA: { value: new THREE.Color(1.0, 0.875, 0.62) },  // pale gold
  uColB: { value: new THREE.Color(0.788, 0.482, 0.18) }, // deep amber
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    attribute float aU;
    attribute float aV;
    attribute float aSeed;
    uniform float uTime;
    varying float vU;
    varying float vSeed;

    vec3 fieldPos(float s, float seed) {
      vec3 q = vec3(s * 0.10, seed * 7.3, s * 0.072);
      return vec3(
        sin(q.y * 0.9 + seed * 6.28) * 2.4 + sin(q.z * 1.7 + uTime * 0.21 + seed * 2.1) * 1.1,
        sin(q.x * 1.1 + seed * 3.7 + uTime * 0.26) * 1.6 + cos(q.z * 1.3 - seed * 1.3) * 0.9,
        cos(q.x * 0.9 - seed * 2.2) * 2.4 + sin(q.y * 1.2 + uTime * 0.18) * 1.0
      );
    }

    void main() {
      float s = aU * TRAIL + uTime * SPEED + aSeed * 43.0;
      vec3 off = (vec3(fract(aSeed * 7.31), fract(aSeed * 3.17), fract(aSeed * 5.11)) - 0.5) * SPREAD + vec3(0.0, Y_BIAS, 0.0);
      vec3 c = fieldPos(s, aSeed) + off;
      vec3 c1 = fieldPos(s + 0.5, aSeed) + off;
      vec3 c0 = fieldPos(s - 0.5, aSeed) + off;
      vec3 tangent = normalize(c1 - c0);
      vec3 toCam = normalize(cameraPosition - c);
      vec3 side = normalize(cross(tangent, toCam));
      float w = WIDTH * smoothstep(0.0, 0.22, aU) * (1.0 - 0.55 * aU);
      vec3 pos = c + side * (w * aV);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      vU = aU;
      vSeed = aSeed;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uColA;
    uniform vec3 uColB;
    varying float vU;
    varying float vSeed;
    void main() {
      vec3 col = mix(uColA, uColB, fract(vSeed * 5.7));
      col = mix(col * 0.55, col * 1.3, vU);
      float shimmer = 0.72 + 0.28 * sin(vU * 14.0 - uTime * 4.0 + vSeed * 40.0);
      float edge = smoothstep(0.0, 0.1, vU) * smoothstep(1.0, 0.82, vU);
      gl_FragColor = vec4(col * shimmer * edge, edge * 0.42);
    }
  `,
  defines: {
    TRAIL: TRAIL.toFixed(1),
    SPEED: SPEED.toFixed(1),
    WIDTH: WIDTH.toFixed(2),
    SPREAD: SPREAD.toFixed(1),
    Y_BIAS: Y_BIAS.toFixed(2),
  },
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: THREE.AdditiveBlending,
});

const ribbons = new THREE.Mesh(geo, material);
ribbons.frustumCulled = false;
scene.add(ribbons);

function frame(ms) {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  camera.position.x = Math.sin(t * 0.07) * DRIFT;
  camera.position.y = 1.2 + Math.sin(t * 0.11) * 0.5;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
