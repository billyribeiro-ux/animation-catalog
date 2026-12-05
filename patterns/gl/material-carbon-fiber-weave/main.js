/**
 * Carbon fibre twill weave.
 *
 * The panel is a rounded box shaded by a procedural 2/2 twill: warp bundles ride high when
 * (column + row) mod 4 is 0 or 1, weft ride high otherwise, each bundle carries a cylindrical
 * cross profile that tilts the normal, and a Kajiya-Kay lobe is lit along the fibre tangent
 * of whichever bundle is on top, over a tight clearcoat gloss. The turntable rotation rolls
 * the anisotropic sheen diagonally across the weave; the pattern fades to its average when
 * minified so it never aliases.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const CELLS = [56, 35]; // weave cells across the panel face
const WEAVE_RELIEF = 0.22; // how far bundle curvature tilts the normal
const ANISO_POWER = 46; // tightness of the fibre sheen
const GLOSS_POWER = 90; // tightness of the clearcoat highlight
const YAW_SPEED = 0.24; // turntable radians per second
const TILT = -0.3; // fixed panel tilt, radians
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0e11');
scene.fog = new THREE.Fog('#0b0e11', 14, 42);

const camera = new THREE.PerspectiveCamera(37, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 1.15, 6.9);
camera.lookAt(0, 0.35, 0);

const KEY_DIR = new THREE.Vector3(0.55, 0.8, 0.45).normalize();
const RIM_POS = new THREE.Vector3(-6, 2.4, -4);

const panelMat = new THREE.ShaderMaterial({
  uniforms: {
    uKeyDir: { value: KEY_DIR },
    uKeyColor: { value: new THREE.Color('#dfeaf6') },
    uRimPos: { value: RIM_POS },
    uRimColor: { value: new THREE.Color('#4ea3d8') },
    uCells: { value: new THREE.Vector2(CELLS[0], CELLS[1]) },
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vWorld;
    varying vec3 vN;
    varying vec3 vTuW;
    varying vec3 vTvW;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      mat3 m = mat3(modelMatrix);
      vN = normalize(m * normal);
      vTuW = normalize(m * vec3(1.0, 0.0, 0.0));
      vTvW = normalize(m * vec3(0.0, 1.0, 0.0));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uKeyDir;
    uniform vec3 uKeyColor;
    uniform vec3 uRimPos;
    uniform vec3 uRimColor;
    uniform vec2 uCells;
    varying vec2 vUv;
    varying vec3 vWorld;
    varying vec3 vN;
    varying vec3 vTuW;
    varying vec3 vTvW;

    float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    void main() {
      vec2 g = vUv * uCells;
      vec2 id = floor(g);
      vec2 f = fract(g);
      vec2 fwv = fwidth(g) * 1.4;
      float aa = max(fwv.x, fwv.y);
      float detail = 1.0 - smoothstep(0.03, 0.42, aa);

      float kPi = 3.14159265;
      // 2/2 twill: warp is up when (column + row) mod 4 lands in the first two picks
      float warpUp = step(mod(id.x + id.y, 4.0), 1.5);
      float twillMix = mix(0.5, warpUp, detail);

      float dxs = -sin((f.x - 0.5) * kPi);
      float dys = -sin((f.y - 0.5) * kPi);
      float hgt = mix(cos((f.y - 0.5) * kPi) * 0.55, cos((f.x - 0.5) * kPi), warpUp);
      vec3 gradW = vTuW * (dxs * kPi * warpUp) + vTvW * (dys * kPi * (1.0 - warpUp) * 0.55);
      vec3 N0 = normalize(vN);
      vec3 N = normalize(N0 + gradW * ${WEAVE_RELIEF.toFixed(3)} * detail);

      float gx = smoothstep(0.0, 0.16, f.x) * smoothstep(0.0, 0.16, 1.0 - f.x);
      float gy = smoothstep(0.0, 0.16, f.y) * smoothstep(0.0, 0.16, 1.0 - f.y);
      float shade = (0.62 + 0.38 * hgt) * (0.55 + 0.45 * mix(gy, gx, warpUp));

      vec3 fibre = mix(vec3(0.042, 0.047, 0.056), vec3(0.075, 0.084, 0.10), twillMix);
      float along = mix(g.y, g.x, warpUp) * 44.0;
      float stria = (fhash(vec2(floor(along), id.x + id.y * 7.0)) - 0.5) * 0.35 * detail;
      vec3 albedo = fibre * shade * (1.0 + stria);

      vec3 V = normalize(cameraPosition - vWorld);
      vec3 L = normalize(uKeyDir);
      vec3 H = normalize(L + V);
      float ndl = max(dot(N, L), 0.0);

      vec3 Tw = mix(vTuW, vTvW, warpUp);
      vec3 T = normalize(Tw - N0 * dot(Tw, N0));
      float tdh = dot(T, H);
      float sinth = sqrt(max(0.0001, 1.0 - tdh * tdh));
      float aniso = pow(sinth, ${ANISO_POWER.toFixed(1)}) * (0.35 + 0.65 * detail);
      float gloss = pow(max(dot(N, H), 0.0), ${GLOSS_POWER.toFixed(1)});

      vec3 col = albedo * (uKeyColor * ndl * 1.3 + vec3(0.34, 0.40, 0.50) * 0.42);
      col += uKeyColor * (aniso * 0.55 + gloss * 0.55) * max(dot(N0, L), 0.0);

      vec3 Lr = uRimPos - vWorld;
      float dR = length(Lr);
      Lr /= dR;
      vec3 Hr = normalize(Lr + V);
      float ndlR = max(dot(N, Lr), 0.0);
      float tdhR = dot(T, Hr);
      float sinthR = sqrt(max(0.0001, 1.0 - tdhR * tdhR));
      col += uRimColor * (pow(sinthR, 40.0) * 1.4 + pow(max(dot(N, Hr), 0.0), 60.0) * 1.2) * ndlR * (30.0 / (20.0 + dR));

      float fres = pow(1.0 - max(dot(N0, V), 0.0), 4.0);
      col += vec3(0.10, 0.14, 0.20) * fres * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const turntable = new THREE.Group();
scene.add(turntable);

const panel = new THREE.Mesh(new RoundedBoxGeometry(4.6, 2.9, 0.22, 4, 0.08), panelMat);
panel.position.y = 0.55;
panel.rotation.x = TILT;
turntable.add(panel);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(1.5, 1.7, 0.5, 48),
  new THREE.MeshStandardMaterial({ color: 0x14171b, metalness: 0.55, roughness: 0.4 })
);
pedestal.position.y = -1.2;
scene.add(pedestal);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(34, 48),
  new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.95, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.45;
scene.add(floor);

const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const grad = sctx.createRadialGradient(128, 128, 8, 128, 128, 128);
grad.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 256, 256);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(8.2, 5.6),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -1.43;
scene.add(shadow);

scene.add(new THREE.DirectionalLight(0xcfe0ff, 1.15).translateX(5.5).translateY(8).translateZ(4.5));
const rimLight = new THREE.PointLight(0x58c8ff, 60, 40, 2);
rimLight.position.copy(RIM_POS);
scene.add(rimLight);
scene.add(new THREE.AmbientLight(0x39414d, 1.4));

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  turntable.rotation.y = 0.65 + t * YAW_SPEED + Math.sin(t * 0.4) * 0.06;
  const deg = Math.round((((turntable.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
  readout.textContent = `${String(deg).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
