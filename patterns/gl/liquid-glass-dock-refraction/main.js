import { Renderer, Program, Mesh, Triangle } from 'ogl';

// Tunable constants mirrored in pattern.json knobs
const DOCK_HALF_W = 0.21; // ~42% viewport width capsule
const DOCK_HALF_H = 0.056; // crisp floating pill proportion
const DOCK_CENTER_Y = 0.36; // normalized from bottom (0.64 from top -> clear below copy)
const REFRACTION_STRENGTH = 0.072;
const CHROMA_SPREAD = 0.014;
const BEND_PULL = 0.058;

const canvas = document.getElementById('gl-canvas');
const dockZone = document.querySelector('.dock-zone');
const iconNodes = Array.from(document.querySelectorAll('.dock-icon'));
const hudState = document.getElementById('hud-state');
const hudBend = document.getElementById('hud-bend');
const hudHx = document.getElementById('hud-hx');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new Renderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'default',
  dpr: Math.min(window.devicePixelRatio || 1, 1.5),
});
const gl = renderer.gl;
gl.clearColor(0.953, 0.937, 0.969, 1);

const vertexShader = /* glsl */ `
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uPointer; // normalized 0..1 from bottom-left
  uniform float uHover;  // 0 = idle, 1 = actively hovering

  const float DOCK_CX = 0.5;
  const float DOCK_CY = ${DOCK_CENTER_Y.toFixed(3)};
  const float HALF_W = ${DOCK_HALF_W.toFixed(3)};
  const float HALF_H = ${DOCK_HALF_H.toFixed(3)};
  const float REFRACT_AMP = ${REFRACTION_STRENGTH.toFixed(4)};
  const float CHROMA = ${CHROMA_SPREAD.toFixed(4)};
  const float BEND_AMP = ${BEND_PULL.toFixed(4)};

  float sdCapsuleBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Smooth elastic liquid-glass bend: warps capsule coordinate space toward uPointer
  vec2 warpDockCoord(vec2 p, float aspect) {
    vec2 dockCenter = vec2(DOCK_CX, DOCK_CY);
    vec2 rel = p - dockCenter;
    rel.x *= aspect;

    vec2 ptr = (uPointer - dockCenter) * vec2(aspect, 1.0);

    // Distance along capsule to pointer decides which section bows most strongly
    vec2 closestOnAxis = vec2(clamp(ptr.x, -HALF_W * aspect * 0.92, HALF_W * aspect * 0.92), 0.0);
    float alongDist = length(rel - closestOnAxis);
    float influence = exp(-alongDist * alongDist / 0.052) * uHover;

    // Pull vector bends rim toward the pointer (strong vertical bow + subtle horizontal lean)
    vec2 pullDir = ptr - closestOnAxis;
    float pullLen = length(pullDir);
    vec2 cappedPull = pullLen > 0.001 ? (pullDir / pullLen) * min(pullLen, 0.24) : vec2(0.0);

    // Add gentle radial pinch/bulge right under the pointer for liquid lens thickness
    float directDist = length(rel - ptr);
    float bulge = exp(-directDist * directDist / 0.018) * uHover;

    vec2 warped = rel - cappedPull * (influence * BEND_AMP * 4.4);
    warped -= (rel - ptr) * bulge * 0.14;
    return warped;
  }

  float dockSdf(vec2 p, float aspect) {
    vec2 q = warpDockCoord(p, aspect);
    return sdCapsuleBox(q, vec2(HALF_W * aspect, HALF_H), HALF_H * 0.98);
  }

  // High-contrast structured coral, violet, and teal ribbon-blobs field
  // Crisp ribbon stripes make Snell's-law refraction and chromatic fringes unmistakable!
  vec3 fieldColor(vec2 uv, float t) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    // Luminous airy pearl base so black icons & white glass rim read crisply
    vec3 col = vec3(0.955, 0.942, 0.972);

    // Flowing organic domain distortion
    vec2 w = p;
    w.x += sin(p.y * 5.2 + t * 0.45) * 0.085 + cos(p.x * 3.1 - t * 0.35) * 0.04;
    w.y += cos(p.x * 4.6 - t * 0.38) * 0.075 + sin(p.y * 3.8 + t * 0.30) * 0.035;

    // Color palette: rich coral, royal violet, vivid lagoon teal
    vec3 coral  = vec3(0.99, 0.34, 0.27);
    vec3 coralB = vec3(1.00, 0.54, 0.35);
    vec3 violet = vec3(0.39, 0.19, 0.92);
    vec3 lilac  = vec3(0.62, 0.33, 0.98);
    vec3 teal   = vec3(0.04, 0.65, 0.64);
    vec3 aqua   = vec3(0.14, 0.80, 0.76);

    // Large drifting blobs positioned directly behind and framing the dock (y = -0.14)
    float bCoral = exp(-dot(w - vec2(-0.34 + sin(t * 0.32) * 0.06, -0.10 + cos(t * 0.28) * 0.04),
                            w - vec2(-0.34 + sin(t * 0.32) * 0.06, -0.10 + cos(t * 0.28) * 0.04)) * 5.8);
    float bViolet = exp(-dot(w - vec2(0.02 + cos(t * 0.25) * 0.07, -0.12 + sin(t * 0.34) * 0.04),
                             w - vec2(0.02 + cos(t * 0.25) * 0.07, -0.12 + sin(t * 0.34) * 0.04)) * 5.2);
    float bTeal = exp(-dot(w - vec2(0.36 + sin(t * 0.29 + 1.2) * 0.06, -0.09 + cos(t * 0.31) * 0.04),
                           w - vec2(0.36 + sin(t * 0.29 + 1.2) * 0.06, -0.09 + cos(t * 0.31) * 0.04)) * 5.6);

    // Secondary counter-blobs for lush vertical depth
    float bTopV = exp(-dot(w - vec2(-0.56, 0.24), w - vec2(-0.56, 0.24)) * 3.8);
    float bTopT = exp(-dot(w - vec2(0.58, 0.22), w - vec2(0.58, 0.22)) * 3.8);

    col = mix(col, mix(coral, coralB, smoothstep(-0.3, 0.3, w.x)), smoothstep(0.16, 0.85, bCoral) * 0.92);
    col = mix(col, mix(violet, lilac, smoothstep(-0.2, 0.2, w.y)), smoothstep(0.14, 0.82, bViolet) * 0.90);
    col = mix(col, mix(teal, aqua, smoothstep(-0.25, 0.35, w.x)), smoothstep(0.15, 0.84, bTeal) * 0.92);
    col = mix(col, lilac, smoothstep(0.18, 0.9, bTopV) * 0.42);
    col = mix(col, aqua, smoothstep(0.18, 0.9, bTopT) * 0.38);

    // Crisp diagonal ribbon bands across the dock corridor so refraction visibly bends edges!
    float bandCoord = w.x * 1.15 - w.y * 2.4 + sin(w.x * 4.2 + t * 0.4) * 0.16;
    float r1 = smoothstep(0.065, 0.015, abs(bandCoord + 0.34));
    float r2 = smoothstep(0.055, 0.012, abs(bandCoord - 0.08));
    float r3 = smoothstep(0.065, 0.015, abs(bandCoord - 0.48));
    float rFine = smoothstep(0.014, 0.004, abs(fract(bandCoord * 4.5) - 0.5)) *
                  smoothstep(-0.38, -0.05, p.y) * (1.0 - smoothstep(0.08, 0.36, p.y));

    col = mix(col, vec3(1.0, 0.31, 0.24), r1 * 0.82);
    col = mix(col, vec3(0.35, 0.13, 0.88), r2 * 0.78);
    col = mix(col, vec3(0.01, 0.60, 0.58), r3 * 0.82);
    col = mix(col, vec3(1.0, 0.99, 1.0), rFine * 0.45);

    // Subtle soft contrast ribbon contour lines running horizontally behind dock
    float horizonStripe = smoothstep(0.018, 0.005, abs(w.y + 0.145 + sin(w.x * 6.0) * 0.025));
    col = mix(col, vec3(1.0, 1.0, 1.0), horizonStripe * 0.52);

    // Keep upper sky airy for crisp editorial headline typography
    float topFade = smoothstep(0.06, 0.42, p.y);
    col = mix(col, vec3(0.96, 0.948, 0.978), topFade * 0.45);

    return col;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    float t = uTime;

    vec3 bg = fieldColor(uv, t);

    // Signed distance to bent liquid-glass dock capsule
    float d = dockSdf(uv, aspect);

    // Soft floating drop shadow directly underneath capsule (offset slightly downward)
    float dShadow = dockSdf(uv + vec2(0.0, 0.018), aspect);
    float shadowMask = exp(-max(dShadow, 0.0) * 32.0) * 0.28 + exp(-max(dShadow, 0.0) * 11.0) * 0.11;
    vec3 shadowTint = mix(vec3(0.18, 0.14, 0.28), vec3(0.06, 0.18, 0.22), smoothstep(0.3, 0.7, uv.x));
    vec3 outCol = mix(bg, shadowTint, shadowMask * smoothstep(-0.01, 0.02, d));

    // Inside the refractive glass capsule (smooth antialiased edge)
    float aa = max(1.5 / max(uResolution.y, 1.0), 0.0016);
    float inside = 1.0 - smoothstep(-aa, aa, d);

    if (inside > 0.001) {
      // Compute surface gradient of bent SDF via central differences for accurate meniscus normal
      float eps = 0.0022;
      float dx = dockSdf(uv + vec2(eps, 0.0), aspect) - dockSdf(uv - vec2(eps, 0.0), aspect);
      float dy = dockSdf(uv + vec2(0.0, eps), aspect) - dockSdf(uv - vec2(0.0, eps), aspect);
      vec2 grad = normalize(vec2(dx, dy) + vec2(1e-6));

      // Meniscus bevel profile: flat inner crown, steeply curving outer rim
      float bevelW = HALF_H * 0.78;
      float edgeFactor = clamp(1.0 - (-d) / bevelW, 0.0, 1.0);
      float curve = pow(edgeFactor, 1.85);

      // 3D outward surface normal along the curved glass dome
      vec3 norm = normalize(vec3(grad * curve * 1.15, sqrt(max(0.06, 1.0 - curve * curve * 0.82))));
      vec3 viewDir = vec3(0.0, 0.0, 1.0);

      // True Snell's-law refraction with RGB dispersion (R=1.44, G=1.50, B=1.58)
      vec3 rayR = refract(-viewDir, norm, 1.0 / 1.44);
      vec3 rayG = refract(-viewDir, norm, 1.0 / 1.50);
      vec3 rayB = refract(-viewDir, norm, 1.0 / 1.58);

      // Boost refraction near curved rim and under pointer hover
      float lensGain = (0.45 + curve * 1.75) * (1.0 + uHover * 0.35);
      vec2 offR = rayR.xy * (REFRACT_AMP * lensGain + CHROMA * (0.5 + curve * 1.5));
      vec2 offG = rayG.xy * (REFRACT_AMP * lensGain);
      vec2 offB = rayB.xy * (REFRACT_AMP * lensGain - CHROMA * (0.5 + curve * 1.5));

      // Aspect-correct refracted UV offsets
      vec2 corr = vec2(1.0 / aspect, 1.0);
      vec3 refrCol;
      refrCol.r = fieldColor(uv + offR * corr, t).r;
      refrCol.g = fieldColor(uv + offG * corr, t).g;
      refrCol.b = fieldColor(uv + offB * corr, t).b;

      // Subtle glossy optical glass body wash so dark icons keep crisp legibility
      vec3 glassBody = mix(refrCol, vec3(1.0, 0.995, 1.0), 0.34 - curve * 0.14);

      // Thin iridescent chromatic rim dispersion glow right along the meniscus lip
      float rimBand = smoothstep(0.56, 0.96, edgeFactor) * (1.0 - smoothstep(0.985, 1.0, edgeFactor));
      vec3 fringe = vec3(
        smoothstep(-0.3, 0.7, grad.x) * 0.95 + 0.15,
        0.55 + 0.35 * sin(grad.y * 3.14),
        smoothstep(0.4, -0.6, grad.x) * 0.98 + 0.18
      );
      glassBody += fringe * rimBand * (0.28 + uHover * 0.24);

      // Pointer-dragged directional specular highlight along the bent capsule bevel!
      vec2 idleLightXY = vec2(0.0, 0.68);
      vec2 ptrRel = (uPointer - vec2(DOCK_CX, DOCK_CY)) * vec2(aspect, 1.0);
      vec2 ptrLightXY = normalize(ptrRel + vec2(0.0, 0.24)) * 0.86;
      vec2 lightXY = mix(idleLightXY, ptrLightXY, uHover);
      vec3 lightDir = normalize(vec3(lightXY, 0.72));

      vec3 halfVec = normalize(lightDir + viewDir);
      float specTight = pow(max(dot(norm, halfVec), 0.0), 42.0);
      float specWide = pow(max(dot(norm, halfVec), 0.0), 8.0);

      // Localized proximity sheen tracking pointer X along the capsule top/bottom lip
      float ptrXProx = exp(-pow(((uv.x - uPointer.x) * aspect) / 0.14, 2.0)) * uHover;
      float idleTopRim = smoothstep(0.2, 0.95, norm.y) * smoothstep(0.60, 0.96, edgeFactor) * (1.0 - uHover * 0.45);

      // Crisp Fresnel white glass rim encircling entire capsule
      float fresnel = pow(1.0 - max(dot(norm, viewDir), 0.0), 2.9);
      float outerCrisp = smoothstep(0.009, 0.001, abs(d + 0.002));
      float innerHairline = smoothstep(0.0055, 0.001, abs(d + 0.0095));

      glassBody += vec3(1.0) * (
        fresnel * 0.46 +
        outerCrisp * (0.76 + ptrXProx * 0.24) +
        innerHairline * 0.26 +
        idleTopRim * 0.48 +
        specWide * (0.20 + uHover * 0.22) +
        specTight * (0.55 + uHover * 0.55) +
        ptrXProx * rimBand * 0.55
      );

      outCol = mix(outCol, clamp(glassBody, 0.0, 1.0), inside);
    }

    // Subtle crisp outer rim halo highlight just outside capsule edge
    float outerHalo = smoothstep(0.008, 0.0, d) * smoothstep(-0.001, 0.0015, d);
    outCol = mix(outCol, vec3(1.0), outerHalo * 0.42);

    gl_FragColor = vec4(outCol, 1.0);
  }
`;

const program = new Program(gl, {
  vertex: vertexShader,
  fragment: fragmentShader,
  uniforms: {
    uResolution: { value: [window.innerWidth, window.innerHeight] },
    uTime: { value: 1.4 },
    uPointer: { value: [0.5, DOCK_CENTER_Y] },
    uHover: { value: 0.0 },
  },
});

const geometry = new Triangle(gl);
const mesh = new Mesh(gl, { geometry, program });

const resize = () => {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  renderer.setSize(w, h);
  program.uniforms.uResolution.value = [w, h];
};
resize();
window.addEventListener('resize', resize);

// Smooth spring-damped pointer state
let targetPtrX = 0.5;
let targetPtrY = DOCK_CENTER_Y;
let targetHover = 0.0;

let ptrX = 0.5;
let ptrY = DOCK_CENTER_Y;
let hover = 0.0;
let startTime = performance.now();

const updatePointer = (e) => {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  targetPtrX = e.clientX / w;
  targetPtrY = 1.0 - e.clientY / h; // bottom-left GL UV coords
  targetHover = 1.0;
};

dockZone.addEventListener('pointerenter', updatePointer);
dockZone.addEventListener('pointermove', updatePointer);
dockZone.addEventListener('pointerleave', () => {
  targetHover = 0.0;
  targetPtrX = 0.5;
  targetPtrY = DOCK_CENTER_Y;
});

// Position each of the 8 crisp black icons synchronously with the shader's liquid bend
const updateIconsAndHud = () => {
  const w = Math.max(window.innerWidth, 1);
  const h = Math.max(window.innerHeight, 1);
  const aspect = w / h;

  const ptrDx = (ptrX - 0.5) * aspect;
  const ptrDy = ptrY - DOCK_CENTER_Y;

  for (let i = 0; i < iconNodes.length; i++) {
    const frac = (i / (iconNodes.length - 1)) * 2 - 1; // -1..+1
    const iconX = frac * (DOCK_HALF_W * aspect * 0.80);

    const closest = Math.max(-DOCK_HALF_W * aspect * 0.92, Math.min(DOCK_HALF_W * aspect * 0.92, ptrDx));
    const along = Math.abs(iconX - closest);
    const influence = Math.exp(-(along * along) / 0.048) * hover;

    // Gentle liquid pull tracking capsule rim deformation
    const pullY = Math.max(-0.24, Math.min(0.24, ptrDy)) * influence * BEND_PULL * 3.2;
    const pullX = (ptrDx - iconX) * Math.exp(-(along * along) / 0.025) * hover * 0.06;

    const tx = pullX * h;
    const ty = -pullY * h; // flip GL Y to CSS Y
    const scale = 1.0 + Math.exp(-(along * along) / 0.016) * hover * 0.22;

    iconNodes[i].style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }

  // Crisp subtle readout chip
  if (hover < 0.05) {
    hudState.textContent = 'Idle';
    hudBend.textContent = '0 px';
    hudHx.textContent = 'Center';
  } else {
    const bendPx = Math.round(Math.min(Math.abs(ptrDy), 0.24) * BEND_PULL * 4.4 * h * hover);
    hudState.textContent = 'Refracting';
    hudBend.textContent = `${bendPx} px`;
    if (ptrX < 0.43) hudHx.textContent = 'Left End';
    else if (ptrX > 0.57) hudHx.textContent = 'Right End';
    else hudHx.textContent = 'Center';
  }
};

// Render loop (software-WebGL friendly single draw call)
let rafId = 0;
let contextLost = false;

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  contextLost = true;
  cancelAnimationFrame(rafId);
});

const tick = (now) => {
  if (contextLost) return;

  // Responsive follow so hover captures reflect the new pointer position decisively
  const ease = 0.22;
  ptrX += (targetPtrX - ptrX) * ease;
  ptrY += (targetPtrY - ptrY) * ease;
  hover += (targetHover - hover) * 0.20;

  const elapsed = reduced ? 1.4 : 1.4 + (now - startTime) * 0.00055;
  program.uniforms.uTime.value = elapsed;
  program.uniforms.uPointer.value[0] = ptrX;
  program.uniforms.uPointer.value[1] = ptrY;
  program.uniforms.uHover.value = hover;

  updateIconsAndHud();
  renderer.render({ scene: mesh });
  rafId = requestAnimationFrame(tick);
};

// Draw first idle frame synchronously before RAF
updateIconsAndHud();
renderer.render({ scene: mesh });
rafId = requestAnimationFrame(tick);
