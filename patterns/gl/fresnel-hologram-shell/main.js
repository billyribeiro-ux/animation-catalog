/**
 * Fresnel hologram shell.
 *
 * A translucent sphere is rendered with an additive shader whose colour comes from a
 * view-angle Fresnel term pushed through a cosine rainbow palette — the bands shift as the
 * surface tilts relative to the camera. A screen-space scanline front sweeps upward and a
 * subtle two-sine flicker sells the projector feel. Inside, a wireframe icosahedron core
 * spins the other way; two faint rings stand in for the emitter base.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHELL_RADIUS = 1.85;
const RAINBOW_BANDS = 9.0; // how many Fresnel-driven colour bands cross the silhouette
const SCAN_SPEED = 34.0; // pixels per second the scanline front climbs
const FLICKER = 0.16; // depth of the projector flicker
const CORE_WIREFRAME = '#4be1ff';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const freqOut = document.querySelector('[data-freq]');
const scanOut = document.querySelector('[data-scan]');
const gainOut = document.querySelector('[data-gain]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030608');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.25, 6.4);

// Core: dark faceted icosahedron plus a cyan wireframe, lit from the centre.
const coreGroup = new THREE.Group();
const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.95, 1),
  new THREE.MeshStandardMaterial({
    color: '#0a2b33',
    metalness: 0.3,
    roughness: 0.35,
    emissive: '#0a3a44',
    emissiveIntensity: 0.55,
    flatShading: true,
  })
);
coreGroup.add(core);
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(core.geometry),
  new THREE.LineBasicMaterial({ color: CORE_WIREFRAME, transparent: true, opacity: 0.55 })
);
coreGroup.add(edges);
scene.add(coreGroup);
coreGroup.add(new THREE.PointLight('#35d6ff', 30, 12, 2).translateY(0));
scene.add(new THREE.AmbientLight('#16323a', 2.2));

// Shell: additive fresnel rainbow with an animated screen-space scanline.
const shellMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uBands: { value: RAINBOW_BANDS },
    uScanSpeed: { value: SCAN_SPEED },
    uFlicker: { value: FLICKER },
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

    uniform float uTime;
    uniform float uBands;
    uniform float uScanSpeed;
    uniform float uFlicker;

    varying vec3 vNormalV;
    varying vec3 vViewPos;

    const float TAU = 6.28318530718;

    void main() {
      vec3 n = normalize(vNormalV);
      vec3 v = normalize(-vViewPos);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.1);

      // View-dependent rainbow: hue keyed on Fresnel, slowly drifting over time.
      vec3 rainbow = 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + fres * uBands * 0.24 + uTime * 0.05));
      float band = 0.5 + 0.5 * sin(fres * uBands - uTime * 1.15);

      // Scanline front climbing the screen, softened into a smoothstep band.
      float scan = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.4 - uTime * uScanSpeed);
      scan = smoothstep(0.42, 0.98, scan);

      float flicker = 1.0 - uFlicker * 0.5 * (0.5 + 0.5 * sin(uTime * 21.0)) * (0.5 + 0.5 * sin(uTime * 7.3));

      vec3 col = rainbow * (fres * 1.3 + band * 0.2) + vec3(0.32, 0.9, 1.0) * scan * (0.15 + fres * 0.6);
      float alpha = clamp(fres * 0.88 + band * 0.09 + scan * 0.14, 0.0, 1.0) * flicker;

      gl_FragColor = vec4(col * alpha, alpha);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.FrontSide,
});

const shell = new THREE.Mesh(new THREE.SphereGeometry(SHELL_RADIUS, 96, 64), shellMaterial);
shell.renderOrder = 3;
scene.add(shell);

// Emitter base rings.
const ringMaterial = (radius, opacity) =>
  new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.015, 8, 120),
    new THREE.MeshBasicMaterial({ color: '#2b95ad', transparent: true, opacity })
  );
const ring1 = ringMaterial(2.4, 0.5);
const ring2 = ringMaterial(3.1, 0.22);
ring1.rotation.x = Math.PI / 2;
ring2.rotation.x = Math.PI / 2;
ring1.position.y = -1.75;
ring2.position.y = -1.95;
scene.add(ring1, ring2);

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();

  shell.rotation.y = t * 0.22;
  shell.rotation.x = Math.sin(t * 0.3) * 0.12;
  shellMaterial.uniforms.uTime.value = t;

  coreGroup.rotation.y = -t * 0.5;
  coreGroup.rotation.z = t * 0.21;
  coreGroup.position.y = Math.sin(t * 0.8) * 0.1;

  ring1.rotation.z = t * 0.15;
  ring2.rotation.z = -t * 0.1;
  ring1.material.opacity = 0.4 + 0.15 * Math.sin(t * 2.1);

  freqOut.textContent = `${(2.41 + Math.sin(t * 0.5) * 0.03).toFixed(2)} GHz`;
  scanOut.textContent = (0.42 + 0.1 * Math.sin(t * 1.3)).toFixed(2);
  gainOut.textContent = (0.86 + 0.08 * Math.sin(t * 3.7)).toFixed(2);

  camera.position.x = Math.sin(t * 0.09) * 0.5;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
