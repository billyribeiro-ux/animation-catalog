/**
 * A marble bust lit by one flickering candle, with faked subsurface scattering.
 *
 * The bust is a stylized lathe profile carrying a hand-written marble shader: procedural
 * veins, a wrap-diffuse term (light bending around the form), a tight wax spec and the SSS
 * approximation — a back-lit translucency term plus a Fresnel rim, tinted wax-orange and
 * weighted toward the thin upper body. The candle is a real point light that jitters and
 * flickers on layered sines, feeds the shader uniforms and casts a live shadow on the
 * floor, so the whole room breathes with the flame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CANDLE_POS = new THREE.Vector3(1.45, 0, 0.65);
const FLAME_BASE = 12; // mean point-light intensity
const SCATTER_POWER = 2.6; // tightness of the through-light cone
const SCATTER_STRENGTH = 1.15; // how much light bleeds through thin edges
const VEIN_DENSITY = 2.1; // frequency of the procedural marble veins
const WAX_TINT = [1.0, 0.42, 0.2]; // the transmitted-light colour
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#14100b');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.35, 1.95, 4.7);
camera.lookAt(0, 1.25, 0);

// The bust: one stylized lathe profile, plinth through crown.
const profile = [
  [0.0, 0.02], [0.62, 0.02], [0.66, 0.1], [0.58, 0.16], [0.4, 0.22],
  [0.36, 0.34], [0.34, 0.62], [0.42, 0.78], [0.62, 0.92], [0.78, 1.1],
  [0.84, 1.28], [0.8, 1.44], [0.62, 1.56], [0.3, 1.66], [0.24, 1.78],
  [0.28, 1.9], [0.38, 2.02], [0.42, 2.18], [0.4, 2.34], [0.32, 2.46],
  [0.2, 2.54], [0.0, 2.56],
].map(([x, y]) => new THREE.Vector2(x, y));

const marbleUniforms = {
  uLightPos: { value: new THREE.Vector3().copy(CANDLE_POS) },
  uLightColor: { value: new THREE.Color(0xff9440) },
  uAmbient: { value: new THREE.Color(0x11141a).multiplyScalar(1.6) },
};
const bustMat = new THREE.ShaderMaterial({
  uniforms: marbleUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying vec3 vLocal;
    void main() {
      vLocal = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uLightPos;
    uniform vec3 uLightColor;
    uniform vec3 uAmbient;
    varying vec3 vWorldPos;
    varying vec3 vNormalW;
    varying vec3 vLocal;

    float ghash(vec3 p) {
      return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    }
    float gnoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = ghash(i);
      float n100 = ghash(i + vec3(1.0, 0.0, 0.0));
      float n010 = ghash(i + vec3(0.0, 1.0, 0.0));
      float n110 = ghash(i + vec3(1.0, 1.0, 0.0));
      float n001 = ghash(i + vec3(0.0, 0.0, 1.0));
      float n101 = ghash(i + vec3(1.0, 0.0, 1.0));
      float n011 = ghash(i + vec3(0.0, 1.0, 1.0));
      float n111 = ghash(i + vec3(1.0, 1.0, 1.0));
      return mix(
        mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
        mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
        f.z
      );
    }
    float gfbm(vec3 p) {
      float v = 0.0;
      float amp = 0.55;
      for (int k = 0; k < 3; k++) {
        v += gnoise(p) * amp;
        p *= 2.15;
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 N = normalize(vNormalW);
      vec3 toLight = uLightPos - vWorldPos;
      float dist = length(toLight);
      vec3 L = toLight / dist;
      float falloff = 1.0 / (1.0 + 0.22 * dist * dist);
      vec3 V = normalize(cameraPosition - vWorldPos);

      // Procedural veined marble.
      float turb = gfbm(vLocal * 1.6);
      float vein = smoothstep(0.44, 0.5, abs(sin((vLocal.x + vLocal.z * 0.6) * ${VEIN_DENSITY.toFixed(1)} + turb * 5.0)));
      vec3 marble = mix(vec3(0.92, 0.9, 0.86), vec3(0.6, 0.58, 0.56), vein * 0.5);
      marble *= 0.9 + 0.1 * gnoise(vLocal * 4.0);

      // Wrap diffuse: light bending softly around the form.
      float wrap = pow(clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0), 1.4);
      vec3 H = normalize(L + V);
      float spec = pow(clamp(dot(N, H), 0.0, 1.0), 64.0) * 0.35;

      // Subsurface: through-light plus a warm rim on the silhouette, stronger where thin.
      vec3 transDir = normalize(-L + N * 0.35);
      float back = pow(clamp(dot(V, transDir), 0.0, 1.0), ${SCATTER_POWER.toFixed(2)});
      float rim = pow(1.0 - abs(dot(N, V)), 2.2);
      float thin = 0.45 + 0.55 * smoothstep(0.2, 1.6, vLocal.y);
      vec3 wax = vec3(${WAX_TINT.map((c) => c.toFixed(2)).join(', ')});
      vec3 sss = (back * ${SCATTER_STRENGTH.toFixed(2)} + rim * 0.28) * thin * wax * falloff;

      vec3 col = marble * (uAmbient + uLightColor * wrap * falloff * 1.15);
      col += marble * spec * uLightColor * falloff;
      col += sss * mix(vec3(1.0), marble, 0.35);

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
const bust = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), bustMat);
bust.castShadow = true;
scene.add(bust);

// Floor: dark stone that catches the candle pool and the flickering shadow.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(20, 64),
  new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.9, metalness: 0 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// A faint cool key keeps the silhouette readable against the black.
const cool = new THREE.DirectionalLight(0x51606e, 0.35);
cool.position.set(-4, 3, -3);
scene.add(cool);

// The candle: wax, wick and an additive flame.
const candle = new THREE.Group();
candle.position.copy(CANDLE_POS);
const wax = new THREE.Mesh(
  new THREE.CylinderGeometry(0.075, 0.085, 0.5, 24),
  new THREE.MeshStandardMaterial({ color: 0xefe3cc, roughness: 0.55, emissive: 0xff9c4a, emissiveIntensity: 0.08 })
);
wax.position.y = 0.25;
candle.add(wax);
const wick = new THREE.Mesh(
  new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6),
  new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 })
);
wick.position.y = 0.52;
candle.add(wick);
scene.add(candle);

const flameCv = document.createElement('canvas');
flameCv.width = 64;
flameCv.height = 128;
const fctx = flameCv.getContext('2d');
const core = fctx.createRadialGradient(32, 96, 4, 32, 88, 60);
core.addColorStop(0, 'rgba(255, 252, 240, 1)');
core.addColorStop(0.3, 'rgba(255, 214, 150, 0.9)');
core.addColorStop(0.6, 'rgba(255, 140, 60, 0.5)');
core.addColorStop(1, 'rgba(255, 90, 30, 0)');
fctx.fillStyle = core;
fctx.fillRect(0, 0, 64, 128);
const flameTex = new THREE.CanvasTexture(flameCv);
const flameMat = new THREE.MeshBasicMaterial({
  map: flameTex,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const flame = new THREE.Group();
flame.add(new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.44), flameMat));
const flameB = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.44), flameMat);
flameB.rotation.y = Math.PI / 2;
flame.add(flameB);
flame.position.set(CANDLE_POS.x, 0.74, CANDLE_POS.z);
scene.add(flame);

const glowCv = document.createElement('canvas');
glowCv.width = 128;
glowCv.height = 128;
const gctx = glowCv.getContext('2d');
const ggrad = gctx.createRadialGradient(64, 64, 4, 64, 64, 64);
ggrad.addColorStop(0, 'rgba(255, 190, 110, 0.9)');
ggrad.addColorStop(1, 'rgba(255, 140, 60, 0)');
gctx.fillStyle = ggrad;
gctx.fillRect(0, 0, 128, 128);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(glowCv),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
glow.scale.setScalar(1.6);
glow.position.copy(flame.position);
scene.add(glow);

// The candle is a real shadow-casting light so the room moves with the flame.
const candleLight = new THREE.PointLight(0xff9440, FLAME_BASE, 14, 2);
candleLight.position.set(CANDLE_POS.x, 0.76, CANDLE_POS.z);
candleLight.castShadow = true;
candleLight.shadow.mapSize.set(512, 512);
candleLight.shadow.bias = -0.004;
candleLight.shadow.camera.near = 0.2;
candleLight.shadow.camera.far = 14;
scene.add(candleLight);

const flameColor = new THREE.Color(0xff9440);
const flameReadout = document.querySelector('[data-readout]');

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const flicker = 0.72 + 0.16 * Math.sin(t * 9.4) + 0.1 * Math.sin(t * 22.7 + 1.3) + 0.07 * Math.sin(t * 41.3 + 4.1) + 0.05 * Math.sin(t * 3.1);

  candleLight.intensity = FLAME_BASE * flicker;
  candleLight.position.set(CANDLE_POS.x + Math.sin(t * 13.0) * 0.02, 0.76, CANDLE_POS.z + Math.cos(t * 17.0) * 0.02);
  marbleUniforms.uLightPos.value.copy(candleLight.position);
  marbleUniforms.uLightColor.value.copy(flameColor).multiplyScalar(flicker * 0.16);

  flame.scale.y = 0.9 + 0.26 * flicker;
  flame.rotation.z = Math.sin(t * 11.0) * 0.06;
  flame.position.x = CANDLE_POS.x + Math.sin(t * 13.0) * 0.02;
  glow.material.opacity = 0.5 + 0.4 * flicker;
  glow.scale.setScalar(1.4 + 0.5 * flicker);

  flameReadout.textContent = `FLAME ${String(Math.round(flicker * 100)).padStart(3, '0')}% · SCATTER ${SCATTER_POWER.toFixed(1)}`;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
