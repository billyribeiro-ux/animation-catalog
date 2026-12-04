/**
 * Procedural running raindrops refracting a blurred bokeh cityscape behind glass.
 *
 * Multiple tiled layers of gravity-sliding raindrops carve clear trails through window
 * condensation. Analytic surface gradients on each teardrop refract a procedural midnight
 * bokeh skyline so every bead carries an inverted, crisp miniature city reflection.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RAIN_DENSITY = 4.6; // grid scale of primary running raindrop columns
const DROP_SPEED = 0.85; // downward speed of sliding rain streaks
const REFRACTION = 0.52; // UV refraction strength inside curved water droplets
const FOG_AMOUNT = 0.74; // condensation haze on glass outside cleared drop trails
const BOKEH_GLOW = 1.35; // intensity of blurred amber, coral, and cyan city bokeh
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rainReadout = document.querySelector('[data-rain]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uTime: { value: 0 },
    uDensity: { value: RAIN_DENSITY },
    uSpeed: { value: DROP_SPEED },
    uRefraction: { value: REFRACTION },
    uFog: { value: FOG_AMOUNT },
    uBokeh: { value: BOKEH_GLOW },
    uTilt: { value: new THREE.Vector2(0, 0) },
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
    uniform float uTime;
    uniform float uDensity;
    uniform float uSpeed;
    uniform float uRefraction;
    uniform float uFog;
    uniform float uBokeh;
    uniform vec2 uTilt;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 hash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }

    // Procedural midnight bokeh cityscape; sharpness controls clear-drop vs misted-glass focus.
    vec3 evalCityBokeh(vec2 uv, float sharpness) {
      float aspect = uResolution.x / uResolution.y;
      vec2 p = vec2((uv.x - 0.5) * aspect + 0.5, uv.y);

      // Deep nocturnal urban sky gradient + wet-street reflection horizon.
      vec3 topSky = vec3(0.025, 0.042, 0.095);
      vec3 midSky = vec3(0.065, 0.088, 0.175);
      vec3 lowGlow = vec3(0.16, 0.11, 0.17);
      vec3 col = mix(lowGlow, midSky, smoothstep(0.15, 0.55, uv.y));
      col = mix(col, topSky, smoothstep(0.50, 0.96, uv.y));

      // Blurred skyscraper silhouettes in the distance.
      float bId = floor(p.x * 11.0);
      float bH = 0.28 + hash12(vec2(bId, 3.1)) * 0.44;
      float inBuilding = 1.0 - smoothstep(bH - 0.03 * (1.2 - sharpness * 0.7), bH + 0.03 * (1.2 - sharpness * 0.7), uv.y);
      col = mix(col, col * 0.42 + vec3(0.02, 0.03, 0.06), inBuilding * 0.72);

      // Out-of-focus colorful bokeh discs (warm amber streetlamps, neon coral signs, cyan headlights).
      float blurScale = mix(1.35, 0.48, sharpness);
      for (int i = 0; i < 24; i++) {
        float fi = float(i);
        vec2 rnd = hash22(vec2(fi * 1.37, fi * 2.91 + 7.4));
        vec2 pos = vec2(
          (rnd.x * 1.55 - 0.25) + sin(uTime * 0.18 + fi) * 0.008,
          0.10 + rnd.y * 0.74
        );
        float baseR = (0.028 + hash12(vec2(fi, 9.2)) * 0.058) * blurScale;
        float dist = length(p - pos);

        // Soft bokeh circle with slight bright outer lens ring.
        float disc = smoothstep(baseR, baseR * 0.15, dist);
        float ring = smoothstep(baseR, baseR * 0.76, dist) * smoothstep(baseR * 0.55, baseR * 0.85, dist);
        float bokehMask = disc * 0.65 + ring * 0.62;

        // Palette mix: sodium gold, neon rose, electric cyan, soft ivory.
        float cPick = fract(fi * 0.381966);
        vec3 lightCol = cPick < 0.36
          ? vec3(1.00, 0.64, 0.22)
          : (cPick < 0.66
            ? vec3(1.00, 0.26, 0.46)
            : (cPick < 0.88 ? vec3(0.20, 0.82, 1.00) : vec3(1.00, 0.90, 0.74)));

        float pulse = 0.84 + 0.16 * sin(uTime * (1.1 + rnd.x * 1.6) + fi * 2.3);
        col += lightCol * bokehMask * (0.36 + sharpness * 0.25) * uBokeh * pulse;
      }

      // Wet street neon reflection streaks along bottom third.
      float street = smoothstep(0.28, 0.0, uv.y);
      float streak = sin(p.x * 26.0 + sin(uTime * 0.8) * 0.5) * 0.5 + 0.5;
      col += mix(vec3(0.95, 0.42, 0.22), vec3(0.18, 0.72, 0.98), streak) * street * 0.18;

      return col;
    }

    // Returns vec4(gradX, gradY, dropMask, clearTrack) for one tiled layer of running raindrops.
    vec4 rainLayer(vec2 uv, float scale, float t) {
      vec2 aspect = vec2(2.1, 1.0);
      vec2 st = uv * scale * aspect;
      st.y += t * 0.34;

      vec2 cellId = floor(st);
      vec2 f = fract(st) - 0.5;

      float n = hash12(cellId);
      float localT = t * 1.15 + n * 6.28318;

      // Wobbly horizontal wiggle as the heavy bead slides down the pane.
      float w = uv.y * 11.0 + n * 6.28;
      float x = (n - 0.5) * 0.55;
      x += (0.38 - abs(x)) * sin(2.6 * w) * pow(sin(w), 4.0) * 0.42;

      // Stick-slip gravity motion.
      float y = -sin(localT + sin(localT + sin(localT) * 0.45)) * 0.42;
      y -= (f.x - x) * (f.x - x) * 1.3;

      // Elongated teardrop profile (rounder at bottom, pinched upward).
      vec2 d = (f - vec2(x, y)) / aspect;
      float pinch = 1.0 + max(0.0, d.y) * 3.8;
      float dropDist = length(vec2(d.x * pinch, d.y * 0.78));
      float mainDrop = smoothstep(0.115, 0.042, dropDist);
      float dropRim  = smoothstep(0.12, 0.09, dropDist) * (1.0 - smoothstep(0.08, 0.05, dropDist));

      // Trailing water beads left along the wiped vertical streak above the main drop.
      vec2 trailPos = (f - vec2(x, t * 0.34)) / aspect;
      trailPos.y = (fract(trailPos.y * 5.8) - 0.5) / 5.8;
      float trailDist = length(trailPos);
      float aboveDrop = smoothstep(-0.015, 0.05, f.y - y) * smoothstep(0.50, y + 0.06, f.y);
      float trailBead = smoothstep(0.048, 0.016, trailDist) * aboveDrop;

      // Clear condensation track carved directly above the sliding bead.
      float trackWidth = mix(0.075, 0.032, clamp((f.y - y) * 1.2, 0.0, 1.0));
      float track = smoothstep(trackWidth, trackWidth * 0.25, abs(f.x - x)) * aboveDrop;

      vec2 grad = d * mainDrop * 14.0 + trailPos * trailBead * 11.0;
      float mask = clamp(mainDrop + trailBead * 0.78, 0.0, 1.0);
      return vec4(grad, clamp(mask + dropRim * 0.35, 0.0, 1.0), max(mask, track * 0.92));
    }

    // Static clinging condensation droplets on the foggy glass.
    vec3 staticDrops(vec2 uv, float scale) {
      vec2 st = uv * scale;
      vec2 id = floor(st);
      vec2 f = fract(st) - 0.5;
      vec2 rnd = hash22(id) - 0.5;
      vec2 d = f - rnd * 0.55;
      float r = 0.14 + hash12(id + 19.3) * 0.18;
      float dist = length(d);
      float m = smoothstep(r, r * 0.32, dist);
      return vec3(d * m * 4.2, m);
    }

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 uv = vUv;
      vec2 aspectUv = vec2(uv.x * aspect, uv.y);

      float t = uTime * uSpeed;

      // Two running layers (large hero streaks + secondary streaks) + clinging micro-drops.
      vec4 layerA = rainLayer(aspectUv, uDensity * 0.72, t);
      vec4 layerB = rainLayer(aspectUv + vec2(3.17, 1.43), uDensity * 1.24, t * 1.28 + 2.1);
      vec3 micro  = staticDrops(aspectUv, uDensity * 4.4);

      vec2 refractOffset = layerA.xy + layerB.xy * 0.8 + micro.xy * 0.26;
      float dropMask = clamp(layerA.z + layerB.z * 0.85, 0.0, 1.0);
      float microMask = micro.z * (1.0 - clamp(layerA.w + layerB.w, 0.0, 1.0));
      float clearTrack = clamp(layerA.w + layerB.w * 0.85, 0.0, 1.0);

      // Strong UV refraction inside droplets (creates inverted miniature city highlights).
      vec2 refractedUv = uv - refractOffset * uRefraction + uTilt * 0.02;

      // Clear tracks and droplets reveal sharp saturated city glow; untouched glass is cool-misted.
      vec3 sharpScene = evalCityBokeh(refractedUv, 0.92);
      vec3 mistScene  = evalCityBokeh(uv + micro.xy * 0.04 + uTilt * 0.012, 0.02);

      // Frosted cool condensation film over undisturbed glass so cleared rain tracks pop cleanly.
      vec3 frostedGlass = mix(mistScene * 0.72, vec3(0.18, 0.24, 0.34), uFog * 0.34);
      vec3 col = mix(frostedGlass, sharpScene * 1.18, clamp(clearTrack * 0.85 + dropMask, 0.0, 1.0));

      // Glossy droplet optics: dark upper meniscus, bright lower caustic, crisp edge fresnel.
      float gradLen = length(layerA.xy + layerB.xy);
      float fresnel = smoothstep(0.15, 0.75, gradLen) * dropMask;
      float topSpec = clamp(-refractOffset.y * 1.6 - refractOffset.x * 0.5, 0.0, 1.0) * dropMask;
      float botCaustic = clamp(refractOffset.y * 1.8 + refractOffset.x * 0.4, 0.0, 1.0) * dropMask;

      // Dark contact shadow just beneath each heavy drop.
      float dropShade = smoothstep(0.05, 0.45, dropMask) * (1.0 - smoothstep(0.45, 0.9, dropMask));
      col *= 1.0 - dropShade * 0.22;

      col += vec3(0.76, 0.90, 1.00) * (topSpec * 0.62 + fresnel * 0.36);
      col += vec3(1.00, 0.78, 0.48) * botCaustic * 0.55;
      col += vec3(0.65, 0.80, 0.95) * microMask * clamp(micro.y * 2.2, 0.0, 1.0) * 0.35;

      // Subtle glossy highlight along the cleared wet streak edges.
      float streakEdge = smoothstep(0.15, 0.55, clearTrack) * (1.0 - smoothstep(0.55, 0.95, clearTrack));
      col += vec3(0.42, 0.58, 0.76) * streakEdge * 0.16;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  tilt.tx = (event.clientX / window.innerWidth - 0.5) * 2.0;
  tilt.ty = (event.clientY / window.innerHeight - 0.5) * 2.0;
});

function renderAt(seconds) {
  tilt.x += (tilt.tx - tilt.x) * 0.06;
  tilt.y += (tilt.ty - tilt.y) * 0.06;
  material.uniforms.uTime.value = seconds;
  material.uniforms.uTilt.value.set(tilt.x, tilt.y);

  const mm = (13.4 + Math.sin(seconds * 0.9) * 1.6).toFixed(1);
  rainReadout.textContent = `${mm} mm/hr`;

  renderer.render(scene, camera);
}

renderAt(2.4);

const t0 = performance.now();
function frame(now) {
  renderAt((now - t0) / 1000 + 2.4);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  material.uniforms.uResolution.value.set(w, h);
});
