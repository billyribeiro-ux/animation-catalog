/**
 * Cherry blossom petal drift. The branch is dark tube silhouettes with instanced blossom
 * puffs; the 2,400 petals are one instanced quad cloud whose entire life — fall cycle, sway,
 * two-axis tumble, fade in and out — is computed in the vertex shader from a per-petal seed,
 * so the CPU only advances one uniform. Quad normals rotate with the tumble and are lit by a
 * fixed light direction for cheap shading; the backs read slightly darker.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PETALS = 1700;
const FALL_TOP = 7.5; // spawn height
const FALL_RANGE = 15; // distance fallen per cycle
const CYCLE_RATE = 0.05; // fract(uTime * rate * speed) drives the fall cycle
const TUMBLE_RATE = 1.2; // base spin rate around the petal's long axis
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const windEl = document.querySelector('[data-wind]');

let seed = 97;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);

// In-scene sky gradient: a clip-space quad drawn behind everything, so the sky never
// depends on how the compositor flattens the CSS background.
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
        vec3 col = mix(vec3(0.99, 0.96, 0.93), vec3(0.97, 0.88, 0.88), smoothstep(0.2, 0.7, vUv.y));
        col = mix(col, vec3(0.94, 0.82, 0.84), smoothstep(0.7, 1.0, vUv.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyQuad.renderOrder = -100;
skyQuad.frustumCulled = false;
scene.add(skyQuad);

// The branch: dark tube silhouettes entering from the upper right.
const barkMaterial = new THREE.MeshBasicMaterial({ color: 0x4a2b30 });
const mainCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(10, 8.5, -2.5),
  new THREE.Vector3(5.5, 6.2, -0.5),
  new THREE.Vector3(1.8, 4.1, 0.8),
  new THREE.Vector3(-1.6, 2.4, 0.4),
  new THREE.Vector3(-4.2, 0.6, -0.6),
]);
scene.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 60, 0.17, 8, false), barkMaterial));
const clusterPoints = [];
for (const [t, side] of [[0.18, 1], [0.38, -1], [0.56, 1], [0.74, -1], [0.9, 0.6]]) {
  const origin = mainCurve.getPointAt(t);
  const end = origin
    .clone()
    .add(new THREE.Vector3((rnd() - 0.5) * 2.5, -1.2 - rnd() * 1.6, (rnd() - 0.5) * 1.6).multiplyScalar(side > 0 ? 1 : 0.8));
  const mid = origin.clone().lerp(end, 0.55).add(new THREE.Vector3(side * 0.6, 0.4, 0));
  const sub = new THREE.CatmullRomCurve3([origin, mid, end]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(sub, 24, 0.08, 6, false), barkMaterial));
  clusterPoints.push(sub.getPoints(6));
}

// Blossom puffs: instanced icosahedra in pinks clustered at the sub-branch tips.
{
  const COUNT = 300;
  const puffs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    COUNT
  );
  const pinks = [0xf5b3c8, 0xfad0dd, 0xee9fb8, 0xf9c4d3];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const branch = clusterPoints[i % clusterPoints.length];
    const anchor = branch[Math.floor(rnd() * branch.length)];
    dummy.position.set(
      anchor.x + (rnd() - 0.5) * 1.0,
      anchor.y + (rnd() - 0.5) * 0.9,
      anchor.z + (rnd() - 0.5) * 0.9
    );
    dummy.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
    dummy.scale.setScalar(0.6 + rnd() * 1.1);
    dummy.updateMatrix();
    puffs.setMatrixAt(i, dummy.matrix);
    puffs.setColorAt(i, color.setHex(pinks[Math.floor(rnd() * pinks.length)]));
  }
  scene.add(puffs);
}

// The petals: one instanced quad cloud, everything in the vertex shader.
{
  const aSeed = new Float32Array(PETALS * 4); // x0, z0, phase, speed
  const aTint = new Float32Array(PETALS);
  for (let i = 0; i < PETALS; i++) {
    aSeed[i * 4] = (rnd() - 0.5) * 17;
    aSeed[i * 4 + 1] = (rnd() - 0.5) * 11 - 1;
    aSeed[i * 4 + 2] = rnd();
    aSeed[i * 4 + 3] = 0.7 + rnd() * 0.6;
    aTint[i] = rnd();
  }
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(0.3, 0.4);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 1));
  geo.instanceCount = PETALS;
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aSeed; // x0, z0, phase, speed
      attribute float aTint;
      varying vec2 vUv;
      varying float vLight;
      varying float vAlpha;
      varying float vTint;
      void main() {
        float fall = fract(uTime * ${CYCLE_RATE.toFixed(3)} * aSeed.w + aSeed.z);
        float y = ${FALL_TOP.toFixed(1)} - fall * ${FALL_RANGE.toFixed(1)};
        float x = aSeed.x + sin(uTime * 0.7 + aSeed.z * 6.3) * 1.1 + sin(uTime * 0.23 + aSeed.z * 2.1) * 1.6;
        float z = aSeed.y + cos(uTime * 0.6 + aSeed.z * 5.1) * 0.8;
        float ay = uTime * (${TUMBLE_RATE.toFixed(1)} + aSeed.w * 1.6) + aSeed.z * 9.0;
        float ax = sin(uTime * 1.5 + aSeed.z * 7.0) * 1.2;
        float cay = cos(ay);
        float say = sin(ay);
        float cax = cos(ax);
        float sax = sin(ax);
        vec3 p = position;
        p = vec3(p.x * cay - p.z * say, p.y, p.x * say + p.z * cay);
        float ny = p.y * cax - p.z * sax;
        float nz = p.y * sax + p.z * cax;
        p = vec3(p.x, ny, nz);
        vec3 n = vec3(-say, -cay * sax, cay * cax);
        vLight = 0.88 + 0.12 * abs(dot(n, normalize(vec3(0.4, 0.8, 0.5))));
        vAlpha = smoothstep(0.0, 0.06, fall) * smoothstep(1.0, 0.96, fall);
        vUv = uv;
        vTint = aTint;
        vec4 mv = modelViewMatrix * vec4(p + vec3(x, y, z), 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLight;
      varying float vAlpha;
      varying float vTint;
      void main() {
        float d = length(vec2(vUv.x * 1.15, vUv.y * 0.85 - 0.05));
        float a = smoothstep(0.62, 0.42, d) * vAlpha;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(0.99, 0.73, 0.83), vec3(0.95, 0.57, 0.72), vTint);
        col *= vLight;
        if (!gl_FrontFacing) col *= 0.9;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const petals = new THREE.Mesh(geo, material);
  petals.frustumCulled = false;
  scene.add(petals);
  var petalMaterial = material;
}

const cameraBase = new THREE.Vector3(0, 1.4, 11);
const lookAt = new THREE.Vector3(0.5, 1.8, 0);

renderer.render(scene, camera); // synchronous first frame

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  petalMaterial.uniforms.uTime.value = t;

  camera.position.set(cameraBase.x + Math.sin(t * 0.07) * 0.7, cameraBase.y + Math.sin(t * 0.05) * 0.4, cameraBase.z);
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  windEl.textContent = `${(1.8 + Math.sin(t * 0.5) * 0.7).toFixed(1)} M/S`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
