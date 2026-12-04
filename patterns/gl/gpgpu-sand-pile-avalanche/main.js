/**
 * GPU sand pile with angle-of-repose avalanches.
 *
 * A BCRE-style cellular rule runs entirely in a ping-pong fragment pass: every texel of a
 * 256x256 height field compares itself with its four neighbours, keeps SLOPE height per
 * texel, and sheds anything above it to the lower side. Sand is poured at a moving station,
 * cones grow to the repose angle, avalanches shed the excess, and the render pass displaces
 * a plane by the height field and shades it from the same data.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const SIM = 256; // texels per side of the height field
const SUBSTEPS = 3; // relaxation passes per rendered frame
const SLOPE = 0.72; // height difference per texel the pile can hold (angle of repose)
const RELAX = 0.24; // share of the excess a texel tries to shed per pass
const MAX_FLOW = 0.35; // height any texel may shed to one neighbour per pass (stability cap)
const POUR_RATE = 0.5; // height added at the blob centre per pass
const POUR_SIGMA = 130.0; // spread of the pour blob: exp(-d^2 * POUR_SIGMA)
const STATION_TIME = 7.5; // seconds the pour holds one station before it drifts on
const STATIONS = [
  [0.5, 0.5],
  [0.34, 0.62],
  [0.66, 0.4],
  [0.42, 0.36],
  [0.58, 0.64],
]; // pour stations in texture uv
const STATION_NAMES = ['centre', 'north-west', 'north-east', 'south-west', 'south-east'];
const HEIGHT_SCALE = 0.03; // world units per texel of height
const PLANE_SIZE = 3.6; // world size of the pile board
const SEGS = 200; // render mesh subdivisions per side
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stationEl = document.querySelector('[data-station]');
const apexEl = document.querySelector('[data-apex]');
const statusEl = document.querySelector('[data-status]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ebe4d7');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(2.15, 2.05, 2.5);

// --- The pile simulation ----------------------------------------------------------------------
const gpu = new GPUComputationRenderer(SIM, SIM, renderer);
const heightVar = gpu.addVariable(
  'textureHeight',
  /* glsl */ `
    uniform vec2 uPour;
    uniform float uPourAmt;

    float hgt(vec2 uv) {
      return texture2D(textureHeight, uv).x;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 e = 1.0 / resolution;
      float h = texture2D(textureHeight, uv).x;

      // The falling stream: a small blob of height at the pour station.
      float pd = length(uv - uPour);
      h += uPourAmt * exp(-pd * pd * ${POUR_SIGMA.toFixed(1)});

      // BCRE relaxation: keep SLOPE per texel, shed the excess downward.
      float exR = h - hgt(uv + vec2(e.x, 0.0)) - ${SLOPE.toFixed(3)};
      float exL = h - hgt(uv - vec2(e.x, 0.0)) - ${SLOPE.toFixed(3)};
      float exU = h - hgt(uv + vec2(0.0, e.y)) - ${SLOPE.toFixed(3)};
      float exD = h - hgt(uv - vec2(0.0, e.y)) - ${SLOPE.toFixed(3)};
      float fR = min(max(exR, 0.0) * ${RELAX.toFixed(3)}, ${MAX_FLOW.toFixed(3)});
      float fL = min(max(exL, 0.0) * ${RELAX.toFixed(3)}, ${MAX_FLOW.toFixed(3)});
      float fU = min(max(exU, 0.0) * ${RELAX.toFixed(3)}, ${MAX_FLOW.toFixed(3)});
      float fD = min(max(exD, 0.0) * ${RELAX.toFixed(3)}, ${MAX_FLOW.toFixed(3)});
      float flow = fR + fL + fU + fD;
      h -= flow;

      gl_FragColor = vec4(h, flow, 0.0, 1.0);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    texture.image.data.fill(0);
    return texture;
  })()
);
heightVar.wrapS = THREE.RepeatWrapping;
heightVar.wrapT = THREE.RepeatWrapping;
heightVar.minFilter = THREE.NearestFilter;
heightVar.magFilter = THREE.NearestFilter;
gpu.setVariableDependencies(heightVar, [heightVar]);
heightVar.material.uniforms.uPour = { value: new THREE.Vector2(0.5, 0.5) };
heightVar.material.uniforms.uPourAmt = { value: 0 };
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

// --- Render mesh: a plane displaced and shaded from the height field ---------------------------
const heightUniform = { value: null };
const pileMat = new THREE.ShaderMaterial({
  uniforms: {
    uHeight: heightUniform,
    uTexel: { value: new THREE.Vector2(1 / SIM, 1 / SIM) },
    uWorldStep: { value: (2 * PLANE_SIZE) / SIM },
    uHeightScale: { value: HEIGHT_SCALE },
    uPlane: { value: PLANE_SIZE },
    uKey: { value: new THREE.Vector3(0.42, 0.78, 0.34).normalize() },
    uFog: { value: new THREE.Color('#ebe4d7') },
  },
  vertexShader: /* glsl */ `
    uniform sampler2D uHeight;
    uniform float uHeightScale;
    varying vec2 vUv;
    varying float vH;
    varying float vDist;
    void main() {
      vUv = uv;
      float h = texture2D(uHeight, uv).x;
      vH = h;
      vec3 p = position;
      p.z += h * uHeightScale;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vDist = length(mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uHeight;
    uniform vec2 uTexel;
    uniform float uWorldStep;
    uniform float uHeightScale;
    uniform float uPlane;
    uniform vec3 uKey;
    uniform vec3 uFog;
    varying vec2 vUv;
    varying float vH;
    varying float vDist;

    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      float hx = texture2D(uHeight, vUv + vec2(uTexel.x, 0.0)).x - texture2D(uHeight, vUv - vec2(uTexel.x, 0.0)).x;
      float hy = texture2D(uHeight, vUv + vec2(0.0, uTexel.y)).x - texture2D(uHeight, vUv - vec2(0.0, uTexel.y)).x;
      float dhdx = hx * 0.5 * uHeightScale / uWorldStep;
      float dhdz = -hy * 0.5 * uHeightScale / uWorldStep;
      vec3 n = normalize(vec3(-dhdx, 1.0, -dhdz));

      float dif = max(dot(n, uKey), 0.0);
      float sky = 0.5 + 0.5 * n.y;
      float flow = texture2D(uHeight, vUv).y;

      // Sand: warm ochre; grains in motion read brighter and looser.
      vec3 base = mix(vec3(0.66, 0.44, 0.22), vec3(0.85, 0.63, 0.36), clamp(flow * 6.0, 0.0, 1.0));
      base *= 0.96 + 0.08 * hash01(floor(vUv * ${SIM.toFixed(1)}));
      float occ = mix(0.72, 1.0, clamp(vH * 0.045, 0.0, 1.0));
      vec3 col = base * (0.34 + 0.68 * dif) * sky * occ;

      col = mix(col, uFog, smoothstep(3.2, 9.0, vDist));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const pile = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, SEGS, SEGS), pileMat);
pile.rotation.x = -Math.PI / 2;
scene.add(pile);

// Studio dressing: a pale table and a soft contact shadow under the pile.
const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(70, 56, 40, 0.4)');
  grad.addColorStop(1, 'rgba(70, 56, 40, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
})();
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.6, 4.6),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -0.004;
scene.add(shadow);

const table = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshBasicMaterial({ color: '#e2dac9' })
);
table.rotation.x = -Math.PI / 2;
table.position.y = -0.012;
scene.add(table);

// --- Loop -------------------------------------------------------------------------------------
const pour = new THREE.Vector2(0.5, 0.5);
let substepsRun = 0;
let lastNow = performance.now() / 1000;
let simTime = 0;
let orbit = 0.6;

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt;

  // The pour drifts between stations with a short eased move.
  const idx = Math.floor(simTime / STATION_TIME) % STATIONS.length;
  const local = simTime % STATION_TIME;
  const prev = STATIONS[(idx + STATIONS.length - 1) % STATIONS.length];
  const cur = STATIONS[idx];
  const blend = Math.min(1, local / 1.2);
  const eased = blend * blend * (3 - 2 * blend);
  pour.set(prev[0] + (cur[0] - prev[0]) * eased, prev[1] + (cur[1] - prev[1]) * eased);
  heightVar.material.uniforms.uPour.value.copy(pour);
  heightVar.material.uniforms.uPourAmt.value = POUR_RATE;

  for (let i = 0; i < SUBSTEPS; i++) {
    gpu.compute();
    substepsRun++;
  }
  heightUniform.value = gpu.getCurrentRenderTarget(heightVar).texture;

  orbit += dt * 0.024;
  camera.position.set(Math.sin(orbit) * 3.3, 2.3, Math.cos(orbit) * 3.3);
  camera.lookAt(0, 0.28, 0);
  renderer.render(scene, camera);

  // Readout: apex of the main cone from the volume poured so far, and the station label.
  const volume = substepsRun * POUR_RATE * (Math.PI / POUR_SIGMA) * SIM * SIM;
  const apex = Math.cbrt((3 * volume * SLOPE * SLOPE) / Math.PI) * HEIGHT_SCALE * 25;
  apexEl.textContent = `${apex.toFixed(1)} mm`;
  stationEl.textContent = `${STATION_NAMES[idx]} \u2014 ${idx + 1} / ${STATIONS.length}`;
  statusEl.textContent = local < 1.2 ? '\u00b7 moving on' : '\u00b7 pouring';
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
