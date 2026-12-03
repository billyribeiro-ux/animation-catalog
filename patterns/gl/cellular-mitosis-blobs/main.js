/**
 * Cellular Mitosis Blobs.
 *
 * A fullscreen 3D SDF raymarcher blending six organic cells via polynomial smooth-minimum.
 * Pairs of cells continuously stretch, pinch, separate into daughter blobs, orbit gently,
 * and fuse back together, shaded with translucent subsurface glow, visible internal nuclei,
 * and crisp double-Fresnel bioluminescent membrane rim lighting.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.78; // internal canvas scale for responsive software raymarching
const MITOSIS_SPEED = 1.15; // cycle speed for division, drift, and recombination
const SMOOTH_K = 0.72; // SDF smooth-minimum blend radius controlling membrane stretching
const SEPARATION_MAX = 1.68; // maximum center-to-center split distance of dividing pairs
const MEMBRANE_RIM = 2.75; // Fresnel exponent controlling translucent membrane edge sharpness
const CENTER_OFFSET_X = 0.24; // shifts cell cluster right of center to frame left typography
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stageEl = document.querySelector('[data-stage]');
const blendEl = document.querySelector('[data-blend]');
const sepEl = document.querySelector('[data-sep]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uSmoothK: { value: SMOOTH_K },
  uSepMax: { value: SEPARATION_MAX },
  uRimPow: { value: MEMBRANE_RIM },
  uOffsetX: { value: CENTER_OFFSET_X },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uSmoothK;
  uniform float uSepMax;
  uniform float uRimPow;
  uniform float uOffsetX;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  // Polynomial cubic smooth-minimum for organic pinching & fusing membranes
  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * h * k * (1.0 / 6.0);
  }

  // Computes the 6 organic cell centers undergoing synchronized & staggered mitosis cycles
  void getCellCenters(float t, out vec3 c0, out vec3 c1, out vec3 c2, out vec3 c3, out vec3 c4, out vec3 c5) {
    // Primary dividing hero pair: cycles cleanly from merged -> pinched -> separated -> merged
    float splitA = 0.5 - 0.5 * cos(t * 1.15);
    float sepA = splitA * uSepMax;
    float rotA = t * 0.42;
    vec3 axisA = vec3(cos(rotA), sin(rotA) * 0.65, sin(rotA * 0.7) * 0.45);
    c0 = axisA * sepA + vec3(0.0, sin(t * 0.9) * 0.14, 0.0);
    c1 = -axisA * sepA - vec3(0.0, sin(t * 0.9) * 0.14, 0.0);

    // Secondary mitotic pair staggered in phase
    float splitB = 0.5 - 0.5 * cos(t * 1.15 + 2.1);
    float sepB = 0.42 + splitB * (uSepMax * 0.82);
    float rotB = -t * 0.36 + 1.1;
    vec3 anchorB = vec3(sin(t * 0.45) * 0.65, 0.72 + cos(t * 0.55) * 0.28, -0.35);
    vec3 axisB = vec3(cos(rotB) * 0.75, sin(rotB) * 0.55, cos(rotB * 0.8) * 0.4);
    c2 = anchorB + axisB * sepB * 0.55;
    c3 = anchorB - axisB * sepB * 0.55;

    // Lower satellite pair drifting in and out of the main cluster
    float splitC = 0.5 - 0.5 * cos(t * 1.15 + 4.15);
    float sepC = 0.35 + splitC * (uSepMax * 0.78);
    vec3 anchorC = vec3(-0.35 + cos(t * 0.38) * 0.55, -0.82 + sin(t * 0.5) * 0.24, 0.32);
    vec3 axisC = vec3(sin(t * 0.52), cos(t * 0.44) * 0.45, -sin(t * 0.35) * 0.5);
    c4 = anchorC + axisC * sepC * 0.52;
    c5 = anchorC - axisC * sepC * 0.52;
  }

  // Returns vec2(outerMembraneSDF, innerNucleiSDF)
  vec2 mapScene(vec3 p, float t) {
    vec3 c0, c1, c2, c3, c4, c5;
    getCellCenters(t, c0, c1, c2, c3, c4, c5);

    // Gentle organic cytoplasmic wobble along surface
    float wobble = sin(p.x * 3.4 + t * 2.1) * sin(p.y * 3.2 - t * 1.8) * sin(p.z * 3.6 + t * 1.5) * 0.045;

    float d0 = length(p - c0) - 0.78;
    float d1 = length(p - c1) - 0.76;
    float d2 = length(p - c2) - 0.58;
    float d3 = length(p - c3) - 0.56;
    float d4 = length(p - c4) - 0.55;
    float d5 = length(p - c5) - 0.52;

    float d = smin(d0, d1, uSmoothK);
    d = smin(d, smin(d2, d3, uSmoothK * 0.9), uSmoothK * 0.82);
    d = smin(d, smin(d4, d5, uSmoothK * 0.9), uSmoothK * 0.82);
    d += wobble;

    // Distinct glowing cell nuclei inside each lobe
    float n0 = length(p - c0) - 0.30;
    float n1 = length(p - c1) - 0.29;
    float n2 = length(p - c2) - 0.22;
    float n3 = length(p - c3) - 0.21;
    float n4 = length(p - c4) - 0.20;
    float n5 = length(p - c5) - 0.19;
    float dn = min(min(min(n0, n1), min(n2, n3)), min(n4, n5));

    return vec2(d, dn);
  }

  vec3 calcNormal(vec3 p, float t) {
    const vec2 e = vec2(0.0025, 0.0);
    return normalize(vec3(
      mapScene(p + e.xyy, t).x - mapScene(p - e.xyy, t).x,
      mapScene(p + e.yxy, t).x - mapScene(p - e.yxy, t).x,
      mapScene(p + e.yyx, t).x - mapScene(p - e.yyx, t).x
    ));
  }

  // Soft out-of-focus microscope fluid bokeh
  vec3 fluidBackdrop(vec2 uv, float t) {
    float r = length(uv);
    vec3 col = mix(vec3(0.028, 0.088, 0.112), vec3(0.012, 0.032, 0.048), smoothstep(0.0, 1.05, r));
    col += vec3(0.055, 0.022, 0.068) * exp(-length(uv - vec2(0.18, -0.15)) * 2.8);

    // Floating background micro-bokeh organelles
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float scale = mix(5.5, 11.0, fi);
      vec2 gv = uv * scale + vec2(t * (0.14 - fi * 0.05), -t * (0.11 + fi * 0.04));
      vec2 id = floor(gv);
      vec2 loc = fract(gv) - 0.5;
      float rnd = hash21(id + fi * 19.3);
      if (rnd > 0.74) {
        vec2 off = vec2(sin(t * 0.6 + rnd * 25.0), cos(t * 0.5 + rnd * 17.0)) * 0.3;
        float b = smoothstep(0.18, 0.02, length(loc - off));
        vec3 tint = mix(vec3(0.18, 0.62, 0.58), vec3(0.68, 0.28, 0.52), fract(rnd * 7.3));
        col += tint * b * (0.12 - fi * 0.04);
      }
    }
    return col;
  }

  void main() {
    vec2 frag = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    frag.x -= uOffsetX;

    float t = uTime;
    vec3 bg = fluidBackdrop(frag, t);

    // Subtle orbiting microscope camera pulled back so dividing cells stay cleanly framed
    float yaw = sin(t * 0.28) * 0.28 + uPointer.x * 0.22;
    float pitch = cos(t * 0.24) * 0.14 + uPointer.y * 0.16;
    vec3 ro = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * 6.65;
    vec3 fw = normalize(-ro);
    vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(rt, fw);
    vec3 rd = normalize(fw * 1.55 + frag.x * rt + frag.y * up);

    float dist = 0.0;
    bool hit = false;
    float minNuc = 10.0;

    for (int i = 0; i < 64; i++) {
      vec3 p = ro + rd * dist;
      vec2 res = mapScene(p, t);
      minNuc = min(minNuc, res.y);
      if (res.x < 0.002) {
        hit = true;
        break;
      }
      if (dist > 13.0) break;
      dist += max(res.x * 0.9, 0.008);
    }

    vec3 col = bg;

    if (hit) {
      vec3 p = ro + rd * dist;
      vec3 N = calcNormal(p, t);
      vec3 V = -rd;
      float NdotV = clamp(dot(N, V), 0.0, 1.0);

      // March briefly inside the cell along the refracted ray to locate each glowing nucleus
      vec3 refr = refract(-V, N, 0.84);
      float bestNuc = 10.0;
      float insideDepth = 0.0;
      for (int j = 1; j <= 6; j++) {
        vec3 ip = p + refr * (float(j) * 0.22);
        vec2 ires = mapScene(ip, t);
        if (ires.x < 0.0) {
          insideDepth += 0.22;
          bestNuc = min(bestNuc, ires.y);
        }
      }
      float nucleusGlow = exp(-max(bestNuc, 0.0) * 5.2);
      float thickness = clamp(insideDepth * 0.72, 0.0, 1.0);

      // Glassy translucent teal-jade cytoplasm revealing dark backdrop + vivid coral-rose nuclei
      vec3 refrBg = fluidBackdrop(frag + N.xy * 0.16, t);
      vec3 cytoplasm = vec3(0.04, 0.24, 0.29);
      vec3 nucleusCore = mix(vec3(0.95, 0.24, 0.56), vec3(1.0, 0.68, 0.84), smoothstep(0.45, 0.98, nucleusGlow));

      vec3 body = mix(refrBg * 1.15, cytoplasm, 0.28 + thickness * 0.45);
      body += nucleusCore * nucleusGlow * (0.68 + 0.42 * NdotV);

      // Subsurface wrap lighting
      vec3 keyL = normalize(vec3(0.65, 0.78, 0.55));
      vec3 rimL = normalize(vec3(-0.75, -0.35, -0.55));
      float sss = clamp(dot(N, keyL) * 0.5 + 0.5, 0.0, 1.0);
      float backScatter = pow(clamp(dot(V, -rimL + N * 0.35), 0.0, 1.0), 3.0);

      body += vec3(0.10, 0.48, 0.46) * sss * 0.28;
      body += vec3(0.86, 0.32, 0.64) * backScatter * 0.36;

      // Translucent double-Fresnel membrane rim lighting (iridescent mint-cyan + soft rose)
      float rimOuter = pow(1.0 - NdotV, uRimPow);
      float rimSharp = pow(1.0 - NdotV, uRimPow * 2.3);
      vec3 membraneTint = mix(vec3(0.24, 0.96, 0.84), vec3(1.0, 0.54, 0.82), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));

      // Wet biological specular highlights
      float spec1 = pow(max(dot(N, normalize(keyL + V)), 0.0), 84.0);
      float spec2 = pow(max(dot(N, normalize(vec3(-0.6, 0.5, 0.65) + V)), 0.0), 40.0);

      col = body;
      col += membraneTint * rimOuter * 1.38;
      col += vec3(0.92, 1.0, 0.98) * (rimSharp * 0.85 + spec1 * 1.35 + spec2 * 0.45);
    }

    // Subtle bioluminescent halo around silhouettes in the fluid medium
    col += vec3(0.10, 0.42, 0.40) * exp(-max(minNuc, 0.0) * 1.9) * 0.18;

    // Filmic tone curve
    col = col / (col + vec3(0.84)) * 1.26;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  })
);
scene.add(quad);

const targetPointer = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

function resize() {
  const w = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 * MITOSIS_SPEED + 0.8;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.lerp(targetPointer, 0.06);

  const split = 0.5 - 0.5 * Math.cos(t * 1.15);
  const sepUm = (0.45 + split * SEPARATION_MAX * 1.15).toFixed(2);
  blendEl.textContent = `k = ${SMOOTH_K.toFixed(2)}`;
  sepEl.textContent = `${sepUm} µm`;
  stageEl.textContent = split < 0.25 ? 'FUSION' : split > 0.72 ? 'TELOPHASE' : 'CYTOKINESIS';

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
