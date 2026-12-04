/**
 * Volumetric radial crepuscular god rays bursting around an eclipsing sphere.
 *
 * Uses a two-buffer screen-space light scattering pipeline:
 * 1. Half-resolution occlusion target: renders the incandescent solar disk while the eclipsing
 *    sphere and orbiting fractured monolith shards are swapped to solid black occluders.
 * 2. Full-resolution beauty target: renders the rim-lit dark planet, corona halo, ring shards,
 *    and deep starfield.
 * 3. Single composite shader pass: marches radially toward the projected sun UV across the
 *    occlusion buffer and blends golden crepuscular rays over the beauty pass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RAY_DECAY = 0.958; // exponential brightness attenuation per radial step
const RAY_DENSITY = 0.96; // step length scaling toward the projected sun center
const RAY_WEIGHT = 0.24; // contribution of each radial scatter tap
const RAY_EXPOSURE = 0.62; // overall crepuscular ray intensity
const ECLIPSE_SPEED = 0.44; // radians per second of the eclipsing transit sweep
const WARMUP_TIME = 0.55; // starting phase offset so frame 0 opens with vivid rays
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
const initW = Math.max(1, stage.clientWidth || window.innerWidth);
const initH = Math.max(1, stage.clientHeight || window.innerHeight);
renderer.setSize(initW, initH);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040509);

const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
camera.position.set(0, 0.1, 8.6);
camera.lookAt(0.45, 0.1, 0);

// Render targets (occlusion buffer at half resolution for fast software WebGL ray accumulation)
const rtOpts = {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
};
const sceneTarget = new THREE.WebGLRenderTarget(initW, initH, rtOpts);
const occTarget = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(initW * 0.5)), Math.max(1, Math.floor(initH * 0.5)), rtOpts);

const sunWorldPos = new THREE.Vector3(1.15, 0.28, -4.6);

// Background starfield (beauty pass only)
const starCount = 900;
const starPos = new Float32Array(starCount * 3);
const starSize = new Float32Array(starCount);
let seed = 19;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < starCount; i++) {
  starPos[i * 3] = (nextRand() - 0.5) * 34;
  starPos[i * 3 + 1] = (nextRand() - 0.5) * 20;
  starPos[i * 3 + 2] = -12 - nextRand() * 14;
  starSize[i] = 1.0 + nextRand() * 2.2;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
const starMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aSize;
    varying float vAlpha;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (16.0 / -mv.z);
      vAlpha = clamp(aSize * 0.28, 0.15, 0.72);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float soft = smoothstep(0.5, 0.05, d);
      gl_FragColor = vec4(vec3(0.95, 0.92, 0.88), soft * vAlpha);
    }
  `,
});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// Solar disk + glowing corona billboarding behind the eclipsing sphere
const sunCoronaMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p);
      float ang = atan(p.y, p.x);
      float flare = 0.86 + 0.14 * sin(ang * 7.0 + uTime * 1.1) * cos(ang * 11.0 - uTime * 0.7);
      float core = smoothstep(0.46, 0.34, r);
      float halo = exp(-r * 2.95) * flare;
      vec3 col = vec3(1.0, 0.88, 0.62) * core * 1.65 + vec3(1.0, 0.52, 0.16) * halo * 1.15;
      float alpha = clamp(core + halo * 0.95, 0.0, 1.0);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
const sunCorona = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), sunCoronaMat);
sunCorona.position.copy(sunWorldPos);
scene.add(sunCorona);

const sunBeautyMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
const sunOccMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a });
const sunSphere = new THREE.Mesh(new THREE.SphereGeometry(1.72, 40, 32), sunBeautyMat);
sunSphere.position.copy(sunWorldPos);
scene.add(sunSphere);

// Eclipsing foreground sphere with procedural basalt surface + razor-thin solar Fresnel rim
const occBlackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
const moonBeautyMat = new THREE.ShaderMaterial({
  uniforms: {
    uSunDir: { value: new THREE.Vector3(0.2, 0.1, -1.0).normalize() },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying vec3 vObjPos;
    void main() {
      vObjPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    varying vec3 vObjPos;

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }

    float noise3(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float n1 = noise3(vObjPos * 3.4);
      float n2 = noise3(vObjPos * 8.2);
      float rough = n1 * 0.65 + n2 * 0.35;

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);
      float sunAlign = smoothstep(-0.35, 0.72, dot(N, uSunDir));
      vec3 darkBody = vec3(0.018, 0.021, 0.032) * (0.7 + 0.6 * rough);
      vec3 rimGold = vec3(1.0, 0.68, 0.30) * fresnel * (0.45 + 1.35 * sunAlign);
      vec3 earthshine = vec3(0.05, 0.08, 0.14) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.35;

      gl_FragColor = vec4(darkBody + rimGold + earthshine, 1.0);
    }
  `,
});

const eclipseRig = new THREE.Group();
eclipseRig.position.set(1.15, 0.25, -1.65);
scene.add(eclipseRig);

const moonSphere = new THREE.Mesh(new THREE.SphereGeometry(1.16, 48, 36), moonBeautyMat);
eclipseRig.add(moonSphere);

// Fractured orbital monolith shards that slice the solar disk into dramatic radial rays
const shardGroup = new THREE.Group();
shardGroup.rotation.set(0.55, 0.2, -0.32);
eclipseRig.add(shardGroup);

const shardBeautyMat = new THREE.MeshStandardMaterial({
  color: 0x10131a,
  roughness: 0.78,
  metalness: 0.25,
  emissive: 0x261206,
  emissiveIntensity: 0.45,
});

const shardMeshes = [];
const shardGeo = new THREE.DodecahedronGeometry(1, 0);
for (let i = 0; i < 26; i++) {
  const ang = (i / 26) * Math.PI * 2 + (nextRand() - 0.5) * 0.16;
  const dist = 1.62 + nextRand() * 0.72;
  const shard = new THREE.Mesh(shardGeo, shardBeautyMat);
  shard.position.set(Math.cos(ang) * dist, (nextRand() - 0.5) * 0.24, Math.sin(ang) * dist);
  shard.scale.set(0.08 + nextRand() * 0.18, 0.06 + nextRand() * 0.14, 0.08 + nextRand() * 0.16);
  shard.rotation.set(nextRand() * 3.1, nextRand() * 3.1, nextRand() * 3.1);
  shardGroup.add(shard);
  shardMeshes.push(shard);
}

const rimKey = new THREE.PointLight(0xff9c45, 22, 18, 1.6);
rimKey.position.copy(sunWorldPos).add(new THREE.Vector3(0, 0, 1.6));
scene.add(rimKey);
scene.add(new THREE.AmbientLight(0x161d2b, 0.8));

// Fullscreen radial light-scattering composite pass
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tScene: { value: sceneTarget.texture },
    tOcclusion: { value: occTarget.texture },
    uLightPos: { value: new THREE.Vector2(0.58, 0.52) },
    uDecay: { value: RAY_DECAY },
    uDensity: { value: RAY_DENSITY },
    uWeight: { value: RAY_WEIGHT },
    uExposure: { value: RAY_EXPOSURE },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene;
    uniform sampler2D tOcclusion;
    uniform vec2 uLightPos;
    uniform float uDecay;
    uniform float uDensity;
    uniform float uWeight;
    uniform float uExposure;
    varying vec2 vUv;

    const int RAY_STEPS = 56;

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 baseCol = texture2D(tScene, vUv).rgb;
      vec2 stepDelta = (vUv - uLightPos) * (uDensity / float(RAY_STEPS));
      vec2 rayUv = vUv;
      float illumDecay = 1.0;
      vec3 accumRays = vec3(0.0);

      for (int i = 0; i < RAY_STEPS; i++) {
        rayUv -= stepDelta;
        vec3 tap = texture2D(tOcclusion, clamp(rayUv, 0.001, 0.999)).rgb;
        accumRays += tap * illumDecay * uWeight;
        illumDecay *= uDecay;
      }

      // Warm spectral shift from solar white core to copper-amber rays
      float distFromSun = length(vUv - uLightPos);
      vec3 rayTint = mix(vec3(1.0, 0.92, 0.74), vec3(1.0, 0.48, 0.16), smoothstep(0.08, 0.65, distFromSun));
      vec3 rays = accumRays * uExposure * rayTint;

      vec3 combined = baseCol + rays;
      vec3 mapped = acesFilm(combined * 1.08);

      // Subtle atmospheric vignette
      float vig = smoothstep(1.15, 0.35, length((vUv - 0.5) * vec2(1.25, 1.0)));
      mapped *= mix(0.68, 1.0, vig);

      gl_FragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);
    }
  `,
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});

const projVec = new THREE.Vector3();
const sunDirVec = new THREE.Vector3();
const startTime = performance.now();

function renderAt(elapsed) {
  const t = elapsed + WARMUP_TIME;
  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  // Sweep the eclipsing sphere across the solar limb for shifting diamond-ring crepuscular rays
  const sweep = Math.sin(t * ECLIPSE_SPEED);
  eclipseRig.position.x = sunWorldPos.x + sweep * 0.52;
  eclipseRig.position.y = sunWorldPos.y + Math.cos(t * ECLIPSE_SPEED * 0.7) * 0.14;
  moonSphere.rotation.y = t * 0.12;
  shardGroup.rotation.y = t * 0.34;
  shardGroup.rotation.x = 0.52 + Math.sin(t * 0.28) * 0.14;

  camera.position.x = pointer.x * 0.55;
  camera.position.y = 0.1 - pointer.y * 0.35;
  camera.lookAt(0.45, 0.1, 0);
  camera.updateMatrixWorld();

  sunCoronaMat.uniforms.uTime.value = t;
  sunDirVec.copy(sunWorldPos).sub(eclipseRig.position).normalize();
  moonBeautyMat.uniforms.uSunDir.value.copy(sunDirVec);

  // Project sun world position to screen UV for radial light-scattering origin
  projVec.copy(sunWorldPos).project(camera);
  postMat.uniforms.uLightPos.value.set(projVec.x * 0.5 + 0.5, projVec.y * 0.5 + 0.5);

  const phaseNorm = 1.0 - Math.min(1.0, Math.abs(sweep));
  phaseEl.textContent = `${Math.round(phaseNorm * 100)}%`;

  // Pass 1: half-res occlusion mask (bright sun vs pure black occluders)
  stars.visible = false;
  sunCorona.visible = false;
  sunSphere.material = sunOccMat;
  moonSphere.material = occBlackMat;
  for (let i = 0; i < shardMeshes.length; i++) shardMeshes[i].material = occBlackMat;
  scene.background.setHex(0x000000);
  renderer.setRenderTarget(occTarget);
  renderer.render(scene, camera);

  // Pass 2: full beauty scene
  stars.visible = true;
  sunCorona.visible = true;
  sunSphere.material = sunBeautyMat;
  moonSphere.material = moonBeautyMat;
  for (let i = 0; i < shardMeshes.length; i++) shardMeshes[i].material = shardBeautyMat;
  scene.background.setHex(0x040509);
  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, camera);

  // Pass 3: screen-space radial god rays + filmic composite to screen
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

function resize() {
  const w = Math.max(1, stage.clientWidth || window.innerWidth);
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
  renderer.setSize(w, h);
  sceneTarget.setSize(w, h);
  occTarget.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
}
window.addEventListener('resize', resize);

// Synchronous first render
renderAt(0);

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
