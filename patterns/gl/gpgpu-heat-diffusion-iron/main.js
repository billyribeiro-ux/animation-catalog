/**
 * Pointer-driven iron on a GPU heat-diffusion cloth.
 *
 * A ping-pong fragment pass runs the heat equation on a 256x256 field: an explicit
 * diffusion step mixes each texel toward its four neighbours, a decay pass cools
 * everything, and the pointer injects heat under the iron's sole. The cloth render pass
 * reads the field twice - once for a displacement, once for the ember colour ramp - so
 * trails visibly travel and fade behind the stroke.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const SIM = 256; // texels per side of the heat field
const SUBSTEPS = 2; // diffusion passes per rendered frame
const DIFFUSION = 0.42; // how strongly a texel mixes toward its neighbour average per pass
const COOLING = 0.974; // multiplicative cooling per pass
const INJECT = 0.34; // heat added under the sole per pass
const SOLE_SIGMA = 2400.0; // sharpness of the sole's heat blob: exp(-d^2 * SOLE_SIGMA)
const CLOTH_W = 3.1; // world width of the linen
const CLOTH_H = 2.1; // world depth of the linen
const SEGS_X = 160; // mesh subdivisions across
const SEGS_Y = 110; // mesh subdivisions down
const CLOTH_TILT = -0.62; // radians the board leans back
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tempEl = document.querySelector('[data-temp]');
const modeEl = document.querySelector('[data-mode]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101a1c');
scene.fog = new THREE.Fog('#101a1c', 3.2, 7.5);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.62, 2.75);
camera.lookAt(0, -0.05, 0);

// --- Heat field -------------------------------------------------------------------------------
const gpu = new GPUComputationRenderer(SIM, SIM, renderer);
const heatVar = gpu.addVariable(
  'textureHeat',
  /* glsl */ `
    uniform vec2 uPointer;
    uniform float uActive;
    uniform float uInjectAmt;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 e = 1.0 / resolution;
      float h = texture2D(textureHeat, uv).x;
      float avg =
        texture2D(textureHeat, uv + vec2(e.x, 0.0)).x +
        texture2D(textureHeat, uv - vec2(e.x, 0.0)).x +
        texture2D(textureHeat, uv + vec2(0.0, e.y)).x +
        texture2D(textureHeat, uv - vec2(0.0, e.y)).x;
      avg *= 0.25;
      h = h + ${DIFFUSION.toFixed(3)} * (avg - h);
      h *= ${COOLING.toFixed(4)};
      float pd = length(uv - uPointer);
      h += uInjectAmt * uActive * exp(-pd * pd * ${SOLE_SIGMA.toFixed(1)});
      gl_FragColor = vec4(clamp(h, 0.0, 1.0), 0.0, 0.0, 1.0);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    texture.image.data.fill(0);
    return texture;
  })()
);
gpu.setVariableDependencies(heatVar, [heatVar]);
heatVar.material.uniforms.uPointer = { value: new THREE.Vector2(0.5, 0.5) };
heatVar.material.uniforms.uActive = { value: 0 };
heatVar.material.uniforms.uInjectAmt = { value: INJECT };
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

// --- Linen ------------------------------------------------------------------------------------
const clothGroup = new THREE.Group();
clothGroup.position.set(0, -0.28, 0);
clothGroup.rotation.x = CLOTH_TILT;
scene.add(clothGroup);

const heatUniform = { value: null };
const clothMat = new THREE.ShaderMaterial({
  uniforms: {
    uHeat: heatUniform,
    uTime: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / SIM, 1 / SIM) },
  },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform sampler2D uHeat;
    uniform float uTime;
    varying vec2 vUv;
    varying float vHeat;
    varying vec3 vWorld;
    void main() {
      vUv = uv;
      float h = texture2D(uHeat, uv).x;
      vHeat = h;
      vec3 p = position;
      float folds = sin(uv.x * 9.0 + sin(uv.y * 5.0) * 1.2) * 0.012 + sin(uv.y * 13.0 + 1.7) * 0.01;
      float shimmer = sin(uv.x * 22.0 - uTime * 1.5) * 0.004 * (0.35 + h);
      p.z += folds + shimmer + h * 0.05;
      vec4 world = modelMatrix * vec4(p, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uHeat;
    uniform float uTime;
    varying vec2 vUv;
    varying float vHeat;
    varying vec3 vWorld;

    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      // Linen weave: fine warp and weft threads over a woven base tone.
      float warp = sin(vUv.x * 210.0) * 0.5 + 0.5;
      float weft = sin(vUv.y * 150.0) * 0.5 + 0.5;
      float weave = 0.9 + 0.06 * warp * weft + 0.05 * hash01(floor(vUv * vec2(210.0, 150.0)));
      vec3 linen = vec3(0.78, 0.75, 0.68) * weave;

      // Soft fold shading baked into the plane.
      float fold = sin(vUv.x * 6.0 + sin(vUv.y * 4.0) * 2.0) * 0.5 + 0.5;
      linen *= 0.82 + 0.18 * fold;

      // Ember ramp: scorch darkens the weave first, then the glow takes over.
      float q = clamp(vHeat * 1.55, 0.0, 1.0);
      vec3 scorch = linen * (1.0 - 0.45 * smoothstep(0.02, 0.5, q));
      vec3 ember = mix(vec3(0.45, 0.06, 0.02), vec3(0.98, 0.52, 0.14), smoothstep(0.12, 0.68, q));
      ember = mix(ember, vec3(1.0, 0.86, 0.52), smoothstep(0.68, 1.0, q));
      float glow = smoothstep(0.02, 0.3, q);
      vec3 col = scorch + ember * glow * (0.85 + 0.3 * sin(uTime * 3.0 + vHeat * 24.0));

      // A slow sheen sweep keeps the cloth alive when the iron rests.
      float sheen = exp(-pow((vUv.x + vUv.y * 0.4 - fract(uTime * 0.05) * 1.4 - 0.2) * 6.0, 2.0));
      col += vec3(0.05, 0.055, 0.06) * sheen * (1.0 - glow);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const cloth = new THREE.Mesh(new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, SEGS_X, SEGS_Y), clothMat);
clothGroup.add(cloth);

// --- The iron ---------------------------------------------------------------------------------
const iron = new THREE.Group();
const metal = new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: 0.85, roughness: 0.32 });
const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.18, 6, 14), metal);
sole.rotation.z = Math.PI / 2;
sole.scale.set(1, 0.45, 0.9);
iron.add(sole);
const handleMat = new THREE.MeshStandardMaterial({ color: 0x8a4b26, metalness: 0.1, roughness: 0.6 });
const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 10, 20, Math.PI), handleMat);
handle.position.set(-0.02, 0.075, 0);
handle.rotation.z = -Math.PI / 2;
iron.add(handle);
scene.add(iron);

const glowMat = new THREE.SpriteMaterial({
  map: (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })(),
  color: 0xd98e4a,
  transparent: true,
  opacity: 0.5,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const glow = new THREE.Sprite(glowMat);
glow.scale.setScalar(0.42);
scene.add(glow);

scene.add(new THREE.AmbientLight(0x9fb8bd, 0.55));
const key = new THREE.DirectionalLight(0xf2ead8, 1.4);
key.position.set(1.5, 3, 2);
scene.add(key);
const emberLight = new THREE.PointLight(0xd9752e, 0.0, 2.2, 2);
scene.add(emberLight);

// --- Pointer ----------------------------------------------------------------------------------
const pointerNdc = new THREE.Vector2(0, 0);
let pointerSeen = false;
const boardPlane = new THREE.Plane();
const raycaster = new THREE.Raycaster();
const hit = new THREE.Vector3();
const flow = new THREE.Vector2(0, 0);

const computePlane = () => {
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(clothGroup.quaternion);
  boardPlane.setFromNormalAndCoplanarPoint(normal, clothGroup.position);
};
computePlane();

window.addEventListener('pointermove', (event) => {
  pointerNdc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  pointerSeen = true;
});

// --- Loop -------------------------------------------------------------------------------------
const heatUv = new THREE.Vector2(0.5, 0.5);
let lastNow = performance.now() / 1000;
let simTime = 0;
let soleTemp = 24;
let ironX = 0;
let ironY = 0;

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt;

  // Project the pointer onto the board; uv runs over the cloth plane.
  const overCloth = pointerSeen;
  if (overCloth) {
    raycaster.setFromCamera(pointerNdc, camera);
    if (raycaster.ray.intersectPlane(boardPlane, hit)) {
      const local = clothGroup.worldToLocal(hit.clone());
      const u = THREE.MathUtils.clamp(local.x / CLOTH_W + 0.5, 0, 1);
      const v = THREE.MathUtils.clamp(local.y / CLOTH_H + 0.5, 0, 1);
      flow.set(u - heatUv.x, v - heatUv.y);
      heatUv.set(u, v);
      iron.position.copy(clothGroup.localToWorld(new THREE.Vector3(local.x, local.y, 0.075)));
      iron.rotation.z = THREE.MathUtils.clamp(-flow.x * 24.0, -0.35, 0.35);
      iron.rotation.y = THREE.MathUtils.clamp(flow.y * 18.0, -0.3, 0.3);
    }
  } else {
    // Idle: the iron rests mid-board with a gentle bob until the pointer arrives.
    iron.position.set(Math.sin(simTime * 0.5) * 0.12, Math.cos(simTime * 0.8) * 0.02, 0.55);
  }
  glow.position.copy(iron.position);

  heatVar.material.uniforms.uPointer.value.copy(heatUv);
  heatVar.material.uniforms.uActive.value = overCloth ? 1 : 0;
  for (let i = 0; i < SUBSTEPS; i++) gpu.compute();
  heatUniform.value = gpu.getCurrentRenderTarget(heatVar).texture;

  const speed = Math.min(1, flow.length() * 30);
  soleTemp += ((overCloth ? 96 + speed * 64 : 24) - soleTemp) * Math.min(1, dt * 2.2);
  emberLight.position.copy(iron.position);
  emberLight.intensity = 0.4 + speed * 1.6;
  glowMat.opacity = 0.25 + speed * 0.4;

  tempEl.textContent = `${Math.round(soleTemp)}\u00b0C`;
  modeEl.textContent = overCloth ? (speed > 0.12 ? 'pressing' : 'heating') : 'idling';

  clothMat.uniforms.uTime.value = simTime;
  renderer.render(scene, camera);
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  computePlane();
});
