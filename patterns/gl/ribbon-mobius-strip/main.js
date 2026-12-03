/**
 * Metallic Mobius strip with animated directional stripe bands flowing continuously across
 * its non-orientable surface.
 *
 * A stadium-shaped cross-section is swept along a circular spine with a half-twist (pi over
 * 2*pi). Because the cross-section returns inverted by 180 degrees, any stripe pattern
 * symmetric under a half-period shift in the profile angle wraps seamlessly with zero seam.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAJOR_RADIUS = 2.15; // radius of the strip center loop
const RIBBON_WIDTH = 0.78; // half-width of the metallic band
const RIBBON_THICKNESS = 0.075; // half-thickness of the bevelled profile
const SEGMENTS_U = 180; // divisions along the loop
const SEGMENTS_V = 28; // divisions around the cross-section profile
const ROTATION_SPEED = 0.52; // radians per second around the primary axis
const FLOW_SPEED = 1.45; // directional stripe travel speed along the loop
const STRIPE_COUNT = 10.0; // repeating directional bands around one loop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleOut = document.querySelector('[data-angle]');
const phaseOut = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae7e0');

const camera = new THREE.PerspectiveCamera(
  36,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  60
);
camera.position.set(0.45, 1.55, 8.6);
camera.lookAt(-0.45, -0.15, 0);

// Build a watertight thick Mobius strip by sweeping a rounded stadium profile with half-twist.
function createMobiusGeometry() {
  const cols = SEGMENTS_U + 1;
  const rows = SEGMENTS_V + 1;
  const positions = new Float32Array(cols * rows * 3);
  const normals = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  const profilePoint = (s) => {
    const c = Math.cos(s);
    const sn = Math.sin(s);
    // Superellipse exponent flattens the faces and rounds the metallic rim.
    const w = Math.sign(c) * Math.pow(Math.abs(c), 0.55) * RIBBON_WIDTH;
    const t = Math.sign(sn) * Math.pow(Math.abs(sn), 0.72) * RIBBON_THICKNESS;
    return [w, t];
  };

  const evaluate = (u, s, target) => {
    const half = u * 0.5;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const ch = Math.cos(half);
    const sh = Math.sin(half);
    const [w, t] = profilePoint(s);
    const radial = MAJOR_RADIUS + w * ch - t * sh;
    const y = w * sh + t * ch;
    target.set(radial * cu, y, radial * su);
  };

  const p0 = new THREE.Vector3();
  const pu = new THREE.Vector3();
  const ps = new THREE.Vector3();
  const du = new THREE.Vector3();
  const ds = new THREE.Vector3();
  const n = new THREE.Vector3();
  const eps = 0.001;

  for (let i = 0; i <= SEGMENTS_U; i++) {
    const uFrac = i / SEGMENTS_U;
    const u = uFrac * Math.PI * 2;
    for (let j = 0; j <= SEGMENTS_V; j++) {
      const vFrac = j / SEGMENTS_V;
      const s = vFrac * Math.PI * 2;
      evaluate(u, s, p0);
      evaluate(u + eps, s, pu);
      evaluate(u, s + eps, ps);
      du.subVectors(pu, p0);
      ds.subVectors(ps, p0);
      n.crossVectors(ds, du).normalize();

      const idx = i * rows + j;
      positions[idx * 3] = p0.x;
      positions[idx * 3 + 1] = p0.y;
      positions[idx * 3 + 2] = p0.z;
      normals[idx * 3] = n.x;
      normals[idx * 3 + 1] = n.y;
      normals[idx * 3 + 2] = n.z;
      uvs[idx * 2] = uFrac;
      uvs[idx * 2 + 1] = vFrac;
    }
  }

  for (let i = 0; i < SEGMENTS_U; i++) {
    for (let j = 0; j < SEGMENTS_V; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = (i + 1) * rows + (j + 1);
      const d = i * rows + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

const stripUniforms = {
  uTime: { value: 0 },
  uFlowSpeed: { value: FLOW_SPEED },
  uStripeCount: { value: STRIPE_COUNT },
};

const stripMaterial = new THREE.ShaderMaterial({
  uniforms: stripUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uFlowSpeed;
    uniform float uStripeCount;

    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec2 vUv;

    const float TWO_PI = 6.28318530718;

    float studioEnv(vec3 r) {
      float horizon = smoothstep(-0.22, 0.28, r.y);
      float darkBand = 1.0 - smoothstep(0.0, 0.24, abs(r.y + 0.08));
      float softboxA = pow(max(dot(r, normalize(vec3(0.52, 0.76, 0.40))), 0.0), 32.0);
      float softboxB = pow(max(dot(r, normalize(vec3(-0.78, 0.42, 0.46))), 0.0), 18.0);
      float rimStrip = smoothstep(0.58, 0.86, abs(r.x)) * smoothstep(-0.15, 0.55, r.y);
      return 0.08 + 0.36 * horizon - 0.14 * darkBand + 2.4 * softboxA + 0.95 * softboxB + 0.38 * rimStrip;
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 R = reflect(-V, N);

      float sAngle = vUv.y * TWO_PI;
      // Symmetric across s -> s + PI so directional chevrons meet seamlessly at the Mobius twist.
      float across = abs(cos(sAngle));
      float edgeMask = smoothstep(0.76, 0.97, across);
      float chevron = (1.0 - across) * 0.42;

      float flowCoord = vUv.x * uStripeCount - uTime * uFlowSpeed + chevron;
      float band = fract(flowCoord);

      // Primary bold directional arrow band + crisp secondary copper tracer.
      float cobaltBand = smoothstep(0.08, 0.11, band) * (1.0 - smoothstep(0.42, 0.45, band));
      float copperLine = smoothstep(0.54, 0.565, band) * (1.0 - smoothstep(0.64, 0.665, band));
      float silverPin = smoothstep(0.76, 0.78, band) * (1.0 - smoothstep(0.82, 0.84, band));

      // Fine brushed longitudinal streaks.
      float grain = sin(across * 120.0 + sin(vUv.x * TWO_PI * 18.0) * 1.4) * 0.5 + 0.5;
      float microBrush = mix(0.86, 1.14, grain);

      vec3 steelBase = vec3(0.085, 0.095, 0.118);
      vec3 chromeHi = vec3(0.78, 0.80, 0.84);
      vec3 cobaltCol = vec3(0.06, 0.22, 0.92);
      vec3 copperCol = vec3(0.84, 0.28, 0.08);

      vec3 albedo = mix(steelBase, cobaltCol, cobaltBand * (1.0 - edgeMask * 0.85));
      albedo = mix(albedo, copperCol, copperLine * (1.0 - edgeMask * 0.7));
      albedo = mix(albedo, chromeHi, silverPin * 0.78 + edgeMask * 0.72);

      float env = max(0.04, studioEnv(R) * microBrush);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

      vec3 keyDir = normalize(vec3(0.5, 0.85, 0.6));
      vec3 fillDir = normalize(vec3(-0.7, 0.3, 0.5));
      float diffKey = max(dot(N, keyDir), 0.0);
      float diffFill = max(dot(N, fillDir), 0.0);
      vec3 H = normalize(keyDir + V);
      float spec = pow(max(dot(N, H), 0.0), 72.0);
      vec3 H2 = normalize(fillDir + V);
      float spec2 = pow(max(dot(N, H2), 0.0), 28.0);

      vec3 studioTint = mix(vec3(0.76, 0.78, 0.82), vec3(1.0, 0.99, 0.96), smoothstep(-0.2, 0.5, R.y));
      vec3 metallic = albedo * (0.14 + 1.05 * env) + studioTint * (spec * 1.45 + spec2 * 0.42);
      metallic += albedo * (diffKey * 0.35 + diffFill * 0.14);
      metallic += mix(vec3(0.92, 0.94, 0.98), cobaltCol * 1.25, cobaltBand) * fresnel * 0.58;

      // Crisp directional energy glint riding the leading edge of each cobalt stripe.
      float leadingGlint = smoothstep(0.37, 0.42, band) * (1.0 - smoothstep(0.42, 0.46, band));
      metallic += vec3(0.52, 0.76, 1.0) * leadingGlint * (1.0 - edgeMask) * 0.46;

      // ACES-like filmic curve preserving deep metallic blacks and crisp specular glints.
      metallic = (metallic * (2.51 * metallic + 0.03)) / (metallic * (2.43 * metallic + 0.59) + 0.14);
      gl_FragColor = vec4(pow(clamp(metallic, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }
  `,
});

const stripGroup = new THREE.Group();
stripGroup.position.set(0.82, 0.05, 0);
const stripMesh = new THREE.Mesh(createMobiusGeometry(), stripMaterial);
stripGroup.add(stripMesh);
scene.add(stripGroup);

// Soft studio contact shadow underneath the sculpture (shader alpha fades cleanly into backdrop).
const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(7.2, 7.2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uPulse: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        p.x *= 0.88 + 0.08 * uPulse;
        float d = length(p);
        float a = exp(-d * d * 4.4) * 0.16;
        gl_FragColor = vec4(0.08, 0.09, 0.12, a);
      }
    `,
  })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.set(0.65, -2.25, 0);
scene.add(shadowMesh);

let pointerX = 0;
let pointerY = 0;
window.addEventListener('pointermove', (e) => {
  pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
  pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smoothX = 0;
let smoothY = 0;

function renderAt(elapsed) {
  smoothX += (pointerX - smoothX) * 0.06;
  smoothY += (pointerY - smoothY) * 0.06;

  const baseAngle = 0.55 + elapsed * ROTATION_SPEED;
  stripMesh.rotation.y = baseAngle + smoothX * 0.35;
  stripMesh.rotation.x = 0.46 + Math.sin(elapsed * 0.42 + 0.4) * 0.28 + smoothY * 0.25;
  stripMesh.rotation.z = Math.cos(elapsed * 0.35) * 0.18;

  stripUniforms.uTime.value = elapsed;
  shadowMesh.material.uniforms.uPulse.value = Math.sin(baseAngle * 2.0);

  const deg = (((baseAngle * 180) / Math.PI) % 360 + 360) % 360;
  angleOut.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
  phaseOut.textContent = ((elapsed * FLOW_SPEED) % 1).toFixed(2);

  renderer.render(scene, camera);
}

// Render first frame synchronously so software WebGL never captures an empty canvas.
renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
