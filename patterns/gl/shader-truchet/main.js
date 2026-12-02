/**
 * Animated Truchet tiles. The screen is a grid of quarter-arc tiles; each tile carries a
 * random phase and rotates 90 degrees with an eased step whenever its cycle comes around,
 * which re-routes the arcs across the whole lattice. A bead of light travels along every
 * arc, and a few cells are picked out in amber. Everything is computed in one fragment
 * shader: the animation state of a tile is a pure function of its hash and the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TILES = 10;       // tiles across the screen height
const FLIP_SPEED = 0.5; // quarter-turns per second for a single tile
const LINE_WIDTH = 0.052; // arc half-width, in tile units
const BEAD_FLOW = 3.4;  // speed of the light beads travelling along the arcs
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.Camera();
const scene = new THREE.Scene();
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quad.frustumCulled = false;
scene.add(quad);

const drawingSize = new THREE.Vector2();
const updateSize = () => renderer.getDrawingBufferSize(drawingSize);
updateSize();

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uRes;
  uniform float uTiles;
  uniform float uFlip;
  uniform float uWidth;
  uniform float uFlow;

  const float PI = 3.14159265;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  mat2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uTiles;
    vec2 cell = floor(p);
    vec2 f = fract(p) - 0.5;

    float h = hash(cell);
    float h2 = hash(cell + 43.7);

    // Each tile flips a quarter-turn on a staggered schedule.
    float phase = uTime * uFlip + h * 41.3;
    float turn = floor(phase) + smoothstep(0.18, 0.82, fract(phase));
    float dir = h2 < 0.5 ? -1.0 : 1.0;
    float ang = turn * (PI * 0.5) * dir;
    vec2 g = rot(ang) * f;

    // Quarter arcs centred on one diagonal of the tile.
    vec2 c1 = vec2(-0.5, -0.5);
    vec2 c2 = vec2(0.5, 0.5);
    float dm1 = length(g - c1);
    float dm2 = length(g - c2);
    float d = min(abs(dm1 - 0.5), abs(dm2 - 0.5));
    float along = dm1 < dm2 ? atan(g.y - c1.y, g.x - c1.x) : atan(g.y - c2.y, g.x - c2.x);

    float px = uRes.y / uTiles;
    float aa = 1.2 / px;

    float line = smoothstep(uWidth + aa, uWidth - aa, d);
    float bead = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(along * 15.0 - uTime * uFlow), 2.0);

    vec3 bg = mix(vec3(0.055, 0.066, 0.118), vec3(0.040, 0.048, 0.086), vUv.y);
    vec3 bone = vec3(0.906, 0.882, 0.816);
    vec3 amber = vec3(0.949, 0.663, 0.302);
    vec3 slate = vec3(0.294, 0.353, 0.514);
    vec3 ink = h2 > 0.86 ? amber : bone;

    vec3 col = bg;
    col += ink * line * bead * 0.95;
    col += amber * pow(line, 3.0) * 0.16;

    // Junction pips where arcs hand over between tiles.
    float junction = min(
      min(length(f - vec2(0.0, 0.5)), length(f - vec2(0.0, -0.5))),
      min(length(f - vec2(0.5, 0.0)), length(f - vec2(-0.5, 0.0)))
    );
    float pip = smoothstep(0.045 + aa, 0.045 - aa, junction);
    col = mix(col, slate * 1.5, pip * 0.85);

    vec2 vq = vUv - 0.5;
    col *= 1.0 - dot(vq, vq) * 0.5;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: FRAG,
  uniforms: {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uRes: { value: drawingSize.clone() },
    uTiles: { value: TILES },
    uFlip: { value: FLIP_SPEED },
    uWidth: { value: LINE_WIDTH },
    uFlow: { value: BEAD_FLOW },
  },
});
quad.material = material;

renderer.setAnimationLoop((ms) => {
  material.uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateSize();
  material.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  material.uniforms.uRes.value.copy(drawingSize);
});
