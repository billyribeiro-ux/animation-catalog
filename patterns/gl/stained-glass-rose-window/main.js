/**
 * Procedural polar-symmetry GLSL stained-glass rose window with Gothic black lead tracery,
 * textured jewel glass panes, and shifting volumetric cathedral light beams.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SYMMETRY_FOLDS = 12.0; // primary polar symmetry order of the rose window
const BEAM_SPEED = 0.78; // speed of the orbiting solar backlight and cathedral rays
const RAY_INTENSITY = 0.74; // strength of volumetric stained-glass god rays
const WINDOW_SCALE = 0.92; // viewport radius fraction occupied by the rose
const CENTER_SHIFT_X = -0.24; // offsets the rose rightward to balance left-column typography
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const azOut = document.querySelector('[data-az]');
const elOut = document.querySelector('[data-el]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uTime: { value: 0 },
  uFolds: { value: SYMMETRY_FOLDS },
  uBeamSpeed: { value: BEAM_SPEED },
  uRayIntensity: { value: RAY_INTENSITY },
  uScale: { value: WINDOW_SCALE },
  uShiftX: { value: CENTER_SHIFT_X },
  uPointer: { value: new THREE.Vector2(0, 0) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uFolds;
    uniform float uBeamSpeed;
    uniform float uRayIntensity;
    uniform float uScale;
    uniform float uShiftX;
    uniform vec2 uPointer;

    const float TWO_PI = 6.28318530718;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Jewel-toned cathedral stained glass palette indexed by cell hash.
    vec3 jewelPalette(float idx) {
      float m = mod(floor(idx), 6.0);
      if (m < 0.5) return vec3(0.92, 0.14, 0.24); // Chartres ruby
      if (m < 1.5) return vec3(0.11, 0.34, 0.96); // Deep cathedral sapphire
      if (m < 2.5) return vec3(0.98, 0.68, 0.14); // Molten amber gold
      if (m < 3.5) return vec3(0.10, 0.72, 0.54); // Emerald viridian
      if (m < 4.5) return vec3(0.56, 0.18, 0.88); // Royal amethyst
      return vec3(0.18, 0.66, 0.98);              // Celestial turquoise
    }

    // Evaluates the procedural stained-glass rose window color and lead-came mask at position p.
    vec4 evalRose(vec2 p, vec2 sunPos) {
      float r = length(p);
      float a = atan(p.y, p.x);

      // Slow counter-breathing shimmer in glass refraction, tracery stays architectural.
      float sectorAngle = TWO_PI / uFolds;
      float sectorIdx = floor((a + 3.14159265) / sectorAngle);
      float localA = mod(a + 3.14159265, sectorAngle) - 0.5 * sectorAngle;

      // Double-frequency outer tracery fold (24 cusps).
      float subAngle = sectorAngle * 0.5;
      float subIdx = floor((a + 3.14159265) / subAngle);
      float subA = mod(a + 3.14159265, subAngle) - 0.5 * subAngle;

      // Distance to concentric stone/lead rings.
      float ring0 = abs(r - 0.17);
      float ring1 = abs(r - 0.45);
      float ring2 = abs(r - 0.73);
      float ring3 = abs(r - 0.92);

      // Radial mullion spokes.
      float spokeMain = abs(localA) * r;
      float spokeSub = abs(subA) * r;

      // Pointed Gothic lancet petal arches inside ring 1 (0.17 .. 0.45).
      float petalCenterR = 0.31;
      float petalArch = abs(abs(localA) * r - 0.088 * sin(clamp((r - 0.17) / 0.28, 0.0, 1.0) * 3.14159265));

      // Twelve circular rosette medallions nested in ring 2 (0.45 .. 0.73).
      vec2 medLocal = vec2(r * cos(localA) - 0.59, r * sin(localA));
      float medDist = length(medLocal);
      float medRing = abs(medDist - 0.105);
      float medInner = abs(medDist - 0.048);
      // Four-petal quatrefoil cusp inside each medallion.
      float medAng = atan(medLocal.y, medLocal.x);
      float quatrefoil = abs(medDist - (0.072 + 0.022 * cos(medAng * 4.0)));

      // Outer trefoil cusp arches in ring 3 (0.73 .. 0.92).
      vec2 outerLocal = vec2(r * cos(subA) - 0.825, r * sin(subA));
      float outerMed = abs(length(outerLocal) - 0.068);

      // Combine lead cames by radial zone.
      float lead = 1e4;
      lead = min(lead, min(min(ring0, ring1), min(ring2, ring3)));

      if (r < 0.17) {
        lead = min(lead, spokeMain);
        lead = min(lead, abs(r - 0.085));
      } else if (r < 0.45) {
        lead = min(lead, spokeMain);
        lead = min(lead, petalArch);
        lead = min(lead, abs(r - 0.31));
      } else if (r < 0.73) {
        lead = min(lead, spokeMain);
        lead = min(lead, medRing);
        lead = min(lead, quatrefoil);
        lead = min(lead, medInner);
      } else if (r < 0.92) {
        lead = min(lead, spokeSub);
        lead = min(lead, outerMed);
        lead = min(lead, abs(r - 0.825));
      }

      // Stone masonry surround outside r = 0.92.
      float stoneMask = smoothstep(0.912, 0.935, r);
      float leadWidth = mix(0.011, 0.0145, smoothstep(0.4, 0.92, r));
      float leadMask = 1.0 - smoothstep(leadWidth * 0.55, leadWidth * 1.15, lead);

      // Determine glass cell ID for jewel coloring.
      float cellId = 0.0;
      if (r < 0.085) {
        cellId = 2.0; // golden central sun oculus
      } else if (r < 0.17) {
        cellId = mod(sectorIdx, 2.0) < 0.5 ? 0.0 : 2.0;
      } else if (r < 0.45) {
        float insidePetal = step(abs(localA) * r, 0.088 * sin(clamp((r - 0.17) / 0.28, 0.0, 1.0) * 3.14159265));
        cellId = insidePetal > 0.5 ? (mod(sectorIdx, 2.0) < 0.5 ? 0.0 : 1.0) : 2.0;
        if (r > 0.31 && insidePetal > 0.5) cellId = mod(sectorIdx + 1.0, 2.0) < 0.5 ? 4.0 : 5.0;
      } else if (r < 0.73) {
        if (medDist < 0.048) {
          cellId = 2.0;
        } else if (medDist < 0.105) {
          cellId = mod(sectorIdx, 3.0) < 0.5 ? 0.0 : (mod(sectorIdx, 3.0) < 1.5 ? 3.0 : 1.0);
        } else {
          cellId = mod(sectorIdx, 2.0) < 0.5 ? 1.0 : 4.0;
        }
      } else if (r < 0.92) {
        if (length(outerLocal) < 0.068) {
          cellId = mod(subIdx, 2.0) < 0.5 ? 2.0 : 0.0;
        } else {
          cellId = mod(subIdx, 3.0) < 0.5 ? 1.0 : (mod(subIdx, 3.0) < 1.5 ? 5.0 : 3.0);
        }
      }

      vec3 glassCol = jewelPalette(cellId);

      // Subtle antique blown-glass ripple and leaded bevel depth.
      float ripple = sin(p.x * 42.0 + sin(p.y * 34.0)) * 0.5 + 0.5;
      float ripple2 = sin((p.x - p.y) * 28.0 + hash21(vec2(sectorIdx, cellId)) * 6.0) * 0.5 + 0.5;
      float glassVar = mix(0.76, 1.18, ripple * 0.6 + ripple2 * 0.4);
      float edgeBevel = smoothstep(leadWidth * 1.1, leadWidth * 3.8, lead);
      glassCol *= glassVar * mix(0.52, 1.05, edgeBevel);

      // Moving solar backlight illuminating behind the stained glass.
      float sunDist = length(p - sunPos);
      float backlight = 0.55 + 1.45 * exp(-sunDist * sunDist * 2.1);
      // Warm cathedral sunlight tint boosts amber and highlights near the beam.
      vec3 litGlass = glassCol * backlight + vec3(1.0, 0.88, 0.64) * exp(-sunDist * sunDist * 6.5) * 0.48;

      // Carved gothic stone frame around the rose window.
      float archRib = smoothstep(0.03, 0.0, abs(r - 0.97));
      float stoneTex = 0.85 + 0.15 * sin(p.x * 55.0) * cos(p.y * 55.0);
      vec3 stoneCol = vec3(0.042, 0.038, 0.058) * stoneTex + vec3(0.09, 0.075, 0.07) * archRib;
      // Subtle rim glow cast by the window onto the inner carved stone bezel.
      stoneCol += vec3(0.28, 0.18, 0.12) * exp(-abs(r - 0.92) * 18.0) * (0.4 + 0.6 * exp(-sunDist * 1.5));

      float transmit = (1.0 - stoneMask) * (1.0 - leadMask);
      vec3 finalCol = mix(litGlass, vec3(0.015, 0.014, 0.02), leadMask);
      finalCol = mix(finalCol, stoneCol, stoneMask);

      return vec4(finalCol, transmit);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
      uv.x += uShiftX;
      vec2 p = uv / (uScale * 0.5);

      // Orbiting cathedral sun origin behind the rose window.
      float phase = uTime * uBeamSpeed + 0.55;
      vec2 sunPos = vec2(cos(phase) * 0.68, sin(phase * 0.82) * 0.54) + uPointer * 0.35;

      vec4 base = evalRose(p, sunPos);
      vec3 col = base.rgb;

      // Volumetric shifting cathedral light beams (radial screen-space crepuscular shafts).
      vec2 rayDir = (p - sunPos);
      vec3 shafts = vec3(0.0);
      float decay = 1.0;
      const int SAMPLES = 14;
      for (int i = 1; i <= SAMPLES; i++) {
        float frac = float(i) / float(SAMPLES);
        vec2 sampleP = p - rayDir * (frac * 0.46);
        vec4 s = evalRose(sampleP, sunPos);
        shafts += s.rgb * s.a * decay;
        decay *= 0.88;
      }
      shafts /= float(SAMPLES);

      // Directional angled sunbeam streaks streaming diagonally through the cathedral nave.
      float beamAngle = atan(p.y - sunPos.y, p.x - sunPos.x);
      float streak = 0.62 + 0.38 * sin(beamAngle * 18.0 + uTime * 0.9) * cos(beamAngle * 7.0 - uTime * 0.6);
      float radialFalloff = exp(-length(p - sunPos) * 0.68);
      col += shafts * uRayIntensity * (0.85 + 0.95 * streak) * (0.55 + 0.75 * radialFalloff);

      // Subtle atmospheric golden dust motes floating inside the light beam.
      vec2 dustGrid = p * 8.5 + vec2(uTime * 0.14, -uTime * 0.22);
      vec2 dgId = floor(dustGrid);
      vec2 dgF = fract(dustGrid) - 0.5;
      float mote = smoothstep(0.16, 0.02, length(dgF - (vec2(hash21(dgId), hash21(dgId + 7.1)) - 0.5) * 0.55));
      float twinkle = 0.5 + 0.5 * sin(uTime * 3.0 + hash21(dgId) * 20.0);
      col += vec3(1.0, 0.88, 0.62) * mote * twinkle * radialFalloff * 0.26;

      // Filmic highlight compression so stained glass glows richly without clipping flat.
      col = col / (1.0 + col * 0.34);
      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.94)), 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = -(e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.05;
  smY += (ptrY - smY) * 0.05;

  uniforms.uTime.value = elapsed;
  uniforms.uPointer.value.set(smX, smY);

  const phase = elapsed * BEAM_SPEED + 0.55;
  const azDeg = (((phase * 180) / Math.PI) % 360 + 360) % 360;
  const elDeg = Math.round(Math.sin(phase * 0.82) * 38);
  azOut.textContent = `${Math.round(azDeg).toString().padStart(3, '0')}°`;
  elOut.textContent = `${elDeg >= 0 ? '+' : '-'}${Math.abs(elDeg).toString().padStart(2, '0')}°`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
