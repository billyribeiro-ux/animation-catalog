/**
 * Electric Plasma Arc Sphere.
 *
 * A dark obsidian dielectric sphere wrapped in a concentric additive plasma corona.
 * Layered 3D domain-warped ridge noise isolates razor-thin cyan-violet lightning filaments
 * arcing continuously across the glossy dark surface and leaping off the silhouette.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPHERE_RADIUS = 1.92; // radius of the dark dielectric orb
const CORONA_SCALE = 1.09; // outer ionized shell radius relative to sphere
const ARC_SPEED = 1.55; // speed of domain-warped plasma advection
const ARC_SHARPNESS = 22.0; // ridge exponent controlling filament crispness
const WARP_STRENGTH = 1.45; // intensity of 3D noise domain warping
const ROTATION_SPEED = 0.34; // rotation rate of the dielectric sphere
const SPARK_COUNT = 220; // orbiting ionized spark motes around the orb
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const kvEl = document.querySelector('[data-kv]');
const hzEl = document.querySelector('[data-hz]');
const ampEl = document.querySelector('[data-amp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.08, 8.2);

const sharedUniforms = {
  uTime: { value: 0 },
  uArcSpeed: { value: ARC_SPEED },
  uSharpness: { value: ARC_SHARPNESS },
  uWarp: { value: WARP_STRENGTH },
  uPointer: { value: new THREE.Vector3(0.35, 0.2, 1.0).normalize() },
};

// Deep midnight studio backdrop with subtle radial corona glow behind the orb
const bgMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 22),
  new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * vec2(1.75, 1.0);
        float d = length(p);
        float pulse = 0.88 + 0.12 * sin(uTime * 3.6);
        vec3 col = vec3(0.012, 0.018, 0.042);
        col += vec3(0.035, 0.14, 0.34) * exp(-d * 3.8) * pulse;
        col += vec3(0.14, 0.06, 0.36) * exp(-d * 6.2) * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
bgMesh.position.z = -10;
scene.add(bgMesh);

const noiseChunk = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise3(p);
      p = p * 2.04 + vec3(3.7, -2.4, 1.9);
      a *= 0.5;
    }
    return v;
  }

  // Computes razor-sharp branching plasma filaments via sine-zero-crossings on domain-warped 3D fields.
  // Returns vec2(sharpBolt, subtleElectricHalo)
  vec2 plasmaField(vec3 dir, float t, float warpAmt, float sharp) {
    vec3 q = vec3(
      fbm3(dir * 2.2 + vec3(t * 0.48, -t * 0.36, t * 0.28)),
      fbm3(dir * 2.2 + vec3(-t * 0.34, t * 0.54, -t * 0.42) + 4.3),
      fbm3(dir * 2.2 + vec3(t * 0.38, t * 0.24, -t * 0.52) + 9.1)
    );
    vec3 w = dir * 2.4 + (q - 0.5) * warpAmt * 2.8;

    float f1 = fbm3(w + vec3(0.0, t * 0.62, 0.0)) * 2.0 - 1.0;
    float f2 = fbm3(w * 1.65 - vec3(t * 0.72, 0.0, t * 0.45) + 6.4) * 2.0 - 1.0;

    // Sharp zero-level-set filaments: narrow lightning channels carved across dark dielectric
    float dist1 = abs(sin(f1 * 5.2 + w.y * 1.35));
    float dist2 = abs(sin(f2 * 4.8 - w.x * 1.45));

    float bolt1 = pow(clamp(1.0 - dist1, 0.0, 1.0), sharp);
    float bolt2 = pow(clamp(1.0 - dist2, 0.0, 1.0), sharp * 1.15) * 0.85;

    // Modulate intensity in patches so arcs surge and fork organically instead of covering everything
    float burst1 = smoothstep(0.32, 0.72, fbm3(dir * 1.7 + vec3(t * 0.5, 1.2, -t * 0.4)));
    float burst2 = smoothstep(0.35, 0.75, fbm3(dir * 2.1 - vec3(t * 0.4, -t * 0.5, 2.8)));

    float sharpBolt = bolt1 * burst1 + bolt2 * burst2;
    float halo = pow(clamp(1.0 - dist1, 0.0, 1.0), 4.5) * burst1 * 0.45
               + pow(clamp(1.0 - dist2, 0.0, 1.0), 5.0) * burst2 * 0.35;

    return vec2(sharpBolt, halo);
  }
`;

// 1. Dark glossy dielectric orb with surface-hugging high-voltage arcs
const sphereMesh = new THREE.Mesh(
  new THREE.SphereGeometry(SPHERE_RADIUS, 96, 64),
  new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vObjDir;
      void main() {
        vObjDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uArcSpeed;
      uniform float uSharpness;
      uniform float uWarp;
      uniform vec3 uPointer;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vObjDir;

      ${noiseChunk}

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - NdotV, 3.6);

        float t = uTime * uArcSpeed;
        vec2 arc = plasmaField(vObjDir, t, uWarp, uSharpness);

        // Pointer discharge attraction
        float focus = smoothstep(0.55, 0.98, dot(N, uPointer));
        float bolt = arc.x * (1.35 + focus * 0.9);
        float glow = arc.y * (0.75 + focus * 0.55);

        // Deep obsidian dielectric glass body
        vec3 base = vec3(0.012, 0.017, 0.036);
        vec3 rimGlass = mix(vec3(0.08, 0.34, 0.85), vec3(0.45, 0.85, 1.0), fresnel) * fresnel * 0.95;

        // Crisp dark-glass studio specular highlights
        vec3 L1 = normalize(vec3(-0.62, 0.72, 0.58));
        vec3 L2 = normalize(vec3( 0.75, -0.35, 0.52));
        float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 110.0);
        float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 64.0);

        // Vivid electric indigo aura + incandescent cyan-white bolts
        vec3 auraCol = mix(vec3(0.28, 0.12, 0.88), vec3(0.10, 0.65, 1.0), clamp(glow * 1.4, 0.0, 1.0));
        vec3 boltCol = mix(vec3(0.22, 0.82, 1.0), vec3(0.95, 0.99, 1.0), clamp(bolt * 1.2, 0.0, 1.0));

        vec3 col = base + rimGlass;
        col += vec3(0.68, 0.86, 1.0) * spec1 * 0.55 + vec3(0.42, 0.35, 0.92) * spec2 * 0.25;
        col += auraCol * glow * 0.85;
        col += boltCol * bolt * 2.2;

        // Subtle inner core depth glow
        col += vec3(0.04, 0.09, 0.26) * pow(NdotV, 3.0) * (0.35 + 0.2 * sin(t * 2.2));

        // Soft filmic compression preserving deep blacks
        col = col / (col + vec3(0.95)) * 1.38;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(sphereMesh);

// 2. Elevated outer corona arcs leaping cleanly off the dielectric rim
const coronaMesh = new THREE.Mesh(
  new THREE.SphereGeometry(SPHERE_RADIUS * CORONA_SCALE, 72, 48),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uArcSpeed;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vObjDir;
      void main() {
        vObjDir = normalize(position);
        float t = uTime * uArcSpeed;
        float ripple = sin(position.x * 3.8 + t * 3.4) * cos(position.y * 3.4 - t * 2.9) * 0.075;
        vec3 displaced = position + normal * ripple;
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uArcSpeed;
      uniform float uSharpness;
      uniform float uWarp;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vObjDir;

      ${noiseChunk}

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.1);

        float t = uTime * uArcSpeed * 1.15 + 3.2;
        vec2 arc = plasmaField(vObjDir * 1.12, t, uWarp * 1.1, uSharpness * 0.95);

        // Strongly rim-weighted so center of sphere stays dark obsidian and crisp arcs leap at edges
        float energy = arc.x * (0.28 + rim * 1.85) + arc.y * rim * 0.42;
        vec3 col = mix(vec3(0.45, 0.22, 1.0), vec3(0.38, 0.92, 1.0), clamp(arc.x * 1.8, 0.0, 1.0));
        col += vec3(0.92, 0.98, 1.0) * smoothstep(0.55, 1.1, arc.x);

        gl_FragColor = vec4(col * energy * 1.25, clamp(energy, 0.0, 1.0));
      }
    `,
  })
);
scene.add(coronaMesh);

// 3. Orbiting ionized spark motes
let seed = 881;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sparkPos = new Float32Array(SPARK_COUNT * 3);
const sparkPhase = new Float32Array(SPARK_COUNT);
for (let i = 0; i < SPARK_COUNT; i++) {
  const u = rand() * 2 - 1;
  const phi = rand() * Math.PI * 2;
  const rad = SPHERE_RADIUS * (1.18 + rand() * 0.62);
  const s = Math.sqrt(Math.max(0, 1 - u * u));
  sparkPos[i * 3] = rad * s * Math.cos(phi);
  sparkPos[i * 3 + 1] = rad * u;
  sparkPos[i * 3 + 2] = rad * s * Math.sin(phi);
  sparkPhase[i] = rand() * Math.PI * 2;
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparkPhase, 1));

const sparks = new THREE.Points(
  sparkGeo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        float ang = uTime * 0.45 + aPhase;
        vec3 p = position;
        p.x = position.x * cos(uTime * 0.25) - position.z * sin(uTime * 0.25);
        p.z = position.x * sin(uTime * 0.25) + position.z * cos(uTime * 0.25);
        p += normalize(p) * sin(ang * 2.5) * 0.12;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = pow(0.5 + 0.5 * sin(uTime * 5.2 + aPhase * 4.0), 2.2);
        gl_PointSize = (18.0 / max(-mv.z, 1.0)) * (0.4 + vAlpha * 0.75);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(0.48, 0.88, 1.0), glow * vAlpha * 0.85);
      }
    `,
  })
);
scene.add(sparks);

const targetDir = new THREE.Vector3(0.35, 0.25, 0.9).normalize();
window.addEventListener('pointermove', (event) => {
  const nx = (event.clientX / window.innerWidth) * 2 - 1;
  const ny = -((event.clientY / window.innerHeight) * 2 - 1);
  targetDir.set(nx * 0.9, ny * 0.9, 0.85).normalize();
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 + 1.8;
  sharedUniforms.uTime.value = t;
  sharedUniforms.uPointer.value.lerp(targetDir, 0.08).normalize();

  sphereMesh.rotation.y = t * ROTATION_SPEED;
  sphereMesh.rotation.x = Math.sin(t * 0.35) * 0.18;
  coronaMesh.rotation.y = -t * ROTATION_SPEED * 0.65;
  coronaMesh.rotation.z = Math.cos(t * 0.28) * 0.14;

  kvEl.textContent = `${(141.5 + Math.sin(t * 3.1) * 4.8).toFixed(1)} kV`;
  hzEl.textContent = `${(60.0 + Math.cos(t * 1.9) * 3.4).toFixed(1)} Hz`;
  ampEl.textContent = `${(17.8 + Math.sin(t * 4.2 + 1.1) * 2.6).toFixed(1)} mA`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
