/**
 * Raycasted Heightfield Canyon.
 *
 * A fullscreen GLSL fragment shader raymarches a procedural heightfield sculpted into a
 * winding canyon gorge with stepped sedimentary strata benches, multi-band ochre and iron-red
 * sandstone coloring, soft directional sun shading, and a reflective turquoise river below.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FLY_SPEED = 2.6; // forward camera glide speed along the canyon river
const CANYON_WIDTH = 3.4; // half-width of the carved river gorge
const CANYON_DEPTH = 6.2; // vertical height of the surrounding sandstone mesas
const STRATA_FREQ = 2.85; // density of horizontal sedimentary color bands
const RENDER_SCALE = 0.82; // internal canvas scale for crisp performance under software WebGL
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const posEl = document.querySelector('[data-pos]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth * RENDER_SCALE, window.innerHeight * RENDER_SCALE) },
  uFlySpeed: { value: FLY_SPEED },
  uCanyonWidth: { value: CANYON_WIDTH },
  uCanyonDepth: { value: CANYON_DEPTH },
  uStrataFreq: { value: STRATA_FREQ },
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

    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uFlySpeed;
    uniform float uCanyonWidth;
    uniform float uCanyonDepth;
    uniform float uStrataFreq;

    varying vec2 vUv;

    const float WATER_LEVEL = 0.36;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        sum += amp * vnoise(p);
        p = rot * p * 2.04 + vec2(17.1, 9.7);
        amp *= 0.48;
      }
      return sum;
    }

    // Winding S-curve centerline of the canyon river
    float riverPath(float z) {
      return sin(z * 0.13) * 4.8 + cos(z * 0.055 + 0.8) * 3.2;
    }

    // Terraced sedimentary canyon heightfield
    float canyonHeight(vec2 xz) {
      float center = riverPath(xz.y);
      float d = abs(xz.x - center);

      // Add organic meandering roughness to the gorge wall
      float wallNoise = (fbm(xz * 0.16) - 0.5) * 2.4;
      float bankDist = max(0.0, d + wallNoise - uCanyonWidth * 0.45);

      // Stepped canyon profile: river bed -> inner bench -> tall cliff -> upper mesa
      float ramp = smoothstep(0.0, uCanyonWidth * 1.9, bankDist);
      float cliff = pow(ramp, 1.35) * uCanyonDepth;

      // Geological terracing (horizontal rock shelves)
      float terrace = floor(cliff * 1.15) / 1.15;
      float stepped = mix(cliff, terrace + smoothstep(0.15, 0.9, fract(cliff * 1.15)) / 1.15, 0.52);

      // Fine rock crags on upper walls and mesa tops
      float crag = fbm(xz * 0.42) * (0.4 + 0.9 * ramp);
      return stepped + crag - 0.18;
    }

    vec3 calcNormal(vec2 xz) {
      float e = 0.09;
      float hL = canyonHeight(xz - vec2(e, 0.0));
      float hR = canyonHeight(xz + vec2(e, 0.0));
      float hD = canyonHeight(xz - vec2(0.0, e));
      float hU = canyonHeight(xz + vec2(0.0, e));
      return normalize(vec3(hL - hR, 2.0 * e, hD - hU));
    }

    vec3 skyColor(vec3 rd, vec3 sunDir) {
      float t = clamp(rd.y * 0.9 + 0.15, 0.0, 1.0);
      vec3 horizon = vec3(0.95, 0.72, 0.52);
      vec3 midSky = vec3(0.56, 0.73, 0.86);
      vec3 zenith = vec3(0.24, 0.46, 0.74);
      vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.35, t));
      col = mix(col, zenith, smoothstep(0.32, 0.95, t));
      float sunAmt = max(0.0, dot(rd, sunDir));
      col += vec3(1.0, 0.85, 0.62) * pow(sunAmt, 14.0) * 0.55;
      col += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 180.0) * 1.2;
      return col;
    }

    vec3 strataAlbedo(vec3 p, vec3 n) {
      // Gentle geological dip in strata elevation
      float bandPos = p.y * uStrataFreq + 0.35 * sin(p.x * 0.18 + p.z * 0.12) + fbm(p.xz * 0.35) * 0.65;
      float s1 = 0.5 + 0.5 * sin(bandPos * 2.2);
      float s2 = 0.5 + 0.5 * sin(bandPos * 5.7 + 1.4);
      float s3 = 0.5 + 0.5 * cos(bandPos * 1.15 - 0.6);

      vec3 ochre = vec3(0.84, 0.54, 0.32);
      vec3 terracotta = vec3(0.71, 0.28, 0.19);
      vec3 limestone = vec3(0.91, 0.79, 0.62);
      vec3 ironRed = vec3(0.45, 0.18, 0.14);

      vec3 rock = mix(terracotta, ochre, s1);
      rock = mix(rock, limestone, smoothstep(0.68, 0.95, s2) * 0.72);
      rock = mix(rock, ironRed, smoothstep(0.72, 0.96, s3) * 0.55);

      // Dusty desert sand on flatter horizontal mesa shelves
      float flatTop = smoothstep(0.68, 0.94, n.y);
      rock = mix(rock, vec3(0.86, 0.66, 0.45), flatTop * 0.45);

      // Dark wet shoreline band just above the river
      float wet = 1.0 - smoothstep(WATER_LEVEL, WATER_LEVEL + 0.45, p.y);
      rock *= mix(1.0, 0.48, wet);
      return rock;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / uResolution.y;

      float travelZ = uTime * uFlySpeed + 6.0;
      float camX = riverPath(travelZ) * 0.85;
      vec3 ro = vec3(camX, 4.45 + sin(uTime * 0.4) * 0.25, travelZ);

      float lookZ = travelZ + 11.0;
      vec3 ta = vec3(riverPath(lookZ) * 0.88, 1.55, lookZ);

      vec3 ww = normalize(ta - ro);
      vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
      vec3 vv = cross(uu, ww);
      vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.35 * ww);

      vec3 sunDir = normalize(vec3(0.64, 0.48, 0.6));
      vec3 sky = skyColor(rd, sunDir);

      // Heightfield raymarch (max 68 steps)
      float t = 0.2;
      float maxDist = 78.0;
      float prevDiff = 0.0;
      float prevT = t;
      bool hitTerrain = false;

      for (int i = 0; i < 68; i++) {
        vec3 p = ro + rd * t;
        float h = canyonHeight(p.xz);
        float diff = p.y - h;
        if (diff < 0.015) {
          // Linear + 3-step binary refinement for crisp cliff edges
          float lo = prevT;
          float hi = t;
          for (int b = 0; b < 3; b++) {
            float mid = 0.5 * (lo + hi);
            vec3 mp = ro + rd * mid;
            if (mp.y - canyonHeight(mp.xz) < 0.0) hi = mid;
            else lo = mid;
          }
          t = 0.5 * (lo + hi);
          hitTerrain = true;
          break;
        }
        prevDiff = diff;
        prevT = t;
        t += max(0.14, diff * 0.42 + t * 0.012);
        if (t > maxDist) break;
      }

      // Intersect water plane at y = WATER_LEVEL
      float tWater = maxDist + 1.0;
      if (rd.y < -0.001) {
        float tw = (WATER_LEVEL - ro.y) / rd.y;
        if (tw > 0.1 && tw < maxDist) tWater = tw;
      }

      vec3 col = sky;

      if (tWater < t && tWater < maxDist) {
        // River water shading
        vec3 wp = ro + rd * tWater;
        float bedH = canyonHeight(wp.xz);
        float depth = max(0.0, WATER_LEVEL - bedH);

        // Animated flowing water ripples
        vec2 flowUv = wp.xz * 1.45 - vec2(0.0, uTime * 1.25);
        float r1 = vnoise(flowUv * 2.3) - 0.5;
        float r2 = vnoise(flowUv * 4.7 + vec2(3.1, -1.9)) - 0.5;
        vec3 wn = normalize(vec3(r1 * 0.16, 1.0, r2 * 0.16));

        float fres = pow(1.0 - max(0.0, dot(-rd, wn)), 4.0);
        vec3 reflDir = reflect(rd, wn);
        vec3 reflCol = skyColor(reflDir, sunDir);

        vec3 shallowCol = vec3(0.14, 0.52, 0.54);
        vec3 deepCol = vec3(0.05, 0.23, 0.31);
        vec3 waterBody = mix(shallowCol, deepCol, smoothstep(0.0, 0.55, depth));

        // Sun specular sparkles across the current
        vec3 halfVec = normalize(sunDir - rd);
        float spec = pow(max(0.0, dot(wn, halfVec)), 90.0) * 1.6;

        col = mix(waterBody, reflCol, 0.25 + 0.65 * fres) + vec3(1.0, 0.9, 0.72) * spec;

        // Subtle shoreline foam where river meets canyon bank
        float foam = (1.0 - smoothstep(0.0, 0.09, depth)) * (0.5 + 0.5 * vnoise(flowUv * 5.0));
        col = mix(col, vec3(0.95, 0.93, 0.88), foam * 0.42);

        float fog = 1.0 - exp(-tWater * tWater * 0.00055);
        col = mix(col, mix(sky, vec3(0.93, 0.71, 0.52), 0.6), clamp(fog, 0.0, 1.0));
      } else if (hitTerrain) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p.xz);
        vec3 albedo = strataAlbedo(p, n);

        // Soft 6-step shadow march toward the sun
        float shadow = 1.0;
        float st = 0.35;
        for (int s = 0; s < 6; s++) {
          vec3 sp = p + sunDir * st;
          float sh = canyonHeight(sp.xz);
          shadow = min(shadow, clamp((sp.y - sh) * 1.4 / st, 0.0, 1.0));
          st += 0.85;
        }
        shadow = mix(0.28, 1.0, shadow);

        float diff = max(0.0, dot(n, sunDir));
        float skyFill = 0.5 + 0.5 * n.y;
        float bounce = max(0.0, dot(n, normalize(vec3(-sunDir.x, 0.15, -sunDir.z))));

        // Canyon crevice ambient occlusion by comparing elevation to local mesa average
        float ao = clamp(0.45 + 0.55 * smoothstep(0.0, uCanyonDepth * 0.8, p.y), 0.35, 1.0);

        vec3 lit = albedo * (
          vec3(1.18, 0.94, 0.74) * diff * shadow +
          vec3(0.36, 0.52, 0.72) * skyFill * 0.42 * ao +
          vec3(0.75, 0.38, 0.22) * bounce * 0.28 * ao
        );

        // Warm desert aerial perspective haze
        float fog = 1.0 - exp(-t * t * 0.00055);
        vec3 hazeCol = mix(vec3(0.92, 0.7, 0.52), sky, 0.35);
        col = mix(lit, hazeCol, clamp(fog, 0.0, 1.0));
      }

      // Filmic tone curve + gamma
      col = col / (col + vec3(0.78));
      col = pow(clamp(col, 0.0, 1.0), vec3(0.92));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const startTime = performance.now();

function update(elapsed) {
  uniforms.uTime.value = elapsed;
  const dist = elapsed * FLY_SPEED + 6.0;
  const alt = 4.45 + Math.sin(elapsed * 0.4) * 0.25;
  posEl.textContent = `DIST ${dist.toFixed(1).padStart(5, '0')} M · ALT ${alt.toFixed(1)} M`;
  renderer.render(scene, camera);
}

// Synchronous first frame so software WebGL never captures a blank start
update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const pr = Math.min(window.devicePixelRatio, 1.0) * RENDER_SCALE;
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
