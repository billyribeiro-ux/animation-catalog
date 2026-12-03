/**
 * A velvet curtain swaying in a gentle breeze.
 *
 * The curtain is a dense plane displaced in the vertex shader by three drifting sine
 * folds; the normal is derived analytically from the same sines, so lighting stays crisp
 * as the cloth moves. The velvet look comes from an inverted-Fresnel sheen: fabric seen
 * edge-on catches the nap, so the fragment shader lifts a warm sheen wherever the surface
 * turns away from the eye, on top of a wrap-diffuse crimson base. A brass rod, a dim halo
 * light and a dark stage finish the scene.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH = 15.5;
const HEIGHT = 8.6;
const FOLD_AMP1 = 0.3;
const FOLD_FREQ1 = 1.55; // radians of phase per world unit
const FOLD_AMP2 = 0.14;
const FOLD_FREQ2 = 3.1;
const RIPPLE_AMP = 0.05;
const RIPPLE_FREQ = 6.4;
const BREEZE_SPEED = 0.42; // rad/s the fold phase drifts
const BASE_COLOR = 0x571021; // deep crimson pile
const SHEEN_COLOR = 0xff9d6e; // the lifted nap
const LIGHT_DIR = new THREE.Vector3(-0.4, 0.5, 0.78).normalize();
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#170a0e');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 7.6);
camera.lookAt(0, 0.2, 0);

const curtainUniforms = {
  uTime: { value: 0 },
  uLightDir: { value: LIGHT_DIR },
  uBase: { value: new THREE.Color(BASE_COLOR) },
  uSheen: { value: new THREE.Color(SHEEN_COLOR) },
};
const curtain = new THREE.Mesh(
  new THREE.PlaneGeometry(WIDTH, HEIGHT, 150, 70),
  new THREE.ShaderMaterial({
    uniforms: curtainUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        float ph = uTime * ${BREEZE_SPEED.toFixed(2)};
        float x = position.x;
        float z = sin(x * ${FOLD_FREQ1.toFixed(2)} + ph) * ${FOLD_AMP1.toFixed(2)}
                + sin(x * ${FOLD_FREQ2.toFixed(2)} - ph * 1.4 + uv.y * 0.9) * ${FOLD_AMP2.toFixed(2)}
                + sin(x * ${RIPPLE_FREQ.toFixed(2)} + ph * 0.6 + uv.y * 2.4) * ${RIPPLE_AMP.toFixed(2)};
        vec3 p = position;
        p.z = z;
        p.x += sin(ph * 0.55 + uv.y * 2.2) * 0.14;
        float dzdx = cos(x * ${FOLD_FREQ1.toFixed(2)} + ph) * ${(FOLD_AMP1 * FOLD_FREQ1).toFixed(3)}
                   + cos(x * ${FOLD_FREQ2.toFixed(2)} - ph * 1.4 + uv.y * 0.9) * ${(FOLD_AMP2 * FOLD_FREQ2).toFixed(3)}
                   + cos(x * ${RIPPLE_FREQ.toFixed(2)} + ph * 0.6 + uv.y * 2.4) * ${(RIPPLE_AMP * RIPPLE_FREQ).toFixed(3)};
        float dzdy = (-cos(x * ${FOLD_FREQ2.toFixed(2)} - ph * 1.4 + uv.y * 0.9) * ${(FOLD_AMP2 * 0.9).toFixed(3)}
                    - cos(x * ${RIPPLE_FREQ.toFixed(2)} + ph * 0.6 + uv.y * 2.4) * ${(RIPPLE_AMP * 2.4).toFixed(3)}) / ${HEIGHT.toFixed(2)};
        vec3 n = normalize(vec3(-dzdx, -dzdy, 1.0));
        vNormalW = normalize(mat3(modelMatrix) * n);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform vec3 uBase;
      uniform vec3 uSheen;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);
        float diff = pow(clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0), 1.35);
        float fres = pow(1.0 - abs(dot(N, V)), 2.4);
        float slope = pow(1.0 - abs(N.z), 1.6);
        vec3 col = uBase * (0.16 + 0.92 * diff);
        col += uSheen * fres * (0.30 + 0.70 * diff) * 0.85;
        col += uSheen * slope * 0.16;
        col *= 0.40 + 0.60 * smoothstep(0.0, 0.8, vUv.y);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
curtain.position.y = 0.1;
scene.add(curtain);

// Brass rod and finials.
const brass = new THREE.MeshStandardMaterial({ color: 0x6e5a3a, metalness: 0.9, roughness: 0.35 });
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, WIDTH + 0.7, 24), brass);
rod.rotation.z = Math.PI / 2;
rod.position.set(0, HEIGHT / 2 + 0.42, 0);
scene.add(rod);
for (const sx of [-1, 1]) {
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), brass);
  finial.position.set(sx * (WIDTH / 2 + 0.34), rod.position.y, 0);
  scene.add(finial);
}

// Back wall and floor, lit softly by a warm halo.
scene.add(new THREE.HemisphereLight(0x33121a, 0x0a0406, 0.3));
const halo = new THREE.PointLight(0xff8a5c, 24, 15, 2);
halo.position.set(0, 3.2, 1.6);
scene.add(halo);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(22, 13),
  new THREE.MeshStandardMaterial({ color: 0x200a10, roughness: 0.95 })
);
wall.position.set(0, 0.5, -1.7);
scene.add(wall);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(22, 10),
  new THREE.MeshStandardMaterial({ color: 0x150709, roughness: 0.85 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -HEIGHT / 2;
scene.add(floor);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  curtainUniforms.uTime.value = t;
  const deg = String(Math.round(((t * BREEZE_SPEED * 180) / Math.PI) % 360)).padStart(3, '0');
  readout.textContent = `PHASE ${deg}° · FOLDS 3`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
