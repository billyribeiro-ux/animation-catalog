import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.62;
const WAVE_AMP = 0.96;
const SEG_X = 112;
const SEG_Y = 72;
const PRINT_W = 4.18;
const PRINT_H = 2.61;
const SHEET_W = 4.44;
const SHEET_H = 2.82;
const PLATE_Y = 0.28;
const PLATE_SRC = '/assets/abstract-05.jpg';

const canvas = document.getElementById('gl');
const track = document.getElementById('track');
const stateText = document.getElementById('stateText');
const crestText = document.getElementById('crestText');
const settleText = document.getElementById('settleText');
const kickerText = document.getElementById('kickerText');
const meterLabel = document.getElementById('meterLabel');
const meterFill = document.getElementById('meterFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Generate an authentic fine unbleached flax linen weave texture (zero checkerboard aliasing)
function buildLinenTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  let seed = 7719;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Precompute subtle yarn thickness variation per row & column
  const rowBias = new Float32Array(size);
  const colBias = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    rowBias[i] = (rand() - 0.5) * 14 + (rand() > 0.94 ? (rand() - 0.5) * 18 : 0);
    colBias[i] = (rand() - 0.5) * 14 + (rand() > 0.94 ? (rand() - 0.5) * 18 : 0);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const checker = ((x >> 1) + (y >> 1)) & 1;
      const thread = checker ? rowBias[y] : colBias[x];
      const fine = (rand() - 0.5) * 9;
      const baseR = 236 + thread * 0.45 + fine * 0.45;
      const baseG = 228 + thread * 0.42 + fine * 0.42;
      const baseB = 212 + thread * 0.38 + fine * 0.38;
      img.data[i] = Math.max(180, Math.min(255, baseR));
      img.data[i + 1] = Math.max(170, Math.min(250, baseG));
      img.data[i + 2] = Math.max(155, Math.min(238, baseB));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 6);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 40);
camera.position.set(0.24, -2.65, 6.25);
camera.lookAt(0.0, 0.08, 0.0);

const heightGLSL = `
  float clothWave(vec2 uv, float prog) {
    float p = clamp(prog, 0.0, 1.0);
    // Ballistic wave crest travels decisively left -> right across the plate
    float travel = pow(p, 0.88);
    float crest = mix(0.24, 1.42, travel);
    float decay = 1.0 - smoothstep(0.42, 0.92, p);
    float midKeep = mix(1.0, 0.44, smoothstep(0.0, 0.54, p));

    float width = mix(0.22, 0.145, travel);
    float d = (uv.x - crest) / width;
    float bell = exp(-d * d);

    // Sleek secondary wake following behind the traveling crest
    float wakePos = crest - 0.28;
    float dw = (uv.x - wakePos) / 0.13;
    float wake = 0.26 * exp(-dw * dw) * sin((uv.x - wakePos) * 16.0);

    // Sculptural diagonal snap folds radiating from the left snap edge
    float edgeTaper = 0.48 + 0.52 * sin(uv.y * 3.14159265);
    float snapDist = length(vec2(uv.x * 1.15, (uv.y - 0.48) * 1.25));
    float fold = sin(uv.y * 16.5 + uv.x * 5.2 - p * 5.0) * 0.135 * exp(-snapDist * 0.95) * (0.45 + bell);
    float crossRipple = sin(uv.y * 9.0 - uv.x * 7.2 + p * 3.6) * 0.085 * bell;

    // Dramatic upward snap billow at the leading left edge so the print peeks underneath
    float snapLift = (1.0 - smoothstep(0.0, 0.34, uv.x)) * (1.0 - smoothstep(0.0, 0.36, p)) * 0.54 * (0.68 + 0.32 * sin(uv.y * 5.4 + 0.6));

    float raw = (bell * 0.92 * edgeTaper + wake + fold + crossRipple) * ${WAVE_AMP.toFixed(2)} * (decay * 0.62 + midKeep * 0.52) + snapLift;
    return max(0.0, raw * (1.0 - smoothstep(0.84, 1.0, p)));
  }
`;

// Underlying crisp archival print mesh with soft analytical shadow from the cloth above
const printUniforms = {
  uMap: { value: null },
  uProg: { value: 0 },
};

const printMat = new THREE.ShaderMaterial({
  uniforms: printUniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform float uProg;
    varying vec2 vUv;
    ${heightGLSL}
    void main() {
      vec3 tex = texture2D(uMap, vUv).rgb;
      float hAbove = clothWave(vUv, uProg);
      float hLit = clothWave(clamp(vUv + vec2(-0.08, 0.06), 0.0, 1.0), uProg);
      float shadowAmt = clamp((hAbove * 0.62 + hLit * 1.05) * 0.78, 0.0, 0.66) * (1.0 - smoothstep(0.82, 1.0, uProg));
      vec3 col = tex * (1.0 - shadowAmt * 0.75);
      // Thin crisp museum print border
      float b = smoothstep(0.0, 0.010, vUv.x) * smoothstep(1.0, 0.990, vUv.x) * smoothstep(0.0, 0.014, vUv.y) * smoothstep(1.0, 0.986, vUv.y);
      col = mix(vec3(0.93, 0.90, 0.85), col, b);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const printMesh = new THREE.Mesh(new THREE.PlaneGeometry(PRINT_W, PRINT_H, 1, 1), printMat);
printMesh.position.set(0, PLATE_Y, 0.0);
scene.add(printMesh);

// Dark walnut/charcoal mounting board underneath print for edge thickness
const boardMesh = new THREE.Mesh(
  new THREE.BoxGeometry(PRINT_W + 0.14, PRINT_H + 0.14, 0.09),
  new THREE.MeshBasicMaterial({ color: 0x0b0907 })
);
boardMesh.position.set(0, PLATE_Y, -0.055);
scene.add(boardMesh);

// Soft tabletop shadow cast underneath the mounted plate
const tableShadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uProg: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uProg;
    varying vec2 vUv;
    void main() {
      vec2 d = abs(vUv - 0.5) * 2.0;
      float m = smoothstep(0.98, 0.58, max(d.x, d.y));
      float extra = (1.0 - uProg) * 0.22 * smoothstep(0.76, 0.14, vUv.x);
      gl_FragColor = vec4(0.015, 0.012, 0.01, (m * 0.58 + extra));
    }
  `,
});
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(PRINT_W * 1.38, PRINT_H * 1.42), tableShadowMat);
shadowPlane.position.set(0.22, PLATE_Y - 0.16, -0.11);
scene.add(shadowPlane);

// Billowing unbleached flax linen sheet
const linenTex = buildLinenTexture();
const clothUniforms = {
  uMap: { value: null },
  uLinen: { value: linenTex },
  uProg: { value: 0 },
};

const clothMat = new THREE.ShaderMaterial({
  uniforms: clothUniforms,
  transparent: true,
  side: THREE.DoubleSide,
  vertexShader: `
    uniform float uProg;
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying float vHeight;
    varying vec2 vPrintUv;
    ${heightGLSL}
    void main() {
      vUv = uv;
      float h = clothWave(uv, uProg);
      vHeight = h;

      float eps = 0.012;
      float hR = clothWave(vec2(min(1.0, uv.x + eps), uv.y), uProg);
      float hL = clothWave(vec2(max(0.0, uv.x - eps), uv.y), uProg);
      float hU = clothWave(vec2(uv.x, min(1.0, uv.y + eps)), uProg);
      float hD = clothWave(vec2(uv.x, max(0.0, uv.y - eps)), uProg);

      float dx = (hR - hL) / (2.0 * eps * ${SHEET_W.toFixed(2)});
      float dy = (hU - hD) / (2.0 * eps * ${SHEET_H.toFixed(2)});
      vec3 n = normalize(vec3(-dx, -dy, 1.0));
      vNormalDir = normalize(normalMatrix * n);

      vec3 pos = position;
      // Draw the billowing cloth gently inward while arching high
      float bunch = (1.0 - smoothstep(0.0, 0.55, uv.x)) * h * 0.22;
      pos.x += bunch;
      pos.z += 0.016 + h;

      vPrintUv = vec2(pos.x / ${PRINT_W.toFixed(2)}, pos.y / ${PRINT_H.toFixed(2)}) + 0.5;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    uniform sampler2D uLinen;
    uniform float uProg;
    varying vec2 vUv;
    varying vec3 vNormalDir;
    varying float vHeight;
    varying vec2 vPrintUv;

    void main() {
      vec3 n = gl_FrontFacing ? normalize(vNormalDir) : -normalize(vNormalDir);

      // Smooth fine flax linen texture with zero low-frequency plaid aliasing
      vec3 clothBase = texture2D(uLinen, vUv).rgb;

      // Raking warm studio key light + cool ambient fill + sculptural fold contrast
      vec3 lightKey = normalize(vec3(-0.74, 0.36, 0.56));
      vec3 lightFill = normalize(vec3(0.55, -0.45, 0.68));
      float diffKey = max(0.0, dot(n, lightKey));
      float diffFill = max(0.0, dot(n, lightFill));
      float spec = pow(max(0.0, dot(reflect(-lightKey, n), vec3(0.0, 0.0, 1.0))), 18.0) * 0.14;
      float rim = pow(1.0 - max(0.0, n.z), 2.2) * 0.28;

      // Rich sculptural shading across billowing folds and troughs
      float foldAO = clamp(0.68 + smoothstep(0.0, 0.42, vHeight) * 0.24 + diffKey * 0.22, 0.62, 1.06);
      vec3 litLinen = clothBase * (0.30 + 0.72 * diffKey + 0.26 * diffFill) * foldAO;
      litLinen += vec3(1.0, 0.94, 0.85) * (spec + rim * (0.28 + vHeight * 0.8));

      // Subtle warm print glow bleeding through lifted backlit flax (kept subtle at p = 0 so linen reads unmistakably)
      vec2 pUv = clamp(vPrintUv, 0.0, 1.0);
      float insidePrint = step(0.0, vPrintUv.x) * step(vPrintUv.x, 1.0) * step(0.0, vPrintUv.y) * step(vPrintUv.y, 1.0);
      vec3 printCol = texture2D(uMap, pUv).rgb;
      float warmSSS = insidePrint * (0.06 + 0.10 * smoothstep(0.06, 0.55, vHeight)) * (1.0 - smoothstep(0.45, 0.9, uProg));
      litLinen = mix(litLinen, litLinen * (0.86 + 0.28 * printCol) + printCol * 0.08, warmSSS);

      // Clean selvage hem border stitched around perimeter of the flax sheet
      float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float hemLine = smoothstep(0.022, 0.019, edgeDist) * smoothstep(0.014, 0.017, edgeDist);
      litLinen = mix(litLinen, vec3(0.64, 0.56, 0.46), hemLine * 0.52);

      // Contact-sheet reveal: ONLY where the cloth has landed flat on the print does the photograph shine crisply through
      float landed = (1.0 - smoothstep(0.02, 0.17, vHeight)) * smoothstep(0.16, 0.72, uProg) * insidePrint;
      float fullSettle = smoothstep(0.62, 0.98, uProg) * insidePrint;
      float reveal = clamp(landed * 0.88 + fullSettle * 0.95, 0.0, 1.0);

      // Keep crisp woven flax selvage border visible even when settled flat
      float hemKeep = smoothstep(0.036, 0.012, edgeDist);
      vec3 finalCol = mix(litLinen, mix(printCol, litLinen, 0.02), reveal * (1.0 - hemKeep));

      // Maintain rich opacity when cloth is lifted or at perimeter hem; clear cleanly onto print when flat
      float crestOpacity = smoothstep(0.04, 0.16, vHeight);
      float flatAlpha = mix(0.98, 0.08, reveal * (1.0 - hemKeep));
      float alpha = clamp(max(flatAlpha, max(crestOpacity * 0.98, hemKeep * 0.96)), 0.0, 0.99);

      gl_FragColor = vec4(finalCol, alpha);
    }
  `,
});

const clothMesh = new THREE.Mesh(new THREE.PlaneGeometry(SHEET_W, SHEET_H, SEG_X, SEG_Y), clothMat);
clothMesh.position.set(0, PLATE_Y, 0.0);
scene.add(clothMesh);

let currentP = 0;

function updateHUD(p) {
  meterFill.style.transform = `scaleX(${p.toFixed(4)})`;
  meterLabel.textContent = `Wave ${String(Math.round(p * 100)).padStart(2, '0')}%`;
  settleText.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;

  const crestMeters = Math.max(0, (1 - Math.pow(p, 0.92)) * 0.62);
  crestText.textContent = `${crestMeters.toFixed(2)}m`;

  if (p < 0.34) {
    kickerText.textContent = '01 / Snap Release';
    stateText.textContent = 'Billow';
  } else if (p < 0.78) {
    kickerText.textContent = '02 / Wave Flattening';
    stateText.textContent = 'Rolling';
  } else {
    kickerText.textContent = '03 / Settled Sheet';
    stateText.textContent = 'Flat';
  }
}

function render(p) {
  currentP = THREE.MathUtils.clamp(p, 0, 1);
  printUniforms.uProg.value = currentP;
  clothUniforms.uProg.value = currentP;
  tableShadowMat.uniforms.uProg.value = currentP;
  updateHUD(currentP);
  renderer.render(scene, camera);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  // Fit comfortably inside studio margin at both 1280x720 and narrow cards
  const zFit = camera.aspect < 1.55 ? 6.25 * (1.55 / Math.max(0.75, camera.aspect)) : 6.25;
  camera.position.z = zFit;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  render(currentP);
}

const loader = new THREE.TextureLoader();
loader.load(PLATE_SRC, (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  printUniforms.uMap.value = tex;
  clothUniforms.uMap.value = tex;

  resize();
  window.addEventListener('resize', resize);

  const proxy = { p: 0 };
  if (reducedMotion) {
    ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => render(self.progress),
    });
    render(0);
  } else {
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
      },
      onUpdate: () => render(proxy.p),
    });
    render(0);
  }
});
