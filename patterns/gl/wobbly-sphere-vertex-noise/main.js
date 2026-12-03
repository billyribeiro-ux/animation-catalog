/**
 * Wobbly sphere driven entirely by vertex-shader noise.
 *
 * A dense sphere is displaced along its normal by layered simplex noise evaluated in the
 * vertex shader; normals are rebuilt per vertex with two tangent-space neighbour samples of
 * the same field, so lighting and Fresnel stay correct while the surface wobbles. A slow
 * squash-and-stretch scale gives the jelly cadence; colouring blends a deep teal body into a
 * pale rim with a terracotta band keyed off the displacement.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 1.5;
const AMPLITUDE = 0.15; // displacement as a fraction of the radius
const FREQUENCY = 1.05; // noise frequency on the unit direction
const WOBBLE_SPEED = 0.5; // how fast the noise field travels through the sphere
const SQUASH = 0.04; // amplitude of the jelly squash-and-stretch
const SEGMENTS = [150, 110]; // sphere tessellation
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ampOut = document.querySelector('[data-amp]');
const timeOut = document.querySelector('[data-time]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ede2');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.15, 5.4);

const NOISE_GLSL = /* glsl */ `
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
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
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
`;

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uAmp: { value: AMPLITUDE },
    uFreq: { value: FREQUENCY },
    uSpeed: { value: WOBBLE_SPEED },
    uRadius: { value: RADIUS },
    uDeep: { value: new THREE.Color('#122b26') },
    uRim: { value: new THREE.Color('#dcebdd') },
    uAccent: { value: new THREE.Color('#d97a45') },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uAmp;
    uniform float uFreq;
    uniform float uSpeed;
    uniform float uRadius;

    varying vec3 vNormalV;
    varying vec3 vViewPos;
    varying float vDisp;

    ${NOISE_GLSL}

    // The displacement field: two travelling simplex octaves plus a global jelly swell.
    float field(vec3 dir, float t) {
      float slow = snoise(dir * uFreq + vec3(0.0, t * uSpeed, t * 0.21));
      float fine = snoise(dir * uFreq * 2.3 + vec3(t * uSpeed * 0.7, 0.0, 0.0)) * 0.3;
      float swell = sin(t * 1.4 + dir.y * 2.4) * 0.22;
      return (slow + fine + swell) * uAmp;
    }

    vec3 displaced(vec3 dir, float t) {
      return dir * (uRadius + field(dir, t) * uRadius);
    }

    void main() {
      vec3 dir = normalize(position);
      float t = uTime;

      // Rebuild the normal from two neighbours on the displaced surface.
      vec3 helper = abs(dir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 tang = normalize(cross(dir, helper));
      vec3 bit = normalize(cross(dir, tang));
      float e = 0.045;
      vec3 p0 = displaced(dir, t);
      vec3 pt = displaced(normalize(dir + tang * e), t);
      vec3 pb = displaced(normalize(dir + bit * e), t);
      vec3 n = normalize(cross(pt - p0, pb - p0));

      vDisp = field(dir, t);
      vec4 mv = modelViewMatrix * vec4(p0, 1.0);
      vViewPos = mv.xyz;
      vNormalV = normalize(normalMatrix * n);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec3 uDeep;
    uniform vec3 uRim;
    uniform vec3 uAccent;

    varying vec3 vNormalV;
    varying vec3 vViewPos;
    varying float vDisp;

    void main() {
      vec3 n = normalize(vNormalV);
      vec3 v = normalize(-vViewPos);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.3);

      vec3 l = normalize(vec3(0.5, 0.85, 0.65));
      float dif = clamp(dot(n, l), 0.0, 1.0);

      vec3 col = uDeep * (0.4 + 0.9 * dif);
      float band = 0.5 + 0.5 * sin(vDisp * 30.0);
      col = mix(col, uAccent, band * 0.16);
      col = mix(col, uRim, fres * 0.8);

      float spec = pow(clamp(dot(reflect(-l, n), v), 0.0, 1.0), 60.0);
      col += vec3(1.0, 0.98, 0.94) * spec * 0.55;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const blob = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, SEGMENTS[0], SEGMENTS[1]), material);
blob.position.x = 1.15; // keep the jelly clear of the headline on the left
scene.add(blob);

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  material.uniforms.uTime.value = t;

  // Jelly squash-and-stretch in step with the swell term of the noise field.
  blob.scale.set(1 + Math.sin(t * 1.4) * SQUASH, 1 - Math.sin(t * 1.4) * SQUASH, 1 + Math.sin(t * 1.4) * SQUASH);
  blob.rotation.y = t * 0.12;

  ampOut.textContent = AMPLITUDE.toFixed(2);
  timeOut.textContent = `${t.toFixed(1)}s`;

  camera.position.x = Math.sin(t * 0.1) * 0.4;
  camera.lookAt(0.45, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
