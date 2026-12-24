/**
 * Print morgue drawer — a drag-driven cutaway mechanism.
 *
 * Pointer travel to the right (0..DRAG_RANGE px) is the single input p. Every stage of the
 * pull derives from p, so the drag stops land exactly on the three states: drawer closed;
 * half out with the envelopes leaning into the lamp; fully out with envelope F-7 lifted and
 * its six contact prints fanned to rest in the pool of light. Nothing is keyed to wall-clock
 * time, so the mechanism scrubs back and forth under the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 320;         // px of rightward pointer travel for the full pull
const TRAVEL = 470;             // virtual px the drawer slides along its runners
const FOLLOW = 11;              // how fast the mechanism chases the pointer, per second
const REVEAL_AT = [0.04, 0.35]; // drag window in which the interior rises into view
const SLIDE_AT = [0.06, 0.62];  // drag window in which the envelopes lean and throw streaks
const LIFT_AT = [0.58, 0.80];   // drag window in which envelope F-7 lifts out of the row
const FAN_AT = [0.64, 0.99];    // drag window in which its six prints spread to rest
const LIFT_PX = 72;             // how far F-7 rises
const HERO = 3;                 // row index of envelope F-7
// ---------------------------------------------------------------------------------------------

// Virtual stage, authored at 1280x720 and scaled to fit.
const BAY = { x: 112, y: 364, w: 472, h: 204 }; // the opening in the case face
const RISE_Y = 376;             // the interior unrolls downward from this line
const ENV = { w: 58, h: 132, top: 388, base: 520, gap: 7 };
const BOARD_Y = 532;            // drawer front board, 36 tall
const FLOOR_Y = 660;            // room floor line
const LAMP = { x: 830, shadeTop: 70, shadeBot: 150, coneBot: 660 };
const POOL = { x: 840, y: 676, rx: 210, ry: 20 };
const ENV_PAD = (BAY.w - (6 * ENV.w + 5 * ENV.gap)) / 2;
const TABS = ['A-1 WIRE', 'B-2 FLOOD', 'C-4 FIRE', 'F-7 HARBOUR', 'K-1 RIOT', 'M-9 SNOW'];
const JITTER = [
  { t: 0.028, dy: -2 }, { t: -0.02, dy: 1 }, { t: 0.014, dy: 3 },
  { t: -0.026, dy: -1 }, { t: 0.022, dy: 2 }, { t: -0.014, dy: -3 },
];

const PAPER = '#f1e8d2', INK = '#4a3c26';
const BRASS = '#d9a54e', BRASS_HI = '#f4cf8a', BRASS_LO = '#8a6428';
const OAK = '#a07a44', OAK_HI = '#c79b5e', OAK_LO = '#6b4a26', OAK_MID = '#8a6335';
const MANILA = '#d9c49a';

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - t) ** 3;

let W = 1, H = 1, u = 1, ox = 0, oy = 0, dpr = 1;
let wallGrad = null, vignette = null;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
  wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#2a2013');
  wallGrad.addColorStop(1, '#191208');
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.4)');
}
new ResizeObserver(layout).observe(stage);
layout();

// Pointer: rightward travel from the press point is the whole input.
let p = 0, target = 0, dragging = false, startX = 0, lastMs = 0, chipText = '';
stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  target = clamp((e.clientX - startX) / DRAG_RANGE, 0, 1);
});
const release = () => { dragging = false; };
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

['600 8px "Mona Sans Var"', '600 9px "Mona Sans Var"', '700 8px "Mona Sans Var"']
  .forEach((f) => { document.fonts.load(f).catch(() => {}); });

// --- drawing helpers --------------------------------------------------------------------------
function grain(x, y, w, h, n, a) {
  ctx.strokeStyle = `rgba(58,36,14,${a})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const gy = y + ((i + 0.5) / n) * h;
    ctx.beginPath();
    ctx.moveTo(x + 4, gy);
    ctx.bezierCurveTo(x + w * 0.3, gy + 2, x + w * 0.6, gy - 2, x + w - 4, gy);
    ctx.stroke();
  }
}
function wood(x, y, w, h, base, n = 4) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  grain(x, y, w, h, n, 0.16);
}
function cup(cx, cy, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 3, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.roundRect(-17, -7, 34, 13, 4); ctx.fill();
  ctx.fillStyle = BRASS_HI;
  ctx.fillRect(-17, -7, 34, 2);
  ctx.fillStyle = '#5e4415';
  ctx.beginPath(); ctx.ellipse(0, 6, 12, 6, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = BRASS_HI;
  ctx.beginPath(); ctx.arc(-13, -1, 1.8, 0, Math.PI * 2); ctx.arc(13, -1, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
const coneHW = (y) => 24 + ((y - LAMP.shadeBot) / (LAMP.coneBot - LAMP.shadeBot)) * 172;
function cone(alpha, inner) {
  const s = inner ? 14 : 24, e = inner ? 120 : 196;
  ctx.fillStyle = `rgba(255,196,110,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(LAMP.x - s, LAMP.shadeBot);
  ctx.lineTo(LAMP.x + s, LAMP.shadeBot);
  ctx.lineTo(LAMP.x + e, LAMP.coneBot);
  ctx.lineTo(LAMP.x - e, LAMP.coneBot);
  ctx.closePath();
  ctx.fill();
}
function poolLight() {
  ctx.fillStyle = 'rgba(255,186,96,0.15)';
  ctx.beginPath(); ctx.ellipse(POOL.x, POOL.y, POOL.rx, POOL.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,204,130,0.13)';
  ctx.beginPath(); ctx.ellipse(POOL.x, POOL.y, POOL.rx * 0.55, POOL.ry * 0.55, 0, 0, Math.PI * 2); ctx.fill();
}

// --- the catalog case -------------------------------------------------------------------------
function roomCase() {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(346, 696, 280, 10, 0, 0, Math.PI * 2); ctx.fill();
  wood(76, 664, 540, 30, '#4a3218', 3);                       // plinth
  ctx.fillStyle = 'rgba(255,220,160,0.12)';
  ctx.fillRect(76, 664, 540, 2);
  wood(76, 316, 540, 20, OAK_MID, 2);                         // crown
  wood(84, 336, 524, 8, OAK_LO, 1);
  wood(84, 344, 524, 320, OAK, 6);                            // face
  wood(84, 344, 28, 320, OAK_MID, 3);                         // left stile
  ctx.fillStyle = 'rgba(43,26,10,0.5)';
  ctx.fillRect(110, 344, 2, 320);
  ctx.fillStyle = '#170f07';                                  // bay opening
  ctx.fillRect(BAY.x, BAY.y, BAY.w, BAY.h);
  ctx.fillStyle = BRASS;                                      // screws on the top member
  [130, 566].forEach((sx) => { ctx.beginPath(); ctx.arc(sx, 354, 3, 0, Math.PI * 2); ctx.fill(); });
  wood(128, 584, 440, 64, OAK, 3);                            // apron: fixed plate drawer
  ctx.strokeStyle = 'rgba(60,38,16,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 594, 416, 44);
  ctx.fillStyle = BRASS;
  ctx.fillRect(152, 602, 74, 26);
  ctx.fillStyle = PAPER;
  ctx.fillRect(156, 606, 66, 18);
  ctx.fillStyle = INK;
  ctx.font = '600 8px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F-8 · PLATES', 189, 616);
  cup(544, 616, 0.8);
}
function flank() {
  wood(584, 344, 24, 320, '#7a5530', 2);
  ctx.fillStyle = 'rgba(255,220,160,0.16)';
  ctx.fillRect(584, 344, 2, 320);
  ctx.fillStyle = 'rgba(30,18,8,0.5)';
  ctx.fillRect(606, 344, 2, 320);
}

// --- the drawer --------------------------------------------------------------------------------
const envX = (i, back) => back + ENV_PAD + ENV.w / 2 + i * (ENV.w + ENV.gap);

function envelope(tab) {
  ctx.fillStyle = MANILA;
  ctx.beginPath(); ctx.roundRect(-ENV.w / 2, -ENV.h, ENV.w, ENV.h, 3); ctx.fill();
  ctx.fillStyle = 'rgba(122,102,70,0.9)';                     // metal edges
  ctx.fillRect(-ENV.w / 2, -ENV.h, ENV.w, 5);
  ctx.fillRect(-ENV.w / 2, -5, ENV.w, 5);
  ctx.fillStyle = 'rgba(90,70,40,0.18)';                      // side shade
  ctx.fillRect(ENV.w / 2 - 10, -ENV.h + 5, 10, ENV.h - 10);
  ctx.strokeStyle = 'rgba(120,98,64,0.7)';                    // flap crease
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-ENV.w / 2, -ENV.h + 26); ctx.lineTo(ENV.w / 2, -ENV.h + 26); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -ENV.h + 40, 5, 0, Math.PI * 2); ctx.stroke(); // washer + string
  ctx.beginPath(); ctx.moveTo(-7, -ENV.h + 50); ctx.lineTo(8, -ENV.h + 30); ctx.stroke();
  ctx.fillStyle = PAPER;                                      // index tab
  ctx.fillRect(-24, -ENV.h + 8, 48, 15);
  ctx.fillStyle = INK;
  ctx.font = '600 9px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tab, 0, -ENV.h + 16);
}

function drawer(T, reveal, lean, liftT, fk) {
  const back = BAY.x + T;
  const frontR = back + BAY.w;
  if (T > 2) {                                                // runner rails + rollers
    const railW = clamp(back + 96 - 584, 0, 560);
    if (railW > 0) {
      ctx.fillStyle = '#45484f';
      ctx.fillRect(584, 574, railW, 8);
      ctx.fillStyle = '#8b9099';
      ctx.fillRect(584, 574, railW, 2);
      ctx.fillStyle = '#26282d';
      ctx.fillRect(584, 580, railW, 2);
      [52, 248].forEach((off) => {
        if (off < railW - 8) {
          ctx.fillStyle = BRASS;
          ctx.beginPath(); ctx.arc(584 + off, 578, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3a3d42';
          ctx.beginPath(); ctx.arc(584 + off, 578, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    ctx.fillStyle = `rgba(0,0,0,${0.3 * Math.min(1, T / 260)})`;
    ctx.beginPath(); ctx.ellipse((584 + frontR) / 2, 655, ((frontR - 584) * 0.42) + 8, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  wood(BAY.x, BAY.y, BAY.w, BAY.h, OAK, 5);                   // drawer face panel
  ctx.strokeStyle = 'rgba(60,38,16,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(BAY.x + 8, BAY.y + 8, BAY.w - 16, BAY.h - 16);
  if (reveal > 0.001) {                                       // interior rises into view
    ctx.save();
    ctx.beginPath();
    ctx.rect(BAY.x, RISE_Y, BAY.w, reveal * (BOARD_Y - RISE_Y));
    ctx.clip();
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(BAY.x, RISE_Y, BAY.w, BOARD_Y - RISE_Y);     // back wall
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(BAY.x, 478, BAY.w, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(BAY.x, 508, BAY.w, 24);
    wood(BAY.x, ENV.base, BAY.w, 12, '#5c421f', 1);           // interior floor strip
    ctx.fillStyle = 'rgba(255,220,160,0.14)';
    ctx.fillRect(BAY.x, ENV.base, BAY.w, 2);
    for (let i = 0; i < 6; i++) {                             // envelopes in the row
      if (i === HERO && liftT > 0.001) continue;
      const cx = envX(i, back);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - ENV.w / 2 - 3, RISE_Y, ENV.w + 6, reveal * (ENV.top - RISE_Y + ENV.h));
      ctx.clip();
      ctx.translate(cx, ENV.base + JITTER[i].dy);
      ctx.rotate(JITTER[i].t + lean * -0.05);
      envelope(TABS[i]);
      ctx.restore();
    }
    wood(frontR - 12, RISE_Y, 12, BOARD_Y - RISE_Y, OAK_MID, 1); // right end board
    ctx.restore();
  }
  wood(BAY.x, BOARD_Y, BAY.w, 36, OAK, 2);                    // front board
  ctx.fillStyle = 'rgba(255,220,160,0.2)';
  ctx.fillRect(BAY.x, BOARD_Y, BAY.w, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(BAY.x, BOARD_Y + 32, BAY.w, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(BAY.x, BOARD_Y + 36, BAY.w, 6);
  ctx.fillStyle = `rgba(8,5,3,${0.38 * reveal})`;             // the case's shadowed opening
  ctx.fillRect(BAY.x, BAY.y, BAY.w, BAY.h);
  ctx.fillStyle = BRASS;                                      // label card (plain, outside the tint)
  ctx.fillRect(166, 536, 132, 28);
  ctx.fillStyle = PAPER;
  ctx.fillRect(170, 540, 124, 20);
  ctx.fillStyle = INK;
  ctx.font = '700 8px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F-7 · PRINT MORGUE', 232, 546);
  ctx.fillText('1938 — 1941', 232, 556);
  cup(frontR - 44, 550, 1);                                   // brass cup handle, leading edge
}

// --- contact prints ----------------------------------------------------------------------------
const PW = 112, PH = 146, PB = 6;
const ART = [
  function ferry() {                                          // ferry at her berth
    ctx.fillStyle = '#bcc2c9'; ctx.fillRect(-50, -67, 100, 128);
    ctx.fillStyle = '#71777f'; ctx.fillRect(-50, 17, 100, 44);
    ctx.fillStyle = '#23262b';
    ctx.beginPath(); ctx.moveTo(-44, 12); ctx.lineTo(44, 12); ctx.lineTo(36, 30); ctx.lineTo(-36, 30); ctx.closePath(); ctx.fill();
    ctx.fillRect(-12, -26, 12, 38);
    ctx.fillRect(-34, -6, 26, 18);
    ctx.strokeStyle = '#23262b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, 10); ctx.lineTo(30, -34); ctx.stroke();
    ctx.fillStyle = '#e6e9ec'; ctx.fillRect(-12, -26, 12, 6);
  },
  function bridge() {                                         // harbour arch bridge
    ctx.fillStyle = '#c0c5cb'; ctx.fillRect(-50, -67, 100, 128);
    ctx.fillStyle = '#79808a'; ctx.fillRect(-50, 30, 100, 31);
    ctx.strokeStyle = '#262a30'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 76, 52, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-50, 24); ctx.lineTo(50, 24); ctx.stroke();
    ctx.lineWidth = 1;
    [-34, -17, 0, 17, 34].forEach((hx) => {
      ctx.beginPath(); ctx.moveTo(hx, 24); ctx.lineTo(hx, 24 + 30); ctx.stroke();
    });
  },
  function crane() {                                          // gantry crane and container
    ctx.fillStyle = '#b7bdc4'; ctx.fillRect(-50, -67, 100, 128);
    ctx.fillStyle = '#6e747d'; ctx.fillRect(-50, 37, 100, 24);
    ctx.fillStyle = '#23262b';
    ctx.fillRect(-34, -10, 6, 48); ctx.fillRect(22, -10, 6, 48);
    ctx.fillRect(-44, -18, 88, 8);
    ctx.fillRect(-8, -12, 14, 8);
    ctx.strokeStyle = '#23262b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 20); ctx.stroke();
    ctx.fillRect(-12, 20, 24, 12);
  },
  function skyline() {                                        // dusk skyline, moon up
    ctx.fillStyle = '#9aa1a9'; ctx.fillRect(-50, -67, 100, 107);
    ctx.fillStyle = '#62676f'; ctx.fillRect(-50, 16, 100, 45);
    ctx.fillStyle = '#23262b';
    ctx.fillRect(-50, 4, 22, 57); ctx.fillRect(-24, -12, 18, 73); ctx.fillRect(-2, -4, 24, 65); ctx.fillRect(26, 14, 24, 47);
    ctx.fillStyle = '#e3e6ea';
    ctx.beginPath(); ctx.arc(26, -38, 9, 0, Math.PI * 2); ctx.fill();
  },
  function seaplane() {                                       // seaplane on the harbour
    ctx.fillStyle = '#bfc5cb'; ctx.fillRect(-50, -67, 100, 128);
    ctx.fillStyle = '#d8dde2';
    ctx.beginPath(); ctx.ellipse(-24, -38, 20, 7, 0, 0, Math.PI * 2); ctx.ellipse(30, -20, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2e34';
    ctx.beginPath(); ctx.roundRect(-40, -4, 80, 16, 8); ctx.fill();
    ctx.fillRect(-6, 0, 16, 32);
    ctx.fillRect(30, -16, 10, 16);
    ctx.beginPath(); ctx.roundRect(-30, 28, 56, 8, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(42,46,52,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-44, 4, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2a2e34';
    ctx.beginPath(); ctx.arc(-44, 4, 3, 0, Math.PI * 2); ctx.fill();
  },
  function tug() {                                            // tug and her wake
    ctx.fillStyle = '#b3b9c1'; ctx.fillRect(-50, -67, 100, 128);
    ctx.strokeStyle = 'rgba(110,116,124,0.8)'; ctx.lineWidth = 2;
    [20, 28, 36].forEach((wy, i) => {
      ctx.beginPath(); ctx.moveTo(-50 + i * 8, wy); ctx.lineTo(50 - i * 8, wy); ctx.stroke();
    });
    ctx.fillStyle = '#23262b';
    ctx.beginPath(); ctx.moveTo(-38, 14); ctx.lineTo(38, 14); ctx.lineTo(30, 32); ctx.lineTo(-30, 32); ctx.closePath(); ctx.fill();
    ctx.fillRect(-14, -6, 24, 20);
    ctx.fillRect(-8, -18, 8, 12);
    ctx.fillStyle = '#e6e9ec'; ctx.fillRect(-10, 0, 5, 5); ctx.fillRect(-1, 0, 5, 5);
    ctx.fillStyle = 'rgba(90,96,104,0.6)';
    ctx.beginPath(); ctx.arc(-4, -24, 5, 0, Math.PI * 2); ctx.arc(3, -32, 7, 0, Math.PI * 2); ctx.fill();
  },
];
function drawPrint(i) {
  ctx.fillStyle = '#e9e2d2';
  ctx.beginPath(); ctx.roundRect(-PW / 2, -PH / 2, PW, PH, 2); ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-PW / 2 + PB, -PH / 2 + PB, PW - 2 * PB, PH - 2 * PB);
  ctx.clip();
  ART[i]();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,50,30,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-PW / 2 + PB + 0.5, -PH / 2 + PB + 0.5, PW - 2 * PB - 1, PH - 2 * PB - 1);
}

// --- F-7 lifts and its prints fan out -----------------------------------------------------------
function hero(liftT, fk, back) {
  const cx = envX(HERO, back);
  const a = 0.21 * liftT;
  const lift = LIFT_PX * liftT;
  let mx = cx, my = ENV.top;
  if (liftT > 0.001) {
    ctx.save();
    ctx.translate(cx, ENV.base);
    ctx.rotate(a);
    ctx.translate(0, -lift);
    envelope(TABS[HERO]);
    if (liftT > 0.2) {                                        // flap folds open
      ctx.save();
      ctx.translate(0, -ENV.h);
      ctx.rotate(-0.62 * smooth(0.2, 1, liftT));
      ctx.fillStyle = '#c9b489';
      ctx.beginPath(); ctx.roundRect(-ENV.w / 2, -40, ENV.w, 40, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(110,88,54,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-ENV.w / 2 + 4, -34); ctx.lineTo(ENV.w / 2 - 4, -34); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    mx = cx + Math.sin(a) * ENV.h;
    my = ENV.base - Math.cos(a) * ENV.h - lift;
  }
  for (let i = 0; i < 6; i++) {                               // shadows on the floor first
    if (fk[i] <= 0.01) continue;
    const th = lerp(28, 108, i / 5) * Math.PI / 180;
    const r = (30 + i * 31) * easeOut(fk[i]);
    ctx.fillStyle = `rgba(0,0,0,${0.15 * fk[i]})`;
    ctx.beginPath(); ctx.ellipse(mx + Math.cos(th) * r, 664, 38, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 6; i++) {                               // the fan of prints
    if (fk[i] <= 0.01) continue;
    const thDeg = lerp(28, 108, i / 5);
    const th = thDeg * Math.PI / 180;
    const r = (30 + i * 31) * easeOut(fk[i]);
    ctx.save();
    ctx.translate(mx + Math.cos(th) * r, my + Math.sin(th) * r);
    ctx.rotate(lerp(-8, thDeg - 90, fk[i]) * Math.PI / 180);
    drawPrint(i);
    ctx.restore();
  }
}

// --- ambience -----------------------------------------------------------------------------------
function streaks(T, lean) {
  if (lean <= 0.02) return;
  const back = BAY.x + T;
  ctx.fillStyle = `rgba(214,190,140,${0.32 * lean})`;
  [[back - 52, 400, 64], [back - 40, 448, 44], [back - 58, 556, 78]].forEach(([x, y, len]) => {
    ctx.beginPath(); ctx.roundRect(x - len, y - 2, len, 4, 2); ctx.fill();
  });
}
function lampShade(t) {
  ctx.fillStyle = '#120d07';
  ctx.fillRect(LAMP.x - 2, 0, 4, LAMP.shadeTop);
  ctx.fillStyle = BRASS_LO;
  ctx.beginPath(); ctx.arc(LAMP.x, LAMP.shadeTop, 8, Math.PI, 0); ctx.fill();
  const g = ctx.createLinearGradient(LAMP.x - 70, 0, LAMP.x + 70, 0);
  g.addColorStop(0, '#8a6428'); g.addColorStop(0.45, BRASS); g.addColorStop(0.6, BRASS_HI); g.addColorStop(1, '#8a6428');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(LAMP.x - 70, LAMP.shadeTop);
  ctx.lineTo(LAMP.x + 70, LAMP.shadeTop);
  ctx.lineTo(LAMP.x + 26, LAMP.shadeBot);
  ctx.lineTo(LAMP.x - 26, LAMP.shadeBot);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.ellipse(LAMP.x, LAMP.shadeBot, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  const flick = 0.92 + 0.08 * Math.sin(t * 5.3);
  const glow = ctx.createRadialGradient(LAMP.x, LAMP.shadeBot + 10, 4, LAMP.x, LAMP.shadeBot + 10, 64);
  glow.addColorStop(0, `rgba(255,238,190,${0.75 * flick})`);
  glow.addColorStop(1, 'rgba(255,238,190,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(LAMP.x, LAMP.shadeBot + 10, 64, 0, Math.PI * 2); ctx.fill();
}
function motes(t) {
  ctx.fillStyle = 'rgba(255,217,160,0.5)';
  for (let m = 0; m < 6; m++) {
    const y = 170 + ((t * 20 + m * 83) % 460);
    const hw = coneHW(Math.min(y, LAMP.coneBot));
    const x = LAMP.x + Math.sin(m * 12.9898 + t * (0.4 + (m % 3) * 0.17)) * hw * 0.72;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + (m % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

// --- frame --------------------------------------------------------------------------------------
function render(nowMs) {
  const t = nowMs / 1000;
  const dt = lastMs ? Math.min(0.06, (nowMs - lastMs) / 1000) : 0.016;
  lastMs = nowMs;
  p += (target - p) * (1 - Math.exp(-FOLLOW * dt));
  if (!dragging && Math.abs(target - p) < 0.0005) p = target;

  const T = p * TRAVEL;
  const reveal = smooth(REVEAL_AT[0], REVEAL_AT[1], p);
  const lean = smooth(SLIDE_AT[0], 0.24, p) * (1 - smooth(0.48, SLIDE_AT[1], p));
  const liftT = smooth(LIFT_AT[0], LIFT_AT[1], p);
  const fk = [];
  for (let i = 0; i < 6; i++) fk.push(smooth(FAN_AT[0] + i * 0.042, FAN_AT[0] + 0.14 + i * 0.042, p));
  const fanned = fk.filter((f) => f > 0.96).length;

  const state = p <= 0.02 ? 'closed' : p >= 0.97 ? 'full out' : `${Math.round(p * 100)}% out`;
  const text = `Drawer ${state} · prints ${fanned}/6 fanned`;
  if (text !== chipText) { chipText = text; chip.textContent = text; }

  // room, in device space so the scene reaches every edge
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);
  const floorD = oy + FLOOR_Y * u;
  ctx.fillStyle = '#161009';
  ctx.fillRect(0, floorD, W, H - floorD);

  // the stage, in virtual space
  ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);
  ctx.fillStyle = 'rgba(255,180,90,0.05)';
  ctx.beginPath(); ctx.ellipse(LAMP.x, 330, 430, 340, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  [668, 1006, 1226].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FLOOR_Y); ctx.stroke(); });
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  [676, 692, 708].forEach((y) => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke(); });
  ctx.fillStyle = 'rgba(255,214,150,0.05)';
  ctx.fillRect(0, FLOOR_Y, 1280, 2);

  cone(0.1, false);
  cone(0.08, true);
  poolLight();
  roomCase();
  drawer(T, reveal, lean, liftT, fk);
  flank();
  streaks(T, lean);
  hero(liftT, fk, T + BAY.x);
  cone(0.07, false);
  lampShade(t);
  motes(t);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  requestAnimationFrame(render);
}
requestAnimationFrame(render);
