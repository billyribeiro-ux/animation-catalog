/**
 * Liquid mercury blob: a high-reflectivity chrome sphere displaced by smooth multi-axis
 * harmonic lobes with tangent-recomputed normals and procedural HDR studio strip reflections.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_AMP = 0.34; // organic liquid displacement amplitude
const FLOW_SPEED = 1.25; // speed of surface tension undulations
const STRIP_SHARPNESS = 14.0; // crispness of reflected studio softbox strips
const FRESNEL_POWER = 3.2; // grazing-angle chrome edge reflectance falloff
const BLOB_OFFSET_X = 1.15; // horizontal placement balancing left editorial copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const harmonicEl = document.querySelector('[data-harmonic]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.15, 7.2);
camera.lookAt(0, 0, 0);

const mercuryMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uAmp: { value: BLOB_AMP },
    uStripSharp: { value: STRIP_SHARPNESS },
    uFresnelPow: { value: FRESNEL_POWER },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uAmp;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vDisplace;

    // Smooth continuous liquid surface displacement field on unit sphere direction p
    float mercuryField(vec3 p, float t) {
      float w1 = sin(p.x * 2.4 + t * 1.1) * cos(p.y * 2.2 - t * 0.95) * sin(p.z * 2.1 + t * 0.8);
      float w2 = sin((p.x + p.y) * 3.1 - t * 1.45) * 0.45;
      float w3 = cos((p.y - p.z) * 3.6 + t * 1.25) * 0.35;
      float w4 = sin(p.z * 4.4 - p.x * 2.8 + t * 1.7) * 0.22;
      return (w1 * 0.85 + w2 + w3 + w4) * 0.55;
    }

    vec3 displacePoint(vec3 dir, float rBase) {
      float d = mercuryField(dir, uTime);
      return dir * (rBase + d * uAmp);
    }

    void main() {
      float rBase = length(position);
      vec3 dir = normalize(position);

      // Build orthonormal tangent frame to compute smooth displaced surface normals
      vec3 up = abs(dir.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 tanA = normalize(cross(up, dir));
      vec3 tanB = cross(dir, tanA);

      float eps = 0.025;
      vec3 p0 = displacePoint(dir, rBase);
      vec3 pA = displacePoint(normalize(dir + tanA * eps), rBase);
      vec3 pB = displacePoint(normalize(dir + tanB * eps), rBase);

      vec3 displacedNormal = normalize(cross(pA - p0, pB - p0));
      if (dot(displacedNormal, dir) < 0.0) displacedNormal = -displacedNormal;

      vDisplace = mercuryField(dir, uTime);
      vec4 wp = modelMatrix * vec4(p0, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * displacedNormal);

      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uStripSharp;
    uniform float uFresnelPow;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vDisplace;

    // Procedural HDR studio light-strip environment map
    vec3 studioEnv(vec3 r) {
      vec3 d = normalize(r);
      float theta = atan(d.z, d.x);
      float elev = asin(clamp(d.y, -1.0, 1.0));

      // Dark neutral cyclorama base with horizon gradient
      vec3 floorCol = vec3(0.035, 0.04, 0.052);
      vec3 wallCol = vec3(0.085, 0.095, 0.118);
      vec3 ceilCol = vec3(0.14, 0.16, 0.21);
      vec3 env = mix(floorCol, wallCol, smoothstep(-0.45, 0.08, d.y));
      env = mix(env, ceilCol, smoothstep(0.08, 0.72, d.y));

      // Overhead crisp white softbox light strips (studio architectural reflection)
      float strip1 = smoothstep(0.72, 0.96, cos(theta * 2.0 + 0.55)) * smoothstep(0.12, 0.42, d.y) * smoothstep(0.95, 0.62, d.y);
      float strip2 = exp(-pow((elev - 0.52) * uStripSharp * 0.35, 2.0)) * smoothstep(-0.2, 0.65, sin(theta + 0.8));
      float strip3 = exp(-pow((elev + 0.14) * uStripSharp * 0.45, 2.0)) * smoothstep(0.35, 0.85, cos(theta * 3.0 - 0.6));

      // Sharp overhead key tube and subtle warm/cool studio bounce flags
      float keyTube = exp(-pow(abs(d.x - 0.28) * 7.5, 2.0)) * smoothstep(0.25, 0.65, d.y);
      float coolFlag = smoothstep(0.42, 0.88, -d.x) * smoothstep(-0.3, 0.45, d.y);
      float warmRim = smoothstep(0.55, 0.92, d.x) * smoothstep(-0.35, 0.18, d.y);

      env += vec3(2.35, 2.42, 2.55) * strip1;
      env += vec3(1.85, 1.92, 2.08) * strip2;
      env += vec3(1.15, 1.24, 1.42) * strip3;
      env += vec3(2.6, 2.65, 2.75) * keyTube;
      env += vec3(0.22, 0.36, 0.56) * coolFlag;
      env += vec3(0.46, 0.34, 0.26) * warmRim;

      // Crisp studio horizon reflection band
      float horizonRibbon = exp(-pow(d.y * 15.0, 2.0));
      env += vec3(0.42, 0.46, 0.54) * horizonRibbon;

      return env;
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 R = reflect(-V, N);

      // Slight chromatic grazing dispersion on liquid chrome edges
      float ndotv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, uFresnelPow);

      vec3 refR = studioEnv(normalize(R + N * 0.018));
      vec3 refG = studioEnv(R);
      vec3 refB = studioEnv(normalize(R - N * 0.018));
      vec3 refl = vec3(refR.r, refG.g, refB.b);

      // Pure chrome base tint with deep metallic contrast in cavities
      vec3 metalTint = mix(vec3(0.84, 0.88, 0.94), vec3(0.98, 0.99, 1.0), fresnel);
      float cavity = smoothstep(-0.55, 0.55, vDisplace);
      vec3 col = refl * metalTint * (0.76 + 0.32 * cavity);

      // Bright razor rim catchlight separating silhouette cleanly from dark backdrop
      col += vec3(0.85, 0.91, 1.0) * fresnel * 0.55;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const blobMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.62, 42), mercuryMaterial);
scene.add(blobMesh);

function updateLayout() {
  const wide = window.innerWidth >= 860;
  blobMesh.position.set(wide ? BLOB_OFFSET_X : 0, wide ? 0.02 : -0.32, 0);
  blobMesh.scale.setScalar(wide ? 1.0 : 0.78);
}
updateLayout();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateLayout();
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 * FLOW_SPEED + 1.1;
  mercuryMaterial.uniforms.uTime.value = t;
  blobMesh.rotation.y = t * 0.28;
  blobMesh.rotation.x = Math.sin(t * 0.35) * 0.22;
  harmonicEl.textContent = `${(1.2 + Math.sin(t * 1.1) * 0.34).toFixed(2)} HZ`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
