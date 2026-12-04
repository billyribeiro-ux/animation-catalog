/**
 * Eight-fold polar-mirror kaleidoscope.
 *
 * A full-screen quad shader folds the fragment angle into one 45-degree wedge and mirrors
 * it, so a single animated procedural texture (domain-warped noise, bands and ripples) is
 * repeated eight times around the centre. Every seam on screen is a fold line.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FOLDS = 8; // mirror wedges around the centre
const ZOOM = 1.15; // how far the wedge reaches into the source texture
const SPIN = 0.05; // radians per second the whole mandala rotates
const WARP = 0.65; // strength of the domain warp in the source texture
const CORE_GLOW = 0.85; // warmth of the soft glow at the centre
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;

    #define TAU 6.28318530718

    const float FOLDS = ${FOLDS.toFixed(1)};
    const float ZOOM = ${ZOOM.toFixed(3)};
    const float SPIN = ${SPIN.toFixed(3)};
    const float WARP = ${WARP.toFixed(3)};
    const float CORE_GLOW = ${CORE_GLOW.toFixed(3)};

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    vec2 rot2(vec2 p, float a) {
      float c = cos(a);
      float s = sin(a);
      return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    }

    // The animated source texture every wedge mirrors.
    float sourceField(vec2 p, float t) {
      vec2 w = vec2(
        noise2(p * 1.6 + vec2(0.0, t * 0.31)),
        noise2(p * 1.6 + vec2(5.2, -t * 0.27))
      );
      vec2 q = p + WARP * (w - 0.5);
      float bands = sin(q.x * 3.1 + sin(q.y * 2.3 + t * 0.6) * 1.4 + t * 0.45);
      float ripple = sin(length(q - vec2(1.7, 0.9)) * 4.0 - t * 1.1);
      float grain = noise2(q * 2.4 + vec2(t * 0.18, 0.0));
      float v = 0.55 + 0.30 * bands + 0.22 * ripple;
      return mix(v, grain, 0.25);
    }

    vec3 palette(float t) {
      vec3 c = mix(vec3(0.045, 0.035, 0.07), vec3(0.72, 0.21, 0.09), smoothstep(0.18, 0.52, t));
      c = mix(c, vec3(0.98, 0.55, 0.22), smoothstep(0.52, 0.74, t));
      c = mix(c, vec3(1.0, 0.93, 0.8), smoothstep(0.74, 0.98, t));
      return c;
    }

    void main() {
      vec2 p = rot2((gl_FragCoord.xy * 2.0 - uRes) / uRes.y, uTime * SPIN) * ZOOM;
      float r = length(p);
      float ang = atan(p.y, p.x);

      // Fold the angle into one wedge, mirrored at both of its edges.
      float seg = TAU / FOLDS;
      float local = mod(ang, seg);
      float folded = abs(local - seg * 0.5);
      vec2 k = vec2(cos(folded), sin(folded)) * r;

      float v = sourceField(k * 2.0 + vec2(0.0, uTime * 0.12), uTime);
      vec3 col = palette(clamp(v, 0.0, 1.0));

      // Soft luminous core, outer vignette, faint animated grain.
      col += vec3(1.0, 0.82, 0.55) * (CORE_GLOW * 0.4) * smoothstep(0.3, 0.0, r);
      col *= 1.0 - 0.55 * smoothstep(0.6, 1.7, r);
      col += (hash21(gl_FragCoord.xy + fract(uTime) * 61.7) - 0.5) * 0.035;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const dpr = renderer.getPixelRatio();
  uniforms.uRes.value.set(
    Math.round(window.innerWidth * dpr),
    Math.round(window.innerHeight * dpr),
  );
}
window.addEventListener('resize', resize);
resize();

const start = performance.now();
function frame(now) {
  const t = (now - start) / 1000;
  uniforms.uTime.value = t;
  renderer.render(scene, camera);
  const degrees = String(Math.round(((t * SPIN * 180) / Math.PI) % 360)).padStart(3, '0');
  readout.textContent = `${degrees}° · ${FOLDS} FOLDS · ${Math.round(180 / FOLDS)}° SEG`;
  requestAnimationFrame(frame);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
