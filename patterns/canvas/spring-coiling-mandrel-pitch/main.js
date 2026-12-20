/**
 * Spring coiling machine. Music wire feeds through straighteners and spinning feed rolls,
 * coils onto the mandrel past the pitch pins, and the cut blade drops the finished spring
 * into a tray. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.62;    // seconds before the first coil begins to form
const COIL_TIME = 3.4; // seconds to wind a full spring
const COILS = 14;      // coils in a finished spring
const PITCH = 26;      // pixels between coil centre-lines, the gap the pitch pins set
const R_COIL = 124;    // pixels of coil radius (side-view amplitude)
const WIRE = 12;       // pixels of wire diameter
const BLADE = 0.16;    // seconds the cut blade takes to seat
const SLIDE = 138;     // pixels the cut spring slides right to clear the mandrel tip
const SLIDE_T = 0.22;  // seconds of that slide
const FALL_G = 1300;   // gravity of the drop, px per s^2
const HOLD = 3.6;      // seconds the tray holds the spring before the replay
const FADE = 0.5;      // seconds of the replay fade
// ----------------------------------------------------------------------------------------------

const CUT_AT = START + COIL_TIME;       // blade starts down
const SEVER_AT = CUT_AT + BLADE;        // spring cut free
const FALL_AT = SEVER_AT + SLIDE_T;     // spring starts falling
const LOOP = FALL_AT + 1.3 + HOLD + FADE;

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipStatus = document.querySelector('[data-status]');
const chipN = document.querySelector('[data-n]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1, H = 1, u = 1, t0 = -1, statusShown = '', nShown = -1;
const G = {};
const PHASE0 = Math.PI / 2;
const LABEL = '#b9c1cb';

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.3, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const box = copy.getBoundingClientRect();
  const narrow = W < 880;
  G.wireY = narrow ? Math.min(box.bottom + 70 * u, H * 0.6) : Math.max(H * 0.585, box.bottom + 56 * u);
  // straightener: the whole frame sits inside the shot
  G.frame = { x: 12 * u, y: G.wireY - 62 * u, w: 200 * u, h: 124 * u };
  G.rolls = [
    { x: 40 * u, dy: -28 * u, dir: 1 },
    { x: 98 * u, dy: 28 * u, dir: -1 },
    { x: 156 * u, dy: -28 * u, dir: 1 },
  ];
  G.rollR = 15 * u;
  G.feedBlock = { x: 224 * u, y: G.wireY - 62 * u, w: 76 * u, h: 124 * u };
  G.feedRolls = [
    { x: 262 * u, dy: -34 * u, dir: 1 },
    { x: 262 * u, dy: 34 * u, dir: -1 },
  ];
  G.feedR = 27 * u;
  G.holder = { x: 560 * u, y: G.wireY - 58 * u, w: 60 * u, h: 116 * u };
  G.stub = { x: 620 * u, y: G.wireY - 16 * u, w: 72 * u, h: 32 * u };
  // coiling head: rollers flanking the coil on a backplate, pitch pins just outside it
  G.discs = [
    { x: 763 * u, dy: -167 * u },
    { x: 763 * u, dy: 167 * u },
  ];
  G.discR = 33 * u;
  G.pins = [
    { x: 826 * u, dy: -148 * u },
    { x: 826 * u, dy: 148 * u },
  ];
  G.formX = 706 * u;
  G.bladeX = 690 * u;
  G.bladeW = 30 * u;
  // tray: a deep bin under the coiling head, reaching to the right edge with a margin
  const trayR = Math.min(W - 16, 1264 * u);
  const trayL = Math.max(804 * u, trayR - 460 * u);
  G.trayL = trayL;
  G.trayR = trayR;
  G.trayBot = Math.max(H - 18, 420);
  G.trayTop = G.trayBot - 280 * u;
  G.restY = G.trayBot - 6 * u - (R_COIL + WIRE / 2) * u;
  G.fallDy = Math.max(20, G.restY - G.wireY);
  G.tf = Math.sqrt((2 * G.fallDy) / FALL_G);
  // base plate the whole line stands on, ending just left of the tray
  G.benchTop = G.trayBot - 78 * u;
  G.benchBot = G.benchTop + 24 * u;
  G.legBot = G.trayBot - 6 * u;
  G.benchR = Math.min(788 * u, trayL - 16 * u);
  G.glow = ctx.createRadialGradient(W * 0.5, H * 0.92, 40, W * 0.5, H * 0.92, W * 0.7);
  G.glow.addColorStop(0, 'rgba(232, 161, 60, 0.07)');
  G.glow.addColorStop(1, 'rgba(232, 161, 60, 0)');
}

function state(t) {
  const formed = Math.min(1, Math.max(0, (t - START) / COIL_TIME)) * COILS * PITCH * u;
  const coils = Math.min(COILS, Math.floor(formed / (PITCH * u) + 1e-9));
  let phase = 'coil';
  let xoff = 0;
  let dy = 0;
  let ang = 0;
  let sq = 1;
  if (t >= SEVER_AT) {
    phase = 'sever';
    const p = Math.min(1, (t - SEVER_AT) / SLIDE_T);
    xoff = SLIDE * u * (1 - (1 - p) * (1 - p));
    ang = 0.05 * p;
    if (t >= FALL_AT) {
      phase = 'fall';
      xoff = SLIDE * u;
      ang = 0.06;
      const uu = t - FALL_AT;
      if (uu < G.tf) {
        dy = 0.5 * FALL_G * uu * uu;
        ang = 0.06 * (uu / G.tf);
      } else {
        const u2 = uu - G.tf;
        dy = G.fallDy;
        if (u2 < 0.3) {
          const rb = Math.max(0, 190 * u2 - 650 * u2 * u2);
          dy = G.fallDy - rb;
          if (u2 < 0.12) sq = 1 - 0.05 * (1 - u2 / 0.12);
        } else {
          phase = 'rest';
          ang = 0.05;
        }
      }
    }
  }
  return { formed, coils, phase, xoff, dy, ang, sq };
}

function bladeY(t) {
  if (t < CUT_AT) return 0;
  if (t < CUT_AT + BLADE) {
    const p = (t - CUT_AT) / BLADE;
    return p * p;
  }
  if (t < SEVER_AT + 0.14) return 1;
  if (t < SEVER_AT + 0.46) return 1 - (t - SEVER_AT - 0.14) / 0.32;
  return 0;
}

// One sinusoid pass of the spring silhouette; part is 'back' or 'front'.
function springPart(x0, phase, len, part) {
  const amp = R_COIL * u;
  const lw = WIRE * u;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (part === 'back') {
    ctx.strokeStyle = '#565d67';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, amp * Math.sin(phase));
    for (let x = 5; x <= len; x += 5) ctx.lineTo(x0 + x, amp * Math.sin(phase + (x / (PITCH * u)) * Math.PI * 2));
    ctx.lineTo(x0 + len, amp * Math.sin(phase + (len / (PITCH * u)) * Math.PI * 2));
    ctx.stroke();
    return;
  }
  const base = (Math.PI / 2 - phase) / (Math.PI * 2);
  const nStart = Math.ceil(-base * 2);
  const nEnd = Math.floor((len / (PITCH * u) - base) * 2);
  for (let n = nStart; n < nEnd; n++) {
    const xa = Math.max(0, PITCH * u * (base + n / 2));
    const xb = Math.min(len, PITCH * u * (base + (n + 1) / 2));
    if (xb - xa < 2) continue;
    const mid = phase + (((xa + xb) / 2) / (PITCH * u)) * Math.PI * 2;
    if (Math.cos(mid) >= 0) continue;
    ctx.strokeStyle = '#dfe3ea';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0 + xa, amp * Math.sin(phase + (xa / (PITCH * u)) * Math.PI * 2));
    for (let x = xa + 4; x <= xb; x += 4) ctx.lineTo(x0 + x, amp * Math.sin(phase + (x / (PITCH * u)) * Math.PI * 2));
    ctx.lineTo(x0 + xb, amp * Math.sin(phase + (xb / (PITCH * u)) * Math.PI * 2));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(1.2, lw * 0.28);
    ctx.beginPath();
    ctx.moveTo(x0 + xa, amp * Math.sin(phase + (xa / (PITCH * u)) * Math.PI * 2) - lw * 0.26);
    for (let x = xa + 4; x <= xb; x += 4) ctx.lineTo(x0 + x, amp * Math.sin(phase + (x / (PITCH * u)) * Math.PI * 2) - lw * 0.26);
    ctx.lineTo(x0 + xb, amp * Math.sin(phase + (xb / (PITCH * u)) * Math.PI * 2) - lw * 0.26);
    ctx.stroke();
  }
}

function strokeSmooth(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

function drawFeedWire(t) {
  ctx.strokeStyle = '#e6eaf0';
  ctx.lineWidth = WIRE * u;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  strokeSmooth(G.feedPts);
  ctx.stroke();
  if (t < SEVER_AT) {
    const sy = G.wireY + R_COIL * u * Math.sin(PHASE0);
    ctx.beginPath();
    ctx.moveTo(588 * u, G.wireY);
    ctx.quadraticCurveTo(G.formX, G.wireY, G.formX, sy);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(588 * u, G.wireY);
    ctx.quadraticCurveTo(660 * u, G.wireY, 668 * u, G.wireY + 14 * u);
    ctx.stroke();
  }
}

function drawRoll(x, y, r, a) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2e3540';
  ctx.fill();
  ctx.strokeStyle = '#5b6570';
  ctx.lineWidth = Math.max(1.5, 3 * u);
  ctx.stroke();
  // rim light on the upper-left arc so the roller reads against the dark ground
  ctx.strokeStyle = '#9aa6b4';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  ctx.beginPath();
  ctx.arc(x, y, r - Math.max(1, 1.5 * u), Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  ctx.fillStyle = '#dfe3ea';
  for (let i = 0; i < 2; i++) {
    const ang = a + i * Math.PI;
    ctx.beginPath();
    ctx.arc(x + Math.cos(ang) * (r - Math.max(2, 5 * u)), y + Math.sin(ang) * (r - Math.max(2, 5 * u)), Math.max(1.5, 3 * u), 0, Math.PI * 2);
    ctx.fill();
  }
}

// one housing block: lighter face, outlined, with a rim light along its top edge
function block(x, y, w, h, face, edge, rim) {
  ctx.fillStyle = face;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (rim && h > 16 * u) {
    ctx.strokeStyle = '#97a2b0';
    ctx.lineWidth = Math.max(1.2, 2 * u);
    ctx.beginPath();
    ctx.moveTo(x + 4 * u, y + Math.max(2, 3 * u));
    ctx.lineTo(x + w - 4 * u, y + Math.max(2, 3 * u));
    ctx.stroke();
  }
}

function pedestal(cx, topY) {
  block(cx - 28 * u, topY, 56 * u, Math.max(4, G.benchTop - topY), '#20252d', '#454d57', false);
}

function drawMachine(t) {
  const spin = Math.min(t, CUT_AT) * 7;
  // base plate + legs: one frame under the whole line
  block(6 * u, G.benchTop, G.benchR - 6 * u, 24 * u, '#242a33', '#4a525c', true);
  block(20 * u, G.benchBot, 32 * u, Math.max(4, G.legBot - G.benchBot), '#1b2026', '#3e454e', false);
  block(G.benchR - 68 * u, G.benchBot, 32 * u, Math.max(4, G.legBot - G.benchBot), '#1b2026', '#3e454e', false);
  // straightener, guide block and mandrel head each stand on the plate through a pedestal
  pedestal(112 * u, G.frame.y + G.frame.h);
  pedestal(262 * u, G.feedBlock.y + G.feedBlock.h);
  pedestal(586 * u, G.holder.y + G.holder.h);
  block(G.frame.x, G.frame.y, G.frame.w, G.frame.h, '#272d36', '#525c68', true);
  block(G.feedBlock.x, G.feedBlock.y, G.feedBlock.w, G.feedBlock.h, '#272d36', '#525c68', true);
  block(G.holder.x, G.holder.y, G.holder.w, G.holder.h, '#272d36', '#525c68', true);
  for (const roll of G.rolls) drawRoll(roll.x, G.wireY + roll.dy, G.rollR, spin * roll.dir);
  for (const roll of G.feedRolls) drawRoll(roll.x, G.wireY + roll.dy, G.feedR, spin * roll.dir);
  // cutter column: the blade slide rides in its slot, the column stands on the base plate
  block(654 * u, G.wireY - 176 * u, 68 * u, Math.max(4, G.benchTop - G.wireY + 176 * u), '#272d36', '#525c68', true);
  ctx.fillStyle = '#16191f';
  ctx.fillRect(665 * u, G.wireY - 170 * u, 50 * u, 100 * u);
  ctx.strokeStyle = '#333a43';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.strokeRect(665.5 * u, G.wireY - 170 * u + 0.5, 50 * u - 1, 100 * u - 1);
  // head backplate on a foot: carries the flanking rollers and, through arms, the pitch pins
  block(752 * u, G.wireY - 209 * u, 26 * u, Math.max(4, G.benchTop - 24 * u - G.wireY + 209 * u), '#232830', '#4a525c', true);
  block(730 * u, G.benchTop - 24 * u, 56 * u, 24 * u, '#232830', '#4a525c', false);
  for (const p of G.pins) {
    const y = G.wireY + p.dy;
    block(778 * u, y - 4 * u, 48 * u, 8 * u, '#2e3540', '#454d57', false);
  }
}

function drawStub(t) {
  // mandrel bar: the visible bar the coils wind onto, running out between the pitch pins
  const bx = 692 * u;
  const bw = 144 * u;
  const by = G.wireY - 6.5 * u;
  const bh = 13 * u;
  ctx.fillStyle = '#454c56';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#7d8896';
  ctx.fillRect(bx + 8 * u, by + 1, bw - 18 * u, Math.max(1.5, 2.2 * u));
  // collar where the bar leaves the spinning grip
  ctx.fillStyle = '#59626d';
  ctx.fillRect(bx, by - 3 * u, 8 * u, bh + 6 * u);
  // spinning grip bushing on the holder face
  ctx.fillStyle = '#3c424a';
  ctx.fillRect(G.stub.x, G.stub.y, G.stub.w, G.stub.h);
  ctx.strokeStyle = '#4a525c';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.strokeRect(G.stub.x + 0.5, G.stub.y + 0.5, G.stub.w - 1, G.stub.h - 1);
  ctx.fillStyle = '#565d67';
  ctx.fillRect(G.stub.x, G.stub.y, G.stub.w, Math.max(1.5, 3 * u));
  if (t < CUT_AT) {
    ctx.strokeStyle = 'rgba(223, 227, 234, 0.5)';
    ctx.lineWidth = Math.max(1.5, 2 * u);
    const off = (Math.min(t, CUT_AT) * 80 * u) % 26;
    for (let k = -1; k < 4; k++) {
      const x = G.stub.x + off + k * 26;
      if (x < G.stub.x + 4 || x > G.stub.x + G.stub.w - 8) continue;
      ctx.beginPath();
      ctx.moveTo(x, G.stub.y + 3);
      ctx.lineTo(x + 7, G.stub.y + G.stub.h - 3);
      ctx.stroke();
    }
  }
}

function drawDiscs(t) {
  const a = Math.min(t, CUT_AT) * 10;
  for (const d of G.discs) drawRoll(d.x, G.wireY + d.dy, G.discR, a);
}

function drawPins(t) {
  const wob = t < CUT_AT ? 2 * u * Math.sin(t * 14) : 0;
  ctx.fillStyle = '#d8dde3';
  for (const p of G.pins) {
    const y = G.wireY + p.dy + (p.dy < 0 ? wob : -wob);
    ctx.beginPath();
    ctx.roundRect(p.x - 5 * u, y - 15 * u, 10 * u, 30 * u, 3 * u);
    ctx.fill();
  }
}

function drawBlade(t) {
  const p = bladeY(t);
  const yTop = G.wireY - 66 * u;
  const ySeat = G.wireY - 2 * u;
  const y = yTop + (ySeat - yTop) * p;
  // cutting die: narrow shaft and an outlined trapezoid block, so it reads as a tool
  ctx.fillStyle = '#8f99a4';
  ctx.fillRect(G.bladeX - 4 * u, y - 34 * u, 8 * u, 36 * u);
  ctx.beginPath();
  ctx.moveTo(G.bladeX - 15 * u, y - 4 * u);
  ctx.lineTo(G.bladeX + 15 * u, y - 4 * u);
  ctx.lineTo(G.bladeX + 9 * u, y + 10 * u);
  ctx.lineTo(G.bladeX - 9 * u, y + 10 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a2e35';
  ctx.lineWidth = Math.max(1.5, 2 * u);
  ctx.stroke();
}

function trayPath() {
  const l = G.trayL;
  const r = G.trayR;
  const top = G.trayTop;
  const bot = G.trayBot;
  ctx.beginPath();
  ctx.moveTo(l + 14 * u, top);
  ctx.lineTo(l, top + 8 * u);
  ctx.lineTo(l + 16 * u, bot);
  ctx.lineTo(r - 16 * u, bot);
  ctx.lineTo(r, top + 8 * u);
  ctx.lineTo(r - 14 * u, top);
  ctx.closePath();
}

function drawTrayBack() {
  trayPath();
  ctx.fillStyle = '#0b0d10';
  ctx.fill();
  // back rim: the far edge of the bin, drawn behind whatever hangs or drops inside it
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = Math.max(2, 4 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(G.trayL, G.trayTop + 8 * u);
  ctx.lineTo(G.trayL + 14 * u, G.trayTop);
  ctx.lineTo(G.trayR - 14 * u, G.trayTop);
  ctx.lineTo(G.trayR, G.trayTop + 8 * u);
  ctx.stroke();
}

function drawTrayFront() {
  // front rim: the near wall, drawn over whatever rests inside
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = Math.max(2, 4 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(G.trayL, G.trayTop + 8 * u);
  ctx.lineTo(G.trayL + 16 * u, G.trayBot);
  ctx.lineTo(G.trayR - 16 * u, G.trayBot);
  ctx.lineTo(G.trayR, G.trayTop + 8 * u);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232, 161, 60, 0.25)';
  ctx.fillRect(G.trayL + 16 * u, G.trayBot - 7 * u, G.trayR - G.trayL - 32 * u, 7 * u);
}

function drawTicks(t) {
  if (t >= CUT_AT) return;
  ctx.strokeStyle = 'rgba(143, 153, 164, 0.45)';
  ctx.lineWidth = Math.max(1.2, 2 * u);
  ctx.lineCap = 'butt';
  for (let i = 0; i < 3; i++) {
    const x = 320 * u + ((t * 260 * u + i * 80 * u) % 260) * u;
    if (x > 548 * u) continue;
    ctx.beginPath();
    ctx.moveTo(x, G.wireY - 8 * u);
    ctx.lineTo(x, G.wireY + 8 * u);
    ctx.stroke();
  }
}

function drawLabels() {
  ctx.font = `500 ${Math.round(11 * u)}px "Inter Var"`;
  ctx.letterSpacing = `${Math.round(1.8 * u)}px`;
  ctx.fillStyle = LABEL;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const ly = G.benchBot + 22 * u;
  ctx.fillText('STRAIGHTENER', G.frame.x + G.frame.w / 2, ly);
  ctx.fillText('FEED ROLLS', G.feedBlock.x + G.feedBlock.w / 2, ly);
  ctx.fillText('PITCH PINS', 944 * u, G.wireY - 161 * u);
  ctx.strokeStyle = 'rgba(185, 193, 203, 0.7)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(899 * u, G.wireY - 164 * u);
  ctx.lineTo(832 * u, G.wireY - 158 * u);
  ctx.stroke();
  ctx.fillStyle = '#dfe3ea';
  ctx.beginPath();
  ctx.arc(829 * u, G.wireY - 157 * u, Math.max(1.5, 2.5 * u), 0, Math.PI * 2);
  ctx.fill();
  ctx.letterSpacing = '0px';
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = G.glow;
  ctx.fillRect(0, 0, W, H);
  const fade = t > LOOP - FADE ? Math.max(0, (LOOP - t) / FADE) : 1;
  if (fade < 1) ctx.globalAlpha = fade;
  const st = state(t);
  drawMachine(t);
  drawTrayBack();
  // formed spring: back pass, mandrel bar, then front pass (nothing passes through a solid)
  const attached = t < SEVER_AT;
  if (attached) {
    ctx.save();
    ctx.translate(G.formX, G.wireY);
    springPart(0, PHASE0, st.formed, 'back');
    ctx.restore();
    drawStub(t);
    drawFeedWire(t);
    ctx.save();
    ctx.translate(G.formX, G.wireY);
    springPart(0, PHASE0, st.formed, 'front');
    ctx.restore();
  } else {
    const L = COILS * PITCH * u;
    const cx0 = G.formX + st.xoff + L / 2;
    const cy0 = G.wireY + st.dy;
    ctx.save();
    ctx.translate(cx0, cy0);
    ctx.rotate(st.ang);
    ctx.scale(1, st.sq);
    ctx.translate(0, (1 - st.sq) * (R_COIL + WIRE / 2) * u);
    springPart(-L / 2, PHASE0, L, 'back');
    ctx.restore();
    drawStub(t);
    ctx.save();
    ctx.translate(cx0, cy0);
    ctx.rotate(st.ang);
    ctx.scale(1, st.sq);
    ctx.translate(0, (1 - st.sq) * (R_COIL + WIRE / 2) * u);
    springPart(-L / 2, PHASE0, L, 'front');
    ctx.restore();
    drawFeedWire(t);
  }
  drawDiscs(t);
  drawBlade(t);
  drawTrayFront();
  drawPins(t);
  drawTicks(t);
  drawLabels();
  ctx.globalAlpha = 1;
  const status = t < CUT_AT ? 'COILING' : t < SEVER_AT + 0.35 ? 'CUTTING' : 'CUT';
  if (status !== statusShown || st.coils !== nShown) {
    statusShown = status;
    nShown = st.coils;
    chipStatus.textContent = status;
    chipN.textContent = String(nShown);
  }
}

function frame(now) {
  if (t0 < 0) t0 = now;
  const t = Math.max(0, (now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
G.feedPts = [
  [-10 * u, G.wireY],
  [40 * u, G.wireY - 43 * u],
  [98 * u, G.wireY + 43 * u],
  [156 * u, G.wireY - 43 * u],
  [262 * u, G.wireY],
  [588 * u, G.wireY],
];
render(0);
Promise.all([
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
  document.fonts.load('600 82px "Mona Sans Var"'),
]).catch(() => {}).then(() => {
  t0 = -1;
  requestAnimationFrame(frame);
});
