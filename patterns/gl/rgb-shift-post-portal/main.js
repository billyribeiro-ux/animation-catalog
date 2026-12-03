/**
 * Radial RGB-shift post pass over a torus portal.
 *
 * Pass 1 renders the portal scene — an emissive torus ring, a swirling disc behind it and
 * drifting wireframe shards — into a render target. Pass 2 samples that buffer once per
 * channel: each channel's UV is pushed outward along the direction from screen centre by an
 * amount that pulses on concentric rings, so waves of chromatic splitting travel outward from
 * the portal while the scene itself keeps spinning.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_AMOUNT = 0.022; // peak UV displacement of the red channel
const BASE_SHIFT = 0.003; // always-on split so the lens never fully resolves
const RING_COUNT = 26.0; // spatial frequency of the shift ripples
const RING_SPEED = 1.5; // how fast ripples travel outward
const SHIFT_RAMP = [0.06, 0.62]; // inner/outer radius where the shift fades in
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const shiftOut = document.querySelector('[data-shift]');
const ringOut = document.querySelector('[data-ring]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 5.4);

// Portal ring: unlit emissive with a travelling brightness pulse.
const ringMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vObjPos;
    void main() {
      vObjPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uTime;
    varying vec3 vObjPos;
    void main() {
      float angle = atan(vObjPos.y, vObjPos.x);
      float pulse = 0.6 + 0.4 * sin(angle * 3.0 - uTime * 2.4);
      vec3 col = mix(vec3(1.0, 0.24, 0.55), vec3(1.0, 0.55, 0.85), pulse);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const portal = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.17, 24, 120), ringMaterial);
scene.add(portal);

// Swirl disc inside the portal.
const discMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      float r = length(c) * 2.0;
      float a = atan(c.y, c.x);
      float spiral = sin(a * 3.0 + r * 9.0 - uTime * 2.1);
      float glow = pow(1.0 - clamp(r, 0.0, 1.0), 1.7);
      vec3 col = mix(
        vec3(0.04, 0.02, 0.09),
        mix(vec3(1.0, 0.35, 0.66), vec3(0.35, 0.72, 1.0), 0.5 + 0.5 * spiral),
        glow * (0.5 + 0.34 * spiral)
      );
      gl_FragColor = vec4(col, glow);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const disc = new THREE.Mesh(new THREE.CircleGeometry(1.72, 64), discMaterial);
disc.position.z = -0.15;
scene.add(disc);

// Wireframe shards drifting behind the portal give the shift depth cues.
const shards = [];
for (let i = 0; i < 6; i++) {
  const shard = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.TetrahedronGeometry(0.34 + (i % 3) * 0.14)),
    new THREE.LineBasicMaterial({ color: i % 2 ? '#5f7fd8' : '#d85f8f', transparent: true, opacity: 0.7 })
  );
  shard.userData = {
    angle: (i / 6) * Math.PI * 2,
    radius: 3.2 + (i % 4) * 1.1,
    z: -3.5 - (i % 5) * 1.4,
    spin: 0.4 + (i % 3) * 0.25,
  };
  shards.push(shard);
  scene.add(shard);
}

const halo = new THREE.Mesh(
  new THREE.TorusGeometry(2.5, 0.03, 8, 120),
  new THREE.MeshBasicMaterial({ color: '#38d0ff', transparent: true, opacity: 0.5 })
);
scene.add(halo);

let renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);

// Pass 2: radial channel split with outward-travelling ripples.
const shiftMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTex: { value: renderTarget.texture },
    uTime: { value: 0 },
    uAmount: { value: SHIFT_AMOUNT },
    uBase: { value: BASE_SHIFT },
    uRings: { value: RING_COUNT },
    uSpeed: { value: RING_SPEED },
    uRamp: { value: new THREE.Vector2(...SHIFT_RAMP) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uTex;
    uniform float uTime;
    uniform float uAmount;
    uniform float uBase;
    uniform float uRings;
    uniform float uSpeed;
    uniform vec2 uRamp;

    varying vec2 vUv;

    void main() {
      vec2 fromC = vUv - 0.5;
      float dist = length(fromC);
      vec2 dir = dist > 0.0001 ? fromC / dist : vec2(0.0);

      // Concentric pulses of shift strength travelling outward from the centre.
      float wave = 0.5 + 0.5 * sin(dist * uRings - uTime * uSpeed * 2.0);
      float ramp = smoothstep(uRamp.x, uRamp.y, dist);
      float amt = uBase + uAmount * wave * ramp;

      float r = texture2D(uTex, vUv + dir * amt * 1.45).r;
      float g = texture2D(uTex, vUv + dir * amt * 0.9).g;
      float b = texture2D(uTex, vUv + dir * amt * 0.4).b;
      vec3 col = vec3(r, g, b);
      gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
    }
  `,
});

const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shiftMaterial));

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();

  ringMaterial.uniforms.uTime.value = t;
  discMaterial.uniforms.uTime.value = t;
  disc.rotation.z = t * 0.1;

  portal.rotation.z = t * 0.18;
  halo.rotation.z = -t * 0.12;
  halo.material.opacity = 0.35 + 0.2 * Math.sin(t * 1.8);

  shards.forEach((shard, i) => {
    const u = shard.userData;
    shard.position.set(Math.cos(u.angle + t * 0.12) * u.radius, Math.sin(u.angle + t * 0.1) * u.radius * 0.6, u.z + Math.sin(t * 0.4 + i) * 0.5);
    shard.rotation.x = t * u.spin;
    shard.rotation.y = t * u.spin * 0.8;
  });

  camera.position.z = 5.4 + Math.sin(t * 0.35) * 0.22;

  const waveNow = 0.5 + 0.5 * Math.sin(t * RING_SPEED * 2.0);
  shiftOut.textContent = (BASE_SHIFT + SHIFT_AMOUNT * waveNow).toFixed(4);
  ringOut.textContent = String(Math.round(RING_COUNT));

  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderTarget.setSize(window.innerWidth, window.innerHeight);
  shiftMaterial.uniforms.uTex.value = renderTarget.texture;
});
