/**
 * Thermal vision spot lens.
 *
 * Renders the layered landscape (/assets/depth-color.jpg) in cool desaturated reconnaissance
 * monochrome while a circular LWIR optic follows the pointer, combining terrain luminance and
 * elevation (/assets/depth-map.jpg) into a live Ironbow thermal false-color palette complete
 * with isotherm contours, microbolometer scanlines, and an optical targeting reticle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 0.275; // radius of the thermal optic in viewport height units
const ISOTHERM_BANDS = 14.0; // number of contour elevation bands inside the thermal field
const THERMAL_GAIN = 1.18; // contrast boost of the infrared signature
const FOLLOW_RATE = 12; // exponential smoothing rate for optic tracking (1/s)
const REST_ANCHOR = [0.72, 0.38]; // normalized resting position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tempOut = document.querySelector('[data-temp]');
const coordsOut = document.querySelector('[data-coords]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Procedural fallback textures so the initial synchronous frame is always painted cleanly
function makeFallbackTex(isDepth) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, isDepth ? '#1a1a1a' : '#24303e');
  grad.addColorStop(0.55, isDepth ? '#6e6e6e' : '#526579');
  grad.addColorStop(1, isDepth ? '#d8d8d8' : '#2a343f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 320);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

const loader = new THREE.TextureLoader();
const colorTex = makeFallbackTex(false);
const depthTex = makeFallbackTex(true);

let width = 1280;
let height = 720;

const pointer = {
  tx: REST_ANCHOR[0],
  ty: REST_ANCHOR[1],
  x: REST_ANCHOR[0],
  y: REST_ANCHOR[1],
  active: false,
};

const uniforms = {
  uColorMap: { value: colorTex },
  uDepthMap: { value: depthTex },
  uLensPos: { value: new THREE.Vector2(REST_ANCHOR[0], 1 - REST_ANCHOR[1]) },
  uAspect: { value: 16 / 9 },
  uImgAspect: { value: 1.6 },
  uRadius: { value: LENS_RADIUS },
  uBands: { value: ISOTHERM_BANDS },
  uGain: { value: THERMAL_GAIN },
  uTime: { value: 0 },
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
    uniform sampler2D uColorMap;
    uniform sampler2D uDepthMap;
    uniform vec2 uLensPos;
    uniform float uAspect;
    uniform float uImgAspect;
    uniform float uRadius;
    uniform float uBands;
    uniform float uGain;
    uniform float uTime;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv, float viewAsp, float imgAsp) {
      vec2 outUv = uv;
      if (viewAsp > imgAsp) {
        float scale = imgAsp / viewAsp;
        outUv.y = (uv.y - 0.5) * scale + 0.5;
      } else {
        float scale = viewAsp / imgAsp;
        outUv.x = (uv.x - 0.5) * scale + 0.5;
      }
      return outUv;
    }

    // Authentic 6-stop Ironbow FLIR false-color ramp
    vec3 ironbow(float t) {
      float v = clamp(t, 0.0, 1.0);
      vec3 c0 = vec3(0.02, 0.01, 0.11); // cold deep indigo
      vec3 c1 = vec3(0.24, 0.04, 0.44); // cool violet
      vec3 c2 = vec3(0.64, 0.10, 0.43); // mid magenta
      vec3 c3 = vec3(0.92, 0.30, 0.14); // warm crimson-orange
      vec3 c4 = vec3(0.98, 0.72, 0.12); // hot amber
      vec3 c5 = vec3(1.00, 0.98, 0.89); // white-hot peak
      if (v < 0.20) return mix(c0, c1, v / 0.20);
      if (v < 0.42) return mix(c1, c2, (v - 0.20) / 0.22);
      if (v < 0.66) return mix(c2, c3, (v - 0.42) / 0.24);
      if (v < 0.86) return mix(c3, c4, (v - 0.66) / 0.20);
      return mix(c4, c5, (v - 0.86) / 0.14);
    }

    void main() {
      vec2 imgUv = coverUv(vUv, uAspect, uImgAspect);
      vec3 srcRgb = texture2D(uColorMap, imgUv).rgb;
      float depthVal = texture2D(uDepthMap, imgUv).r;

      // Cool desaturated monochrome optical feed outside the thermal optic
      float mono = dot(srcRgb, vec3(0.299, 0.587, 0.114));
      vec3 coolFeed = mix(vec3(0.07, 0.10, 0.14), vec3(0.68, 0.76, 0.84), smoothstep(0.06, 0.94, mono));

      // Subtle tactical grid over the cold reconnaissance viewport
      vec2 gridCoord = fract(vUv * vec2(16.0, 9.0));
      float gridLine = step(0.986, gridCoord.x) + step(0.986, gridCoord.y);
      coolFeed = mix(coolFeed, vec3(0.45, 0.58, 0.72), clamp(gridLine, 0.0, 1.0) * 0.16);

      // Distance from circular thermal lens center in aspect-corrected units
      vec2 delta = vUv - uLensPos;
      vec2 p = vec2(delta.x * uAspect, delta.y);
      float dist = length(p);
      float rNorm = dist / uRadius;

      // Soft outer bezel shadow on the cool background
      float outerShadow = smoothstep(1.14, 1.0, rNorm) * step(1.0, rNorm);
      coolFeed *= (1.0 - outerShadow * 0.48);

      float inside = 1.0 - smoothstep(0.985, 1.005, rNorm);
      if (inside <= 0.001) {
        gl_FragColor = vec4(coolFeed, 1.0);
        return;
      }

      // Build rich thermal signature spanning the full cold-indigo to white-hot Ironbow range
      float warmPlumeA = exp(-dot((vUv - vec2(0.50, 0.46)) * vec2(uAspect, 1.0), (vUv - vec2(0.50, 0.46)) * vec2(uAspect, 1.0)) * 12.0);
      float warmPlumeB = exp(-dot((vUv - vec2(0.30, 0.28)) * vec2(uAspect, 1.0), (vUv - vec2(0.30, 0.28)) * vec2(uAspect, 1.0)) * 15.0);
      float warmPlumeC = exp(-dot((vUv - vec2(0.72, 0.62)) * vec2(uAspect, 1.0), (vUv - vec2(0.72, 0.62)) * vec2(uAspect, 1.0)) * 16.0);
      float thermalRipple = 0.025 * sin(vUv.x * 22.0 + uTime * 1.4) * cos(vUv.y * 18.0 - uTime * 1.1);

      // Combine luminance and elevation so dark foreground valleys read deep indigo/violet
      // while backlit ridges, plumes, and the solar disc blaze crimson, amber, and white-hot.
      float rawHeat = mono * 0.62 + (1.0 - depthVal) * 0.28 + (warmPlumeA * 0.34 + warmPlumeB * 0.42 + warmPlumeC * 0.38) + thermalRipple;
      float heat = clamp((rawHeat - 0.34) * (uGain * 1.45), 0.0, 1.0);

      vec3 thermCol = ironbow(heat);

      // Stepped isotherm contour lines
      float bandFrac = fract(heat * uBands);
      float contour = smoothstep(0.06, 0.0, bandFrac) + smoothstep(0.94, 1.0, bandFrac);
      thermCol = mix(thermCol, vec3(1.0, 0.96, 0.85), clamp(contour, 0.0, 1.0) * 0.18);

      // Subtle microbolometer sensor scanlines
      float scan = 0.95 + 0.05 * sin(vUv.y * 360.0);
      thermCol *= scan;

      // Subtle dark vignette near inner lens rim
      thermCol *= (1.0 - smoothstep(0.76, 1.0, rNorm) * 0.28);

      // Optical targeting reticle inside the thermal spot
      float crossH = smoothstep(0.004, 0.0, abs(p.y)) * step(0.025, abs(p.x)) * step(abs(p.x), uRadius * 0.32);
      float crossV = smoothstep(0.004, 0.0, abs(p.x)) * step(0.025, abs(p.y)) * step(abs(p.y), uRadius * 0.32);
      float innerRing = smoothstep(0.005, 0.0, abs(dist - uRadius * 0.14));
      float reticle = clamp(crossH + crossV + innerRing, 0.0, 1.0);
      thermCol = mix(thermCol, vec3(1.0, 0.96, 0.82), reticle * 0.72);

      // Crisp metallic outer bezel ring with amber accent
      float outerRing = smoothstep(0.018, 0.0, abs(rNorm - 0.992));
      float innerRingRim = smoothstep(0.012, 0.0, abs(rNorm - 0.94));
      thermCol = mix(thermCol, vec3(0.98, 0.72, 0.22), outerRing * 0.92 + innerRingRim * 0.35);

      vec3 finalCol = mix(coolFeed, thermCol, inside);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

loader.load('/assets/depth-color.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  uniforms.uColorMap.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImgAspect.value = tex.image.width / tex.image.height;
  }
  renderer.render(scene, camera);
});

loader.load('/assets/depth-map.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uDepthMap.value = tex;
  renderer.render(scene, camera);
});

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uAspect.value = width / height;
  renderer.render(scene, camera);
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / rect.height));
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / rect.height));
});

window.addEventListener('resize', resize);
resize();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-FOLLOW_RATE * dt);
  pointer.x += (pointer.tx - pointer.x) * alpha;
  pointer.y += (pointer.ty - pointer.y) * alpha;

  uniforms.uLensPos.value.set(pointer.x, 1 - pointer.y);
  uniforms.uTime.value = now * 0.001;

  // Approximate thermal readout tied smoothly to pointer zone
  const dCenter = Math.hypot(pointer.x - 0.5, pointer.y - 0.48);
  const dLowerLeft = Math.hypot(pointer.x - 0.29, pointer.y - 0.7);
  const dUpperRight = Math.hypot(pointer.x - 0.73, pointer.y - 0.38);
  const peak = Math.max(
    Math.exp(-(dCenter * dCenter) * 14),
    Math.exp(-(dLowerLeft * dLowerLeft) * 18),
    Math.exp(-(dUpperRight * dUpperRight) * 18),
  );
  const celsius = 21.4 + peak * 44.2 + Math.sin(now * 0.002) * 0.4;
  tempOut.textContent = `${celsius.toFixed(1)}°C`;
  coordsOut.textContent = `${Math.round(pointer.x * 100)}% · ${Math.round(pointer.y * 100)}%`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
