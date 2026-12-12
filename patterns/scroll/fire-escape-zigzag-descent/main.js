/**
 * Fire-escape zigzag descent.
 *
 * A fixed full-viewport canvas paints a tenement at dusk and the scroll moves the camera
 * down the building. Three planes parallax — skyline at 0.12, facade at 0.94, the fire
 * escape and street at 1.0 — and the escape repeats at the true floor pitch, so the
 * railings pass at an even zigzag rhythm all the way down. Every frame is a pure function
 * of scroll progress, so each stop settles the instant the jump lands.
 */

// --- Tunables ---
const TRACK_VH = 620; // scroll track length, in viewport heights
const FLOORS = 6;
const FP = 280; // floor pitch in world px — the escape repeats at exactly this rhythm
const CAM_TOP = 1560; // camera centre (world y) at scroll 0, at the roof terrace
const CAM_BOT = 300; // camera centre at scroll 100%, at street level
const SKY_K = 0.12; // parallax rate of the distant skyline
const WALL_K = 0.94; // parallax rate of the facade behind the escape
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

const ROOF_Y = FLOORS * FP + 60;
const CAM_MID = (CAM_TOP + CAM_BOT) / 2;
const camAt = (camC, k) => k * camC + (1 - k) * CAM_MID;

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

function cameraLabel(p) {
  if (p >= 0.965) return 'STREET LEVEL';
  if (p <= 0.02) return 'ROOF TERRACE';
  const level = clamp(Math.round(lerp(CAM_TOP, CAM_BOT, p) / FP), 1, 6);
  return 'LEVEL 0' + level;
}

function draw(p) {
  const camC = lerp(CAM_TOP, CAM_BOT, p);
  const E = W * 0.48; // landing rail of the fire escape
  const S = (y, k) => H / 2 - (y - camAt(camC, k));

  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#131a2b');
  sky.addColorStop(0.45, '#332a40');
  sky.addColorStop(0.78, '#6e4536');
  sky.addColorStop(1, '#8a5340');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars, moon and distant skyline on the slow layer.
  ctx.fillStyle = '#e9e2d2';
  for (let i = 0; i < 46; i++) {
    const stx = rnd(i) * W;
    const sty = S(700 + rnd(i + 90) * 1500, SKY_K);
    if (sty > -6 && sty < H * 0.8) {
      ctx.globalAlpha = 0.12 + 0.38 * rnd(i + 40);
      ctx.fillRect(stx, sty, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  for (let j = 0; j < 16; j++) {
    const bw = 46 + rnd(j + 7) * 90;
    const bx = -30 + j * (W / 15) + rnd(j) * 26;
    const topY = 240 + rnd(j + 21) * 1350;
    const ty = S(topY, SKY_K);
    const th = S(0, SKY_K) - ty;
    if (ty > H || ty + th < 0) continue;
    ctx.fillStyle = '#1f1a25';
    ctx.fillRect(bx, ty, bw, th);
    if (th > 70) {
      ctx.fillStyle = '#ffb765';
      for (let d = 0; d < 2; d++) {
        ctx.fillRect(bx + 8 + rnd(j * 9 + d) * (bw - 16), ty + 14 + rnd(j * 9 + d + 3) * Math.min(th - 24, 300), 3, 4);
      }
    }
  }

  // Moon, painted after the skyline so no block edge slices it.
  const moonY = S(1180, SKY_K);
  if (moonY > -30 && moonY < H + 30) {
    ctx.fillStyle = '#f2e9cf';
    ctx.beginPath();
    ctx.arc(W * 0.63, moonY, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Facade on the wall layer.
  const bx0 = W * 0.46;
  const bx1 = W * 1.04;
  ctx.fillStyle = '#4b3330';
  ctx.fillRect(bx0, S(ROOF_Y, WALL_K), bx1 - bx0, H);
  ctx.strokeStyle = 'rgba(22, 14, 14, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const wallCam = camAt(camC, WALL_K);
  for (let y = Math.ceil((wallCam - H / 2 - 20) / 16) * 16; y < wallCam + H / 2 + 20; y += 16) {
    const yy = S(y, WALL_K);
    if (yy < -4 || yy > H + 4) continue;
    ctx.moveTo(bx0, yy);
    ctx.lineTo(bx1, yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#2c2024';
  ctx.fillRect(bx0 - 8, S(ROOF_Y, WALL_K), bx1 - bx0 + 8, 26);
  ctx.fillStyle = '#3a2a2c';
  for (let dx = 0; dx < bx1 - bx0; dx += 34) ctx.fillRect(bx0 - 8 + dx, S(ROOF_Y, WALL_K) + 9, 20, 10);

  // Roof furniture: water tank, stack, aerial, terrace door.
  const tankX = W * 0.9;
  ctx.fillStyle = '#241c20';
  ctx.fillRect(tankX - 40, S(ROOF_Y - 66, WALL_K), 8, 66);
  ctx.fillRect(tankX + 32, S(ROOF_Y - 66, WALL_K), 8, 66);
  ctx.fillStyle = '#33262a';
  ctx.fillRect(tankX - 52, S(ROOF_Y - 176, WALL_K), 104, 110);
  ctx.fillStyle = '#241c20';
  ctx.beginPath();
  ctx.moveTo(tankX - 60, S(ROOF_Y - 176, WALL_K));
  ctx.lineTo(tankX + 60, S(ROOF_Y - 176, WALL_K));
  ctx.lineTo(tankX, S(ROOF_Y - 206, WALL_K));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#241c20';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W * 0.55, S(ROOF_Y, WALL_K));
  ctx.lineTo(W * 0.55, S(ROOF_Y + 120, WALL_K));
  ctx.moveTo(W * 0.535, S(ROOF_Y + 100, WALL_K));
  ctx.lineTo(W * 0.565, S(ROOF_Y + 100, WALL_K));
  ctx.stroke();
  ctx.fillStyle = '#241a1c';
  ctx.fillRect(W * 0.575, S(ROOF_Y - 88, WALL_K), 44, 88);
  ctx.fillStyle = '#38292a';
  ctx.fillRect(W * 0.575 - 6, S(ROOF_Y - 94, WALL_K), 56, 8);

  // Windows; a deterministic subset is lit, each with its own small domestic scene.
  for (let i = 0; i < FLOORS; i++) {
    for (let c = 0; c < 3; c++) {
      const wx = bx0 + 110 + c * 160;
      const wy = S(i * FP + 165, WALL_K);
      const ww = 72;
      const wh = 105;
      if (wy > H + 30 || wy < -wh - 30) continue;
      const lit = ((i * 5 + c * 3) % 7) < 3;
      ctx.fillStyle = '#2a1e20';
      ctx.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      if (lit) {
        const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
        wg.addColorStop(0, '#ffd9a0');
        wg.addColorStop(1, '#e89a55');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);
        windowScene(wx, wy, ww, wh, i * 3 + c);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = '#ffb765';
        ctx.fillRect(wx - 10, wy + wh + 6, ww + 20, 26);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#252b36';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = 'rgba(210, 190, 180, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh);
        ctx.lineTo(wx + ww, wy);
        ctx.stroke();
      }
      ctx.fillStyle = '#1c1416';
      ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
      ctx.fillStyle = '#38292a';
      ctx.fillRect(wx - 10, wy + wh + 6, ww + 20, 8);
    }
  }

  function windowScene(x, y, w, h, kind) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#6e3d1e';
    const k = kind % 6;
    if (k === 0) {
      ctx.beginPath();
      ctx.arc(x + w * 0.3, y + h * 0.55, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + w * 0.3 - 10, y + h * 0.66, 20, h * 0.34);
      ctx.fillRect(x + w * 0.62, y + h * 0.52, 4, 26);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.52, y + h * 0.42);
      ctx.lineTo(x + w * 0.78, y + h * 0.42);
      ctx.lineTo(x + w * 0.65, y + h * 0.54);
      ctx.closePath();
      ctx.fill();
    } else if (k === 1) {
      for (let f = 0; f < 3; f++) {
        const px = x + w * (0.2 + f * 0.28);
        ctx.fillRect(px - 2, y + h * 0.5, 4, h * 0.5);
        ctx.beginPath();
        ctx.ellipse(px, y + h * 0.42, 12, 16, f * 0.4 - 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (k === 2) {
      ctx.fillStyle = 'rgba(120, 190, 220, 0.85)';
      ctx.fillRect(x + w * 0.62, y + h * 0.34, w * 0.26, h * 0.34);
      ctx.fillStyle = '#6e3d1e';
      ctx.beginPath();
      ctx.arc(x + w * 0.2, y + h * 0.5, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + w * 0.2 - 9, y + h * 0.6, 18, h * 0.4);
      ctx.beginPath();
      ctx.arc(x + w * 0.36, y + h * 0.52, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + w * 0.36 - 8, y + h * 0.62, 16, h * 0.38);
    } else if (k === 3) {
      ctx.fillRect(x + w * 0.12, y + h * 0.2, w * 0.76, 5);
      for (let b = 0; b < 7; b++) ctx.fillRect(x + w * (0.16 + b * 0.1), y + h * 0.3 + (b % 2) * 6, 6, h * 0.24);
      ctx.fillRect(x + w * 0.12, y + h * 0.6, w * 0.76, 5);
      for (let b = 0; b < 6; b++) ctx.fillRect(x + w * (0.18 + b * 0.11), y + h * 0.68, 6, h * 0.26);
    } else if (k === 4) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.2, y + h * 0.5, x + w * 0.08, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.5, x + w * 0.92, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.68, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + w * 0.5 - 11, y + h * 0.76, 22, h * 0.24);
    } else {
      ctx.fillRect(x + w * 0.1, y + h * 0.3, w * 0.8, 3);
      for (let g = 0; g < 4; g++) ctx.fillRect(x + w * (0.18 + g * 0.2), y + h * 0.33, 16, h * 0.3);
    }
    ctx.restore();
  }

  // Fire escape on the near layer: landings, half-landings and zigzag flights at the true
  // floor pitch.
  const IRON = '#10141a';
  const IRON_LIT = '#5c6672';
  const EB = E + 420;

  function flight(xa, ya, xb, yb) {
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let t = 0; t <= 10; t++) {
      const f = t / 10;
      const x = lerp(xa, xb, f);
      const y = S(lerp(ya, yb, f), 1);
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x + 9, y);
    }
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(xa - 7, S(ya - 12, 1));
    ctx.lineTo(xb + 7, S(yb - 12, 1));
    ctx.stroke();
    ctx.strokeStyle = IRON_LIT;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(xa, S(ya + 56, 1));
    ctx.lineTo(xb, S(yb + 56, 1));
    ctx.stroke();
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let t = 0; t <= 8; t++) {
      const f = t / 8;
      const x = lerp(xa, xb, f);
      const y = lerp(ya, yb, f);
      ctx.moveTo(x, S(y + 56, 1));
      ctx.lineTo(x, S(y, 1));
    }
    ctx.stroke();
  }

  function platform(x0, x1, y) {
    const yy = S(y, 1);
    ctx.fillStyle = IRON;
    ctx.fillRect(x0, yy, x1 - x0, 10);
    ctx.strokeStyle = IRON_LIT;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, S(y + 56, 1));
    ctx.lineTo(x1, S(y + 56, 1));
    ctx.stroke();
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let px = x0 + 10; px < x1 - 4; px += 34) {
      ctx.moveTo(px, S(y + 56, 1));
      ctx.lineTo(px, yy);
    }
    ctx.moveTo(x0 + 8, yy);
    ctx.lineTo(x0 + 8, S(y + FP * 0.45, 1));
    ctx.moveTo(x1 - 8, yy);
    ctx.lineTo(x1 - 8, S(y + FP * 0.45, 1));
    ctx.stroke();
  }

  for (let i = 1; i <= FLOORS; i++) {
    const ly = i * FP;
    platform(E - 40, E + 200, ly);
    platform(EB - 90, EB + 110, ly - FP / 2);
    flight(E + 180, ly, EB - 100, ly - FP / 2);
    flight(EB - 100, ly - FP / 2, E + 180, ly - FP);
  }
  platform(E - 40, E + 200, 6); // ground landing under the last flight

  // Street plane: sidewalk, kerb, road, lamp and the cat under the final stair.
  const streetY = S(0, 1);
  if (streetY < H + 60) {
    ctx.fillStyle = '#575049';
    ctx.fillRect(0, streetY, W, H - streetY + 60);
    ctx.fillStyle = 'rgba(20, 18, 18, 0.45)';
    for (let x = 12; x < W; x += 62) ctx.fillRect(x, streetY + 9, 26, 3);
    ctx.fillStyle = '#403d3a';
    ctx.fillRect(0, streetY + 26, W, H);
    ctx.fillStyle = '#4c4744';
    ctx.fillRect(0, streetY + 26, W, 6);
    const lx = W * 0.437;
    ctx.fillStyle = '#171a20';
    ctx.fillRect(lx - 4, S(258, 1), 8, 258);
    ctx.fillRect(lx - 12, S(266, 1), 24, 10);
    const cone = ctx.createLinearGradient(0, S(252, 1), 0, streetY);
    cone.addColorStop(0, 'rgba(255, 196, 110, 0.3)');
    cone.addColorStop(1, 'rgba(255, 196, 110, 0.04)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 7, S(252, 1));
    ctx.lineTo(lx + 7, S(252, 1));
    ctx.lineTo(lx + 330, streetY);
    ctx.lineTo(lx - 150, streetY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(lx, S(250, 1), 9, 0, Math.PI * 2);
    ctx.fill();
    drawCat(E + 240, 4);
  }

  function drawCat(cx, gy) {
    const base = S(gy, 1);
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(1.35, 1.35);
    // warm rim from the street lamp so the silhouette reads at dusk
    ctx.strokeStyle = 'rgba(255, 178, 125, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = '#191a20';
    ctx.beginPath();
    ctx.ellipse(0, -15, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-10, -31, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, -37);
    ctx.lineTo(-15, -47);
    ctx.lineTo(-10, -38);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(-4, -47);
    ctx.lineTo(0, -37);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-15, -14, 4, 14);
    ctx.fillRect(-5, -14, 4, 14);
    ctx.strokeStyle = '#191a20';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(13, -11);
    ctx.quadraticCurveTo(28, -16, 24, -36);
    ctx.stroke();
    ctx.fillStyle = '#ffe9c9';
    ctx.fillRect(-14, -33, 3, 3);
    ctx.fillRect(-8, -33, 3, 3);
    ctx.restore();
  }
}

function frame() {
  const p = progress();
  if (frame.lastP === undefined || Math.abs(p - frame.lastP) > 0.0004) {
    draw(p);
    readout.textContent = cameraLabel(p);
    fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    frame.lastP = p;
  }
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
