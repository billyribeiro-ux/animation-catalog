/**
 * Anisotropic brushed metal (Kajiya-Kay).
 *
 * The torus carries a tangent along its main circumference — the brushing direction. The
 * fragment shader evaluates the Kajiya-Kay anisotropic spec: with H the half vector, the
 * highlight is pow(sqrt(1 - dot(T,H)^2), shininess), which smears the reflection into a
 * streak across the tube instead of a round dot. Fine grooves perturb the tangent, a broad
 * low-exponent lobe adds sheen, and two orbiting coloured lights (one warm, one cool) make
 * the streaks sweep around the part. Both lights are shown as small emissive bulbs.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHININESS = 220.0; // tight anisotropic streak
const STREAK_FREQ = 90.0; // groove count around the tube cross-section
const STREAK_AMP = 0.11; // tangent perturbation by the grooves
const ORBIT = [
  { radius: 4.4, speed: 0.5, tilt: 0.5, color: '#ffb37a', power: 2.6 }, // warm key
  { radius: 4.9, speed: -0.34, tilt: -0.35, color: '#7ab8ff', power: 2.2 }, // cool fill
];
const BASE = { albedo: '#4c525c', edge: '#7d8694' };
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const l1Out = document.querySelector('[data-l1]');
const l2Out = document.querySelector('[data-l2]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0e');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 7.2);

const lightPositions = ORBIT.map(() => new THREE.Vector3());
const lightColors = ORBIT.map((orbit) => new THREE.Color(orbit.color));

const material = new THREE.ShaderMaterial({
  uniforms: {
    uLightPos: { value: lightPositions },
    uLightColor: { value: lightColors },
    uPower: { value: ORBIT.map((orbit) => orbit.power) },
    uShininess: { value: SHININESS },
    uStreakFreq: { value: STREAK_FREQ },
    uStreakAmp: { value: STREAK_AMP },
    uAlbedo: { value: new THREE.Color(BASE.albedo) },
    uEdge: { value: new THREE.Color(BASE.edge) },
  },
  vertexShader: /* glsl */ `
    uniform float uStreakFreq;
    uniform float uStreakAmp;

    varying vec3 vNormalV;
    varying vec3 vTangentV;
    varying vec3 vViewPos;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec3 n = normalize(normalMatrix * normal);
      // Brushing tangent: the main-circle direction of the torus, in object space.
      vec3 t = normalize(vec3(-position.y, position.x, 0.0));
      // Fine grooves perturb the tangent around the tube cross-section (uv.y).
      float groove = sin(uv.y * uStreakFreq) * 0.5 + sin(uv.y * uStreakFreq * 2.7 + 1.7) * 0.5;
      vec3 tObj = normalize(t + cross(normal, t) * (groove * uStreakAmp));
      vTangentV = normalize(normalMatrix * tObj);
      vNormalV = n;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vViewPos = mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec3 uLightPos[2];
    uniform vec3 uLightColor[2];
    uniform float uPower[2];
    uniform float uShininess;
    uniform vec3 uAlbedo;
    uniform vec3 uEdge;

    varying vec3 vNormalV;
    varying vec3 vTangentV;
    varying vec3 vViewPos;
    varying vec2 vUv;

    void main() {
      vec3 n = normalize(vNormalV);
      vec3 t = normalize(vTangentV);
      vec3 v = normalize(-vViewPos);
      float ndv = clamp(dot(n, v), 0.0, 1.0);

      // Brushed base: grain variation along the tube, plus a fake grazing-sky reflection.
      float grain = 0.5 + 0.5 * sin(vUv.y * 140.0);
      vec3 albedo = uAlbedo * (0.85 + 0.3 * grain);
      vec3 col = albedo * 0.16;
      col += mix(vec3(0.05, 0.06, 0.09), uEdge * 0.35, pow(1.0 - ndv, 2.2)) * 0.5;

      for (int i = 0; i < 2; i++) {
        vec3 ld = uLightPos[i] - vViewPos;
        float dist = length(ld);
        ld /= dist;
        float att = 1.0 / (1.0 + 0.05 * dist * dist);
        vec3 h = normalize(ld + v);
        // Kajiya-Kay: streaked highlight from the component of H along the tangent.
        float dTH = dot(t, h);
        float sTH = sqrt(max(0.0, 1.0 - dTH * dTH));
        float streak = pow(sTH, uShininess);
        float sheen = pow(sTH, uShininess * 0.08) * 0.32;
        float dif = clamp(dot(n, ld), 0.0, 1.0) * 0.3;
        col += uLightColor[i] * att * uPower[i] * (albedo * dif + (streak + sheen) * 1.7);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const torus = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.6, 60, 160), material);
torus.rotation.x = -0.55;
scene.add(torus);

// Emissive bulbs at the light positions so the orbit reads.
const bulbs = ORBIT.map((orbit) => {
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 16, 16),
    new THREE.MeshBasicMaterial({ color: orbit.color })
  );
  scene.add(bulb);
  return bulb;
});

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();

  ORBIT.forEach((orbit, i) => {
    const angle = orbit.speed * t + i * 2.4;
    const y = Math.sin(angle * 0.7) * orbit.tilt * 2.2;
    const flat = Math.sqrt(Math.max(0.2, 1 - (orbit.tilt * 0.6) ** 2));
    lightPositions[i].set(
      Math.cos(angle) * orbit.radius * flat,
      y,
      Math.sin(angle) * orbit.radius * flat
    );
    bulbs[i].position.copy(lightPositions[i]);
    material.uniforms.uPower.value[i] = orbit.power * (0.85 + 0.3 * Math.sin(t * 1.7 + i));
  });

  torus.rotation.z = t * 0.14;

  const a1 = ((ORBIT[0].speed * t * 180) / Math.PI) % 360;
  const a2 = ((ORBIT[1].speed * t * 180) / Math.PI) % 360;
  l1Out.textContent = `${String(Math.round((a1 + 360) % 360)).padStart(3, '0')}°`;
  l2Out.textContent = `${String(Math.round((a2 + 360) % 360)).padStart(3, '0')}°`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
