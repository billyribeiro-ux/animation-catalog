/**
 * WebGL texture melt transition.
 *
 * Triggering the transition drives a 0..1 progress uniform across a custom displacement
 * shader. Multi-scale noise columns create uneven gravity-weighted melt fronts that stretch
 * the outgoing image downward like liquid wax while revealing the incoming plate beneath a
 * luminous molten boundary.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.6; // seconds for the full melt transition
const DRIP_STRETCH = 0.42; // downward viscous sag applied to the melting texture
const COLUMN_FREQ = 3.2; // horizontal frequency of vertical melt rivulets
const HEAT_SWIRL = 0.085; // lateral refraction wobble along the molten seam
const SEAM_SOFTNESS = 0.11; // width of the blending band between outgoing and incoming plates
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const PLATES = [
  { title: 'Amber Dunes', subtitle: 'Ochre Terrain · 1978' },
  { title: 'Chroma Meridian', subtitle: 'Iridescent Field · 1984' },
  { title: 'Orbital Studies', subtitle: 'Concentric Rings · 1991' },
];

const stage = document.querySelector('[data-stage]');
const plateImgs = [...document.querySelectorAll('[data-plate]')];
const noiseImg = document.querySelector('[data-noise]');
const meltBtn = document.querySelector('[data-melt]');
const titleEl = document.querySelector('[data-title]');
const subtitleEl = document.querySelector('[data-subtitle]');
const counterEl = document.querySelector('[data-counter]');
const statusEl = document.querySelector('[data-status]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function makeTexture(img, repeat = false) {
  const tex = new THREE.Texture(img);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  const ready = () => {
    tex.needsUpdate = true;
    renderer.render(scene, camera);
  };
  if (img.complete && img.naturalWidth > 0) ready();
  else img.addEventListener('load', ready, { once: true });
  return tex;
}

const textures = plateImgs.map((img) => makeTexture(img, false));
const noiseTex = makeTexture(noiseImg, true);

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uNoise: { value: noiseTex },
  uProgress: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uDrip: { value: DRIP_STRETCH },
  uColFreq: { value: COLUMN_FREQ },
  uSwirl: { value: HEAT_SWIRL },
  uSoftness: { value: SEAM_SOFTNESS },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform sampler2D uNoise;
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec2 uImageSize;
    uniform float uDrip;
    uniform float uColFreq;
    uniform float uSwirl;
    uniform float uSoftness;

    varying vec2 vUv;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float screenAspect = res.x / max(res.y, 1.0);
      float imgAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (screenAspect > imgAspect) {
        scale.y = imgAspect / screenAspect;
      } else {
        scale.x = screenAspect / imgAspect;
      }
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 uv = coverUv(vUv, uRes, uImageSize);

      // Elongated vertical noise columns form uneven downward-dripping melt tongues.
      float colLow = texture2D(uNoise, vec2(vUv.x * uColFreq, vUv.y * 0.45 + uProgress * 0.35)).r;
      float colHigh = texture2D(uNoise, vec2(vUv.x * uColFreq * 2.3 + 0.37, vUv.y * 1.15 - uProgress * 0.25)).r;
      float detail = texture2D(uNoise, vUv * 2.6 + vec2(0.0, uProgress * 0.65)).r;
      float meltPattern = colLow * 0.58 + colHigh * 0.28 + detail * 0.14;

      // Gravity bias: melt initiates along upper ridges and cascades downward.
      float gravityField = (1.0 - vUv.y) * 0.62 + meltPattern * 0.52;
      float front = mix(-0.18, 1.32, uProgress);
      float mixMask = smoothstep(front - uSoftness, front + uSoftness, gravityField);
      // 1 = incoming revealed, 0 = outgoing remaining
      float reveal = 1.0 - mixMask;

      // Active viscous zone peaks along the melting seam.
      float seam = sin(clamp(reveal, 0.0, 1.0) * 3.14159265);
      float activeEnv = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);

      // Outgoing texture sags downward and stretches like heated paint before dissolving.
      float sag = uProgress * uDrip * (0.35 + meltPattern * 0.95) * (0.4 + 0.6 * (1.0 - reveal));
      vec2 swirlOffset = vec2(
        (detail - 0.5) * uSwirl * (0.4 + seam * 1.4),
        sag
      );
      vec2 uvFrom = clamp(uv + swirlOffset, 0.002, 0.998);

      // Incoming texture settles upward with gentle liquid refraction along the seam.
      vec2 inShift = vec2(
        (colHigh - 0.5) * uSwirl * 1.35 * (1.0 - reveal) * activeEnv,
        -(1.0 - reveal) * uDrip * 0.32 * (0.3 + colLow)
      );
      vec2 uvTo = clamp(uv + inShift, 0.002, 0.998);

      // Subtle chromatic separation along the molten liquid ridge.
      float chroma = seam * 0.016 * activeEnv;
      vec3 colFrom = vec3(
        texture2D(uFrom, clamp(uvFrom + vec2(chroma, 0.0), 0.002, 0.998)).r,
        texture2D(uFrom, uvFrom).g,
        texture2D(uFrom, clamp(uvFrom - vec2(chroma, 0.0), 0.002, 0.998)).b
      );
      vec3 colTo = vec3(
        texture2D(uTo, clamp(uvTo - vec2(chroma * 0.7, 0.0), 0.002, 0.998)).r,
        texture2D(uTo, uvTo).g,
        texture2D(uTo, clamp(uvTo + vec2(chroma * 0.7, 0.0), 0.002, 0.998)).b
      );

      vec3 col = mix(colFrom, colTo, reveal);

      // Glossy thermal ridge highlight along the dripping frontier.
      float gloss = pow(seam, 1.6) * (0.55 + 0.45 * detail) * activeEnv;
      col += vec3(0.98, 0.62, 0.34) * gloss * 0.38;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let currentIndex = 0;
let activeTween = null;

function setPlateCopy(index) {
  const plate = PLATES[index];
  titleEl.textContent = plate.title;
  subtitleEl.textContent = plate.subtitle;
  counterEl.textContent = `Plate 0${index + 1} / 0${PLATES.length}`;
}

function triggerMelt() {
  if (activeTween && activeTween.isActive()) return;
  const nextIndex = (currentIndex + 1) % PLATES.length;
  uniforms.uFrom.value = textures[currentIndex];
  uniforms.uTo.value = textures[nextIndex];
  uniforms.uProgress.value = 0;

  let swappedCopy = false;
  const proxy = { t: 0 };

  activeTween = gsap.to(proxy, {
    t: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      uniforms.uProgress.value = proxy.t;
      const pct = String(Math.round(proxy.t * 100)).padStart(2, '0');
      statusEl.textContent = proxy.t < 0.99 ? `Melting surface · ${pct}%` : 'Settled · 100%';
      if (!swappedCopy && proxy.t >= 0.48) {
        swappedCopy = true;
        setPlateCopy(nextIndex);
      }
      renderer.render(scene, camera);
    },
    onComplete() {
      currentIndex = nextIndex;
      uniforms.uFrom.value = textures[currentIndex];
      uniforms.uProgress.value = 0;
      statusEl.textContent = 'Viscosity ready · 00%';
      renderer.render(scene, camera);
    },
  });
}

meltBtn.addEventListener('click', triggerMelt);

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
