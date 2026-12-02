/**
 * Fog colour gradient. The built-in fog takes a single colour; here two colours — warm amber
 * beside the camera, deep indigo down the hall — are mixed by fragment depth and patched into
 * the standard materials through onBeforeCompile, so the haze grades as it recedes. Scroll
 * dollies the camera down a dusk colonnade toward a portal that still burns through the far
 * haze; near lanterns stay warm while distant ones cool into the indigo.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;
const TRAVEL = 16; // metres the camera moves down the hall
const FOG_NEAR = '#c97e46'; // haze colour beside the camera
const FOG_FAR = '#181c30'; // haze colour at the end of the hall; also the background
const FOG_NEAR_DIST = 3; // depth where the grading starts
const FOG_FAR_DIST = 42; // depth where everything is pure FOG_FAR
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_FAR);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2.5, 18);

// The graded fog. It replaces the fog chunks on each material: the vertex stage stores the
// view depth, the fragment stage mixes the two colours by that depth and blends the fragment
// toward the result. The uniform colours are supplied in display space, because the patch
// runs after tone mapping and colour conversion, exactly where built-in fog does.
const displayColor = (hex) => new THREE.Color(hex).convertLinearToSRGB();
const GRADED_FOG = {
  uFogNear: { value: displayColor(FOG_NEAR) },
  uFogFar: { value: displayColor(FOG_FAR) },
  uFogNearDist: { value: FOG_NEAR_DIST },
  uFogFarDist: { value: FOG_FAR_DIST },
};
const gradeFog = (material) => {
  material.fog = false;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, GRADED_FOG);
    shader.vertexShader = shader.vertexShader
      .replace('#include <fog_pars_vertex>', 'varying float vGradedDepth;')
      .replace('#include <fog_vertex>', 'vGradedDepth = -mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <fog_pars_fragment>',
        [
          'uniform vec3 uFogNear;',
          'uniform vec3 uFogFar;',
          'uniform float uFogNearDist;',
          'uniform float uFogFarDist;',
          'varying float vGradedDepth;',
        ].join('\n')
      )
      .replace(
        '#include <fog_fragment>',
        [
          'float gradedFactor = smoothstep(uFogNearDist, uFogFarDist, vGradedDepth);',
          'vec3 gradedColour = mix(uFogNear, uFogFar, gradedFactor);',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, gradedColour, gradedFactor);',
        ].join('\n')
      );
  };
};

const columnMaterial = new THREE.MeshStandardMaterial({ color: 0x3b4152, roughness: 0.78 });
const plinthMaterial = new THREE.MeshStandardMaterial({ color: 0x2e3344, roughness: 0.85 });
const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x262a38, roughness: 0.6, metalness: 0.08 });
const lanternMaterial = new THREE.MeshStandardMaterial({
  color: 0x120b06,
  emissive: 0xffa050,
  emissiveIntensity: 2.4,
});
[columnMaterial, plinthMaterial, floorMaterial, lanternMaterial].forEach(gradeFog);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 110).rotateX(-Math.PI / 2), floorMaterial);
floor.position.z = -20;
scene.add(floor);

for (let row = 0; row < 9; row++) {
  const z = 10 - row * 6;
  for (const side of [-1, 1]) {
    const x = 4.3 * side;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.35), plinthMaterial);
    plinth.position.set(x, 0.25, z);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 5.2, 18), columnMaterial);
    column.position.set(x, 3.1, z);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), plinthMaterial);
    capital.position.set(x, 5.87, z);
    scene.add(plinth, column, capital);

    const postX = x - 0.9 * side; // lantern stands just inside the colonnade
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 10), plinthMaterial);
    post.position.set(postX, 0.35, z);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), lanternMaterial);
    flame.position.set(postX, 0.78, z);
    scene.add(post, flame);
  }
}

// The portal at the end of the hall stays unfogged: a light source this bright punches
// through the haze, and it gives the grade a destination.
const portal = new THREE.Mesh(
  new THREE.PlaneGeometry(4.6, 7.2),
  new THREE.MeshBasicMaterial({ color: 0xffc48e, fog: false })
);
portal.position.set(0, 3.6, -46);
scene.add(portal);
const portalGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 14),
  new THREE.MeshBasicMaterial({
    color: 0xff9d55,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
);
portalGlow.position.set(0, 3.6, -45.8);
scene.add(portalGlow);

// A warm light travels with the camera, so the amber end of the grade is always at hand.
const carry = new THREE.PointLight(0xffa266, 55, 26, 2);
scene.add(carry);
scene.add(new THREE.HemisphereLight(0x2a2f4a, 0x14161f, 0.5));

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${(TRAVEL * self.progress).toFixed(1)} m`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const captionWindows = [
  { show: [-1, 0.02], hide: [0.4, 0.5] },
  { show: [0.56, 0.66], hide: [9, 10] },
];
const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

renderer.setAnimationLoop(() => {
  const p = move.progress;
  camera.position.set(0, 2.5, 18 - TRAVEL * p);
  camera.lookAt(0, 2.3, camera.position.z - 14);
  carry.position.set(0, camera.position.y + 0.6, camera.position.z - 1.5);

  captions.forEach((caption, index) => {
    const [inA, inB] = captionWindows[index].show;
    const [outA, outB] = captionWindows[index].hide;
    const alpha = ramp(p, inA, inB) * (1 - ramp(p, outA, outB));
    caption.style.opacity = alpha.toFixed(3);
    caption.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
  });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
