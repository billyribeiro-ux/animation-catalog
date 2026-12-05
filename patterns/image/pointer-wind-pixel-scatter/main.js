/**
 * Wind pixel scatter. The photograph is drawn as a mosaic of rigid pixel clusters in a
 * fragment shader. The cursor carries a gust: clusters inside its reach are shoved along
 * the direction of travel, and where neighbouring clusters shear apart the sheet tears
 * open. When the cursor rests the gust dies exponentially and only a small standing
 * breeze remains, so the plate reads as settled again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 26; // px, side of one pixel cluster
const GUST_SCALE = 0.4; // px of scatter per px/s of cursor speed
const GUST_CAP = 88; // px, furthest any cluster is carried
const GUST_RADIUS = 240; // px, reach of the gust around the cursor
const GUST_DECAY = 900; // ms; the gust loses ~63% of its push this long after the cursor stops
const BREEZE = 18; // px, standing push the resting cursor exhales
const BREEZE_RADIUS = 190; // px, reach of that standing push
const FOLLOW = 0.45; // how quickly tracked velocity takes up the cursor's instant velocity
const VEL_DECAY = 1.2; // 1/s decay of tracked velocity while the cursor is still
// ---------------------------------------------------------------------------------------------

const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;
uniform sampler2D u_image;
uniform vec2 u_res;      // device pixels
uniform float u_dpr;
uniform vec2 u_texScale; // 1 / drawn image size, CSS px
uniform vec2 u_texOff;   // cover-fit letterbox, CSS px
uniform vec2 u_pointer;  // cursor, CSS px
uniform vec2 u_gust;     // gust displacement cap applied outside, CSS px
uniform vec2 u_wind;     // unit vector the cursor last travelled
uniform float u_breeze;  // standing push, CSS px

const float CELL = ${CELL.toFixed(1)};
const float RG = ${GUST_RADIUS.toFixed(1)};
const float RB = ${BREEZE_RADIUS.toFixed(1)};

vec2 cellDisp(vec2 c) {
  vec2 fromP = c - u_pointer;
  // The gust's footprint stretches along the travel axis, so the tear reads downwind.
  float along = dot(fromP, u_wind);
  float across = dot(fromP, vec2(-u_wind.y, u_wind.x));
  float re = sqrt(0.35 * along * along + across * across);
  float fg = exp(-(re * re) / (RG * RG));
  float fb = exp(-(re * re) / (RB * RB));
  vec2 dir = vec2(0.0);
  float r = length(fromP);
  if (r > 1.0) {
    dir = fromP / r;
  }
  return u_gust * fg + dir * (u_breeze * fb);
}

float hash(vec2 c) {
  return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;
  vec2 id = floor(p / CELL);
  vec2 c = (id + 0.5) * CELL;
  vec2 disp = cellDisp(c);
  vec2 dispL = cellDisp(c - vec2(CELL, 0.0));
  vec2 dispR = cellDisp(c + vec2(CELL, 0.0));
  vec2 dispU = cellDisp(c - vec2(0.0, CELL));
  vec2 dispD = cellDisp(c + vec2(0.0, CELL));
  // Cracks open along cell edges where the neighbours have sheared apart; the tile
  // interior always keeps its image, so the tear never collapses into a flat block.
  vec2 f = fract(p / CELL);
  float crack =
    (1.0 - smoothstep(0.0, 7.0, f.x * CELL)) * smoothstep(2.5, 9.0, length(disp - dispL)) +
    (1.0 - smoothstep(0.0, 7.0, (1.0 - f.x) * CELL)) * smoothstep(2.5, 9.0, length(disp - dispR)) +
    (1.0 - smoothstep(0.0, 7.0, f.y * CELL)) * smoothstep(2.5, 9.0, length(disp - dispU)) +
    (1.0 - smoothstep(0.0, 7.0, (1.0 - f.y) * CELL)) * smoothstep(2.5, 9.0, length(disp - dispD));
  float gap = clamp(crack, 0.0, 1.0);
  // Each cluster is one flat pixel of the photo, sampled at the cluster's displaced centre:
  // a gust visibly carries the cluster's colour block with it.
  vec2 uv = (c - disp - u_texOff) * u_texScale;
  vec3 col = texture2D(u_image, uv).rgb;
  // The plate reads as assembled tiles: a tone shift per cluster and a hairline grout.
  col *= 0.92 + 0.16 * hash(id);
  float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  col *= 1.0 - 0.15 * smoothstep(0.07, 0.0, edge);
  float shear = length(dispR - dispL) + length(dispD - dispU);
  col *= 1.0 - 0.10 * smoothstep(4.0, 18.0, shear);
  // Torn edges reveal the warm paper backing the plate is printed on.
  vec3 backing = vec3(0.84, 0.80, 0.72);
  col = mix(col, backing, gap * 0.92);
  gl_FragColor = vec4(col, 1.0);
}
`;

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-gl]');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });

if (!gl) {
  // Software fallback: show the untouched plate rather than a blank stage.
  hero.classList.add('flat');
}

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let texScale = [1, 1];
let texOff = [0, 0];
let ready = false;
let tex = null;
let uniforms = {};
let lastMove = -1e9;
let lastX = 0;
let lastY = 0;
let lastT = 0;
const vel = { x: 0, y: 0 };
const pointer = { x: -9999, y: -9999 };
const wind = { x: 1, y: 0 };

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader) || 'shader failed to compile');
  }
  return shader;
}

function setupGL() {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program) || 'program failed to link');
  }
  gl.useProgram(program);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['u_res', 'u_dpr', 'u_texScale', 'u_texOff', 'u_pointer', 'u_gust', 'u_wind', 'u_breeze'].forEach((name) => {
    uniforms[name] = gl.getUniformLocation(program, name);
  });
}

function coverFit() {
  const iw = 1600;
  const ih = 1000;
  const cw = canvas.width / dpr;
  const ch = canvas.height / dpr;
  const s = Math.max(cw / iw, ch / ih);
  const dw = iw * s;
  const dh = ih * s;
  texScale = [1 / dw, 1 / dh];
  texOff = [(cw - dw) / 2, (ch - dh) / 2];
}

function resize() {
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    coverFit();
  }
}

const image = new Image();
image.onload = () => {
  if (!gl) return;
  tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  ready = true;
};
image.src = '/assets/abstract-01.jpg';

if (gl) {
  setupGL();
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener(
    'pointermove',
    (event) => {
      const now = performance.now();
      const step = Math.max(8, now - (lastT || now - 16)) / 1000;
      const ix = (event.clientX - lastX) / step;
      const iy = (event.clientY - lastY) / step;
      if (lastT) {
        vel.x += (ix - vel.x) * FOLLOW;
        vel.y += (iy - vel.y) * FOLLOW;
        const speed = Math.hypot(vel.x, vel.y);
        if (speed > 60) {
          wind.x += (vel.x / speed - wind.x) * 0.35;
          wind.y += (vel.y / speed - wind.y) * 0.35;
          const wl = Math.hypot(wind.x, wind.y) || 1;
          wind.x /= wl;
          wind.y /= wl;
        }
      }
      lastX = event.clientX;
      lastY = event.clientY;
      lastT = now;
      lastMove = now;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { passive: true }
  );

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const decay = Math.exp(-dt * VEL_DECAY);
    vel.x *= decay;
    vel.y *= decay;
    const energy = Math.exp(-(now - lastMove) / GUST_DECAY);
    let gx = vel.x * GUST_SCALE * energy;
    let gy = vel.y * GUST_SCALE * energy;
    const speed = Math.hypot(gx, gy);
    if (speed > GUST_CAP) {
      gx = (gx / speed) * GUST_CAP;
      gy = (gy / speed) * GUST_CAP;
    }
    gl.uniform2f(uniforms.u_res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.u_dpr, dpr);
    gl.uniform2f(uniforms.u_texScale, texScale[0], texScale[1]);
    gl.uniform2f(uniforms.u_texOff, texOff[0], texOff[1]);
    gl.uniform2f(uniforms.u_pointer, pointer.x, pointer.y);
    gl.uniform2f(uniforms.u_gust, gx, gy);
    gl.uniform2f(uniforms.u_wind, wind.x, wind.y);
    gl.uniform1f(uniforms.u_breeze, BREEZE);
    if (ready) {
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      gl.clearColor(0.043, 0.047, 0.062, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
