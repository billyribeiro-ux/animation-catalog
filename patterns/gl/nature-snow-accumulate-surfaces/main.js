/**
 * Snow accumulation. One shared MeshStandardMaterial is patched (onBeforeCompile) so every
 * vertex displaced along its own normal by a depth that grows with an exponential settle
 * curve: full where the surface faces the sky, partial on pitched slopes, nothing on walls,
 * modulated by a drift noise so ledges deepen unevenly. Surface colour lerps from bare earth
 * to snow with the same depth, and a stateless blizzard of flakes falls overhead throughout.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ACC_TAU = 2.6; // seconds of the exponential settle: ~63% depth per tau
const SNOW_DEPTH = 0.26; // metres of snow at full accumulation
const SNOW_COUNT = 8000; // falling flakes
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const depthEl = document.querySelector('[data-depth]');
const timerEl = document.querySelector('[data-timer]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x353a48, 0.024);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(9, 5.2, 13.5);
camera.lookAt(0, 2.2, 0);

// Shared accumulation uniforms, injected into every snow-capable material.
const snowUniforms = { uAcc: { value: 0 } };

function makeSnowMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAcc = snowUniforms.uAcc;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uAcc;
        varying float vSnowUp;
        float snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float snowNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float snowUp = smoothstep(0.30, 0.82, normal.y);
        vSnowUp = snowUp;
        vec3 snowWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        float snowDrift = 0.55 + 0.45 * snowNoise(snowWorld.xz * 1.6 + vec2(0.0, snowWorld.x * 0.4));
        transformed += normal * (uAcc * ${SNOW_DEPTH.toFixed(2)} * snowUp * snowDrift);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSnowUp;\nuniform float uAcc;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(vec3(0.29, 0.26, 0.22), vec3(0.90, 0.93, 0.97), uAcc * vSnowUp);`
      );
  };
  return mat;
}
const snowMat = makeSnowMaterial();

// Dusk sky: blue-grey gradient with a narrow afterglow band on the western horizon.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(260, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float up = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(vec3(0.22, 0.24, 0.30), vec3(0.10, 0.14, 0.22), smoothstep(0.0, 0.5, up));
        float az = dot(normalize(vDir.xz + vec2(1e-4)), normalize(vec2(-1.0, 0.35)));
        float glow = pow(max(az, 0.0), 3.0) * (1.0 - smoothstep(0.0, 0.18, up));
        c += vec3(0.50, 0.27, 0.14) * glow;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x1c2028, 0.55));
const moon = new THREE.DirectionalLight(0xcdd9ec, 0.5);
moon.position.set(-18, 26, 12);
scene.add(moon);
const porchLight = new THREE.PointLight(0xffa448, 10, 12, 2);
porchLight.position.set(-5.8, 2.5, 1.2);
scene.add(porchLight);

const snowMatOnly = snowMat;
const add = (geo, x, y, z) => {
  const mesh = new THREE.Mesh(geo, snowMatOnly);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
};

// Ground with gentle undulation.
const groundGeo = new THREE.PlaneGeometry(90, 90, 72, 72).rotateX(-Math.PI / 2);
{
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 0.12) * 0.15 + Math.sin(z * 0.1 + 1.0) * 0.18);
  }
  groundGeo.computeVertexNormals();
}
add(groundGeo, 0, 0, 0);

// Cabin: walls stay bare, roof slopes catch a thin skin, chimney cap catches it all.
add(new THREE.BoxGeometry(7, 3.4, 4.5, 2, 2, 2), 0, 1.7, 0);
const roofA = new THREE.BoxGeometry(8.4, 0.26, 5.2).rotateX(0.58);
add(roofA, 0, 3.62, -2.28);
const roofB = new THREE.BoxGeometry(8.4, 0.26, 5.2).rotateX(-0.58);
add(roofB, 0, 3.62, 2.28);
add(new THREE.BoxGeometry(8.4, 0.24, 0.4), 0, 5.06, 0);
add(new THREE.BoxGeometry(0.9, 2.0, 0.9), 2.2, 4.9, -0.8);

// Porch ledge on posts, a steep ramp, and entry steps — the drift comparison set.
add(new THREE.BoxGeometry(3.4, 0.25, 2.4), -5.6, 2.3, 1.0);
add(new THREE.BoxGeometry(0.22, 2.3, 0.22), -7.1, 1.15, 0.1);
add(new THREE.BoxGeometry(0.22, 2.3, 0.22), -7.1, 1.15, 1.9);
const rampGeo = new THREE.BoxGeometry(1.7, 0.22, 3.8).rotateX(0.7);
add(rampGeo, -5.6, 1.21, -1.64);
add(new THREE.BoxGeometry(2.4, 0.36, 1.0), 0, 0.18, 3.3);
add(new THREE.BoxGeometry(2.4, 0.36, 1.0), 0, 0.54, 2.9);
add(new THREE.BoxGeometry(2.4, 0.36, 1.0), 0, 0.9, 2.5);

// Fence line.
const postGeo = new THREE.BoxGeometry(0.22, 1.7, 0.22);
add(postGeo, 8.5, 0.85, 3.2);
add(postGeo, 11.2, 0.85, 3.4);
add(new THREE.BoxGeometry(3.0, 0.14, 0.12).rotateY(0.06), 9.85, 1.35, 3.3);

// Warm windows and door on the cabin face.
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x2b1608,
  emissive: 0xffa63e,
  emissiveIntensity: 1.6,
});
const addFlat = (w, h, x, y, z) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
};
addFlat(1.1, 1.3, -2.2, 2.0, 2.27);
addFlat(1.1, 1.3, 2.2, 2.0, 2.27);
const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 });
const door = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), doorMat);
door.position.set(0, 1.15, 2.27);
scene.add(door);
const lamp = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 12, 8),
  new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa448, emissiveIntensity: 2.4 })
);
lamp.position.set(-7.1, 2.2, 1.0);
scene.add(lamp);

// The blizzard: stateless flakes recycled by mod() in the vertex shader.
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SNOW_COUNT * 3), 3));
{
  const pos = flakeGeo.attributes.position;
  const seed = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos.setXYZ(i, (Math.random() - 0.5) * 68, Math.random() * 26, (Math.random() - 0.5) * 68);
    seed[i] = Math.random();
  }
  flakeGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
}
const flakeUniforms = { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } };
const flakes = new THREE.Points(
  flakeGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: flakeUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(position.y - uTime * (1.3 + aSeed * 1.6), 26.0);
        p.x += sin(uTime * (0.35 + aSeed * 0.3) + aSeed * 43.0) * 1.6;
        p.z += cos(uTime * (0.3 + aSeed * 0.25) + aSeed * 17.0) * 1.2;
        vA = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 30.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float near = smoothstep(2.5, 7.0, -mv.z);
        gl_PointSize = (1.6 + aSeed * 2.2) * uPixelRatio * (130.0 / max(1.0, -mv.z));
        vA *= near;
        gl_Position = projectionMatrix * mv;
        if (vA <= 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * vA * 0.7;
        gl_FragColor = vec4(vec3(0.91, 0.94, 0.98), a);
      }
    `,
  })
);
flakes.frustumCulled = false;
flakes.renderOrder = 4;
scene.add(flakes);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);

function frame(now) {
  const t = now / 1000;
  const acc = 1 - Math.exp(-t / ACC_TAU);
  snowUniforms.uAcc.value = acc;
  flakeUniforms.uTime.value = t;

  if (depthEl) depthEl.textContent = `${(acc * SNOW_DEPTH * 100).toFixed(1)} cm`;
  if (timerEl) timerEl.textContent = `T+${t.toFixed(1)} s`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
