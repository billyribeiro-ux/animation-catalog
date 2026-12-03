/**
 * Sweeping volumetric laser sheet scanning across a 3D wireframe architectural assembly,
 * lighting up exact 3D intersection contours and revealing solid shaded faces behind the beam.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SCAN_SPAN = 11.4; // horizontal sweep span across the scene (-5.7 to +5.7)
const SCAN_SPEED = 0.27; // full sweep cycles per second
const BEAM_WIDTH = 0.26; // thickness of the blazing laser intersection contour
const LASER_HEX = '#22ffb4'; // primary emerald-cyan laser beam color
const WIRE_HEX = '#35749e'; // unscanned blueprint wireframe color
const SOLID_HEX = '#aebfd4'; // revealed architectural metal-slate surface color
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const coordEl = document.querySelector('[data-coord]');
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070a10');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0.6, 5.4, 13.8);
camera.lookAt(0, 1.45, 0);

const shared = {
  uScanX: { value: -2.0 },
  uBeamWidth: { value: BEAM_WIDTH },
  uTime: { value: 0 },
  uLaserColor: { value: new THREE.Color(LASER_HEX) },
  uWireColor: { value: new THREE.Color(WIRE_HEX) },
  uSolidColor: { value: new THREE.Color(SOLID_HEX) },
};

// 1. Technical metrology floor grid illuminated cleanly as the laser sheet crosses it.
const floorGeo = new THREE.PlaneGeometry(54, 54);
floorGeo.rotateX(-Math.PI / 2);
const floorMat = new THREE.ShaderMaterial({
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uScanX;
    uniform float uBeamWidth;
    uniform vec3 uLaserColor;
    uniform vec3 uWireColor;
    varying vec3 vWorldPos;

    float gridMask(vec2 coord, float width) {
      vec2 g = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
      return 1.0 - min(min(g.x, g.y) / width, 1.0);
    }

    void main() {
      vec2 p = vWorldPos.xz;
      float dist = length(p);
      float fade = exp(-dist * 0.082);

      float minor = gridMask(p * 1.25, 1.05);
      float major = gridMask(p * 0.3125, 1.55);

      float dx = vWorldPos.x - uScanX;
      float scanned = smoothstep(0.08, -0.18, dx);
      float beamLine = exp(-pow(dx / (uBeamWidth * 0.9), 2.0));
      float wakeGlow = exp(-max(0.0, -dx) * 0.9) * step(dx, 0.0);

      vec3 bg = vec3(0.027, 0.039, 0.063);
      vec3 gridCol = mix(uWireColor * 0.42, vec3(0.38, 0.65, 0.88) * 0.65, scanned);
      vec3 col = bg + gridCol * (minor * 0.45 + major * 0.85) * fade;
      col += uLaserColor * (beamLine * 1.05 + wakeGlow * 0.22 * (0.4 + 0.6 * minor)) * fade;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(floorGeo, floorMat));

// 2. Shared shaders for every 3D sculpture piece:
//    (a) Solid face shader that discards unscanned faces ahead of uScanX and blazes along the cut.
const solidMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uScanX;
    uniform float uBeamWidth;
    uniform vec3 uLaserColor;
    uniform vec3 uSolidColor;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    void main() {
      float dx = vWorldPos.x - uScanX;
      // Ahead of the laser sheet: discard solid face so only the wireframe stands there.
      if (dx > 0.04) discard;

      vec3 N = normalize(vWorldNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Architectural studio key + cool fill + rim lighting on revealed solid surfaces.
      vec3 keyDir = normalize(vec3(-0.55, 0.82, 0.62));
      vec3 fillDir = normalize(vec3(0.75, 0.35, 0.45));
      float diffKey = max(dot(N, keyDir), 0.0);
      float diffFill = max(dot(N, fillDir), 0.0);
      vec3 H = normalize(keyDir + V);
      float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.48;
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

      vec3 baseLit = uSolidColor * (0.20 + diffKey * 0.72 + diffFill * 0.24) + vec3(0.86, 0.94, 1.0) * spec;
      baseLit += vec3(0.22, 0.56, 0.78) * fresnel * 0.38;

      // Blazing laser intersection contour right where the sheet slices the geometry!
      float edgeHit = exp(-pow(dx / (uBeamWidth * 0.48), 2.0));
      float hotWake = exp(-max(0.0, -dx) * 1.45) * 0.42;

      vec3 col = baseLit + uLaserColor * (edgeHit * 1.85 + hotWake) + vec3(0.9, 1.0, 0.98) * pow(edgeHit, 3.0) * 0.95;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

//    (b) Wireframe edge shader visible everywhere, flaring bright emerald right at the laser sheet.
const wireMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uScanX;
    uniform float uBeamWidth;
    uniform vec3 uLaserColor;
    uniform vec3 uWireColor;
    varying vec3 vWorldPos;

    void main() {
      float dx = vWorldPos.x - uScanX;
      float atLaser = exp(-pow(dx / (uBeamWidth * 0.85), 2.0));
      float unscanned = smoothstep(-0.1, 0.25, dx);

      // Ahead of beam: crisp blueprint wireframe; behind beam: subtle CAD edge trace
      vec3 col = mix(uWireColor * 0.42, uWireColor * 1.35, unscanned);
      col += uLaserColor * atLaser * 1.6;
      float alpha = mix(0.28, 0.88, unscanned) + atLaser * 0.65;
      gl_FragColor = vec4(col * alpha, 1.0);
    }
  `,
});

// Helper to add a sculptural form with both solid-reveal mesh and blueprint edge wireframe.
const assembly = new THREE.Group();
scene.add(assembly);

const addScannable = (geometry, pos, rot = [0, 0, 0], edgeThreshold = 1) => {
  const solid = new THREE.Mesh(geometry, solidMat);
  solid.position.set(...pos);
  solid.rotation.set(...rot);
  assembly.add(solid);

  const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, edgeThreshold), wireMat);
  wire.position.set(...pos);
  wire.rotation.set(...rot);
  wire.scale.setScalar(1.003);
  assembly.add(wire);
  return { solid, wire };
};

// Build a sculptural architectural CAD specimen spanning X = -4.6 to +4.6 so the scan reads vividly.
// Stepped datum plinth
addScannable(new THREE.CylinderGeometry(4.3, 4.6, 0.36, 32), [0, 0.18, 0], [0, 0, 0], 12);
addScannable(new THREE.CylinderGeometry(2.8, 3.05, 0.32, 24), [0, 0.52, 0], [0, 0, 0], 12);

// Central faceted geodesic core + surrounding tilted orbital ring
const corePair = addScannable(new THREE.IcosahedronGeometry(1.48, 1), [0, 2.55, 0], [0.2, 0.4, 0.1], 1);
const ringPair = addScannable(new THREE.TorusGeometry(2.55, 0.21, 14, 48), [0, 2.55, 0], [Math.PI * 0.36, 0.25, 0.18], 16);

// Flanking stepped architectural monoliths, portal arch, and cantilevered blocks
addScannable(new THREE.BoxGeometry(1.05, 3.2, 1.05), [-3.35, 1.78, -0.55], [0, 0.24, 0], 1);
addScannable(new THREE.BoxGeometry(0.76, 1.95, 1.3), [-2.15, 1.15, 1.55], [0, -0.32, 0], 1);
addScannable(new THREE.OctahedronGeometry(0.78, 0), [-3.35, 4.15, -0.55], [0.3, 0.5, 0], 1);

addScannable(new THREE.BoxGeometry(1.12, 3.65, 1.08), [3.4, 2.0, -0.4], [0, -0.22, 0], 1);
addScannable(new THREE.BoxGeometry(0.84, 2.25, 1.25), [2.25, 1.3, 1.55], [0, 0.38, 0], 1);
addScannable(new THREE.ConeGeometry(0.72, 1.55, 6), [3.4, 4.65, -0.4], [0, 0.4, 0], 1);

// Rear structural bridge beam spanning the full width
addScannable(new THREE.BoxGeometry(7.6, 0.42, 0.62), [0, 3.7, -2.15], [0, 0, 0], 1);
addScannable(new THREE.BoxGeometry(0.55, 3.6, 0.55), [-3.5, 1.85, -2.15], [0, 0, 0], 1);
addScannable(new THREE.BoxGeometry(0.55, 3.6, 0.55), [3.5, 1.85, -2.15], [0, 0, 0], 1);

// 3. Visible translucent volumetric laser sheet slicing vertically across the 3D scene.
const sheetGeo = new THREE.PlaneGeometry(11.5, 7.2);
sheetGeo.rotateY(Math.PI / 2);
const sheetMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uLaserColor;
    varying vec2 vUv;

    void main() {
      // Soft outer frame fade + fine vertical laser emitter rays from overhead gantry
      float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
      float edgeY = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
      float rays = 0.65 + 0.35 * sin(vUv.x * 54.0 + uTime * 3.0) * sin(vUv.x * 23.0 - uTime * 2.1);
      float scanLine = 0.82 + 0.18 * sin(vUv.y * 80.0 - uTime * 12.0);

      // Bright emitter bar along the top edge and floor contact line along the bottom
      float topBar = exp(-pow((1.0 - vUv.y) / 0.035, 2.0)) * 0.9;
      float botBar = exp(-pow(vUv.y / 0.03, 2.0)) * 1.1;

      float energy = (edgeX * edgeY * rays * scanLine * 0.24) + (topBar + botBar) * edgeX * 0.7;
      gl_FragColor = vec4(uLaserColor * energy, 1.0);
    }
  `,
});
const laserSheet = new THREE.Mesh(sheetGeo, sheetMat);
laserSheet.position.set(0, 3.6, 0);
scene.add(laserSheet);

const updateScene = (sec) => {
  shared.uTime.value = sec;

  // Linear repeating sweep from left to right starting already partially into the sculpture
  const frac = (0.26 + sec * SCAN_SPEED) % 1.0;
  const scanX = (frac - 0.5) * SCAN_SPAN;
  shared.uScanX.value = scanX;
  laserSheet.position.x = scanX;

  // Slowly spin the central core and ring so the sliced cross-section stays alive
  corePair.solid.rotation.y = sec * 0.42;
  corePair.wire.rotation.y = sec * 0.42;
  ringPair.solid.rotation.z = 0.18 + sec * 0.28;
  ringPair.wire.rotation.z = 0.18 + sec * 0.28;

  // Subtle camera breath
  camera.position.x = 0.7 + Math.sin(sec * 0.35) * 1.15;
  camera.position.y = 5.2 + Math.cos(sec * 0.28) * 0.28;
  camera.lookAt(0.15, 1.75, 0);

  const sign = scanX >= 0 ? '+' : '';
  coordEl.textContent = `${sign}${scanX.toFixed(2)} m`;
  pctEl.textContent = `${Math.round(frac * 100)}%`;
  barEl.style.transform = `scaleX(${frac.toFixed(3)})`;

  renderer.render(scene, camera);
};

updateScene(0);
renderer.setAnimationLoop((time) => {
  updateScene(time * 0.001);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
