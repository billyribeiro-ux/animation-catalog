/**
 * SDF Boolean Gears Carve.
 *
 * A fullscreen raymarched signed-distance-field shader uses smooth boolean subtraction to
 * carve three intermeshing, continuously rotating 3D gears out of a solid rounded titanium
 * block. The outer block and the carved interior gear cavities carry distinct materials
 * (brushed steel vs. burnished bronze) with soft crevice ambient occlusion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GEAR_SPEED = 1.15; // angular rotation speed of the primary carving gear (rad/s)
const CARVE_SMOOTH = 0.045; // fillet radius of the smooth boolean subtraction
const RENDER_SCALE = 0.85; // internal resolution factor for responsive software WebGL
const BLOCK_TILT = 0.34; // gentle continuous yaw oscillation amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rpmEl = document.querySelector('[data-rpm]');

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
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uGearSpeed: { value: GEAR_SPEED },
  uSmooth: { value: CARVE_SMOOTH },
  uTilt: { value: BLOCK_TILT },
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
    uniform float uGearSpeed;
    uniform float uSmooth;
    uniform float uTilt;

    varying vec2 vUv;

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    // 3D extruded involute-style gear SDF centered on Z axis
    float sdGear(vec3 p, float radius, float teeth, float toothDepth, float halfThick, float boreR, float angle) {
      vec2 q = rot2(angle) * p.xy;
      float r = length(q);
      float theta = atan(q.y, q.x);

      // Crisp trapezoidal gear tooth profile
      float toothWave = clamp(sin(theta * teeth) * 2.4, -1.0, 1.0) * 0.5 + 0.5;
      float outerR = radius + toothWave * toothDepth;

      // 2D signed distance to toothed disc with a raised center axle island (hollowed gear)
      float dOuter = r - outerR;
      float dBore = boreR - r;
      float d2 = max(dOuter, dBore);

      // Extrude along Z with clean bevel
      vec2 w = vec2(d2, abs(p.z) - halfThick);
      return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.025;
    }

    // Smooth boolean subtraction returning (distance, blendFactor [0=block, 1=carved])
    vec2 opSmoothSub(float dBlock, float dCutter, float k) {
      float h = clamp(0.5 - 0.5 * (dBlock + dCutter) / k, 0.0, 1.0);
      float d = mix(dBlock, -dCutter, h) + k * h * (1.0 - h);
      return vec2(d, h);
    }

    // Returns vec2(signedDistance, materialId: 0=steel block, 1=carved bronze, 2=floor)
    vec2 mapScene(vec3 p) {
      float floorD = p.y + 2.35;

      // Shift sculpture slightly right to balance left typography
      vec3 bp = p - vec3(0.95, 0.05, 0.0);
      bp.xz = rot2(-0.38 + sin(uTime * 0.55) * uTilt) * bp.xz;
      bp.yz = rot2(0.24 + cos(uTime * 0.42) * 0.08) * bp.yz;

      // Solid machined billet block
      float dBlock = sdRoundBox(bp, vec3(1.88, 1.58, 0.72), 0.14);

      float spin = uTime * uGearSpeed;
      float plunge = 0.06 * sin(uTime * 1.3);

      // Three intermeshing gears carving deep cavities into front & upper faces
      // Gear 1: large main 12-tooth gear on lower-left face
      float g1 = sdGear(
        bp - vec3(-0.48, -0.26, 0.42 + plunge),
        0.78, 12.0, 0.21, 0.56, 0.26, spin
      );
      // Gear 2: medium 10-tooth meshing gear on upper-right face (counter-rotating)
      float g2 = sdGear(
        bp - vec3(0.66, 0.48, 0.38 - plunge),
        0.62, 10.0, 0.19, 0.56, 0.22, -spin * 1.2 + 0.31
      );
      // Gear 3: smaller 8-tooth meshing gear carving through the lower-right corner
      float g3 = sdGear(
        bp - vec3(0.92, -0.78, 0.40 + plunge * 0.5),
        0.48, 8.0, 0.18, 0.58, 0.17, spin * 1.5 + 0.15
      );
      // Gear 4: top-face vertical milling cutter carving down through the top edge
      vec3 topP = bp - vec3(-0.32, 1.32, -0.05);
      float g4 = sdGear(
        vec3(topP.x, topP.z, topP.y),
        0.58, 10.0, 0.18, 0.52, 0.18, -spin * 0.9
      );

      float dCutters = min(min(g1, g2), min(g3, g4));
      vec2 carved = opSmoothSub(dBlock, dCutters, uSmooth);

      if (floorD < carved.x) {
        return vec2(floorD, 2.0);
      }
      return vec2(carved.x, carved.y);
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0025, -0.0025);
      return normalize(
        e.xyy * mapScene(p + e.xyy).x +
        e.yyx * mapScene(p + e.yyx).x +
        e.yxy * mapScene(p + e.yxy).x +
        e.xxx * mapScene(p + e.xxx).x
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 5; i++) {
        float h = 0.04 + 0.11 * float(i);
        float d = mapScene(p + n * h).x;
        occ += (h - d) * sca;
        sca *= 0.72;
      }
      return clamp(1.0 - 2.4 * occ, 0.0, 1.0);
    }

    float softShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.06;
      for (int i = 0; i < 18; i++) {
        float h = mapScene(ro + rd * t).x;
        res = min(res, 7.0 * h / t);
        t += clamp(h, 0.04, 0.35);
        if (res < 0.02 || t > 7.0) break;
      }
      return clamp(res, 0.12, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / uResolution.y;

      vec3 ro = vec3(0.0, 0.65, 5.4);
      vec3 ta = vec3(0.15, -0.05, 0.0);
      vec3 ww = normalize(ta - ro);
      vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
      vec3 vv = cross(uu, ww);
      vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.55 * ww);

      // Workshop studio backdrop gradient
      vec3 bg = mix(vec3(0.055, 0.062, 0.078), vec3(0.11, 0.125, 0.155), clamp(uv.y + 0.55, 0.0, 1.0));

      float t = 0.0;
      float matId = -1.0;
      for (int i = 0; i < 72; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.002) {
          matId = h.y;
          break;
        }
        t += h.x;
        if (t > 18.0) break;
      }

      vec3 col = bg;
      if (matId >= 0.0) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 v = -rd;

        vec3 keyDir = normalize(vec3(0.62, 0.72, 0.52));
        vec3 rimDir = normalize(vec3(-0.7, 0.35, -0.4));

        float ao = calcAO(p, n);
        float sh = softShadow(p + n * 0.015, keyDir);
        float diff = max(0.0, dot(n, keyDir));
        float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
        vec3 halfV = normalize(keyDir + v);

        if (matId > 1.5) {
          // Workshop floor with subtle radial falloff
          float radial = exp(-length(p.xz - vec2(0.95, 0.0)) * 0.26);
          vec3 floorCol = vec3(0.075, 0.082, 0.098) * (0.45 + 0.75 * diff * sh) * ao;
          col = mix(bg, floorCol, radial);
        } else {
          // Interpolate between brushed steel exterior (0) and burnished bronze cavity (1)
          float carveMask = smoothstep(0.18, 0.78, matId);

          // Fine brushed metal anisotropy lines
          float brush = 0.94 + 0.06 * sin(p.y * 85.0 + p.x * 12.0);
          vec3 steelBase = vec3(0.64, 0.69, 0.76) * brush;
          vec3 bronzeBase = vec3(0.92, 0.50, 0.20) * (0.92 + 0.08 * sin(p.z * 90.0));
          vec3 albedo = mix(steelBase, bronzeBase, carveMask);

          float specPow = mix(42.0, 28.0, carveMask);
          float spec = pow(max(0.0, dot(n, halfV)), specPow);
          vec3 specCol = mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.76, 0.45), carveMask);

          // Warm machined glow deep along the beveled boolean seam
          float seamGlow = smoothstep(0.08, 0.5, matId) * (1.0 - smoothstep(0.5, 0.92, matId));

          col = albedo * (vec3(0.24, 0.27, 0.32) * ao + vec3(1.15, 1.08, 0.98) * diff * sh)
              + specCol * spec * sh * 0.95
              + vec3(0.45, 0.62, 0.85) * max(0.0, dot(n, rimDir)) * 0.35 * ao
              + mix(vec3(0.5, 0.6, 0.8), vec3(1.0, 0.6, 0.28), carveMask) * rim * 0.35
              + vec3(1.0, 0.56, 0.18) * seamGlow * 0.42;

          float fog = 1.0 - exp(-t * t * 0.004);
          col = mix(col, bg, clamp(fog, 0.0, 1.0));
        }
      }

      // Tone mapping & gamma
      col = col / (col + vec3(0.85));
      col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const startTime = performance.now();

function update(elapsed) {
  uniforms.uTime.value = elapsed;
  const deg = ((elapsed * GEAR_SPEED * 180) / Math.PI) % 360;
  const depth = 0.56 + 0.06 * Math.sin(elapsed * 1.3);
  rpmEl.innerHTML = `DRIVE <b>${deg.toFixed(1).padStart(5, '0')}°</b> · CUT DEPTH ${depth.toFixed(2)}`;
  renderer.render(scene, camera);
}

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
