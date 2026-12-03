/**
 * Triplanar Lava Cracks Pulse.
 *
 * A rocky displaced basalt sphere textured purely in object space via triplanar-blended 2D
 * Voronoi edge cracks (F2 - F1). Slow traveling thermal waves sweep across the sphere,
 * pulsing the fissures from deep crimson to incandescent amber-white with zero UV pole seams.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CRACK_SCALE = 2.65; // spatial frequency of triplanar Voronoi basalt plates
const CRACK_WIDTH = 0.095; // baseline thickness of the glowing magma fissures
const WAVE_SPEED = 1.65; // speed of the slow thermal pulse waves sweeping across the globe
const WAVE_FREQ = 1.55; // spatial frequency of the traveling brightness waves
const ROTATION_SPEED = 0.28; // turntable rotation speed in radians per second
const SPHERE_OFFSET_X = 1.45; // offsets sphere right to frame left editorial copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const waveEl = document.querySelector('[data-wave]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0706');

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 0.35, 9.2);
camera.lookAt(0, 0, 0);

const basaltUniforms = {
  uTime: { value: 0 },
  uCrackScale: { value: CRACK_SCALE },
  uCrackWidth: { value: CRACK_WIDTH },
  uWaveSpeed: { value: WAVE_SPEED },
  uWaveFreq: { value: WAVE_FREQ },
};

const basaltMat = new THREE.ShaderMaterial({
  uniforms: basaltUniforms,
  vertexShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vObjPos;
    varying vec3 vObjNormal;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    // Simple 3D trig displacement for subtle volcanic rock relief
    float rockRelief(vec3 p) {
      float n1 = sin(p.x * 2.4 + cos(p.y * 2.7)) * cos(p.z * 2.5 + sin(p.x * 2.1));
      float n2 = sin(p.x * 5.8 - p.z * 5.2) * cos(p.y * 6.1 + p.x * 4.4);
      return n1 * 0.085 + n2 * 0.028;
    }

    void main() {
      vec3 dir = normalize(position);
      float disp = rockRelief(dir * 1.4);
      vec3 displaced = position + dir * disp;

      vObjPos = displaced;
      vObjNormal = normalize(normal + dir * disp * 1.6);

      vec4 worldP = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = worldP.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * vObjNormal);

      gl_Position = projectionMatrix * viewMatrix * worldP;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uCrackScale;
    uniform float uCrackWidth;
    uniform float uWaveSpeed;
    uniform float uWaveFreq;

    varying vec3 vObjPos;
    varying vec3 vObjNormal;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    vec2 hash22(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    float vnoise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    // 2D Voronoi returning (edge distance F2 - F1, cell grain noise)
    vec2 voronoiCrack(vec2 x) {
      // Domain warp slightly so cracks look jagged and volcanic
      vec2 warp = vec2(vnoise2(x * 2.2), vnoise2(x * 2.2 + vec2(5.2, 1.3))) - 0.5;
      x += warp * 0.34;

      vec2 n = floor(x);
      vec2 f = fract(x);

      float d1 = 8.0;
      float d2 = 8.0;
      float cellId = 0.0;

      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            cellId = o.x;
          } else if (d < d2) {
            d2 = d;
          }
        }
      }
      float edge = sqrt(d2) - sqrt(d1);
      float grain = vnoise2(x * 6.5) * 0.6 + vnoise2(x * 14.0) * 0.4;
      return vec2(edge, grain * 0.7 + cellId * 0.3);
    }

    void main() {
      // Seamless triplanar blending weights from object-space surface normal
      vec3 blend = pow(abs(normalize(vObjNormal)), vec3(5.0));
      blend /= max(blend.x + blend.y + blend.z, 0.0001);

      vec2 sx = voronoiCrack(vObjPos.yz * uCrackScale);
      vec2 sy = voronoiCrack(vObjPos.zx * uCrackScale + vec2(3.7, 1.9));
      vec2 sz = voronoiCrack(vObjPos.xy * uCrackScale + vec2(7.1, 4.3));

      // Combine triplanar samples seamlessly
      float edgeDist = sx.x * blend.x + sy.x * blend.y + sz.x * blend.z;
      float rockGrain = sx.y * blend.x + sy.y * blend.y + sz.y * blend.z;

      // Secondary finer fracture network
      float fineX = voronoiCrack(vObjPos.yz * uCrackScale * 2.15 + vec2(9.2, 2.4)).x;
      float fineY = voronoiCrack(vObjPos.zx * uCrackScale * 2.15 + vec2(1.4, 8.1)).x;
      float fineZ = voronoiCrack(vObjPos.xy * uCrackScale * 2.15 + vec2(4.6, 5.7)).x;
      float fineEdge = fineX * blend.x + fineY * blend.y + fineZ * blend.z;

      // Slow thermal pulse waves sweeping across the basalt sphere
      vec3 waveAxis = normalize(vec3(0.75, 0.55, 0.36));
      float wave1 = 0.5 + 0.5 * sin(dot(vObjPos, waveAxis) * uWaveFreq - uTime * uWaveSpeed);
      float wave2 = 0.5 + 0.5 * sin(length(vObjPos.xy) * 1.9 - uTime * uWaveSpeed * 0.75 + 1.2);
      float pulse = mix(0.28, 1.45, pow(mix(wave1, wave2, 0.38), 1.6));

      // Compute primary + secondary crack masks widened slightly by the thermal pulse
      float wPrimary = uCrackWidth * (0.85 + 0.45 * pulse);
      float primaryCrack = 1.0 - smoothstep(0.0, wPrimary, edgeDist);
      float primaryCore = 1.0 - smoothstep(0.0, wPrimary * 0.38, edgeDist);

      float fineCrack = (1.0 - smoothstep(0.0, wPrimary * 0.45, fineEdge)) * 0.58 * pulse;
      float crackMask = clamp(primaryCrack + fineCrack, 0.0, 1.0);

      // Dark porous basalt lighting
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L1 = normalize(vec3(4.5, 5.2, 6.0));
      vec3 L2 = normalize(vec3(-5.0, -2.5, 2.0));

      float diff1 = max(0.0, dot(N, L1));
      float diff2 = max(0.0, dot(N, L2));
      vec3 H = normalize(L1 + V);
      float spec = pow(max(0.0, dot(N, H)), 28.0) * (0.28 + 0.35 * rockGrain);
      float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

      // Basalt crust color (matte charcoal-slate with subtle mineral variation)
      vec3 crustCol = mix(vec3(0.055, 0.052, 0.058), vec3(0.145, 0.132, 0.128), rockGrain);
      // Darken crust edges right next to fissures for charred contrast
      float scorch = 1.0 - smoothstep(wPrimary, wPrimary * 2.8, edgeDist);
      crustCol *= mix(1.0, 0.55, scorch);

      vec3 litCrust = crustCol * (0.34 + 1.05 * diff1 + 0.35 * diff2) + vec3(0.28, 0.24, 0.22) * spec;
      // Subtle molten under-glow bouncing along the rim
      litCrust += vec3(0.55, 0.14, 0.04) * fresnel * (0.35 + 0.45 * pulse);

      // Magma emission gradient: deep red -> fiery orange -> incandescent white-gold
      vec3 deepRed = vec3(0.75, 0.06, 0.01);
      vec3 brightOrange = vec3(1.85, 0.48, 0.05);
      vec3 whiteHot = vec3(2.8, 2.15, 0.95);

      float heat = clamp(primaryCore * 0.85 + crackMask * 0.45, 0.0, 1.0) * pulse;
      vec3 magma = mix(deepRed, brightOrange, smoothstep(0.1, 0.72, heat));
      magma = mix(magma, whiteHot, smoothstep(0.68, 1.28, heat));

      // Heat bleed halo onto immediately adjacent basalt ridges
      float halo = (1.0 - smoothstep(0.0, wPrimary * 2.4, edgeDist)) * 0.38 * pulse;
      vec3 finalCol = mix(litCrust, magma, crackMask) + vec3(1.1, 0.24, 0.03) * halo;

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(2.38, 24), basaltMat);
sphere.position.set(SPHERE_OFFSET_X, 0.05, 0);
scene.add(sphere);

// Subtle back-lit volcanic heat aura behind the sphere
const auraMesh = new THREE.Mesh(
  new THREE.SphereGeometry(2.92, 32, 32),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float rim = pow(max(0.0, dot(normalize(-vN), normalize(vV))), 3.4);
        float glow = 0.5 + 0.35 * sin(uTime * 1.65);
        gl_FragColor = vec4(vec3(1.0, 0.28, 0.05) * glow, rim * 0.42);
      }
    `,
  }),
);
auraMesh.position.copy(sphere.position);
scene.add(auraMesh);

// Rising glowing embers drifting around the basalt globe
const emberCount = 180;
const emberPos = new Float32Array(emberCount * 3);
const emberSeed = new Float32Array(emberCount);
let seed = 31;
const nextRand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < emberCount; i++) {
  const a = nextRand() * Math.PI * 2;
  const r = 2.65 + nextRand() * 2.8;
  emberPos[i * 3] = SPHERE_OFFSET_X + Math.cos(a) * r;
  emberPos[i * 3 + 1] = (nextRand() - 0.5) * 6.5;
  emberPos[i * 3 + 2] = Math.sin(a) * r * 0.85;
  emberSeed[i] = nextRand();
}
const emberGeo = new THREE.BufferGeometry();
emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 1));
const emberMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uTime;
    varying float vFlicker;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + 3.25 + uTime * (0.35 + aSeed * 0.55), 6.5) - 3.25;
      p.x += sin(uTime * 1.2 + aSeed * 18.0) * 0.18;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((20.0 + aSeed * 18.0) / max(-mv.z, 1.0), 1.8, 5.5);
      vFlicker = 0.5 + 0.5 * sin(uTime * 4.5 + aSeed * 40.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vFlicker;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r2 = dot(c, c);
      if (r2 > 0.25) discard;
      float a = exp(-r2 * 14.0) * (0.45 + 0.55 * vFlicker);
      gl_FragColor = vec4(1.0, 0.55, 0.16, a);
    }
  `,
});
scene.add(new THREE.Points(emberGeo, emberMat));

const startTime = performance.now();

function update(elapsed) {
  basaltUniforms.uTime.value = elapsed;
  auraMesh.material.uniforms.uTime.value = elapsed;
  emberMat.uniforms.uTime.value = elapsed;

  sphere.rotation.y = 0.4 + elapsed * ROTATION_SPEED;
  sphere.rotation.x = 0.22 + Math.sin(elapsed * 0.25) * 0.15;

  const deg = Math.round(((elapsed * WAVE_SPEED * 180) / Math.PI) % 360);
  const flux = 0.85 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * WAVE_SPEED));
  waveEl.textContent = `PULSE WAVE ${String(deg).padStart(3, '0')}° · ${flux.toFixed(2)}×`;

  renderer.render(scene, camera);
}

update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
