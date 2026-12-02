/**
 * Fake subsurface scattering. A carved wax-stone blob is lit by a single orbiting lamp. The
 * material wraps the diffuse term past the terminator and adds a transmission lobe —
 * pow(clamp(dot(view, -(light + normal * distortion))), power) * scale — so light bleeds
 * through the silhouette exactly where a dense translucent solid would glow. A value-noise
 * speckle varies the thickness, and a visible lamp sprite orbits with the light.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 0.55; // radians per second of the lamp behind the stone
const WRAP = 0.62; // how far the diffuse term wraps past the terminator
const DISTORTION = 0.38; // how strongly surface normals bend the transmission ray
const TRANSMISSION_POWER = 2.2; // tightness of the transmission lobe
const TRANSMISSION_SCALE = 1.9; // overall glow strength
const SPEC_POWER = 42.0; // tightness of the lamp's specular reflection
const SPECK_SCALE = 15.0; // frequency of the thickness speckle
const STONE_X = 0.7; // where the stone sits on the table
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lampDot = document.querySelector('[data-lamp-dot]');
const lampEl = document.querySelector('[data-lamp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#130b07');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.15, 5.8);

// The stone: a sphere with a hand-carved lump pushed into its vertices.
const stoneGeometry = new THREE.SphereGeometry(1.3, 96, 64);
{
  const position = stoneGeometry.attributes.position;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    n.copy(v).normalize();
    const bumps =
      Math.sin(n.x * 2.3 + 1.2) * 0.5 +
      Math.sin(n.y * 3.1 - 0.8) * 0.3 +
      Math.sin(n.z * 2.6 + 2.0) * 0.2;
    const lump = Math.sin(n.x * 1.1 + 0.4) * Math.sin(n.y * 0.9 + 1.3) * Math.sin(n.z * 1.2 - 0.5);
    v.addScaledVector(n, bumps * 0.09 + lump * 0.17);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  stoneGeometry.computeVertexNormals();
}

const stoneUniforms = {
  uTime: { value: 0 },
  uLightDir: { value: new THREE.Vector3(0, 0.4, 1).normalize() },
  uWrap: { value: WRAP },
  uDistortion: { value: DISTORTION },
  uPower: { value: TRANSMISSION_POWER },
  uScale: { value: TRANSMISSION_SCALE },
  uSpecPower: { value: SPEC_POWER },
  uSpeckScale: { value: SPECK_SCALE },
  uDeep: { value: new THREE.Color('#3f0e08') },
  uSurface: { value: new THREE.Color('#a04023') },
  uGlow: { value: new THREE.Color('#ffcf9a') },
};
const stone = new THREE.Mesh(
  stoneGeometry,
  new THREE.ShaderMaterial({
    uniforms: stoneUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vObj = position;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightDir;
      uniform float uWrap;
      uniform float uDistortion;
      uniform float uPower;
      uniform float uScale;
      uniform float uSpecPower;
      uniform float uSpeckScale;
      uniform vec3 uDeep;
      uniform vec3 uSurface;
      uniform vec3 uGlow;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      float vhash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(vhash(i), vhash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(vhash(i + vec3(0.0, 1.0, 0.0)), vhash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(vhash(i + vec3(0.0, 0.0, 1.0)), vhash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(vhash(i + vec3(0.0, 1.0, 1.0)), vhash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
          f.z
        );
      }
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vView);
        vec3 L = normalize(uLightDir);
        float ndl = dot(N, L);

        // Wrapped diffuse: the terminator slides toward the shadow side.
        float diff = pow(clamp((ndl + uWrap) / (1.0 + uWrap), 0.0, 1.0), 1.25);

        // Transmission: the view ray bent by the surface normal, aimed back at the light.
        vec3 bent = normalize(L + N * uDistortion);
        float speck = 0.78 + 0.22 * vnoise(vObj * uSpeckScale);
        float trans = pow(clamp(dot(V, -bent), 0.0, 1.0), uPower) * uScale * speck;

        float spec = pow(max(dot(reflect(-L, N), V), 0.0), uSpecPower) * step(0.0, ndl);

        vec3 col = uDeep * (0.5 + 0.5 * ndl);
        col += uSurface * diff;
        col += uGlow * trans;
        col += vec3(1.0, 0.88, 0.75) * spec * 0.3;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
stone.position.set(STONE_X, 0.1, 0);
scene.add(stone);

// The lamp itself: a small billboarded ember orbiting with the light.
const lampUniforms = { uTime: { value: 0 } };
const lamp = new THREE.Mesh(
  new THREE.PlaneGeometry(2.6, 2.6),
  new THREE.ShaderMaterial({
    uniforms: lampUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float core = smoothstep(0.16, 0.09, r);
        float fall = exp(-r * r * 4.5);
        float flicker = 0.9 + 0.06 * sin(uTime * 7.3) * sin(uTime * 3.1);
        vec3 col = mix(vec3(1.0, 0.6, 0.26), vec3(1.0, 0.87, 0.6), clamp(core + fall * 0.4, 0.0, 1.0));
        float a = (core * 0.95 + fall * 0.5) * flicker;
        gl_FragColor = vec4(col * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
scene.add(lamp);

// A dark table disc grounds the stone; flat colours, so nothing fights the lamp.
const table = new THREE.Mesh(
  new THREE.CircleGeometry(5.4, 48),
  new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color('#221409') },
      uOuter: { value: new THREE.Color('#140b07') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        vec3 col = mix(uInner, uOuter, smoothstep(0.15, 0.85, r));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
table.rotation.x = -Math.PI / 2;
table.position.set(STONE_X, -1.72, 0);
scene.add(table);

const lampDir = new THREE.Vector3();
const lampPos = new THREE.Vector3();
const stoneCenter = new THREE.Vector3(STONE_X, 0.1, 0);
renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  // The lamp sweeps side to side BEHIND the stone (negative z), so its light grazes the
  // silhouette and the transmission lobe bleeds around the edge toward the viewer.
  const angle = t * ORBIT_SPEED + 0.7;
  lampPos.set(
    stoneCenter.x + Math.sin(angle) * 3.4,
    0.55 + 0.35 * Math.sin(angle * 0.7),
    -2.4 - Math.cos(angle) * 0.9
  );
  lampDir.copy(lampPos).sub(stoneCenter).normalize();
  stoneUniforms.uLightDir.value.copy(lampDir);
  stoneUniforms.uTime.value = t;
  lampUniforms.uTime.value = t;
  lamp.position.copy(lampPos);
  lamp.lookAt(camera.position);
  camera.lookAt(STONE_X, 0.05, 0);

  const deg = Math.round(((angle * 180) / Math.PI % 360 + 360) % 360);
  lampDot.style.transform = `rotate(${deg}deg) translateY(-34px)`;
  lampEl.textContent = `${String(deg).padStart(3, '0')}°`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
