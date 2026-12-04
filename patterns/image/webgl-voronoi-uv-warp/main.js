/**
 * Voronoi UV warp: an ambient image distortion on a fullscreen WebGL quad.
 *
 * A 3×3 Voronoi search finds the two nearest cell sites; each site slowly orbits inside
 * its own cell with a per-cell phase and speed. The UVs are displaced toward the nearest
 * site's orbit offset, blended into the runner-up's offset across the cell border so the
 * field stays continuous, and faded out again toward each cell's centre rim — the result
 * is soft patches of the photograph gently leaning and drifting. A slow per-cell
 * brightness breath shades the patches so the cells read even on a calm image.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.6; // time multiplier for the orbits
const SCALE = 5.0; // cells across the frame height
const AMP = 0.055; // displacement amplitude, in cell units
const SHADE = 0.16; // per-patch brightness breath
const IMAGE = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#f6f3ee');
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const texture = await new Promise((resolve, reject) => {
  const tex = new THREE.TextureLoader().load(IMAGE, resolve, undefined, reject);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
});

const coverFor = () => {
  const img = texture.image;
  const imageAspect = img.width / img.height;
  const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
  return imageAspect > viewAspect
    ? new THREE.Vector2(viewAspect / imageAspect, 1)
    : new THREE.Vector2(1, imageAspect / viewAspect);
};

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec2 vUv;

  uniform sampler2D uTex;
  uniform vec2 uCover;
  uniform float uTime;
  uniform float uAspect;
  uniform float uScale;
  uniform float uAmp;
  uniform float uShade;

  vec2 hash2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(443.897, 441.423, 437.195));
    p3 += dot(p3, p3.yzx + 19.19);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Nearest (o1, f1) and runner-up (o2, f2) sites; o are the sites' orbit offsets.
  void vor(vec2 x, float t, out vec2 o1, out vec2 o2, out float f1, out float f2) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    f1 = 8.0;
    f2 = 8.0;
    o1 = vec2(0.5);
    o2 = vec2(0.5);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash2(n + g);
        o = 0.5 + 0.42 * sin(t * (0.6 + 0.9 * o.x) + 6.2831 * o);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < f1) {
          f2 = f1;
          o2 = o1;
          f1 = d;
          o1 = o;
        } else if (d < f2) {
          f2 = d;
          o2 = o;
        }
      }
    }
    f1 = sqrt(f1);
    f2 = sqrt(f2);
  }

  void main() {
    vec2 st = vec2(vUv.x * uAspect, vUv.y) * uScale;
    vec2 o1;
    vec2 o2;
    float f1;
    float f2;
    vor(st, uTime, o1, o2, f1, f2);

    // Displace toward the nearest site's offset; across a border the two cells must agree,
    // so blend into the runner-up's offset as the sites approach equidistance.
    float blend = smoothstep(0.0, 0.35, f2 - f1);
    vec2 disp = mix(0.5 * (o1 + o2), o1, blend) - 0.5;
    float fall = smoothstep(0.62, 0.16, f1);
    vec2 uv = (vUv - 0.5) * uCover + 0.5 + disp * uAmp * fall;
    vec3 col = texture2D(uTex, uv).rgb;

    // Slow per-patch brightness breath, weighted toward the patch interior.
    float shade = 0.5 + 0.5 * sin(uTime * 1.2 + 6.2831 * o1.x * 3.1);
    col *= 1.0 + (shade - 0.5) * uShade * fall;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTex: { value: texture },
  uCover: { value: coverFor() },
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
  uScale: { value: SCALE },
  uAmp: { value: AMP },
  uShade: { value: SHADE },
};

const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uCover.value.copy(coverFor());
  uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  uniforms.uTime.value = clock.getElapsedTime() * SPEED;
  renderer.render(scene, camera);
});
