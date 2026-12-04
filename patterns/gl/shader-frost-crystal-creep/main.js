/**
 * Ice-crystal frost creep advancing inward from viewport edges with optical refraction.
 *
 * Scroll drives a crystalline freezing front from the perimeter toward the center.
 * Layered Voronoi crystal facets and dendritic FBM ice needles compute perturbed surface
 * normals that refract and scatter a twilight alpine panorama behind the glass.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CRYSTAL_SCALE = 14.0; // density of Voronoi ice-crystal facets across the pane
const REFRACTION_STRENGTH = 0.055; // UV bend caused by faceted crystal surface normals
const FROST_TINT = 0.42; // icy white-blue scattering veil inside thick frost
const SCRUB = 0.85; // seconds the freezing front lags behind scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempReadout = document.querySelector('[data-temp]');
const fillBar = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uProgress: { value: 0.16 },
    uScale: { value: CRYSTAL_SCALE },
    uRefract: { value: REFRACTION_STRENGTH },
    uTint: { value: FROST_TINT },
    uLightDir: { value: new THREE.Vector2(0.45, 0.55) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec2 uResolution;
    uniform float uProgress;
    uniform float uScale;
    uniform float uRefract;
    uniform float uTint;
    uniform vec2 uLightDir;
    varying vec2 vUv;

    vec2 hash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
        mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        s += vnoise(p) * a;
        p = p * 2.08 + vec2(3.1, 7.4);
        a *= 0.5;
      }
      return s;
    }

    // Returns vec4(edgeDist, cellRand, normalX, normalY) for crystalline Voronoi facets.
    vec4 voronoiCrystal(vec2 x) {
      vec2 n = floor(x);
      vec2 f = fract(x);

      float md1 = 8.0;
      float md2 = 8.0;
      vec2 bestVec = vec2(0.0);
      vec2 bestCell = vec2(0.0);

      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < md1) {
            md2 = md1;
            md1 = d;
            bestVec = r;
            bestCell = n + g;
          } else if (d < md2) {
            md2 = d;
          }
        }
      }
      float edge = sqrt(md2) - sqrt(md1);
      float cellVal = hash12(bestCell);
      vec2 facetDir = normalize(bestVec + vec2(0.0001));
      return vec4(edge, cellVal, facetDir.x, facetDir.y);
    }

    // Warm alpine twilight panorama + glowing aurora & cabin light behind the windowpane.
    vec3 evalTwilightScene(vec2 uv) {
      vec3 zenith  = vec3(0.04, 0.09, 0.19);
      vec3 midSky  = vec3(0.11, 0.25, 0.42);
      vec3 horizon = vec3(0.95, 0.52, 0.28);
      vec3 col = mix(horizon, midSky, smoothstep(0.28, 0.62, uv.y));
      col = mix(col, zenith, smoothstep(0.56, 0.96, uv.y));

      // Glowing arctic aurora ribbons arching across the upper sky.
      float auroraWave = sin(uv.x * 5.2 + fbm(uv * 3.5) * 2.8) * 0.11 + 0.72;
      float auroraBand = exp(-abs(uv.y - auroraWave) * 9.5) * smoothstep(0.45, 0.85, uv.y);
      col += vec3(0.16, 0.86, 0.72) * auroraBand * 0.46;

      // Crisp distant alpine peaks silhouetted against the warm twilight glow.
      float peak1 = 0.34 + sin(uv.x * 7.0 + 0.5) * 0.08 + abs(sin(uv.x * 15.0 - 0.8)) * 0.055;
      float peak2 = 0.25 + sin(uv.x * 5.4 + 2.4) * 0.065 + abs(cos(uv.x * 11.5)) * 0.045;

      float inFar = 1.0 - smoothstep(peak1 - 0.004, peak1 + 0.004, uv.y);
      float inNear = 1.0 - smoothstep(peak2 - 0.004, peak2 + 0.004, uv.y);

      vec3 farMtn = mix(vec3(0.09, 0.16, 0.28), vec3(0.26, 0.36, 0.52), smoothstep(0.24, peak1, uv.y));
      vec3 nearMtn = mix(vec3(0.04, 0.08, 0.16), vec3(0.14, 0.22, 0.36), smoothstep(0.10, peak2, uv.y));

      col = mix(col, farMtn, inFar);
      col = mix(col, nearMtn, inNear);

      // Warm golden fjord reflection & distant village cabin lights along the shoreline.
      float water = 1.0 - smoothstep(0.15, 0.165, uv.y);
      vec3 waterCol = mix(vec3(0.05, 0.11, 0.21), vec3(0.68, 0.38, 0.24), exp(-abs(uv.x - 0.52) * 3.2) * 0.75);
      col = mix(col, waterCol, water);

      // Pinpoint warm amber lights scattered across the valley to sparkle through refracting ice.
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        vec2 lp = vec2(0.18 + fi * 0.13 + sin(fi * 4.1) * 0.03, 0.17 + fract(fi * 0.37) * 0.06);
        float ld = length((uv - lp) * vec2(1.7, 1.0));
        col += vec3(1.0, 0.76, 0.38) * exp(-ld * 24.0) * 0.75;
      }

      return col;
    }

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 uv = vUv;
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

      // Distance inward from viewport borders (corners freeze first, edges follow).
      vec2 edgeD = abs(uv - 0.5) * 2.0; // 0 at center, 1 at border
      float boxEdge = max(edgeD.x, edgeD.y);
      float cornerBias = length(edgeD) * 0.62;
      float borderField = mix(boxEdge, cornerBias, 0.52);

      // Radial dendritic ice-fern structure growing inward from the frame.
      float angle = atan(p.y, p.x);
      float fern = fbm(vec2(angle * 3.8 + fbm(p * 5.0) * 1.4, length(p) * 9.5));
      float fineDendrite = fbm(p * 26.0 + vec2(fern * 2.5));

      // Two-scale Voronoi crystal facets for crisp jagged ice geometry.
      vec4 vLarge = voronoiCrystal(p * uScale + vec2(fern * 0.65));
      vec4 vSmall = voronoiCrystal(p * uScale * 2.6 + vec2(vLarge.z, vLarge.w) * 0.4);

      float crystalRidge = (1.0 - smoothstep(0.0, 0.16, vLarge.x)) * 0.65
                         + (1.0 - smoothstep(0.0, 0.20, vSmall.x)) * 0.45;
      float crystalPattern = fern * 0.36 + fineDendrite * 0.18 + vLarge.y * 0.16 + crystalRidge * 0.14;

      // Advance freezing front inward with scroll progress (0.15 -> 0.94).
      float freezeReach = mix(0.28, 1.24, uProgress);
      float frostSigned = (borderField + crystalPattern * 0.62) - (1.28 - freezeReach);

      float frostMask = smoothstep(-0.04, 0.18, frostSigned);
      float denseFrost = smoothstep(0.10, 0.44, frostSigned);
      float activeFront = smoothstep(-0.06, 0.04, frostSigned) * (1.0 - smoothstep(0.04, 0.20, frostSigned));

      // Faceted ice crystal surface normal driving strong optical refraction.
      vec2 facetNormal = normalize(
        vec2(vLarge.z, vLarge.w) * 0.65 +
        vec2(vSmall.z, vSmall.w) * 0.35 +
        vec2(fineDendrite - 0.5, fern - 0.5) * 0.45 +
        vec2(0.0001)
      );

      vec2 refractedUv = uv + facetNormal * uRefract * frostMask * (0.65 + 0.55 * crystalRidge);

      // 5-tap frosted scattering blur inside thicker ice while center stays razor sharp.
      vec3 clearCol = evalTwilightScene(uv);
      float blurR = 0.0065 * frostMask + 0.011 * denseFrost;
      vec3 frostedScene = evalTwilightScene(refractedUv) * 0.36;
      frostedScene += evalTwilightScene(refractedUv + vec2( blurR,  blurR)) * 0.16;
      frostedScene += evalTwilightScene(refractedUv + vec2(-blurR,  blurR)) * 0.16;
      frostedScene += evalTwilightScene(refractedUv + vec2( blurR, -blurR)) * 0.16;
      frostedScene += evalTwilightScene(refractedUv + vec2(-blurR, -blurR)) * 0.16;

      // Blend clear window with refracted/scattered ice.
      vec3 col = mix(clearCol, frostedScene, frostMask);

      // Icy crystalline scattering tint + bright frosted ridges.
      vec3 iceTint = mix(vec3(0.66, 0.86, 0.98), vec3(0.92, 0.97, 1.0), crystalRidge);
      col = mix(col, iceTint, denseFrost * uTint + crystalRidge * frostMask * 0.24);

      // Specular crystalline glints along Voronoi facet edges and the active freezing front.
      vec3 surfN = normalize(vec3(facetNormal * 0.72, 0.68));
      vec3 lightVec = normalize(vec3(uLightDir.x - 0.5, uLightDir.y - 0.3, 0.8));
      float spec = pow(max(0.0, dot(surfN, lightVec)), 16.0);
      float sparkle = spec * (0.45 + 0.85 * crystalRidge) * frostMask;

      col += vec3(0.84, 0.95, 1.0) * sparkle * 0.78;
      col += vec3(0.75, 0.92, 1.0) * activeFront * (0.28 + 0.45 * crystalRidge);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const state = { progress: 0 };

function renderState() {
  const p = state.progress;
  material.uniforms.uProgress.value = p;

  const tempC = 1.4 - p * 20.2;
  const sign = tempC >= 0 ? '+' : '';
  tempReadout.textContent = `${sign}${tempC.toFixed(1)} °C`;
  gsap.set(fillBar, { scaleX: 0.14 + p * 0.86 });

  renderer.render(scene, camera);
}

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: renderState,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('pointermove', (event) => {
  material.uniforms.uLightDir.value.set(
    event.clientX / window.innerWidth,
    1.0 - event.clientY / window.innerHeight
  );
  renderState();
});

renderState();

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  material.uniforms.uResolution.value.set(w, h);
  renderState();
});
