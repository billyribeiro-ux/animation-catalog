/**
 * Gravity brewery in section, drawn on a tall canvas. Scroll scrubs the view down a tower:
 * the mash rests on the top floor, wort falls floor by floor through the copper, then a long
 * drop to the coolship steaming under the louvres, and yeast is pitched into the fermenter
 * below. Every mark is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // scroll track height, in viewport heights
const DW = 1280, DH = 720; // design space
const TOWER_H = 2760; // design height of the tower drawing
const TRAVEL = TOWER_H - DH; // how far the view descends
const MID_STOP = 0.35; // gate stop framed on the first wort fall
const V1 = [0.06, 0.14]; // underdeck valve opens
const FLOW1 = [0.14, 0.22]; // mash -> copper threads
const FLOW1_END = [0.52, 0.6];
const FLOW2 = [0.6, 0.68]; // copper -> coolship, the long fall
const FLOW2_END = [0.86, 0.92];
const FLOW3 = [0.84, 0.92]; // coolship -> fermenter
const PITCH = [0.88, 0.96]; // yeast pitched in
const FILL3 = [0.86, 1.0]; // fermenter wort depth
const STEAM_CS = [0.72, 0.9]; // coolship steam builds
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a || 1e-6), 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);

const stage = document.querySelector('.stage');
const canvas = document.querySelector('.stage canvas');
const ctx = canvas.getContext('2d');
const track = document.querySelector('.track');
const caps = [...document.querySelectorAll('[data-cap]')];
const floorEl = document.querySelector('[data-floor]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');
const FLOORS = ['01 \u00B7 MASH LOFT', '02 \u00B7 COPPER HOUSE', '03 \u00B7 COOLSHIP', '04 \u00B7 FERMENTERY'];
const CAPS = [
  [-0.2, -0.05, 0.1, 0.18],
  [0.18, 0.26, 0.72, 0.8],
  [0.8, 0.88, 9, 10],
];

let W = 2, H = 2, U = 1, OX = 0, OY = 0, vignette = null;

function makeGlow(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g2 = c.getContext('2d');
  const gr = g2.createRadialGradient(48, 48, 3, 48, 48, 46);
  gr.addColorStop(0, 'rgba(' + r + ', ' + g + ', ' + b + ', 0.9)');
  gr.addColorStop(1, 'rgba(' + r + ', ' + g + ', ' + b + ', 0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, 96, 96);
  return c;
}
const glowEmber = makeGlow(255, 120, 40);

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.min(W / DW, H / DH);
  OX = (W - DW * U) / 2;
  OY = (H - DH * U) / 2;
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vignette.addColorStop(0, 'rgba(8, 5, 3, 0)');
  vignette.addColorStop(1, 'rgba(8, 5, 3, 0.42)');
}

const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
const rrect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

function puff(x, y, r, a) {
  if (a <= 0.02) return;
  ctx.fillStyle = '#e9dec6';
  ctx.globalAlpha = a * 0.2;
  circle(x, y, r * 1.8);
  ctx.fill();
  ctx.globalAlpha = a * 0.85;
  circle(x, y, r);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function steam(x0, base, n, rise, sway, rBase, amount, phase) {
  for (let i = 0; i < n; i++) {
    const t = ((phase + i * 0.37) % 1 + 1) % 1;
    const y = base - t * rise;
    const x = x0 + Math.sin(t * 5.2 + i * 2.4) * sway + (i - n / 2) * 18;
    puff(x, y, rBase + (i % 3) * 5, Math.sin(t * Math.PI) * amount);
  }
}

function threads(x0, y0, y1, n, gap, amp, alpha, phase) {
  if (alpha <= 0.02) return;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap;
    ctx.beginPath();
    for (let y = y0; y <= y1; y += 22) {
      const xo = x + Math.sin(y * 0.045 + phase + i * 2.1) * amp;
      if (y <= y0) ctx.moveTo(xo, y); else ctx.lineTo(xo, y);
    }
    ctx.strokeStyle = 'rgba(217, 154, 43, ' + (alpha * 0.9).toFixed(3) + ')';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246, 200, 110, ' + (alpha * 0.8).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function splash(x, y, alpha) {
  if (alpha <= 0.02) return;
  ctx.strokeStyle = 'rgba(240, 200, 120, ' + (alpha * 0.8).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, 26, 8, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = 'rgba(246, 200, 110, ' + (alpha * 0.9).toFixed(3) + ')';
  for (let i = 0; i < 5; i++) {
    const dx = Math.sin(i * 2.4) * 20;
    const dy = -Math.abs(Math.cos(i * 1.7)) * 16 - 4;
    circle(x + dx, y + dy, 2.2);
    ctx.fill();
  }
}

function dial(x, y, label, temp) {
  circle(x, y, 36);
  ctx.fillStyle = '#2a2018';
  ctx.fill();
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 3;
  ctx.stroke();
  circle(x, y, 26);
  ctx.fillStyle = '#e8dcc0';
  ctx.fill();
  ctx.strokeStyle = '#6b5a3e';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 6; i++) {
    const a = ((150 + i * 40) * Math.PI) / 180;
    line(x + Math.cos(a) * 20, y + Math.sin(a) * 20, x + Math.cos(a) * 24, y + Math.sin(a) * 24);
  }
  const a = ((150 + clamp(temp, 0, 120) * 2) * Math.PI) / 180;
  ctx.strokeStyle = '#b03a26';
  ctx.lineWidth = 3;
  line(x, y, x + Math.cos(a) * 21, y + Math.sin(a) * 21);
  circle(x, y, 3);
  ctx.fillStyle = '#2a2018';
  ctx.fill();
  ctx.font = '500 11px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9bda2';
  ctx.fillText(label, x, y + 52);
}

function draw(s) {
  const camY = s.camY;
  ctx.fillStyle = '#171210';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);
  ctx.translate(0, -camY);

  // brick wall
  ctx.strokeStyle = 'rgba(236, 224, 200, 0.05)';
  ctx.lineWidth = 2;
  const rowH = 44;
  const r0 = Math.floor(camY / rowH) - 1;
  const r1 = Math.ceil((camY + DH) / rowH) + 1;
  ctx.beginPath();
  for (let r = r0; r <= r1; r++) {
    const y = r * rowH;
    ctx.moveTo(-320, y);
    ctx.lineTo(1600, y);
    for (let x = (r % 2 ? 60 : 0) - 320; x < 1600; x += 120) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
    }
  }
  ctx.stroke();

  // timber posts
  [84, 1162].forEach((x) => {
    ctx.fillStyle = '#332619';
    ctx.fillRect(x, 92, 34, TOWER_H - 92);
    ctx.fillStyle = 'rgba(240, 220, 180, 0.08)';
    ctx.fillRect(x, 92, 6, TOWER_H - 92);
  });

  // slabs, plaques, penetrations
  const SLABS = [
    [56, 92, '01 \u00B7 MASH LOFT'],
    [800, 846, '02 \u00B7 COPPER HOUSE'],
    [1600, 1646, '03 \u00B7 COOLSHIP'],
    [2360, 2406, '04 \u00B7 FERMENTERY'],
    [2710, 2750, null],
  ];
  SLABS.forEach(([y0, y1, plaque]) => {
    ctx.fillStyle = '#251c14';
    ctx.fillRect(-320, y0, 1920, y1 - y0);
    ctx.fillStyle = '#4d3a26';
    ctx.fillRect(-320, y0, 1920, 3);
    ctx.fillStyle = '#120d09';
    ctx.fillRect(-320, y1 - 5, 1920, 5);
    if (plaque) {
      ctx.fillStyle = '#171210';
      ctx.fillRect(560, (y0 + y1) / 2 - 14, 164, 28);
      ctx.strokeStyle = '#4d3a26';
      ctx.lineWidth = 2;
      ctx.strokeRect(560, (y0 + y1) / 2 - 14, 164, 28);
      ctx.font = '500 12px "Inter Var", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d9c9a6';
      ctx.fillText(plaque, 642, (y0 + y1) / 2 + 1);
    }
  });
  [[776, 800, 54], [806, 1600, 50], [838, 2360, 26]].forEach(([x, y, w]) => {
    ctx.fillStyle = '#120d09';
    ctx.fillRect(x, y, w, 46);
    ctx.fillStyle = '#4d3a26';
    ctx.fillRect(x - 4, y, 4, 46);
    ctx.fillRect(x + w, y, 4, 46);
  });

  // ---- floor 01: mash loft ----
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(500, 414, 132, 12);
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 3;
  line(500, 386, 632, 386);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) line(504 + i * 31, 386, 504 + i * 31, 414);
  dial(1090, 300, 'MASH \u00B0C', s.temp);

  // mash tun
  ctx.fillStyle = '#4d3a26';
  ctx.fillRect(648, 700, 24, 100);
  ctx.fillRect(948, 700, 24, 100);
  ctx.fillStyle = '#a8642c';
  rrect(628, 260, 364, 440, 26);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 150, 0.22)';
  ctx.fillRect(648, 280, 26, 400);
  ctx.fillStyle = 'rgba(60, 30, 8, 0.3)';
  ctx.fillRect(938, 280, 30, 400);
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 6;
  [340, 470, 600].forEach((y) => line(628, y, 992, y));
  ctx.fillStyle = '#6e3d1a';
  for (let i = 0; i < 24; i++) {
    circle(650 + i * 15, 344, 2.4);
    ctx.fill();
    circle(650 + i * 15, 604, 2.4);
    ctx.fill();
  }
  ctx.fillStyle = '#b06f34';
  ctx.beginPath();
  ctx.ellipse(810, 260, 182, 64, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 61, 26, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(810, 260, 150, 40, 0, Math.PI, TAU);
  ctx.stroke();
  circle(810, 224, 22);
  ctx.fillStyle = '#8a4f20';
  ctx.fill();
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = 3;
  ctx.stroke();
  line(794, 224, 826, 224);
  line(810, 208, 810, 240);
  // rake gear
  ctx.fillStyle = '#4d3a26';
  ctx.fillRect(786, 138, 48, 30);
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 6;
  line(810, 168, 810, 196);
  ctx.save();
  ctx.translate(810, 150);
  ctx.rotate(s.rake);
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 7;
  line(-56, 0, 56, 0);
  ctx.fillStyle = '#8a5a2c';
  circle(-56, 0, 6);
  ctx.fill();
  circle(56, 0, 6);
  ctx.fill();
  ctx.restore();
  circle(810, 168, 9);
  ctx.fillStyle = '#8a5a2c';
  ctx.fill();
  steam(790, 186, 3, 78, 16, 16, s.steamMash, s.p * 3);

  // outlet pipe and handwheel
  ctx.fillStyle = '#7d4d22';
  ctx.fillRect(782, 700, 16, 100);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.25)';
  ctx.fillRect(782, 700, 4, 100);
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = 2;
  line(780, 718, 800, 718);
  line(780, 782, 800, 782);
  ctx.save();
  ctx.translate(846, 750);
  ctx.rotate(s.valve * 4);
  ctx.strokeStyle = '#b03a26';
  ctx.lineWidth = 5;
  circle(0, 0, 16);
  ctx.stroke();
  ctx.lineWidth = 3;
  line(-16, 0, 16, 0);
  line(0, -16, 0, 16);
  ctx.restore();
  circle(846, 750, 5);
  ctx.fillStyle = '#b03a26';
  ctx.fill();

  // fall 1: mash -> copper
  threads(786, 848, 1118, 3, 14, 3, s.flow1, s.p * 26);
  splash(800, 1122, s.flow1);

  // ---- floor 02: the copper ----
  ctx.fillStyle = '#4d3a26';
  ctx.fillRect(676, 1480, 18, 120);
  ctx.fillRect(948, 1480, 18, 120);
  ctx.fillStyle = '#a8642c';
  rrect(656, 1096, 348, 384, 34);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 150, 0.22)';
  ctx.fillRect(676, 1120, 24, 344);
  ctx.fillStyle = 'rgba(60, 30, 8, 0.3)';
  ctx.fillRect(952, 1120, 28, 344);
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 6;
  [1220, 1380].forEach((y) => line(656, y, 1004, y));
  circle(952, 1298, 26);
  ctx.fillStyle = '#8a4f20';
  ctx.fill();
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = 3;
  ctx.stroke();
  // wort surface
  ctx.fillStyle = '#3a2410';
  ctx.beginPath();
  ctx.ellipse(830, 1080, 176, 20, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(654, 1080, 352, 44);
  ctx.fillStyle = '#c07a26';
  ctx.beginPath();
  ctx.ellipse(830, 1122, 172, 19, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 150, 0.5)';
  ctx.beginPath();
  ctx.ellipse(830, 1122, 172, 19, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  if (s.boil > 0.03) {
    ctx.fillStyle = 'rgba(246, 208, 130, ' + (s.boil * 0.85).toFixed(3) + ')';
    for (let i = 0; i < 9; i++) {
      const bx = 830 + Math.sin(i * 2.3) * 140;
      const by = 1122 + Math.sin(i * 4.1) * 9;
      circle(bx, by, 2.5 + (i % 3) * 1.8);
      ctx.fill();
    }
  }
  steam(668, 1072, 2, 56, 12, 11, s.boil * 0.7, s.p * 3 + 0.3);
  steam(990, 1072, 2, 56, 12, 11, s.boil * 0.7, s.p * 3 + 0.6);
  // rim front lip over the threads
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(830, 1080, 190, 26, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#8a5526';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(830, 1080, 190, 26, 0, Math.PI, TAU);
  ctx.stroke();
  dial(596, 1210, 'WORT \u00B0C', s.temp);
  // firebox
  ctx.beginPath();
  ctx.moveTo(926, 1562);
  ctx.lineTo(926, 1500);
  ctx.quadraticCurveTo(926, 1436, 970, 1436);
  ctx.quadraticCurveTo(1014, 1436, 1014, 1500);
  ctx.lineTo(1014, 1562);
  ctx.closePath();
  ctx.fillStyle = '#1c0f05';
  ctx.fill();
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (s.boil > 0.15) {
    ctx.fillStyle = 'rgba(236, 130, 44, ' + (s.boil * 0.75).toFixed(3) + ')';
    for (let i = 0; i < 3; i++) {
      const fx = 948 + i * 22;
      const fh = 14 + (i % 2) * 9 + Math.sin(s.p * 40 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(fx - 8, 1552);
      ctx.quadraticCurveTo(fx, 1552 - fh * 2, fx + 8, 1552);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 0.35 + 0.3 * s.boil;
  ctx.drawImage(glowEmber, 908, 1430, 120, 120);
  ctx.globalAlpha = 1;

  // fall 2: copper -> coolship, the long drop
  threads(818, 1650, 2130, 3, 14, 5, s.flow2, s.p * 20);
  splash(832, 2138, s.flow2);

  // ---- floor 03: the coolship ----
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 10;
  line(560, 2250, 548, 2360);
  line(1080, 2250, 1092, 2360);
  ctx.fillStyle = '#96602c';
  ctx.beginPath();
  ctx.moveTo(520, 2140);
  ctx.lineTo(520, 2244);
  ctx.quadraticCurveTo(820, 2286, 1120, 2244);
  ctx.lineTo(1120, 2140);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 3;
  line(528, 2200, 1112, 2200);
  ctx.fillStyle = 'rgba(60, 30, 8, 0.3)';
  ctx.beginPath();
  ctx.ellipse(820, 2140, 300, 24, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#3a2410';
  ctx.beginPath();
  ctx.ellipse(820, 2140, 284, 19, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1 - s.drain * 0.5;
  ctx.fillStyle = '#c98a3a';
  ctx.beginPath();
  ctx.ellipse(820, 2156, 276, 17, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 226, 160, 0.5)';
  ctx.beginPath();
  ctx.ellipse(820, 2156, 276, 17, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.globalAlpha = 1;
  steam(680, 2126, 3, 84, 26, 22, s.steamCS, s.p * 2.4);
  steam(950, 2126, 3, 84, 26, 22, s.steamCS, s.p * 2.4 + 0.5);
  ctx.strokeStyle = '#6e3d1a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(820, 2140, 300, 24, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#8a5526';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(820, 2140, 300, 24, 0, Math.PI, TAU);
  ctx.stroke();
  // louvres and the night-air shaft
  ctx.fillStyle = '#241a12';
  ctx.fillRect(1140, 2036, 146, 272);
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 3;
  ctx.strokeRect(1140, 2036, 146, 272);
  for (let i = 0; i < 6; i++) {
    const y = 2056 + i * 42;
    ctx.beginPath();
    ctx.moveTo(1152, y + 12);
    ctx.lineTo(1274, y + 2);
    ctx.lineTo(1274, y + 14);
    ctx.lineTo(1152, y + 24);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#4a3826' : '#564028';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(238, 226, 196, 0.13)';
  ctx.beginPath();
  ctx.moveTo(1152, 2062);
  ctx.lineTo(1270, 2062);
  ctx.lineTo(1016, 2256);
  ctx.lineTo(906, 2246);
  ctx.closePath();
  ctx.fill();

  // fall 3: coolship -> fermenter
  threads(840, 2408, 2500, 3, 11, 4, s.flow3, s.p * 30);
  splash(851, 2522, s.flow3);

  // ---- floor 04: the fermenter ----
  ctx.save();
  rrect(674, 2494, 332, 214, 26);
  ctx.clip();
  ctx.fillStyle = '#1d1207';
  ctx.fillRect(674, 2494, 332, 214);
  const wortTop = 2660 - 140 * s.fill3;
  ctx.fillStyle = '#a5711f';
  ctx.fillRect(674, wortTop, 332, 2708 - wortTop);
  ctx.fillStyle = 'rgba(255, 224, 150, 0.35)';
  ctx.fillRect(674, wortTop, 332, 5);
  const yeastTop = 2708 - (8 + 46 * s.pitch);
  ctx.fillStyle = '#efe3c8';
  ctx.fillRect(674, yeastTop, 332, 2708 - yeastTop);
  ctx.fillStyle = 'rgba(120, 96, 60, 0.25)';
  for (let i = 0; i < 6; i++) {
    circle(706 + i * 52, yeastTop + 10 + (i % 2) * 12, 3 + (i % 3));
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(242, 232, 208, 0.85)';
  for (let i = 0; i < 5; i++) {
    circle(720 + i * 36, wortTop + 8 + (i % 2) * 6, 5);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(840, 2500, 180, 22, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#4d3a26';
  ctx.lineWidth = 2;
  for (let x = 686; x <= 1006; x += 32) line(x, 2514, x, 2696);
  ctx.fillStyle = '#4d3a26';
  ctx.fillRect(674, 2600, 332, 10);
  ctx.fillRect(674, 2656, 332, 10);
  // yeast pitch pipe and stream
  ctx.fillStyle = '#8a5a2c';
  ctx.fillRect(714, 2360, 12, 92);
  ctx.fillRect(714, 2450, 12, 24);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.25)';
  ctx.fillRect(714, 2360, 3, 114);
  ctx.strokeStyle = '#5a3010';
  ctx.lineWidth = 2;
  line(712, 2372, 728, 2372);
  line(712, 2444, 728, 2444);
  if (s.pitch > 0.02) {
    ctx.strokeStyle = 'rgba(239, 227, 200, ' + (s.pitch * 0.95).toFixed(3) + ')';
    ctx.lineWidth = 7;
    line(720, 2474, 720, wortTop + 6);
    ctx.strokeStyle = 'rgba(255, 248, 232, ' + (s.pitch * 0.8).toFixed(3) + ')';
    ctx.lineWidth = 3;
    line(720, 2474, 720, wortTop + 6);
    ctx.strokeStyle = 'rgba(239, 227, 200, ' + (s.pitch * 0.7).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(720, wortTop + 6, 22, 7, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  // rim front lip over the pitch stream
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(840, 2500, 180, 22, 0, 0, Math.PI);
  ctx.stroke();

  ctx.restore();

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function frame() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  const p = clamp(window.scrollY / max, 0, 1);
  const camY = p * TRAVEL;
  let temp, state;
  if (p < 0.1) { temp = 64; state = 'MASH RESTING'; }
  else if (p < 0.3) { temp = 64 + Math.round(2 * seg(p, 0.1, 0.3)); state = 'WORT FALLING'; }
  else if (p < 0.62) { temp = 66 + Math.round(34 * smooth(seg(p, 0.3, 0.62))); state = 'FIRE UP'; }
  else if (p < 0.88) { temp = Math.round(100 - 82 * smooth(seg(p, 0.62, 0.88))); state = 'COOLING'; }
  else { temp = Math.max(16, Math.round(18 - 2 * seg(p, 0.88, 1))); state = 'PITCHING YEAST'; }
  draw({
    p, camY, temp,
    flow1: seg(p, FLOW1[0], FLOW1[1]) * (1 - seg(p, FLOW1_END[0], FLOW1_END[1])),
    flow2: seg(p, FLOW2[0], FLOW2[1]) * (1 - seg(p, FLOW2_END[0], FLOW2_END[1])),
    flow3: seg(p, FLOW3[0], FLOW3[1]),
    pitch: smooth(seg(p, PITCH[0], PITCH[1])),
    fill3: seg(p, FILL3[0], FILL3[1]),
    steamCS: smooth(seg(p, STEAM_CS[0], STEAM_CS[1])),
    valve: seg(p, V1[0], V1[1]),
    drain: seg(p, 0.84, 0.95),
    boil: seg(p, 0.3, 0.44),
    steamMash: 1 - seg(p, 0.35, 0.55),
    rake: p * 12.5,
  });
  const c = camY + 360;
  const fi = c < 846 ? 0 : c < 1646 ? 1 : c < 2360 ? 2 : 3;
  floorEl.textContent = FLOORS[fi];
  stateEl.textContent = temp + '\u00B0C \u00B7 ' + state;
  fillEl.style.transform = 'scaleX(' + p + ')';
  caps.forEach((el, i) => {
    const [i0, i1, o0, o1] = CAPS[i];
    const a = smooth(seg(p, i0, i1)) * (1 - smooth(seg(p, o0, o1)));
    el.style.opacity = a.toFixed(3);
    el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
    el.style.transform = 'translateY(' + ((1 - a) * 14).toFixed(1) + 'px)';
  });
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(stage);
requestAnimationFrame(frame);
