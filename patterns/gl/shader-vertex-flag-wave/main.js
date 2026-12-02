/**
 * Flag waving through its vertices.
 *
 * The cloth is one dense plane whose vertex shader adds three layered sine swells, scaled by
 * an envelope that is zero at the hoist and full at the fly end. Normals come from the
 * analytic partial derivatives of the same function, so the lighting tracks the cloth
 * exactly. Everything is a pure function of the wall clock, so the wind loops and seeks
 * without state.
 */
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const WIND_SPEED = 1.35;      // base phase speed of the swell, rad/s
const WAVE_AMPLITUDE = 0.3;   // main swell height at the fly end
const FLAP_AMPLITUDE = 0.1;   // high-frequency flap on top of the swell
const CLOTH_SHRINK = 0.12;    // how much the fly end pulls in as the cloth waves
const FLAG_W = 2.7;
const FLAG_H = 1.75;
const SEG_X = 110;
const SEG_Y = 72;
const HOIST = [1.7, 1.55, 0]; // world position of the hoist edge
const CAM_POS = [-1.5, 1.6, 5.3];
const CAM_TARGET = [0.35, 1.2, 0];
const FOV = 40;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(...CAM_POS);
camera.lookAt(...CAM_TARGET);

// Dusk ground: dark slate that fades out with distance so the CSS sky takes over.
const groundMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vXZ = w.xz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      float r = length(vXZ);
      float a = 1.0 - smoothstep(4.0, 26.0, r);
      gl_FragColor = vec4(0.043, 0.078, 0.125, a);
    }
  `,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.5;
scene.add(ground);

// Distant ridge silhouettes, flat-colored so they read as dusk shapes.
function makeRidge(z, base, amp, color, step) {
  const xMin = -70;
  const xMax = 70;
  const n = Math.round((xMax - xMin) / step);
  const positions = new Float32Array((n + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i <= n; i++) {
    const x = xMin + (i * (xMax - xMin)) / n;
    const y =
      base +
      Math.sin(x * 0.11 + z) * amp * 0.55 +
      Math.sin(x * 0.043 + z * 1.7) * amp * 0.45 +
      Math.sin(x * 0.31 + z * 0.6) * amp * 0.14;
    positions.set([x, y, z, x, -4.2, z], i * 6);
    if (i < n) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
}
scene.add(makeRidge(-13, -0.55, 1.15, '#152438', 2.4));
scene.add(makeRidge(-24, -0.15, 1.7, '#1d3250', 3.2));

// Simple lit-solid material for the pole and finial (dusk lambert, no scene lights needed).
function solidMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vN;
      void main() {
        float d = max(dot(normalize(vN), normalize(vec3(-0.5, 0.72, 0.48))), 0.0);
        gl_FragColor = vec4(uColor * (0.5 + 0.62 * d), 1.0);
      }
    `,
  });
}
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 4.0, 14), solidMaterial('#39465a'));
pole.position.set(HOIST[0], -1.5 + 2.0, HOIST[2]);
scene.add(pole);
const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), solidMaterial('#c99a55'));
finial.position.set(HOIST[0], 2.56, HOIST[2]);
scene.add(finial);

// The flag: hoist edge at local x = 0, fly end at local x = -FLAG_W.
const blank = new THREE.DataTexture(new Uint8Array([190, 60, 50, 255]), 1, 1);
blank.needsUpdate = true;
const flagUniforms = {
  uTime: { value: 0 },
  uSpeed: { value: WIND_SPEED },
  uAmp: { value: WAVE_AMPLITUDE },
  uFlap: { value: FLAP_AMPLITUDE },
  uShrink: { value: CLOTH_SHRINK },
  uW: { value: FLAG_W },
  uMap: { value: blank },
};
const flagMat = new THREE.ShaderMaterial({
  uniforms: flagUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uAmp;
    uniform float uFlap;
    uniform float uShrink;
    uniform float uW;
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    void main() {
      vUv = uv;
      float s = clamp(-position.x / uW, 0.0, 1.0);
      float t = uTime * uSpeed;
      float ph1 = position.x * 2.3 - t * 3.1;
      float ph2 = position.x * 4.6 + position.y * 2.1 - t * 5.3;
      float ph3 = position.x * 8.5 - position.y * 1.6 - t * 8.9;
      float env = s * (0.35 + 0.65 * s);
      float wave = sin(ph1) * uAmp + sin(ph2) * uAmp * 0.45 + sin(ph3) * uFlap;
      vec3 p = position;
      p.z = wave * env;
      p.x *= 1.0 - env * uShrink * 0.5;
      p.y -= env * s * 0.16;
      float dzdx = env * (cos(ph1) * uAmp * 2.3 + cos(ph2) * uAmp * 0.45 * 4.6 + cos(ph3) * uFlap * 8.5);
      float dzdy = env * (cos(ph2) * uAmp * 0.45 * 2.1 - cos(ph3) * uFlap * 1.6);
      vec3 n = normalize(vec3(-dzdx, -dzdy, 1.0));
      vWorldNormal = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    void main() {
      vec3 n = normalize(vWorldNormal);
      if (!gl_FrontFacing) n = -n;
      vec3 tex = texture2D(uMap, vUv).rgb;
      vec3 keyDir = normalize(vec3(-0.5, 0.72, 0.48));
      vec3 rimDir = normalize(vec3(0.85, 0.1, -0.35));
      float dk = max(dot(n, keyDir), 0.0);
      float rm = max(dot(n, rimDir), 0.0);
      vec3 col = tex * (vec3(0.30, 0.36, 0.47) + vec3(0.78, 0.85, 1.0) * dk * 1.12 + vec3(1.0, 0.52, 0.3) * rm * 0.42);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const flagGeo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, SEG_X, SEG_Y);
flagGeo.translate(-FLAG_W / 2, 0, 0);
const flag = new THREE.Mesh(flagGeo, flagMat);
flag.position.set(...HOIST);
flag.rotation.y = -0.15;
flag.frustumCulled = false;
scene.add(flag);

new THREE.TextureLoader().load('/assets/abstract-03.jpg', (tex) => {
  flagUniforms.uMap.value = tex;
});

// Render one frame synchronously so the first capture never lands on an empty canvas,
// then keep the wind running as a pure function of the wall clock.
renderer.render(scene, camera);
renderer.setAnimationLoop((ms) => {
  flagUniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
