/**
 * Caustics pool floor: animated underwater light caustics projected across a dark tiled
 * ceramic pool floor in perspective using dual-layer wave interference and RGB dispersion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SPEED = 1.35; // animation speed of the dual-layer water interference
const CAUSTIC_SCALE = 1.85; // spatial scale of the projected light web
const TILE_GRID = 10.0; // density of ceramic tiles across the pool floor
const DISPERSION = 0.032; // chromatic offset between RGB caustic channels
const CAUSTIC_INTENSITY = 1.45; // brightness multiplier for refracted light filaments
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04131c');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 7.2, 7.6);
camera.lookAt(0, -0.3, -1.2);

const poolMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uCausticScale: { value: CAUSTIC_SCALE },
    uTileGrid: { value: TILE_GRID },
    uDispersion: { value: DISPERSION },
    uIntensity: { value: CAUSTIC_INTENSITY },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uCausticScale;
    uniform float uTileGrid;
    uniform float uDispersion;
    uniform float uIntensity;

    varying vec2 vUv;
    varying vec3 vWorldPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    vec2 hash22(vec2 p) {
      float n = sin(dot(p, vec2(41.0, 289.0)));
      return fract(vec2(262144.0, 32768.0) * n);
    }

    // Animated cellular Voronoi wave ridge returning bright filaments along cell boundaries
    float cellularCaustic(vec2 p, float t) {
      vec2 n = floor(p);
      vec2 f = fract(p);
      float minDist = 8.0;
      float secondDist = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          o = 0.5 + 0.44 * sin(t + 6.2831853 * o);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < minDist) {
            secondDist = minDist;
            minDist = d;
          } else if (d < secondDist) {
            secondDist = d;
          }
        }
      }
      float d1 = sqrt(minDist);
      float d2 = sqrt(secondDist);
      // Sharp luminous web where two refracted wave cells converge
      float ridge = exp(-abs(d2 - d1) * 9.5);
      float glow = pow(clamp(d1, 0.0, 1.0), 2.4) * 0.65;
      return clamp(ridge * 0.92 + glow * 0.55, 0.0, 1.4);
    }

    // Dual-layer counter-drifting wave interference combining rotated refraction sheets
    float dualCaustic(vec2 uv, float t) {
      mat2 rot = mat2(0.766, -0.642, 0.642, 0.766);
      vec2 warp = vec2(
        sin(uv.y * 2.1 + t * 0.9) * 0.16,
        cos(uv.x * 1.9 - t * 0.8) * 0.16
      );
      vec2 p1 = (uv + warp) * uCausticScale + vec2(t * 0.48, -t * 0.28);
      vec2 p2 = (rot * (uv - warp * 0.8)) * (uCausticScale * 1.24) + vec2(-t * 0.42, t * 0.36);

      float c1 = cellularCaustic(p1, t * 1.25);
      float c2 = cellularCaustic(p2, t * 1.15 + 2.3);

      // Constructive interference boosts bright junctions while keeping troughs dark
      return clamp(c1 * 0.52 + c2 * 0.48 + c1 * c2 * 0.95, 0.0, 2.2);
    }

    void main() {
      vec2 floorCoord = vWorldPos.xz * 0.34;
      vec2 refractOffset = vec2(
        sin(floorCoord.y * 3.1 + uTime * 1.55) * 0.024,
        cos(floorCoord.x * 2.8 - uTime * 1.35) * 0.024
      );

      vec2 tileUv = (floorCoord + refractOffset) * uTileGrid;
      vec2 tileId = floor(tileUv);
      vec2 tileF = fract(tileUv);

      // Ceramic tile grout and micro-bevel shading
      float groutX = smoothstep(0.0, 0.048, tileF.x) * smoothstep(1.0, 0.952, tileF.x);
      float groutY = smoothstep(0.0, 0.048, tileF.y) * smoothstep(1.0, 0.952, tileF.y);
      float tileMask = groutX * groutY;

      float tileTone = hash21(tileId);
      vec3 darkSlate = mix(vec3(0.022, 0.095, 0.135), vec3(0.048, 0.158, 0.208), tileTone);
      vec3 groutCol = vec3(0.008, 0.036, 0.056);
      float bevel = 0.86 + 0.18 * (1.0 - tileF.y) + 0.08 * tileF.x;
      vec3 baseTile = mix(groutCol, darkSlate * bevel, tileMask);

      // Chromatically dispersed RGB caustic sampling
      vec2 cUv = floorCoord * 0.95;
      float cR = dualCaustic(cUv + vec2(uDispersion, 0.0), uTime);
      float cG = dualCaustic(cUv, uTime);
      float cB = dualCaustic(cUv - vec2(uDispersion, uDispersion * 0.7), uTime);

      // Crisp aqua-cyan caustic filaments with subtle prismatic fringe
      vec3 causticLight = vec3(
        pow(cR, 1.85) * 0.52,
        pow(cG, 1.65) * 0.96,
        pow(cB, 1.55) * 1.15
      ) * uIntensity;

      // Hot sun-glint specular nodes where dual layers constructively peak
      float peak = smoothstep(0.92, 1.75, cG);
      causticLight += vec3(0.84, 0.98, 1.0) * peak * 0.92;

      // Overhead sunlight pool falloff and underwater depth absorption
      float radial = length(vWorldPos.xz * vec2(0.058, 0.072) - vec2(0.02, -0.08));
      float poolGlow = exp(-radial * radial * 1.15);
      float depthFog = smoothstep(23.0, 4.0, length(vWorldPos.xz));

      vec3 lit = baseTile * (0.58 + 0.68 * poolGlow);
      lit += causticLight * (0.34 + 0.88 * poolGlow) * (0.35 + 0.65 * tileMask);

      vec3 deepWater = vec3(0.012, 0.068, 0.102);
      vec3 finalCol = mix(deepWater, lit, depthFog);

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(42, 42, 1, 1), poolMaterial);
floorMesh.rotation.x = -Math.PI / 2;
scene.add(floorMesh);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 * WAVE_SPEED + 1.4;
  poolMaterial.uniforms.uTime.value = t;
  const deg = Math.round(((t * 57.3) % 360 + 360) % 360);
  phaseEl.textContent = `WAVE PHASE ${String(deg).padStart(3, '0')}°`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
