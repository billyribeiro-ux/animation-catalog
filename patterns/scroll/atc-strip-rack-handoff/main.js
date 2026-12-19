/**
 * ATC flight-strip rack handoff. Scrolling pulls BA287's paper strip out of its bakelite
 * bay, turns its tab from red to green as the aircraft's blip crosses the Mayfield fix on a
 * phosphor radar scope, then parks the strip in the out-tray under a big handoff stamp while
 * its bay stands empty. The scene is a pure function of scroll progress: rack, strips, scope
 * sweep, blip and clock all read off one progress value.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // height of the scroll track, in viewport heights
const PULL_AT = 0.16; // progress where the strip is pulled from the bay
const CROSS_AT = 0.5; // progress where the blip crosses the Mayfield fix
const TRAY_AT = 0.62; // progress where the strip flies to the out-tray
const STAMP_AT = 0.88; // progress where the handoff stamp lands
const RANGE_NM = 40; // scope range in nautical miles, for the readout
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const clockEl = document.querySelector('[data-clock]');
let W = 2;
let H = 2;
let rack = { x: 0, y: 0, w: 0, h: 0 };
let tray = { x: 0, y: 0, w: 0, h: 0 };
let scope = { cx: 0, cy: 0, r: 100 };
let BAY_W = 140;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const BAY_LABELS = ['MAYFIELD', 'DEEPDENE', 'EASTGATE', 'APP CTR'];
// [bay, slot, callsign line, route line, watched]
const FLIGHTS = [
  [0, 0, 'BA287 · B744', 'LHR-JFK  FL350', true],
  [0, 1, 'UAL223 · B77W', 'LHR-ORD  FL360', false],
  [0, 2, 'DLH447 · A346', 'FRA-JFK  FL340', false],
  [1, 0, 'AFR011 · A388', 'CDG-JFK  FL370', false],
  [1, 1, 'KLM617 · B789', 'AMS-JFK  FL350', false],
  [2, 0, 'RYR4ST · B38M', 'STN-DUB  FL280', false],
  [2, 1, 'EZY883 · A320', 'LGW-AMS  FL260', false],
  [3, 0, 'VIR251 · A35K', 'LHR-JFK  FL360', false],
  [3, 1, 'SWR053 · A333', 'ZRH-JFK  FL350', false],
  [3, 2, 'THY7VS · A359', 'IST-JFK  FL370', false],
];

function size() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rack = { x: W * 0.4, y: H * 0.16, w: W * 0.5, h: H * 0.275 };
  BAY_W = (rack.w - 32 - 36) / 4;
  tray = { x: W * 0.075, y: H * 0.795, w: W * 0.285, h: H * 0.145 };
  scope = {
    cx: W * 0.78,
    cy: H * 0.72,
    r: Math.min(W * 0.145, H - 38 - H * 0.72, H * 0.72 - rack.y - rack.h - 22),
  };
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clockText = (p) => {
  const m = 6 + Math.round(p * 26);
  return `14:${String(m).padStart(2, '0')}`;
};
const blipR = (p) => {
  if (p <= CROSS_AT) return lerp(0.8, 0.56, p / CROSS_AT);
  return lerp(0.56, 0.3, clamp01((p - CROSS_AT) / (1 - CROSS_AT)));
};
const stripCenter = (bay, slot) => [
  rack.x + 16 + bay * (BAY_W + 12) + BAY_W / 2 - 4,
  rack.y + 30 + slot * 54 + 23,
];

function drawStrip(cx2, cy2, rot, scale, line1, line2, tab, watched, blank = false) {
  const w2 = BAY_W - 8;
  const h2 = 46;
  ctx.save();
  ctx.translate(cx2, cy2);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#f1e9d6';
  ctx.beginPath();
  ctx.roundRect(-w2 / 2, -h2 / 2, w2, h2, 3);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = rgba(tab);
  ctx.fillRect(-w2 / 2, -h2 / 2, 11, h2);
  if (blank) {
    // face down in the tray: the blank back, ruled for handwriting
    ctx.strokeStyle = 'rgba(107,92,70,0.35)';
    ctx.lineWidth = 1;
    [-8, 2, 12].forEach((ry3) => {
      ctx.beginPath();
      ctx.moveTo(-w2 / 2 + 20, ry3);
      ctx.lineTo(w2 / 2 - 12, ry3);
      ctx.stroke();
    });
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#332b21';
    ctx.font = `700 13px ${MONO}`;
    ctx.fillText(line1, -w2 / 2 + 20, -h2 / 2 + 15);
    ctx.fillStyle = '#6b5c46';
    ctx.font = `400 10px ${MONO}`;
    ctx.fillText(line2, -w2 / 2 + 20, h2 / 2 - 12);
  }
  ctx.restore();
}

function drawRack() {
  ctx.fillStyle = '#2b221a';
  ctx.beginPath();
  ctx.roundRect(rack.x, rack.y, rack.w, rack.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(196,158,110,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `600 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < 4; i++) {
    const bx = rack.x + 16 + i * (BAY_W + 12);
    ctx.fillStyle = 'rgba(228,206,160,0.85)';
    ctx.fillText(BAY_LABELS[i], bx + 2, rack.y + 22);
    for (let j = 0; j < 3; j++) {
      const sy = rack.y + 30 + j * 54;
      ctx.fillStyle = 'rgba(12,9,6,0.5)';
      ctx.beginPath();
      ctx.roundRect(bx, sy, BAY_W - 8, 46, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawScope(p) {
  const { cx: cx2, cy: cy2, r: R } = scope;
  ctx.beginPath();
  ctx.arc(cx2, cy2, R + 14, 0, Math.PI * 2);
  ctx.fillStyle = '#29221b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,186,140,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const ph = ctx.createRadialGradient(cx2, cy2, 8, cx2, cy2, R);
  ph.addColorStop(0, '#0e2d1a');
  ph.addColorStop(0.75, '#08200f');
  ph.addColorStop(1, '#04150a');
  ctx.beginPath();
  ctx.arc(cx2, cy2, R, 0, Math.PI * 2);
  ctx.fillStyle = ph;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx2, cy2, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,226,175,0.22)';
  ctx.lineWidth = 1;
  [0.33, 0.66, 0.98].forEach((f) => {
    ctx.beginPath();
    ctx.arc(cx2, cy2, R * f, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(cx2 - R, cy2);
  ctx.lineTo(cx2 + R, cy2);
  ctx.moveTo(cx2, cy2 - R);
  ctx.lineTo(cx2, cy2 + R);
  ctx.stroke();
  // sweep
  const sweepA = -2.4 + p * 4.2;
  ctx.fillStyle = 'rgba(150,240,175,0.13)';
  ctx.beginPath();
  ctx.moveTo(cx2, cy2);
  ctx.arc(cx2, cy2, R, sweepA - 0.75, sweepA);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,255,205,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx2, cy2);
  ctx.lineTo(cx2 + Math.cos(sweepA) * R, cy2 + Math.sin(sweepA) * R);
  ctx.stroke();
  // sector boundary + the fix
  const TH = -0.62;
  const fxr = cx2 + Math.cos(TH) * R * 0.56;
  const fyr = cy2 + Math.sin(TH) * R * 0.56;
  const bxA = TH + Math.PI / 2;
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(170,235,190,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fxr + Math.cos(bxA) * R * 1.2, fyr + Math.sin(bxA) * R * 1.2);
  ctx.lineTo(fxr - Math.cos(bxA) * R * 1.2, fyr - Math.sin(bxA) * R * 1.2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d8ecc0';
  ctx.beginPath();
  ctx.moveTo(fxr, fyr - 8);
  ctx.lineTo(fxr + 8, fyr);
  ctx.lineTo(fxr, fyr + 8);
  ctx.lineTo(fxr - 8, fyr);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 11px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226,244,214,0.9)';
  ctx.fillText('MAYFIELD', fxr - 16, fyr + 2);
  // blip with its phosphor trail
  const rf = blipR(p);
  const bx2 = cx2 + Math.cos(TH) * R * rf;
  const by2 = cy2 + Math.sin(TH) * R * rf;
  for (let i = 6; i >= 1; i--) {
    const rT = Math.min(rf + i * 0.024, 0.98);
    ctx.fillStyle = `rgba(160,240,180,${0.4 * (1 - i / 7)})`;
    ctx.beginPath();
    ctx.arc(cx2 + Math.cos(TH) * R * rT, cy2 + Math.sin(TH) * R * rT, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const bg2 = ctx.createRadialGradient(bx2, by2, 1, bx2, by2, 14);
  bg2.addColorStop(0, 'rgba(200,255,215,0.95)');
  bg2.addColorStop(1, 'rgba(150,240,175,0)');
  ctx.fillStyle = bg2;
  ctx.beginPath();
  ctx.arc(bx2, by2, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafff0';
  ctx.beginPath();
  ctx.arc(bx2, by2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(233,250,236,0.95)';
  ctx.fillText('BA287', bx2 + 12, by2 - 10);
  ctx.font = `600 11px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(214,226,200,0.75)';
  ctx.fillText('N', cx2 - 4, cy2 - R + 16);
  ctx.textAlign = 'right';
  ctx.fillText('CLS-7 · RNG 40 NM', cx2 + R - 10, cy2 + R - 12);
  ctx.restore();
}

function chip(p) {
  const nm = Math.max(0, Math.round((blipR(p) - 0.56) * (RANGE_NM / 0.57)));
  let s;
  if (p < PULL_AT) s = `BA287 INBOUND · MAYFIELD ${nm} NM · TAB RED`;
  else if (p < 0.44) s = `BA287 PULLED · MAYFIELD ${nm} NM · TAB RED`;
  else if (p < 0.5) s = `BA287 PULLED · MAYFIELD ${nm} NM · TAB GREEN`;
  else if (p < TRAY_AT) s = 'BA287 AT MAYFIELD · HANDOFF TO LON_C';
  else if (p < STAMP_AT) s = 'BA287 IN THE OUT-TRAY · TAB GREEN';
  else s = `BA287 H/O LON_C ${clockText(p)} · BAY EMPTY`;
  chipEl.textContent = s;
  clockEl.textContent = `${clockText(p)} · LON_S`;
}

function draw(p) {
  // Room.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#181310');
  bg.addColorStop(1, '#0f0c0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const lamp = ctx.createRadialGradient(W * 0.12, H * 0.06, 10, W * 0.12, H * 0.06, W * 0.35);
  lamp.addColorStop(0, 'rgba(255,196,120,0.14)');
  lamp.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);

  drawRack();
  const tan = [169, 156, 132];
  FLIGHTS.forEach(([bay, slot, l1, l2, watched]) => {
    if (watched) return;
    const [cx2, cy2] = stripCenter(bay, slot);
    drawStrip(cx2, cy2, slot % 2 ? 0.018 : -0.018, 1, l1, l2, rgba(tan), false);
  });
  drawScope(p);

  // Out-tray.
  ctx.fillStyle = 'rgba(38,30,22,0.85)';
  ctx.beginPath();
  ctx.roundRect(tray.x, tray.y, tray.w, tray.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,186,140,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(228,206,160,0.8)';
  ctx.font = `600 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('OUT · HANDOFF', tray.x + 14, tray.y + 22);

  // The watched strip: seated, then pulled, then flown to the tray.
  const seat = stripCenter(0, 0);
  const pull = sm(PULL_AT, 0.5, p);
  const fly = sm(TRAY_AT, 0.86, p);
  const pulled = [seat[0] + W * 0.04, seat[1] + H * 0.185];
  const trayC = [tray.x + tray.w / 2, tray.y + tray.h / 2 + 6];
  const px2 = lerp(lerp(seat[0], pulled[0], pull), trayC[0], fly);
  const py2 = lerp(lerp(seat[1], pulled[1], pull), trayC[1], fly);
  const rot2 = lerp(lerp(0.02, -0.17, pull), -0.14, fly);
  const sc2 = lerp(1 + 0.09 * pull, 1, fly);
  const tab = mix([200, 64, 47], [74, 168, 96], sm(0.44, 0.5, p));
  drawStrip(px2, py2, rot2, sc2, 'BA287 · B744', 'LHR-JFK  FL350', tab, true, fly > 0.6);

  // Handoff stamp, once the strip is parked.
  const stampA = sm(STAMP_AT, 0.985, p);
  if (stampA > 0.02) {
    ctx.save();
    ctx.translate(trayC[0], trayC[1] - 2);
    ctx.rotate(-0.14);
    const s2 = 1 + 0.25 * (1 - stampA);
    ctx.scale(s2, s2);
    ctx.globalAlpha = 0.92 * stampA;
    ctx.strokeStyle = '#a8352c';
    ctx.lineWidth = 3;
    ctx.strokeRect(-60, -20, 120, 40);
    ctx.fillStyle = '#a8352c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 15px ${MONO}`;
    ctx.fillText('H/O CXD', 0, -7);
    ctx.font = `700 11px ${MONO}`;
    ctx.fillText(clockText(p), 0, 9);
    ctx.restore();
  }

  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

const drive = { p: 0 };
const render = () => {
  draw(drive.p);
  chip(drive.p);
};

size();
render();

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
timeline.to(drive, { p: 1, duration: 1, ease: 'none', onUpdate: render });

window.addEventListener('resize', () => {
  size();
  render();
});
