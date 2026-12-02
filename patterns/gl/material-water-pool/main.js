/**
 * Pool water in one pass. A flat plane carries the whole material: animated ripple normals
 * come from directional waves, moving noise and a travelling ring from the last pointer
 * position; the refracted ray is intersected with the pool floor analytically for tiles and
 * crawling caustics, and a fresnel term mixes in the sky and a sun glint. Ripples and
 * caustics also run on their own, so the surface is never static.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RIPPLE_SPEED = 10.0; // how fast the pointer ripple ring travels outward
const TILE_SIZE = 0.6; // world size of one floor tile
const DEPTH_NEAR = 1.1; // pool depth at the near edge — deeper water tints further
const DEPTH_FAR = 3.6; // pool depth at the far end
const CAUSTIC_GAIN = 2.4; // brightness of the sun caustic lines
const DRIP_EVERY = 1.7; // seconds between automatic drips when the pointer is still
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1); // shared software-GL budget: this shader is heavy per pixel
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 3.3, 5.4);
camera.lookAt(0, -0.6, -2.2);

const uniforms = {
  uTime: { value: 0 },
  uPoke: { value: new THREE.Vector2(0, -2.6) },
  uPokeT: { value: 0 },
  uRippleSpeed: { value: RIPPLE_SPEED },
  uTile: { value: TILE_SIZE },
  uDepthNear: { value: DEPTH_NEAR },
  uDepthFar: { value: DEPTH_FAR },
  uCaustic: { value: CAUSTIC_GAIN },
};

const waterMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec3 vWorld;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec2 uPoke;
    uniform float uPokeT;
    uniform float uRippleSpeed;
    uniform float uTile;
    uniform float uDepthNear;
    uniform float uDepthFar;
    uniform float uCaustic;
    varying vec3 vWorld;
    float hash(vec3 p){
      p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x){
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
        mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
        f.z);
    }
    float h(vec2 p){
      float v = sin(dot(p, vec2(1.6, 0.9)) * 1.3 + uTime * 1.2) * 0.045;
      v += sin(dot(p, vec2(-0.7, 1.8)) * 2.1 + uTime * 1.9) * 0.028;
      v += (noise(vec3(p * 1.3, uTime * 0.55)) - 0.5) * 0.11;
      v += (noise(vec3(p * 3.1 + 7.0, uTime * 0.9)) - 0.5) * 0.045;
      float d = length(p - uPoke);
      float age = max(uTime - uPokeT, 0.0);
      v += sin(d * 16.0 - age * uRippleSpeed) * exp(-d * 0.5 - age * 1.1) * 0.3;
      return v;
    }
    void main(){
      vec2 p = vWorld.xz;
      float e = 0.09;
      float h0 = h(p);
      vec3 N = normalize(vec3(-(h(p + vec2(e, 0.0)) - h0) / e, 1.0, -(h(p + vec2(0.0, e)) - h0) / e));
      vec3 V = normalize(vWorld - cameraPosition);
      float ndv = clamp(dot(-V, N), 0.0, 1.0);
      float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
      vec3 R = reflect(V, N);
      vec3 sky = mix(vec3(0.8, 0.91, 0.94), vec3(0.32, 0.6, 0.78), clamp(R.y * 1.6, 0.0, 1.0));
      vec3 sun = normalize(vec3(0.4, 0.72, -0.35));
      sky += vec3(1.0, 0.95, 0.8) * pow(clamp(dot(R, sun), 0.0, 1.0), 700.0) * 2.4;
      vec3 Rd = refract(V, N, 0.752);
      float depth = mix(uDepthNear, uDepthFar, smoothstep(4.0, -18.0, vWorld.z));
      float t = depth / max(0.04, -Rd.y);
      vec3 F = vWorld + Rd * t;
      vec2 tl = F.xz / uTile;
      vec2 fr = fract(tl);
      vec2 ed = min(fr, 1.0 - fr);
      float grout = 1.0 - smoothstep(0.02, 0.055, min(ed.x, ed.y));
      float shade = fract(sin(dot(floor(tl), vec2(12.9898, 78.233))) * 43758.5453);
      vec3 tile = mix(vec3(0.86, 0.94, 0.95), vec3(0.62, 0.86, 0.88), shade * 0.7);
      tile = mix(tile, vec3(0.72, 0.79, 0.78), grout * 0.9);
      float c1 = 1.0 - abs(noise(vec3(F.xz * 0.85, uTime * 0.5)) * 2.0 - 1.0);
      float c2 = 1.0 - abs(noise(vec3(F.xz * 2.1 + 4.0, uTime * 0.7)) * 2.0 - 1.0);
      float caustics = pow(c1 * c2, 3.0) * uCaustic;
      vec3 floorCol = tile * (0.45 + caustics);
      floorCol = mix(floorCol, vec3(0.02, 0.22, 0.27), 1.0 - exp(-t * 0.24));
      vec3 col = mix(floorCol, sky, fres);
      col = vec3(1.0) - exp(-col * 1.35);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const water = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), waterMaterial);
water.rotation.x = -Math.PI / 2;
scene.add(water);

// Pointer drops a ripple ring where it crosses the surface.
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
let clock = 0;
let lastPointer = -10;
let lastDrip = -10;

window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (raycaster.ray.intersectPlane(surface, hit)) {
    uniforms.uPoke.value.set(hit.x, hit.z);
    uniforms.uPokeT.value = clock;
    lastPointer = clock;
  }
});

renderer.setAnimationLoop((ms) => {
  clock = ms / 1000;
  uniforms.uTime.value = clock;
  if (clock - lastDrip > DRIP_EVERY && clock - lastPointer > 1.0) {
    lastDrip = clock;
    uniforms.uPoke.value.set(Math.sin(clock * 0.21) * 2.4, -2.6 + Math.cos(clock * 0.16) * 2.2);
    uniforms.uPokeT.value = clock;
  }
  camera.position.x = Math.sin(clock * 0.1) * 0.4;
  camera.lookAt(0, -0.6, -2.2);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
