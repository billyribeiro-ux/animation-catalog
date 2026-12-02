/**
 * Depth relief: a depth map displaces a dense plane into a 2.5D landscape. The vertex stage
 * samples the height map (bright = near = raised) and builds normals from height differences;
 * the fragment stage does simple rake lighting. Scroll sweeps the light from east to west and
 * orbits the camera, so shading and parallax read the terrain off one plate.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;
const RELIEF = 1.9;      // how far the depth map lifts the plate
const PLATE_W = 16;      // world width of the plate
const PLATE_D = 10;      // world depth of the plate
const SEG_X = 200;       // plane subdivisions across
const SEG_Y = 125;       // plane subdivisions down
const RAKE_FROM = -74;   // light azimuth in degrees at the top of the page
const RAKE_TO = 74;      // light azimuth in degrees at the bottom
const SUN_ELEV = 0.42;   // radians the sun sits above the horizon
const ORBIT = 0.5;       // camera azimuth sweep in radians
const CAM_R = 10.8;      // camera distance from the plate centre
const CAM_H = 4.7;       // camera height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const railFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101216');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);

const colorTex = new THREE.TextureLoader().load('/assets/depth-color.jpg');
colorTex.colorSpace = THREE.SRGBColorSpace;
const depthTex = new THREE.TextureLoader().load('/assets/depth-map.jpg', (texture) => {
  uniforms.uTexel.value.set(1 / texture.image.width, 1 / texture.image.height);
});

const uniforms = {
  uDepth: { value: depthTex },
  uColor: { value: colorTex },
  uRelief: { value: RELIEF },
  uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
  uSpan: { value: new THREE.Vector2(PLATE_W, PLATE_D) },
  uLightDir: { value: new THREE.Vector3(0, 1, 0) },
  uLightColor: { value: new THREE.Color('#ffd9a0') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform sampler2D uDepth;
    uniform float uRelief;
    uniform vec2 uTexel;
    uniform vec2 uSpan;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorld;

    float heightAt(vec2 uv) {
      return texture2D(uDepth, uv).r;
    }

    void main() {
      vUv = uv;
      float h = heightAt(uv);
      float hL = heightAt(uv - vec2(uTexel.x, 0.0));
      float hR = heightAt(uv + vec2(uTexel.x, 0.0));
      float hD = heightAt(uv - vec2(0.0, uTexel.y));
      float hU = heightAt(uv + vec2(0.0, uTexel.y));
      vec3 displaced = vec3(position.xy, position.z + h * uRelief);
      vec3 n = normalize(vec3(
        (hL - hR) * uRelief / (2.0 * uTexel.x * uSpan.x),
        (hD - hU) * uRelief / (2.0 * uTexel.y * uSpan.y),
        1.0));
      vNormal = normalize(mat3(modelMatrix) * n);
      vec4 world = modelMatrix * vec4(displaced, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform sampler2D uColor;
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorld;

    void main() {
      vec3 albedo = texture2D(uColor, vUv).rgb;
      vec3 n = normalize(vNormal);
      float diff = clamp(dot(n, normalize(uLightDir)), 0.0, 1.0);
      float rake = pow(diff, 1.3);
      vec3 view = normalize(cameraPosition - vWorld);
      float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.5);
      vec3 col = albedo * (0.2 + 1.35 * rake * uLightColor);
      col += uLightColor * rim * 0.1;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

const plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE_W, PLATE_D, SEG_X, SEG_Y), material);
plate.rotation.x = -Math.PI / 2;
scene.add(plate);

const pedestal = new THREE.Mesh(
  new THREE.BoxGeometry(PLATE_W + 1.6, 0.7, PLATE_D + 1.6),
  new THREE.MeshStandardMaterial({ color: '#171a20', roughness: 0.6, metalness: 0.3 })
);
pedestal.position.y = -0.65;
scene.add(pedestal);

scene.add(new THREE.HemisphereLight('#3a4352', '#11141a', 0.8));
const fillLight = new THREE.DirectionalLight('#e8ecf4', 0.5);
fillLight.position.set(-6, 8, 4);
scene.add(fillLight);

// Dwell easing holds the light at each caption stop.
const dwell = (p) => {
  const scaled = p * 2;
  const segment = Math.min(1, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / 2;
};

const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(railFill, { scaleX: self.progress });
      const deg = Math.round(RAKE_FROM + (RAKE_TO - RAKE_FROM) * self.progress);
      readout.textContent = `${deg > 0 ? '+' : ''}${deg}°`;
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const last = index === captions.length - 1;
  timeline.fromTo(
    caption,
    { autoAlpha: 0, yPercent: 14 },
    { autoAlpha: 1, yPercent: 0, duration: index === 0 ? 0 : 0.08, ease: 'power2.out' },
    index === 0 ? 0 : stop - 0.08
  );
  if (!last) {
    timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, stop + 0.08);
  }
});

renderer.setAnimationLoop(() => {
  const p = dwell(state.progress);
  const camAz = (p - 0.5) * 2 * ORBIT;
  const radius = CAM_R * (1.05 - 0.09 * p);
  camera.position.set(Math.sin(camAz) * radius, CAM_H, Math.cos(camAz) * radius);
  camera.lookAt(0, 0.4, 0);
  const azLight = THREE.MathUtils.degToRad(RAKE_FROM + (RAKE_TO - RAKE_FROM) * p);
  uniforms.uLightDir.value
    .set(
      Math.cos(SUN_ELEV) * Math.sin(azLight),
      Math.sin(SUN_ELEV),
      Math.cos(SUN_ELEV) * Math.cos(azLight)
    )
    .normalize();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
