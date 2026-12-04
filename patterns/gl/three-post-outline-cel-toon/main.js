/**
 * Cel-shaded 3D mech with smooth-normal inverted-hull ink outlines and a crease-edge post pass.
 *
 * Hard-surface boxes split at corners if extruded along face normals, so every mesh gets a
 * custom averaged normal attribute (`aSmoothNormal`) for its BackSide ink shell. A single
 * ShaderPass finishes the frame with Sobel crease ink, subtle halftone dots in deep shadows,
 * and exact linear-to-sRGB encoding to match the paper backdrop.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const OUTLINE_WIDTH = 0.034; // world-scaled inverted-hull ink thickness
const CREASE_STRENGTH = 0.62; // intensity of post-process Sobel internal ink creases
const HALFTONE_AMOUNT = 0.24; // comic shadow dot shading strength
const TURNTABLE_SPEED = 0.52; // radians per second of continuous chassis rotation
const WARMUP_ANGLE = 0.42; // initial turntable yaw in radians
const INK_HEX = '#121318';
const PAPER_HEX = '#f3efe6';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const azimuthEl = document.querySelector('[data-azimuth]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER_HEX);

const camera = new THREE.PerspectiveCamera(
  36,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  60
);
camera.position.set(-1.35, 1.65, 8.6);
camera.lookAt(-0.75, 0.35, 0);

// 4-band quantized gradient map for crisp cel shading
const gradData = new Uint8Array([
  74, 74, 74, 255,
  142, 142, 142, 255,
  210, 210, 210, 255,
  255, 255, 255, 255,
]);
const gradientMap = new THREE.DataTexture(gradData, 4, 1, THREE.RGBAFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

// Averaged vertex normals per spatial vertex so inverted hulls never tear on box corners
function buildSmoothOutlineGeometry(sourceGeo) {
  const geo = sourceGeo.clone();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const accum = new Map();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    let vec = accum.get(key);
    if (!vec) {
      vec = new THREE.Vector3();
      accum.set(key, vec);
    }
    vec.x += norm.getX(i);
    vec.y += norm.getY(i);
    vec.z += norm.getZ(i);
  }
  accum.forEach((v) => v.normalize());

  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    const vec = accum.get(key);
    smooth[i * 3] = vec.x;
    smooth[i * 3 + 1] = vec.y;
    smooth[i * 3 + 2] = vec.z;
  }
  geo.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
  return geo;
}

const inkColor = new THREE.Color(INK_HEX);
const outlineMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    uColor: { value: inkColor },
    uThickness: { value: OUTLINE_WIDTH },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aSmoothNormal;
    uniform float uThickness;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      float distScale = clamp(-mvPos.z * 0.115, 0.72, 1.45);
      vec3 extruded = position + normalize(aSmoothNormal) * uThickness * distScale;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    void main() {
      gl_FragColor = vec4(uColor, 1.0);
    }
  `,
});

const toon = (hex, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshToonMaterial({
    color: hex,
    gradientMap,
    emissive,
    emissiveIntensity,
  });

const matArmorWhite = toon(0xeae5d9);
const matOrange = toon(0xe84821);
const matCobalt = toon(0x2352c4);
const matDarkSteel = toon(0x2d313d);
const matSlate = toon(0x888d99);
const matYellow = toon(0xeab526);
const matVisor = toon(0x2ad9f5, 0x1aa8c7, 0.65);

function addInkedPart(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const holder = new THREE.Group();
  holder.position.set(...pos);
  holder.rotation.set(...rot);
  holder.scale.set(...scale);

  const mesh = new THREE.Mesh(geometry, material);
  const hull = new THREE.Mesh(buildSmoothOutlineGeometry(geometry), outlineMat);
  hull.renderOrder = -1;
  holder.add(mesh, hull);
  parent.add(holder);
  return holder;
}

// --- Mech Assembly ----------------------------------------------------------------------------
const mechRig = new THREE.Group();
mechRig.position.set(0.45, -0.35, 0);
scene.add(mechRig);

const bodyGroup = new THREE.Group();
mechRig.add(bodyGroup);

// Ground technical plinth & ink ring
addInkedPart(mechRig, new THREE.CylinderGeometry(2.1, 2.28, 0.16, 6), matArmorWhite, [0, -1.78, 0]);
addInkedPart(mechRig, new THREE.TorusGeometry(2.48, 0.032, 8, 48), matDarkSteel, [0, -1.7, 0], [Math.PI / 2, 0, 0]);

// Legs & feet
[-0.62, 0.62].forEach((side) => {
  const leg = new THREE.Group();
  leg.position.set(side, -0.45, 0);
  bodyGroup.add(leg);
  // Hip joint & thigh
  addInkedPart(leg, new THREE.CylinderGeometry(0.22, 0.22, 0.42, 12), matDarkSteel, [0, 0.08, 0], [0, 0, Math.PI / 2]);
  addInkedPart(leg, new THREE.BoxGeometry(0.42, 0.72, 0.48), matArmorWhite, [0, -0.32, 0.04], [0.1, 0, 0]);
  // Knee block
  addInkedPart(leg, new THREE.BoxGeometry(0.46, 0.34, 0.56), matOrange, [0, -0.68, 0.14]);
  // Shin greave
  addInkedPart(leg, new THREE.BoxGeometry(0.48, 0.72, 0.56), matCobalt, [0, -1.04, -0.02], [-0.08, 0, 0]);
  // Heavy foot + toe wedge
  addInkedPart(leg, new THREE.BoxGeometry(0.56, 0.24, 0.88), matDarkSteel, [0, -1.32, 0.16]);
  addInkedPart(leg, new THREE.BoxGeometry(0.44, 0.16, 0.34), matArmorWhite, [0, -1.26, 0.48], [0.22, 0, 0]);
});

// Pelvis & waist gimbal
addInkedPart(bodyGroup, new THREE.BoxGeometry(1.16, 0.42, 0.78), matDarkSteel, [0, -0.25, 0]);
addInkedPart(bodyGroup, new THREE.BoxGeometry(0.46, 0.52, 0.84), matOrange, [0, -0.28, 0.08]);
addInkedPart(bodyGroup, new THREE.CylinderGeometry(0.36, 0.42, 0.38, 12), matSlate, [0, 0.12, 0]);

// Upper torso (pivots subtly)
const torso = new THREE.Group();
torso.position.set(0, 0.32, 0);
bodyGroup.add(torso);

addInkedPart(torso, new THREE.BoxGeometry(1.56, 1.12, 1.06), matArmorWhite, [0, 0.56, 0]);
addInkedPart(torso, new THREE.BoxGeometry(1.06, 0.76, 0.36), matOrange, [0, 0.62, 0.52], [-0.14, 0, 0]);
addInkedPart(torso, new THREE.BoxGeometry(0.62, 0.36, 0.24), matDarkSteel, [0, 0.72, 0.66]);
addInkedPart(torso, new THREE.BoxGeometry(0.42, 0.14, 0.14), matVisor, [0, 0.76, 0.76]);
// Dorsal thruster pack
addInkedPart(torso, new THREE.BoxGeometry(1.08, 0.92, 0.54), matDarkSteel, [0, 0.68, -0.74]);
[-0.3, 0.3].forEach((x) => {
  addInkedPart(torso, new THREE.CylinderGeometry(0.16, 0.24, 0.36, 10), matSlate, [x, 0.24, -0.82], [0.25, 0, 0]);
});

// Head turret
const head = new THREE.Group();
head.position.set(0, 1.24, 0.08);
torso.add(head);
addInkedPart(head, new THREE.BoxGeometry(0.66, 0.48, 0.64), matArmorWhite, [0, 0.22, 0]);
addInkedPart(head, new THREE.BoxGeometry(0.56, 0.18, 0.2), matVisor, [0, 0.24, 0.28]);
addInkedPart(head, new THREE.BoxGeometry(0.18, 0.22, 0.68), matOrange, [0, 0.48, -0.02]);
addInkedPart(head, new THREE.CylinderGeometry(0.03, 0.04, 0.62, 8), matYellow, [0.34, 0.52, -0.14], [0, 0, -0.22]);

// Shoulder-mounted rail cannon on left shoulder
const cannonPivot = new THREE.Group();
cannonPivot.position.set(-0.76, 1.24, -0.18);
torso.add(cannonPivot);
addInkedPart(cannonPivot, new THREE.BoxGeometry(0.44, 0.42, 0.98), matCobalt, [0, 0.14, 0.05]);
addInkedPart(cannonPivot, new THREE.CylinderGeometry(0.09, 0.12, 1.48, 10), matDarkSteel, [0, 0.18, 0.88], [Math.PI / 2, 0, 0]);
addInkedPart(cannonPivot, new THREE.BoxGeometry(0.24, 0.14, 0.46), matYellow, [0, 0.36, 0.55]);

// Left arm
const leftArm = new THREE.Group();
leftArm.position.set(-1.14, 0.88, 0);
torso.add(leftArm);
addInkedPart(leftArm, new THREE.BoxGeometry(0.68, 0.64, 0.84), matOrange, [-0.14, 0.12, 0], [0, 0, 0.18]);
addInkedPart(leftArm, new THREE.CylinderGeometry(0.2, 0.2, 0.62, 10), matDarkSteel, [-0.18, -0.34, 0]);
const leftForearm = new THREE.Group();
leftForearm.position.set(-0.18, -0.64, 0.06);
leftArm.add(leftForearm);
addInkedPart(leftForearm, new THREE.BoxGeometry(0.44, 0.72, 0.46), matArmorWhite, [0, -0.32, 0.14], [-0.45, 0, 0]);
addInkedPart(leftForearm, new THREE.BoxGeometry(0.32, 0.28, 0.34), matDarkSteel, [0, -0.68, 0.32]);

// Right arm with tactical shield
const rightArm = new THREE.Group();
rightArm.position.set(1.14, 0.88, 0);
torso.add(rightArm);
addInkedPart(rightArm, new THREE.BoxGeometry(0.68, 0.64, 0.84), matCobalt, [0.14, 0.12, 0], [0, 0, -0.18]);
addInkedPart(rightArm, new THREE.CylinderGeometry(0.2, 0.2, 0.62, 10), matDarkSteel, [0.18, -0.34, 0]);
const rightForearm = new THREE.Group();
rightForearm.position.set(0.18, -0.64, 0.06);
rightArm.add(rightForearm);
addInkedPart(rightForearm, new THREE.BoxGeometry(0.44, 0.72, 0.46), matArmorWhite, [0, -0.32, 0.18], [-0.62, 0, 0]);
// Hex buckler shield mounted on right forearm
addInkedPart(rightForearm, new THREE.CylinderGeometry(0.66, 0.66, 0.12, 6), matOrange, [0.34, -0.22, 0.36], [0, 0, Math.PI / 2]);
addInkedPart(rightForearm, new THREE.CylinderGeometry(0.36, 0.36, 0.16, 6), matArmorWhite, [0.37, -0.22, 0.36], [0, 0, Math.PI / 2]);

// Orbiting tactical drone bits
const drones = [];
for (let i = 0; i < 3; i++) {
  const drone = new THREE.Group();
  addInkedPart(drone, new THREE.OctahedronGeometry(0.24, 0), i === 0 ? matYellow : matCobalt);
  addInkedPart(drone, new THREE.BoxGeometry(0.54, 0.08, 0.16), matArmorWhite, [0, 0, 0]);
  mechRig.add(drone);
  drones.push(drone);
}

// Lighting for sharp stepped cel bands
scene.add(new THREE.HemisphereLight(0xfff9ee, 0x56627c, 0.68));
const keyLight = new THREE.DirectionalLight(0xfff7e8, 2.35);
keyLight.position.set(4.5, 6.5, 5.2);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x7ca7ff, 1.05);
rimLight.position.set(-5.5, 2.5, -4.5);
scene.add(rimLight);

// --- Post-processing: Sobel crease ink + shadow halftone + exact sRGB transfer ----------------
const InkCreaseShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uInkColor: { value: new THREE.Color(INK_HEX) },
    uCreaseStrength: { value: CREASE_STRENGTH },
    uHalftone: { value: HALFTONE_AMOUNT },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform vec3 uInkColor;
    uniform float uCreaseStrength;
    uniform float uHalftone;
    varying vec2 vUv;

    float lumaVal(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    vec3 linearToSRGBVec(vec3 c) {
      vec3 cl = clamp(c, 0.0, 1.0);
      return mix(12.92 * cl, 1.055 * pow(cl, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), cl));
    }

    void main() {
      vec2 texel = 1.0 / uResolution;
      vec3 cMid = texture2D(tDiffuse, vUv).rgb;

      // 3x3 color-gradient Sobel edge detection for clean mechanical seam lines
      vec3 tl = texture2D(tDiffuse, vUv + texel * vec2(-1.0,  1.0)).rgb;
      vec3 tc = texture2D(tDiffuse, vUv + texel * vec2( 0.0,  1.0)).rgb;
      vec3 tr = texture2D(tDiffuse, vUv + texel * vec2( 1.0,  1.0)).rgb;
      vec3 ml = texture2D(tDiffuse, vUv + texel * vec2(-1.0,  0.0)).rgb;
      vec3 mr = texture2D(tDiffuse, vUv + texel * vec2( 1.0,  0.0)).rgb;
      vec3 bl = texture2D(tDiffuse, vUv + texel * vec2(-1.0, -1.0)).rgb;
      vec3 bc = texture2D(tDiffuse, vUv + texel * vec2( 0.0, -1.0)).rgb;
      vec3 br = texture2D(tDiffuse, vUv + texel * vec2( 1.0, -1.0)).rgb;

      vec3 gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
      vec3 gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
      float edge = length(gx) + length(gy);
      float crease = smoothstep(0.48, 1.12, edge) * uCreaseStrength;

      // Subtle manga halftone dots only in shaded mid-dark cel bands
      float lum = lumaVal(cMid);
      vec2 rotCoord = mat2(0.707, -0.707, 0.707, 0.707) * (gl_FragCoord.xy / 5.2);
      float dotDist = length(fract(rotCoord) - 0.5);
      float shadowMask = smoothstep(0.36, 0.14, lum) * smoothstep(0.02, 0.08, lum);
      float dots = (1.0 - smoothstep(0.20, 0.28, dotDist)) * shadowMask * uHalftone;

      vec3 inkLin = uInkColor;
      vec3 col = mix(cMid, inkLin, clamp(crease + dots, 0.0, 0.92));

      gl_FragColor = vec4(linearToSRGBVec(col), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
composer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const inkPass = new ShaderPass(InkCreaseShader);
inkPass.uniforms.uResolution.value.set(
  (stage.clientWidth || window.innerWidth) * renderer.getPixelRatio(),
  (stage.clientHeight || window.innerHeight) * renderer.getPixelRatio()
);
composer.addPass(inkPass);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();

function renderAt(elapsed) {
  pointer.x += (pointer.tx - pointer.x) * 0.08;
  pointer.y += (pointer.ty - pointer.y) * 0.08;

  const yaw = WARMUP_ANGLE + elapsed * TURNTABLE_SPEED;
  mechRig.rotation.y = yaw + pointer.x * 0.35;
  mechRig.rotation.x = pointer.y * 0.12;

  // Articulated idle posture so pose visibly animates across frames
  bodyGroup.position.y = Math.sin(elapsed * 2.1) * 0.06;
  torso.rotation.y = Math.sin(elapsed * 1.15) * 0.26;
  head.rotation.y = Math.sin(elapsed * 1.5 + 0.6) * 0.32;
  cannonPivot.rotation.x = -0.18 + Math.sin(elapsed * 1.7) * 0.22;
  leftArm.rotation.x = Math.sin(elapsed * 1.6) * 0.24;
  rightArm.rotation.x = -0.22 + Math.cos(elapsed * 1.6) * 0.2;
  rightArm.rotation.z = -0.06 + Math.sin(elapsed * 1.2) * 0.1;

  for (let i = 0; i < drones.length; i++) {
    const a = elapsed * 0.95 + (i * Math.PI * 2) / drones.length;
    drones[i].position.set(Math.cos(a) * 2.45, 0.35 + Math.sin(a * 1.8 + i) * 0.65, Math.sin(a) * 1.85);
    drones[i].rotation.y = -a + Math.PI * 0.5;
    drones[i].rotation.z = Math.sin(elapsed * 2 + i) * 0.35;
  }

  const deg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
  azimuthEl.textContent = `${String(deg).padStart(3, '0')}\u00b0`;

  composer.render();
}

function resize() {
  const w = Math.max(1, stage.clientWidth || window.innerWidth);
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  const pr = Math.min(window.devicePixelRatio || 1, 1.25);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  inkPass.uniforms.uResolution.value.set(w * pr, h * pr);
}
window.addEventListener('resize', resize);

// Synchronous first frame so the gate never catches an empty canvas
renderAt(0);

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
