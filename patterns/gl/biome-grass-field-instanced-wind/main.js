/**
 * Instanced grass field, 100,000 blades in one draw call. The blade is a six-vertex strip;
 * per-instance attributes (offset, height, yaw, phase, colour variation) feed a vertex shader
 * that bends each blade around its base with a quadratic tip curve. Wind is a travelling
 * squared-sine gust along x plus two small individual sway oscillators, and the gust also
 * brightens tips so the wave is visible crossing the field. Distance fade is done manually in
 * the fragment shader, matched to the CSS sky horizon.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 100000;
const FIELD_RADIUS = 66;
const GUST_SPEED = 1.7; // rad/s of the travelling gust phase
const GUST_WAVELENGTH = 0.14; // spatial frequency of the gust along x
const FOG_COLOR = '#dfe9d2';
const FOG_NEAR = 38;
const FOG_FAR = 78;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const gustEl = document.querySelector('[data-gust]');

let seed = 83;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);

scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR); // ground uses it; grass fades manually

// In-scene sky gradient: a clip-space quad behind everything, holding the fog colour
// exactly at the horizon so ground, grass fade and sky meet without a seam.
const skyQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec3 col = mix(vec3(0.765, 0.82, 0.624), vec3(0.875, 0.914, 0.824), smoothstep(0.3, 0.5, vUv.y));
        col = mix(col, vec3(0.68, 0.8, 0.9), smoothstep(0.55, 1.0, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyQuad.renderOrder = -100;
skyQuad.frustumCulled = false;
scene.add(skyQuad);

// The blade: six vertices, two segments, tapered, bent in the shader.
const base = new THREE.BufferGeometry();
base.setAttribute(
  'position',
  new THREE.BufferAttribute(
    new Float32Array([
      -0.055, 0, 0, 0.055, 0, 0,
      -0.034, 0.55, 0, 0.034, 0.55, 0,
      -0.006, 1, 0, 0.006, 1, 0,
    ]),
    3
  )
);
base.setAttribute(
  'uv',
  new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 0.55, 1, 0.55, 0, 1, 1, 1]), 2)
);
base.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);

const offsets = new Float32Array(BLADES * 2);
const data = new Float32Array(BLADES * 4);
for (let i = 0; i < BLADES; i++) {
  const r = FIELD_RADIUS * Math.pow(rnd(), 0.6);
  const ang = rnd() * TAU;
  offsets[i * 2] = Math.cos(ang) * r;
  offsets[i * 2 + 1] = Math.sin(ang) * r;
  data[i * 4] = 0.8 + rnd() * 0.9; // height
  data[i * 4 + 1] = rnd() * TAU; // yaw
  data[i * 4 + 2] = rnd() * TAU; // phase
  data[i * 4 + 3] = rnd(); // colour variation
}

const geometry = new THREE.InstancedBufferGeometry();
geometry.index = base.index;
geometry.setAttribute('position', base.getAttribute('position'));
geometry.setAttribute('uv', base.getAttribute('uv'));
geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 2));
geometry.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
geometry.instanceCount = BLADES;

const grassMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(FOG_COLOR) },
    uFogNear: { value: FOG_NEAR },
    uFogFar: { value: FOG_FAR },
  },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uTime;
    attribute vec2 aOffset;
    attribute vec4 aData; // height, yaw, phase, colour variation
    varying float vShade;
    varying float vGust;
    varying float vVar;
    varying float vDist;
    void main() {
      float height = aData.x;
      float yaw = aData.y;
      float phase = aData.z;
      float t = uv.y;
      float g = 0.5 + 0.5 * sin(aOffset.x * ${GUST_WAVELENGTH.toFixed(3)} - uTime * ${GUST_SPEED.toFixed(2)} + aOffset.y * 0.045);
      g = g * g;
      float sway = sin(uTime * 2.3 + phase) * 0.12 + sin(uTime * 3.9 + phase * 1.7) * 0.05;
      float bend = 0.28 + 1.45 * g + sway;
      vec2 windDir = normalize(vec2(0.85, 0.4));
      float cy = cos(yaw);
      float sy = sin(yaw);
      vec3 p = vec3(position.x * cy - position.z * sy, position.y * height, position.x * sy + position.z * cy);
      float b = bend * t * t;
      p.xz += windDir * b * height;
      p.x += aOffset.x;
      p.z += aOffset.y;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vShade = t;
      vGust = g;
      vVar = aData.w;
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    varying float vShade;
    varying float vGust;
    varying float vVar;
    varying float vDist;
    void main() {
      vec3 col = mix(vec3(0.1, 0.22, 0.08), vec3(0.5, 0.69, 0.32), pow(vShade, 1.3));
      col *= 0.72 + 0.55 * vVar;
      col = mix(col, vec3(0.73, 0.86, 0.5), vGust * 0.42 * vShade);
      col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vDist));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const grass = new THREE.Mesh(geometry, grassMaterial);
grass.frustumCulled = false;
scene.add(grass);

// Soil under the blades, fogged into the horizon by the scene fog.
{
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(95, 40),
    new THREE.MeshBasicMaterial({ color: 0x4c6334 })
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = -0.04;
  scene.add(soil);
}

// Pollen drifting above the blades.
{
  const COUNT = 500;
  const positions = new Float32Array(COUNT * 3);
  const aSeed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (rnd() - 0.5) * 110;
    positions[i * 3 + 1] = 0.4 + rnd() * 3.2;
    positions[i * 3 + 2] = (rnd() - 0.5) * 110;
    aSeed[i * 4] = rnd() * TAU;
    aSeed[i * 4 + 1] = rnd() * TAU;
    aSeed[i * 4 + 2] = 0.5 + rnd() * 1.1;
    aSeed[i * 4 + 3] = 0.7 + rnd() * 1.3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aSeed;
      varying float vFade;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.14 * aSeed.z + aSeed.x) * 1.6 + uTime * 0.35;
        p.x = mod(p.x + 55.0, 110.0) - 55.0;
        p.y += sin(uTime * 0.21 * aSeed.z + aSeed.y) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSeed.w * (30.0 / -mv.z);
        vFade = smoothstep(70.0, 12.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * 0.5 * vFade;
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.9), a);
      }
    `,
  });
  const pollen = new THREE.Points(geo, material);
  pollen.frustumCulled = false;
  scene.add(pollen);
  var pollenMaterial = material;
}

const cameraBase = new THREE.Vector3(0, 1.9, 16);
const lookAt = new THREE.Vector3(0, 2.6, -20);

renderer.render(scene, camera); // synchronous first frame

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  grassMaterial.uniforms.uTime.value = t;
  pollenMaterial.uniforms.uTime.value = t;

  camera.position.set(cameraBase.x + Math.sin(t * 0.06) * 0.8, cameraBase.y + Math.sin(t * 0.045) * 0.25, cameraBase.z);
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  gustEl.textContent = `${(3.2 + 1.4 * Math.sin(t * 0.35)).toFixed(1)} M/S`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
