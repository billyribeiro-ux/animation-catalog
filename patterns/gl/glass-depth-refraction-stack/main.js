/**
 * Stacked refractive glass slabs.
 *
 * The striped backdrop is rendered into a render target every frame from the same camera. Each
 * slab then samples that texture in screen space with an offset derived from its view-space
 * normal — bigger offsets where the view is grazing and where the slab is thicker — so the
 * stripes visibly bend through the panes. Thickness also drives a Beer-Lambert-style tint, and
 * a Fresnel term draws sharp bright edges. The whole stack tilts toward the pointer with a
 * soft lerp plus a small idle sway.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const REFRACT_STRENGTH = 0.11; // screen-space offset per unit thickness per grazing factor
const LERP = 0.06; // pointer-follow smoothing (0..1 per frame)
const SWAY = 0.09; // radians of idle sway while the pointer is still
const SLABS = [
  // [x, y, z, rotY, rotZ, thickness, tint]
  [-1.05, 0.2, 0.1, 0.42, 0.06, 0.45, [0.96, 0.99, 0.98]],
  [0.55, -0.25, 1.5, -0.3, -0.04, 0.95, [0.83, 0.96, 0.88]],
  [1.75, 0.35, -1.3, 0.18, 0.03, 0.7, [0.97, 0.93, 0.86]],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.3, 7.6);
camera.lookAt(0, 0, 0);

// Backdrop scene: one striped plane, rendered into a texture each frame.
const backdropScene = new THREE.Scene();
const STRIPE_GLSL = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  const float TAU = 6.28318530718;
  void main() {
    float band = 0.5 + 0.5 * cos((vUv.x * 7.5 + vUv.y * 2.4) * TAU);
    vec3 col = mix(vec3(0.88, 0.62, 0.36), vec3(0.07, 0.05, 0.04), smoothstep(0.2, 0.8, band));
    col *= mix(0.55, 1.15, vUv.y); // floor falloff
    float halo = pow(max(0.0, 1.0 - length(vUv - vec2(0.5, 0.55)) * 1.5), 2.0);
    col += vec3(0.9, 0.62, 0.3) * halo * 0.12;
    gl_FragColor = vec4(col, 1.0);
  }
`;
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 18),
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: STRIPE_GLSL,
  })
);
backdrop.position.z = -8;
backdropScene.add(backdrop);

let renderTarget = new THREE.WebGLRenderTarget(
  Math.round(window.innerWidth * 0.9),
  Math.round(window.innerHeight * 0.9)
);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0f13');

const stack = new THREE.Group();
scene.add(stack);

const slabMaterial = (thickness, tint) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: renderTarget.texture },
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uThickness: { value: thickness },
      uTint: { value: new THREE.Vector3(...tint) },
      uStrength: { value: REFRACT_STRENGTH },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uTex;
      uniform vec2 uRes;
      uniform float uThickness;
      uniform vec3 uTint;
      uniform float uStrength;

      varying vec3 vNormalV;
      varying vec3 vViewPos;

      void main() {
        vec2 suv = gl_FragCoord.xy / uRes;
        vec3 n = normalize(vNormalV);
        vec3 v = normalize(-vViewPos);

        // Screen-space refraction: bend further at grazing views, scaled by thickness.
        float grazing = 1.0 / max(dot(n, v), 0.28);
        vec2 off = n.xy * (uStrength * uThickness * grazing);
        vec3 refr = texture2D(uTex, clamp(suv + off, vec2(0.002), vec2(0.998))).rgb;

        // Thickness tint, roughly Beer-Lambert: deeper panes read darker and more coloured.
        vec3 tinted = refr * uTint;
        float body = clamp(uThickness, 0.0, 1.0);
        vec3 col = mix(refr, tinted * mix(1.0, 0.85, body), 0.26 + 0.26 * body);

        // Sharp fresnel edges plus a key-light sheen.
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 4.0);
        col += vec3(0.62, 0.78, 0.8) * fres * 1.25;
        col += vec3(0.85, 0.95, 0.95) * pow(1.0 - ndv, 9.0) * 1.3;
        vec3 l = normalize(vec3(0.4, 0.7, 0.5));
        float spec = pow(clamp(dot(reflect(-l, n), v), 0.0, 1.0), 90.0);
        col += vec3(1.0, 0.95, 0.85) * spec * 1.1;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

SLABS.forEach(([x, y, z, rotY, rotZ, thickness, tint]) => {
  const geo = new RoundedBoxGeometry(2.5, 3.4, 0.5 + thickness * 0.4, 4, 0.14);
  const mesh = new THREE.Mesh(geo, slabMaterial(thickness, tint));
  mesh.position.set(x, y, z);
  mesh.rotation.set(0, rotY, rotZ);
  stack.add(mesh);
});

const pointerTarget = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointerTarget.y = (event.clientY / window.innerHeight) * 2 - 1;
});

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();

  // Idle sway plus a lerp toward the pointer: the stack is never quite still, and follows
  // the pointer smoothly enough to still be travelling after it moves on.
  const swayX = Math.sin(t * 0.4) * SWAY;
  const swayY = Math.sin(t * 0.31) * SWAY * 1.4;
  stack.rotation.x += ((pointerTarget.y * 0.35 + swayX) - stack.rotation.x) * LERP;
  stack.rotation.y += ((pointerTarget.x * 0.5 + swayY) - stack.rotation.y) * LERP;

  camera.position.x = Math.sin(t * 0.07) * 0.15;
  camera.lookAt(0, 0, 0);

  // Pass 1: the backdrop alone, from the same camera, into the refraction source texture.
  renderer.setRenderTarget(renderTarget);
  renderer.render(backdropScene, camera);
  // Pass 2: the slabs, which sample that texture with their refracted offsets.
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderTarget.setSize(Math.round(window.innerWidth * 0.9), Math.round(window.innerHeight * 0.9));
  stack.children.forEach((mesh) => {
    mesh.material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
    mesh.material.uniforms.uTex.value = renderTarget.texture;
  });
});
