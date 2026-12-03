/**
 * Triplanar procedural planet.
 *
 * The planet is a sphere whose fragment shader blends three fbm noise samples taken in object
 * space along the x, y and z axes, weighted by the normal (the triplanar blend). From that
 * elevation field it derives oceans, coastlines, polar caps and a drifting cloud layer; a
 * Fresnel rim in the planet shader plus an additive back-side atmosphere shell give the blue
 * halo. The mesh rotates while the sun direction stays fixed in world space.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PLANET_RADIUS = 1.7;
const ROTATION_SPEED = 0.14; // radians per second
const NOISE_SCALE = 2.0; // continent frequency on the unit sphere
const COAST_LEVEL = 0.1; // elevation above which land appears
const CAP_LATITUDE = 0.76; // |y| above which ice forms (modulated by noise)
const CLOUD_AMOUNT = 0.4; // 0..1, how much of the planet is overcast
const SUN_DIR = new THREE.Vector3(-0.55, 0.35, 0.75).normalize();
const STAR_COUNT = 1400;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rotOut = document.querySelector('[data-rot]');
const dayOut = document.querySelector('[data-day]');
const cloudOut = document.querySelector('[data-cloud]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040910');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0.2, 0.35, 5.6);

// Ashima 3D simplex noise, shared by the surface and cloud shaders.
const NOISE_GLSL = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p, int octaves) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 6; i++) {
      if (i >= octaves) break;
      sum += amp * snoise(p);
      p = p * 2.03 + vec3(19.1, 7.7, 3.3);
      amp *= 0.5;
    }
    return sum;
  }
`;

const planetMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uCloudAmount: { value: CLOUD_AMOUNT },
  },
  vertexShader: /* glsl */ `
    varying vec3 vObjPos;
    varying vec3 vObjNormal;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      vObjPos = position;
      vObjNormal = normal;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform vec3 uSunDir;
    uniform float uCloudAmount;

    varying vec3 vObjPos;
    varying vec3 vObjNormal;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    ${NOISE_GLSL}

    void main() {
      vec3 sp = normalize(vObjPos);
      vec3 sn = normalize(vObjNormal);

      // Triplanar elevation: three object-space noise samples blended by the normal.
      vec3 w = pow(abs(sn), vec3(3.0));
      w /= (w.x + w.y + w.z);
      float ex = fbm(vec3(sp.y, sp.z, 4.2) * ${NOISE_SCALE.toFixed(1)}, 4);
      float ey = fbm(vec3(sp.x, sp.z, 9.7) * ${NOISE_SCALE.toFixed(1)}, 4);
      float ez = fbm(vec3(sp.x, sp.y, 1.3) * ${NOISE_SCALE.toFixed(1)}, 4);
      float elev = ex * w.x + ey * w.y + ez * w.z;
      elev += 0.06 * snoise(sp * 9.0); // fine coastline texture

      float land = smoothstep(${(COAST_LEVEL - 0.03).toFixed(2)}, ${(COAST_LEVEL + 0.03).toFixed(2)}, elev);
      float depth = smoothstep(${COAST_LEVEL.toFixed(2)}, -0.45, elev);
      float height = smoothstep(${COAST_LEVEL.toFixed(2)}, 0.55, elev);

      vec3 ocean = mix(vec3(0.13, 0.4, 0.44), vec3(0.02, 0.1, 0.2), depth);
      vec3 shore = vec3(0.72, 0.62, 0.42);
      vec3 green = vec3(0.3, 0.4, 0.24);
      vec3 rock = vec3(0.42, 0.4, 0.36);
      vec3 terra = mix(shore, green, smoothstep(0.0, 0.3, height));
      terra = mix(terra, rock, smoothstep(0.3, 0.6, height));
      vec3 surf = mix(ocean, terra, land);

      // Polar caps with a noisy edge.
      float capEdge = ${(CAP_LATITUDE).toFixed(2)} + 0.06 * snoise(sp * 5.0 + 11.3);
      float cap = smoothstep(capEdge, capEdge + 0.09, abs(sp.y));
      surf = mix(surf, vec3(0.88, 0.93, 0.96), cap);

      // Cloud layer drifts independently of the surface.
      float cl = fbm(sp * 3.1 + vec3(uTime * 0.016, 0.0, 0.0), 3);
      float cloud = smoothstep(0.3 - uCloudAmount * 0.22, 0.62 - uCloudAmount * 0.2, cl) * 0.9;

      // Lighting: fixed world-space sun, so the terminator stays put while the planet turns.
      vec3 wn = normalize(vWorldNormal);
      float ndl = dot(wn, uSunDir);
      float day = smoothstep(-0.12, 0.28, ndl);
      vec3 lit = surf * (0.045 + 1.15 * max(ndl, 0.0));
      lit = mix(lit, vec3(0.92, 0.95, 0.98) * (0.05 + 1.05 * max(ndl, 0.0)), cloud);

      // Sun glint on open water.
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      vec3 refl = reflect(-uSunDir, wn);
      float glint = pow(max(dot(refl, viewDir), 0.0), 42.0) * (1.0 - land) * (1.0 - cloud) * day;
      lit += vec3(0.9, 0.85, 0.7) * glint * 0.7;

      // Fresnel rim toward the atmosphere.
      float fres = pow(1.0 - max(dot(viewDir, wn), 0.0), 3.0);
      lit += vec3(0.3, 0.58, 0.95) * fres * (0.3 + 0.7 * day) * 0.8;

      gl_FragColor = vec4(lit, 1.0);
    }
  `,
});

const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS, 96, 64), planetMaterial);
scene.add(planet);

// Atmosphere shell: additive glow on a slightly larger back-side sphere.
const atmosphereMaterial = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color('#3f8fdc') } },
  vertexShader: /* glsl */ `
    varying vec3 vNormalV;
    void main() {
      vNormalV = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform vec3 uColor;
    varying vec3 vNormalV;
    void main() {
      float glow = pow(max(0.0, 0.68 - dot(vNormalV, vec3(0.0, 0.0, 1.0))), 2.6);
      gl_FragColor = vec4(uColor * glow * 1.5, 1.0);
    }
  `,
  side: THREE.BackSide,
  blending: THREE.AdditiveBlending,
  transparent: true,
  depthWrite: false,
});
const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.18, 64, 48), atmosphereMaterial);
atmosphere.renderOrder = 2;
scene.add(atmosphere);

// Starfield on a distant shell.
{
  const positions = new Float32Array(STAR_COUNT * 3);
  let seed = 42;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < STAR_COUNT; i++) {
    const u = rnd() * 2 - 1;
    const phi = rnd() * Math.PI * 2;
    const r = 34 + rnd() * 14;
    const s = Math.sqrt(1 - u * u);
    positions[i * 3] = Math.cos(phi) * s * r;
    positions[i * 3 + 1] = u * r;
    positions[i * 3 + 2] = Math.sin(phi) * s * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xbcd2e8, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.85 })
  );
  scene.add(stars);
}

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  planet.rotation.y = t * ROTATION_SPEED;
  planetMaterial.uniforms.uTime.value = t;

  rotOut.textContent = `${(((t * ROTATION_SPEED * 180) / Math.PI) % 360).toFixed(1).padStart(5, '0')}°`;
  const lit = (0.5 + 0.5 * SUN_DIR.dot(new THREE.Vector3(Math.cos(t * 0.05), 0, Math.sin(t * 0.05)))) * 100;
  dayOut.textContent = `${Math.round(lit)}%`;
  cloudOut.textContent = `${Math.round(CLOUD_AMOUNT * 100 + Math.sin(t * 0.24) * 6)}%`;

  camera.position.x = 0.2 + Math.sin(t * 0.045) * 0.35;
  camera.position.y = 0.35 + Math.sin(t * 0.06) * 0.16;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
