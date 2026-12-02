/**
 * Raymarched fusion reactor.
 *
 * A fullscreen quad carries a signed distance field: one wobbling plasma sphere plus three
 * tilted metal tori. Every ray sphere-marches the field; while it travels it accumulates an
 * emission term that falls off with distance to the core, so the glow is a volume rather
 * than a sprite. The core pulse, the ring precession and the slow camera orbit are all
 * phases of a single wall clock, which also drives the HUD readouts.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.55; // internal render size vs stage size (software WebGL budget)
const MAX_STEPS = 72; // raymarch steps per pixel
const PULSE_RATE = 1.6; // cycles per second of the core pulse
const GLOW_GAIN = 0.024; // glow accumulated per step at the core surface
const ORBIT_SPEED = 0.11; // radians per second of the camera orbit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const outputEl = document.querySelector('[data-output]');
const tempEl = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(2, 2) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec2 uResolution;

    const int MAX_STEPS = ${MAX_STEPS};
    const float PULSE_RATE = ${PULSE_RATE.toFixed(2)};
    const float GLOW_GAIN = ${GLOW_GAIN.toFixed(4)};
    const float ORBIT_SPEED = ${ORBIT_SPEED.toFixed(3)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    // Cheap band-limited wobble: the "heat" pattern on the core surface.
    float wobble(vec3 p, float t) {
      float a = sin(p.x * 5.3 + t * 2.1) * sin(p.y * 6.1 - t * 1.7) * sin(p.z * 5.7 + t * 2.6);
      float b = 0.5 * sin(p.x * 9.7 - t * 3.3) * sin(p.z * 8.9 + t * 4.1);
      return a + b;
    }

    float coreSDF(vec3 p, float r) {
      return length(p) - r + wobble(p, uTime) * 0.045;
    }

    float sdTorus(vec3 p, float R, float r) {
      vec2 q = vec2(length(p.xz) - R, p.y);
      return length(q) - r;
    }

    // A torus, tilted and precessing: the spin about its own axis is invisible on a
    // torus, so the rings are animated by rotating their tilt plane instead.
    float ringSDF(vec3 p, float tilt, float spin, float R, float r) {
      vec3 q = p;
      q.xz = rot(spin) * q.xz;
      q.yz = rot(tilt) * q.yz;
      return sdTorus(q, R, r);
    }

    float ringsSDF(vec3 p) {
      float d = ringSDF(p, 0.95, uTime * 0.42, 2.1, 0.085);
      d = min(d, ringSDF(p, -0.55, -uTime * 0.31 + 1.7, 2.6, 0.06));
      d = min(d, ringSDF(p, 1.4, uTime * 0.23 + 3.9, 3.05, 0.05));
      return d;
    }

    float map(vec3 p, float coreR) {
      return min(ringsSDF(p), coreSDF(p, coreR));
    }

    vec3 normalAt(vec3 p, float coreR) {
      vec2 e = vec2(0.004, -0.004);
      return normalize(
        e.xyy * map(p + e.xyy, coreR) +
        e.yyx * map(p + e.yyx, coreR) +
        e.yxy * map(p + e.yxy, coreR) +
        e.xxx * map(p + e.xxx, coreR));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

      float t = uTime;
      float coreR = 0.92 + 0.06 * sin(t * PULSE_RATE);
      float flash = 0.5 + 0.5 * sin(t * PULSE_RATE);

      float ang = t * ORBIT_SPEED;
      vec3 ro = vec3(sin(ang) * 4.4, 0.75 + sin(t * 0.09) * 0.35, cos(ang) * 4.4);
      vec3 ta = vec3(0.0, 0.15, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.6 + rt * uv.x + up * uv.y);

      float march = 0.0;
      float hitId = -1.0;
      float glow = 0.0;
      for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * march;
        float dCore = coreSDF(p, coreR);
        float dRing = ringsSDF(p);
        float d = min(dCore, dRing);
        glow += exp(-max(dCore, 0.0) * 2.4) * (GLOW_GAIN + 0.013 * flash);
        if (d < 0.0018 + march * 0.0016) {
          hitId = dCore < dRing ? 1.0 : 2.0;
          break;
        }
        // Everything sits inside a ball of radius 4.7: jump straight to its shell.
        float bound = length(p) - 4.7;
        march += bound > 0.35 ? bound : d * 0.8;
        if (march > 30.0) { march = 30.0; break; }
      }

      vec3 bg = mix(vec3(0.028, 0.014, 0.009), vec3(0.008, 0.008, 0.011), clamp(uv.y * 0.5 + 0.5, 0.0, 1.0));
      vec3 col = bg;
      if (hitId > 0.0) {
        vec3 p = ro + rd * march;
        vec3 n = normalAt(p, coreR);
        vec3 ember = vec3(1.0, 0.36, 0.08);
        if (hitId < 1.5) {
          // Plasma: heat mapped through a black-body-ish ramp, flaring on the pulse.
          float heat = clamp(0.5 + 0.5 * wobble(p * 1.35, t * 1.35), 0.0, 1.0);
          heat = pow(heat, 1.5) + flash * 0.2;
          col = mix(vec3(0.5, 0.06, 0.02), vec3(1.35, 0.55, 0.12), heat);
          col = mix(col, vec3(1.7, 1.45, 1.1), smoothstep(0.75, 1.05, heat));
        } else {
          // Rings: dark gunmetal lit only by the core, with distance fade.
          vec3 ld = normalize(-p);
          float atten = 5.5 / (dot(p, p) + 1.2);
          float dif = max(dot(n, ld), 0.0);
          float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
          float spec = pow(max(dot(reflect(rd, n), ld), 0.0), 24.0);
          col = vec3(0.05, 0.055, 0.065) * (0.5 + 0.5 * n.y);
          col += ember * dif * atten;
          col += ember * rim * 0.45;
          col += vec3(1.0, 0.8, 0.6) * spec * atten * 0.9;
          col = mix(bg, col, exp(-march * 0.05));
        }
      }

      col += vec3(1.0, 0.4, 0.1) * glow;
      col = 1.0 - exp(-col * 1.9);
      float vig = 1.0 - 0.22 * smoothstep(0.7, 1.6, length(uv));
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(stage.clientWidth * RES_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(stage);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  if (outputEl) outputEl.textContent = (96.2 + 2.9 * Math.sin(t * 0.7)).toFixed(1) + '%';
  if (tempEl) tempEl.textContent = String(Math.round(3380 + 130 * Math.sin(t * 0.43)));
  renderer.render(scene, camera);
});
