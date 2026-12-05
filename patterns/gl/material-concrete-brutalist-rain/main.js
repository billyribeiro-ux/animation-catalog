/**
 * Brutalist concrete in the first rain.
 *
 * The walls and terrace are shaded in world space: board marks, panel seams, form-tie
 * holes, blotchy stains and an aggregate speckle are all procedural. A wet front sweeps
 * across the site and back — behind it the concrete darkens patch by patch (the front is
 * modulated by low-frequency blotch noise), the specular tightens from dust-matte to wet
 * gloss, and the stone flecks gain contrast. Rain falls as streaked point sprites and one
 * sodium lamp keeps a warm accent in the cold blue.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RAIN_COUNT = 8000;
const RAIN_SPEED = 10.0; // metres per second of fall
const WIND = 1.7; // metres per second of sideways drift
const CYCLE = 10; // seconds for sweep out, hold, sweep back, hold
const BOARD_H = 0.55; // board-mark height on the walls
const SEAM_GAP = 3.2; // panel seam spacing
const SPECKLE = 34.0; // aggregate cells per metre
const LAMP_POS = new THREE.Vector3(-6.4, 3.4, 2.2);
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#12161a');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0.4, 2.7, 11.2);

const shared = {
  uFront: { value: -11 },
  uFlip: { value: 1 },
  uLampPos: { value: LAMP_POS },
};

const CONCRETE = `
  uniform float uFront;
  uniform float uFlip;
  uniform vec3 uLampPos;
  varying vec3 vWorld;
  varying vec3 vN;

  float fhash3(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(fhash3(i), fhash3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(fhash3(i + vec3(0.0, 1.0, 0.0)), fhash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(fhash3(i + vec3(0.0, 0.0, 1.0)), fhash3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(fhash3(i + vec3(0.0, 1.0, 1.0)), fhash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }
  float fbm2(vec3 p) {
    return 0.667 * vnoise3(p) + 0.333 * vnoise3(p * 2.13);
  }
`;

const concreteVert = `
  varying vec3 vWorld;
  varying vec3 vN;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

function concreteMaterial(ground) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uGround: { value: ground ? 1 : 0 },
      uBoardH: { value: BOARD_H },
      uSeamGap: { value: SEAM_GAP },
      uSpeckle: { value: SPECKLE },
    },
    vertexShader: concreteVert,
    fragmentShader: `
      ${CONCRETE}
      uniform float uGround;
      uniform float uBoardH;
      uniform float uSeamGap;
      uniform float uSpeckle;
      void main() {
        vec3 N = normalize(vN);
        vec3 albedo = vec3(0.45, 0.44, 0.42);

        float fd = (vWorld.x - uFront) * uFlip;
        float sweep = smoothstep(2.4, -1.4, fd);
        float patchWet = smoothstep(0.36, 0.62, fbm2(vWorld * 0.55 + 7.31));
        float wet = sweep * mix(0.3, 1.0, patchWet);

        if (uGround < 0.5) {
          float board = fract(vWorld.y / uBoardH);
          float boardLine = smoothstep(0.0, 0.05, board) * smoothstep(0.0, 0.05, 1.0 - board);
          float boardTone = (fhash3(vec3(floor(vWorld.y / uBoardH), 3.7, 1.2)) - 0.5) * 0.10;
          albedo *= 0.9 + 0.2 * boardLine + boardTone;
          float seamU = (vWorld.x * 0.92 + vWorld.z * 0.39) / uSeamGap;
          float groove = smoothstep(0.46, 0.49, abs(fract(seamU + 0.5) - 0.5));
          albedo *= 1.0 - groove * 0.4;
          vec2 holeCell = vec2(vWorld.x + vWorld.z * 0.3, vWorld.y) / 1.7;
          float hole = smoothstep(0.10, 0.05, length(fract(holeCell) - 0.5));
          albedo *= 1.0 - hole * 0.32;
        } else {
          albedo = vec3(0.37, 0.37, 0.36);
        }

        float blotch = fbm2(vWorld * vec3(0.5, 0.7, 0.5));
        float streak = vnoise3(vec3(vWorld.x * 2.6, vWorld.y * 0.35, vWorld.z * 2.6));
        albedo *= 0.8 + 0.35 * blotch;
        albedo *= 0.88 + 0.24 * streak;

        vec3 cellId = floor(vWorld * uSpeckle);
        float sp = fhash3(cellId);
        float stone = step(0.93, sp);
        vec3 stoneCol = vec3(0.30, 0.31, 0.33) * (0.7 + 0.6 * fhash3(cellId + 11.0));
        albedo = mix(albedo, stoneCol, stone * mix(0.12, 0.85, wet));
        albedo *= mix(1.0, 0.52, wet);

        vec3 hemi = mix(vec3(0.175, 0.19, 0.215), vec3(0.39, 0.435, 0.50), N.y * 0.5 + 0.5);
        vec3 L = normalize(vec3(-0.35, 0.72, 0.6));
        float ndl = max(dot(N, L), 0.0);
        vec3 col = albedo * (hemi + vec3(0.36, 0.40, 0.46) * ndl * 1.05);

        vec3 Lt = uLampPos - vWorld;
        float d2 = dot(Lt, Lt);
        vec3 Ln = Lt / sqrt(d2);
        float lampNdl = max(dot(N, Ln), 0.0);
        float lampFall = 46.0 / (14.0 + d2);
        col += albedo * vec3(1.0, 0.58, 0.22) * lampNdl * lampFall;

        vec3 V = normalize(cameraPosition - vWorld);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), mix(16.0, 110.0, wet)) * mix(0.015, 0.5, wet);
        col += vec3(0.36, 0.42, 0.50) * spec;
        vec3 Hl = normalize(Ln + V);
        col += vec3(1.0, 0.58, 0.22) * pow(max(dot(N, Hl), 0.0), mix(24.0, 150.0, wet)) * mix(0.0, 1.4, wet) * lampFall;

        if (uGround > 0.5) {
          float pud = smoothstep(0.58, 0.74, vnoise3(vec3(vWorld.x * 0.35, 1.0, vWorld.z * 0.35))) * wet;
          vec3 puddle = vec3(0.15, 0.19, 0.24) + vec3(0.34, 0.40, 0.48) * pow(max(dot(vec3(0.0, 1.0, 0.0), H), 0.0), 60.0) * 1.6;
          col = mix(col, puddle, pud * 0.75);
        }

        float dist = length(cameraPosition - vWorld);
        float fogF = smoothstep(18.0, 60.0, dist);
        col = mix(col, vec3(0.070, 0.086, 0.102), fogF);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

const wallMat = concreteMaterial(false);
const groundMat = concreteMaterial(true);

const wallA = new THREE.Mesh(new THREE.BoxGeometry(6.5, 7.2, 0.9), wallMat);
wallA.position.set(-4.2, 3.6, -3.6);
wallA.rotation.y = 0.18;
scene.add(wallA);

const wallB = new THREE.Mesh(new THREE.BoxGeometry(5.4, 4.8, 0.9), wallMat);
wallB.position.set(4.9, 2.4, -2.0);
wallB.rotation.y = -0.42;
scene.add(wallB);

const slab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 2.6), wallMat);
slab.position.set(-0.8, 5.6, 0.2);
slab.rotation.y = 0.1;
scene.add(slab);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), groundMat);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// --- Rain -------------------------------------------------------------------------------------
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 3);
const rainSeed = new Float32Array(RAIN_COUNT);
for (let i = 0; i < RAIN_COUNT; i++) {
  rainSeed[i] = (i + 0.5) / RAIN_COUNT;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rainSeed, 1));
const rainMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRainSpeed: { value: RAIN_SPEED },
    uWind: { value: WIND },
  },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    attribute float aSeed;
    uniform float uTime;
    uniform float uRainSpeed;
    uniform float uWind;
    varying float vFade;
    void main() {
      float h1 = fract(aSeed * 13.9978);
      float h2 = fract(aSeed * 71.311);
      float h3 = fract(aSeed * 37.719);
      float xm = mod((h1 - 0.5) * 32.0 + uTime * uWind, 32.0) - 16.0;
      float ym = mod((h2 - 0.5) * 15.0 + uTime * uRainSpeed * (0.7 + 0.6 * h3), 15.0);
      vec3 p = vec3(xm, ym, (h3 - 0.5) * 24.0 - 4.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (2.0 + h2 * 2.5) * (140.0 / max(1.0, -mv.z));
      vFade = smoothstep(15.0, 12.0, p.y) * smoothstep(0.0, 1.4, p.y);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vFade;
    void main() {
      vec2 q = gl_PointCoord - 0.5;
      float a = exp(-pow(q.x * 9.0, 2.0)) * smoothstep(0.5, 0.1, abs(q.y)) * 0.4 * vFade;
      if (a < 0.01) discard;
      gl_FragColor = vec4(vec3(0.62, 0.70, 0.80), a);
    }
  `,
});
scene.add(new THREE.Points(rainGeo, rainMat));

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  const tt = t % CYCLE;
  let front;
  let flip;
  if (tt < 4.2) {
    front = -11 + 22 * (tt / 4.2);
    flip = 1;
  } else if (tt < 5.6) {
    front = 11;
    flip = 1;
  } else if (tt < 9.6) {
    front = 11 - 22 * ((tt - 5.6) / 4.0);
    flip = -1;
  } else {
    front = -11;
    flip = -1;
  }
  shared.uFront.value = front;
  shared.uFlip.value = flip;
  rainMat.uniforms.uTime.value = t;
  const pct = Math.round((flip === 1 ? (front + 11) / 22 : (11 - front) / 22) * 100);
  readout.textContent = `${String(pct).padStart(3, '0')} %`;
  camera.position.z = 11.2 + Math.sin(t * 0.09) * 0.25;
  camera.lookAt(0.3, 2.5, -2);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
