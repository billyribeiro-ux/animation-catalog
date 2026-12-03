/**
 * Rotating sphere of procedural 3D marble with domain-warped turbulent slate and gold veins,
 * micro-fissure normal perturbation, and a polished gallery skylight specular highlight.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPHERE_RADIUS = 2.25; // radius of the marble specimen
const ROTATION_SPEED = 0.72; // radians per second around the vertical axis
const VEIN_SCALE = 1.65; // spatial frequency of the primary mineral bands
const TURBULENCE = 3.4; // domain-warp distortion intensity
const GOLD_VEIN_STRENGTH = 0.85; // prominence of warm ochre/gold secondary fissures
const CLEARCOAT_GLOSS = 128.0; // specular sharpness of the polished stone surface
const BASE_COLOR = '#f4f0e8'; // warm Calacatta ivory stone base
const VEIN_COLOR = '#353840'; // deep charcoal-slate primary veins
const GOLD_COLOR = '#b9823c'; // warm mineral ochre fissures
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7de');

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.35, 9.4);

const uTime = { value: 0 };

// Procedural 3D solid-volume marble shader evaluated in object space so zero UV seam exists.
const marbleGeo = new THREE.SphereGeometry(SPHERE_RADIUS, 96, 64);
const marbleMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime,
    uVeinScale: { value: VEIN_SCALE },
    uTurbulence: { value: TURBULENCE },
    uGoldStrength: { value: GOLD_VEIN_STRENGTH },
    uGloss: { value: CLEARCOAT_GLOSS },
    uBaseColor: { value: new THREE.Color(BASE_COLOR) },
    uVeinColor: { value: new THREE.Color(VEIN_COLOR) },
    uGoldColor: { value: new THREE.Color(GOLD_COLOR) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vObjPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vAxisX;
    varying vec3 vAxisY;
    varying vec3 vAxisZ;

    void main() {
      vObjPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      mat3 mRot = mat3(modelMatrix);
      vAxisX = mRot[0];
      vAxisY = mRot[1];
      vAxisZ = mRot[2];
      vWorldNormal = normalize(mRot * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uVeinScale;
    uniform float uTurbulence;
    uniform float uGoldStrength;
    uniform float uGloss;
    uniform vec3 uBaseColor;
    uniform vec3 uVeinColor;
    uniform vec3 uGoldColor;

    varying vec3 vObjPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vAxisX;
    varying vec3 vAxisY;
    varying vec3 vAxisZ;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float vnoise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      vec3 u = f * f * (3.0 - 2.0 * f);

      float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
      float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

      float nx00 = mix(n000, n100, u.x);
      float nx10 = mix(n010, n110, u.x);
      float nx01 = mix(n001, n101, u.x);
      float nx11 = mix(n011, n111, u.x);

      return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
    }

    float fbm3(vec3 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 5; i++) {
        sum += amp * vnoise3(p);
        p = p * 2.04 + vec3(17.1, 31.7, 11.3);
        amp *= 0.5;
      }
      return sum;
    }

    // Returns vec3(primaryVein, goldFissure, cloudWash)
    vec3 evalMarble(vec3 p) {
      vec3 q = p * uVeinScale;
      float w1 = fbm3(q + vec3(0.0, 1.3, 2.7));
      float w2 = fbm3(q * 1.45 + vec3(w1 * 2.1, -w1 * 1.6, w1 * 1.2));

      // Sweeping diagonal turbulence strata
      float diag = q.x * 1.35 + q.y * 0.85 - q.z * 0.65;
      float ridgeA = abs(sin(diag * 2.2 + w2 * uTurbulence * 2.2));
      float primaryVein = pow(1.0 - ridgeA, 5.2);
      float broadBleed = pow(1.0 - ridgeA, 1.8) * 0.42;

      // Secondary sharp crystalline gold/ochre seam
      float diagB = -q.x * 0.9 + q.y * 1.4 + q.z * 1.1;
      float ridgeB = abs(sin(diagB * 2.8 + (w1 * 1.5 + w2 * 1.8) * uTurbulence));
      float goldFissure = pow(1.0 - ridgeB, 11.0);

      float cloudWash = smoothstep(0.28, 0.78, w1) * 0.65 + broadBleed;
      return vec3(clamp(primaryVein, 0.0, 1.0), clamp(goldFissure, 0.0, 1.0), clamp(cloudWash, 0.0, 1.0));
    }

    void main() {
      vec3 p = vObjPos * 0.58;
      vec3 m = evalMarble(p);

      // Finite-difference micro-bump along veins so specular highlight catches mineral fissures
      float eps = 0.014;
      float h0 = m.x * 0.6 + m.y * 0.4;
      float hx = evalMarble(p + vec3(eps, 0.0, 0.0)).x * 0.6;
      float hy = evalMarble(p + vec3(0.0, eps, 0.0)).x * 0.6;
      float hz = evalMarble(p + vec3(0.0, 0.0, eps)).x * 0.6;
      vec3 objBump = vec3(h0 - hx, h0 - hy, h0 - hz) * 2.4;
      vec3 worldBump = vAxisX * objBump.x + vAxisY * objBump.y + vAxisZ * objBump.z;

      vec3 N = normalize(vWorldNormal + worldBump * 0.16);
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Build layered Calacatta marble albedo
      vec3 warmCloud = mix(uBaseColor, vec3(0.84, 0.80, 0.74), m.z * 0.65);
      vec3 col = mix(warmCloud, uVeinColor, smoothstep(0.18, 0.88, m.x) * 0.88);
      col = mix(col, uGoldColor, smoothstep(0.22, 0.85, m.y) * uGoldStrength);

      // Studio gallery lighting: crisp overhead key, cool north fill, warm floor bounce
      vec3 keyDir = normalize(vec3(0.55, 0.78, 0.65));
      vec3 fillDir = normalize(vec3(-0.8, 0.35, 0.42));
      vec3 rimDir = normalize(vec3(-0.35, 0.6, -0.82));

      float diffKey = max(dot(N, keyDir), 0.0);
      float diffFill = max(dot(N, fillDir), 0.0);
      float hemi = N.y * 0.5 + 0.5;

      // Subtle warm calcite translucency wrapping around the shadow terminator
      float sss = pow(clamp(1.0 - abs(dot(N, keyDir)), 0.0, 1.0), 2.5) * 0.12;
      vec3 ambient = mix(vec3(0.46, 0.42, 0.38), vec3(0.88, 0.86, 0.84), hemi) * 0.56;
      vec3 diffuse = col * (ambient + vec3(0.95, 0.91, 0.86) * diffKey * 0.76 + vec3(0.68, 0.75, 0.85) * diffFill * 0.28);
      diffuse += vec3(0.98, 0.88, 0.74) * sss * (1.0 - m.x * 0.7);

      // Polished dual-lobe specular + architectural softbox skylight reflection
      vec3 H = normalize(keyDir + V);
      float specTight = pow(max(dot(N, H), 0.0), uGloss) * 1.15;
      float specBroad = pow(max(dot(N, H), 0.0), 22.0) * 0.16;

      vec3 R = reflect(-V, N);
      // Curved gallery skylight window reflected cleanly on the sphere
      float skylight = smoothstep(0.68, 0.92, dot(R, normalize(vec3(0.42, 0.72, 0.56))));
      float secondaryWindow = smoothstep(0.76, 0.96, dot(R, normalize(vec3(-0.68, 0.52, 0.48)))) * 0.42;
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);

      vec3 envRefl = mix(vec3(0.74, 0.70, 0.64), vec3(1.0, 0.99, 0.97), skylight + secondaryWindow);
      float polishMask = 1.0 - m.x * 0.25;
      vec3 specular = vec3(1.0, 0.98, 0.95) * (specTight + specBroad) * polishMask;
      specular += envRefl * (0.14 + 0.42 * fresnel) * polishMask + vec3(1.0, 0.98, 0.95) * skylight * 0.48;

      // Subtle rim glow to separate the dark shadowed side from the gallery plaster
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, rimDir) * 0.5 + 0.5, 0.0);
      vec3 finalCol = diffuse + specular + vec3(0.95, 0.92, 0.88) * rim * 0.18;

      // Gentle highlight rolloff to preserve creamy marble highlights
      finalCol = finalCol / (1.0 + finalCol * 0.22);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

const sphere = new THREE.Mesh(marbleGeo, marbleMat);
scene.add(sphere);

// Soft radial grounded shadow beneath the floating specimen so it sits inside the gallery space.
const shadowGeo = new THREE.PlaneGeometry(5.6, 5.6);
shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float core = exp(-d * d * 4.8) * 0.28;
      float penumbra = exp(-d * d * 1.9) * 0.12;
      gl_FragColor = vec4(0.16, 0.13, 0.10, core + penumbra);
    }
  `,
});
const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
shadowDisc.position.y = -SPHERE_RADIUS - 0.34;
scene.add(shadowDisc);

const layoutSphere = () => {
  const wide = window.innerWidth >= 900;
  const offsetX = wide ? 1.45 : 0;
  sphere.position.set(offsetX, 0.1, 0);
  shadowDisc.position.x = offsetX;
  camera.lookAt(wide ? 0.25 : 0, 0.0, 0);
};
layoutSphere();

const updateScene = (sec) => {
  uTime.value = sec;
  const rotY = 0.65 + sec * ROTATION_SPEED;
  sphere.rotation.y = rotY;
  sphere.rotation.x = 0.22 + Math.sin(sec * 0.55) * 0.16;
  sphere.rotation.z = -0.14;

  const deg = Math.round((((rotY * 180) / Math.PI) % 360 + 360) % 360);
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;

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
  layoutSphere();
});
