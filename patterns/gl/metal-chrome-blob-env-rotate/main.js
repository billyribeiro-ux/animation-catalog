/**
 * Chrome blob in a rotating studio. A sphere is displaced by two octaves of 3D simplex noise
 * in the vertex shader; the normal is rebuilt from two displaced tangent neighbours so the
 * relief is lit correctly. The fragment shader is fully metallic: the reflection vector is
 * rotated by the environment yaw and sampled against a procedural studio environment — a
 * gradient, a warm softbox and a cool rim panel — so highlights sweep across the blob as the
 * room turns. No environment map asset and no post pass involved.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_R = 1.42; // base radius before displacement
const NOISE_FREQ = 1.15; // frequency of the first simplex octave
const OCTAVE2 = 0.42; // amplitude of the second, finer octave
const DISP_AMP = 0.16; // overall displacement strength
const ENV_YAW_RATE = 0.4; // rad/s the studio environment rotates
const BLOB_SPIN = 0.07; // rad/s the blob itself turns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const yawEl = document.querySelector('[data-yaw]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9dade');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

const SIMPLEX_GLSL = /* glsl */ `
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
`;

const blobMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uYaw: { value: 0 },
  },
  vertexShader: /* glsl */ `
    ${SIMPLEX_GLSL}
    uniform float uTime;
    varying vec3 vWorldN;
    varying vec3 vWorldP;
    float shape(vec3 d) {
      float n = snoise(d * ${NOISE_FREQ.toFixed(2)} + vec3(0.0, uTime * 0.16, uTime * 0.05));
      n += ${OCTAVE2.toFixed(2)} * snoise(d * 2.6 - vec3(uTime * 0.11, 0.0, uTime * 0.07));
      return n * ${DISP_AMP.toFixed(3)};
    }
    vec3 surf(vec3 d) {
      return d * (${BLOB_R.toFixed(3)} + shape(d));
    }
    void main() {
      vec3 dir = normalize(position);
      vec3 t = normalize(cross(dir, vec3(0.31, 0.92, 0.24)));
      vec3 b = normalize(cross(dir, t));
      float e = 0.05;
      vec3 p0 = surf(dir);
      vec3 p1 = surf(normalize(dir + t * e));
      vec3 p2 = surf(normalize(dir + b * e));
      vec3 n = normalize(cross(p1 - p0, p2 - p0));
      if (dot(n, dir) < 0.0) n = -n;
      vec4 wp = modelMatrix * vec4(p0, 1.0);
      vWorldN = normalize(mat3(modelMatrix) * n);
      vWorldP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uYaw;
    varying vec3 vWorldN;
    varying vec3 vWorldP;
    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }
    vec3 envLight(vec3 d) {
      float up = smoothstep(-0.85, 0.9, d.y);
      vec3 c = mix(vec3(0.13, 0.14, 0.16), vec3(0.82, 0.84, 0.88), up);
      float soft = smoothstep(0.32, 0.5, d.y) * smoothstep(0.85, 0.62, d.y);
      soft *= smoothstep(-1.1, -0.1, d.z) * smoothstep(1.4, 0.3, d.z);
      c += vec3(1.0, 0.99, 0.96) * soft * 3.4;
      c += vec3(1.0, 0.97, 0.92) * smoothstep(0.78, 0.98, dot(d, normalize(vec3(-0.65, 0.3, 0.5)))) * 2.6;
      c += vec3(0.6, 0.72, 0.92) * smoothstep(0.82, 0.99, dot(d, normalize(vec3(0.55, -0.1, -0.75)))) * 1.5;
      return c;
    }
    void main() {
      vec3 N = normalize(vWorldN);
      vec3 V = normalize(cameraPosition - vWorldP);
      vec3 R = reflect(-V, N);
      R.xz = rot2(uYaw) * R.xz;
      vec3 e = envLight(normalize(R));
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 col = e * (0.82 + 0.18 * fres) + envLight(normalize(N + vec3(0.0, 0.55, 0.0))) * 0.05;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), blobMat);
blob.position.set(0, 1.62, 0);
blob.frustumCulled = false;
scene.add(blob);

// A soft contact shadow under the blob, drawn directly.
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(7, 7),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        float d = length(vXZ - vec2(0.0, 0.0));
        float a = (1.0 - smoothstep(0.7, 2.0, d)) * 0.3;
        gl_FragColor = vec4(vec3(0.24, 0.25, 0.28), a);
      }
    `,
  })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.02;
scene.add(shadow);

function frame(now) {
  const t = now / 1000;
  blobMat.uniforms.uTime.value = t;
  blobMat.uniforms.uYaw.value = t * ENV_YAW_RATE;
  blob.rotation.y = t * BLOB_SPIN;
  camera.position.set(Math.sin(t * 0.05) * 0.5, 1.62 + Math.sin(t * 0.08) * 0.12, 5.4);
  camera.lookAt(0, 1.55, 0);
  const deg = Math.round(((t * ENV_YAW_RATE) % 1) * 360);
  yawEl.textContent = `${String(deg % 360).padStart(3, '0')}°`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

blobMat.uniforms.uTime.value = 0.001;
renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
