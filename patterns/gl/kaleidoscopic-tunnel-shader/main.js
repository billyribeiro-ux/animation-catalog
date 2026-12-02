/**
 * Kaleidoscopic tunnel shader: a full-screen fragment shader mapping screen coordinates into
 * polar mirrored sectors that fold geometric rings inward with hue rotation and depth fog.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SYMMETRY_FOLDS = 8.0; // number of mirrored kaleidoscopic sectors
const TUNNEL_SPEED = 1.65; // inward travel speed of geometric rings
const TWIST_AMOUNT = 0.52; // helical rotation along tunnel depth
const HUE_SPEED = 0.18; // spectral hue rotation speed
const FOG_DENSITY = 1.65; // exponential depth fog falloff toward the center
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const depthEl = document.querySelector('[data-depth]');
const hueEl = document.querySelector('[data-hue]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uFolds: { value: SYMMETRY_FOLDS },
    uSpeed: { value: TUNNEL_SPEED },
    uTwist: { value: TWIST_AMOUNT },
    uHueSpeed: { value: HUE_SPEED },
    uFog: { value: FOG_DENSITY },
  },
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uFolds;
    uniform float uSpeed;
    uniform float uTwist;
    uniform float uHueSpeed;
    uniform float uFog;

    vec3 cosineSpectrum(float t) {
      vec3 a = vec3(0.52, 0.48, 0.56);
      vec3 b = vec3(0.48, 0.45, 0.44);
      vec3 c = vec3(1.0, 1.0, 1.0);
      vec3 d = vec3(0.05, 0.36, 0.68);
      return a + b * cos(6.2831853 * (c * t + d));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      // Slight gentle camera sway around the tunnel axis
      uv += vec2(sin(uTime * 0.65), cos(uTime * 0.5)) * 0.045;

      float radius = length(uv);
      float angle = atan(uv.y, uv.x);

      // Inverse radial depth creates the perspective tunnel projection
      float invR = 1.0 / (radius + 0.065);
      float zTravel = invR * 0.62 + uTime * uSpeed;

      // Twist angle gently with depth and time, then fold into mirrored kaleidoscopic slices
      float twisted = angle + invR * uTwist * 0.25 + sin(uTime * 0.42) * 0.45;
      float sector = 6.2831853 / uFolds;
      float folded = abs(mod(twisted + sector * 0.5, sector) - sector * 0.5);
      float normSector = folded / (sector * 0.5);

      // Build geometric lattice in folded polar space (rings + diagonal facets + chevrons)
      vec2 tunnelUv = vec2(normSector * 3.0, zTravel);
      vec2 cell = fract(tunnelUv) - 0.5;
      vec2 cellId = floor(tunnelUv);

      // Geometric ring ribs and diamond facets
      float ringDist = abs(fract(zTravel * 0.5) - 0.5);
      float ringGlow = exp(-ringDist * 14.0);

      float diamond = abs(cell.x) + abs(cell.y);
      float facetEdge = smoothstep(0.49, 0.42, diamond) - smoothstep(0.38, 0.31, diamond);
      float innerLine = exp(-abs(diamond - 0.28) * 26.0);

      // Chevron pulse folding inward
      float chevronWave = abs(fract(zTravel * 0.5 + normSector * 0.45) - 0.5);
      float chevronLine = exp(-chevronWave * 19.0);

      // Spoke ribs along sector mirror boundaries
      float spoke = exp(-min(normSector, 1.0 - normSector) * 16.0);

      // Smooth hue rotation across tunnel depth and sector index
      float huePhase = zTravel * 0.14 + normSector * 0.22 + uTime * uHueSpeed;
      vec3 primaryCol = cosineSpectrum(huePhase);
      vec3 accentCol = cosineSpectrum(huePhase + 0.35);

      // Facet interior shading
      float facetFill = (0.14 + 0.12 * sin(cellId.y * 1.7 + cellId.x * 2.3 + uTime)) * smoothstep(0.52, 0.2, diamond);

      vec3 surface = primaryCol * (facetFill + facetEdge * 0.72 + ringGlow * 0.95);
      surface += accentCol * (chevronLine * 0.85 + innerLine * 0.55);
      surface += mix(vec3(0.95, 0.92, 1.0), primaryCol, 0.45) * (spoke * 0.48 + ringGlow * chevronLine * 0.7);

      // Depth fog swallowing distant rings into a luminous abyssal core
      float depthFog = exp(-invR * 0.14 * uFog);
      vec3 fogCol = vec3(0.032, 0.024, 0.075) + cosineSpectrum(uTime * uHueSpeed + 0.5) * 0.08;
      vec3 col = mix(fogCol, surface, clamp(depthFog, 0.0, 1.0));

      // Subtle core glow right at the vanishing point
      float core = exp(-radius * 7.5);
      col += mix(vec3(0.85, 0.75, 1.0), accentCol, 0.6) * core * 0.48;

      // Soft outer vignette so typography remains crisp at the edges
      float vig = smoothstep(1.38, 0.42, radius);
      col *= (0.58 + 0.42 * vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 1.2;
  material.uniforms.uTime.value = t;
  depthEl.textContent = `Z +${(t * TUNNEL_SPEED * 4.2).toFixed(2).padStart(5, '0')}`;
  const deg = Math.round(((t * HUE_SPEED * 360) % 360 + 360) % 360);
  hueEl.textContent = `HUE ${String(deg).padStart(3, '0')}°`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
