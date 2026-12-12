/**
 * Paternoster lift, drawn as a technical plate: one endless chain of doorless cabins rides
 * up the left wall, tips over the crown wheel and descends the right wall. Scroll advances
 * the chain along its loop (a half loop plus half a cabin spacing, so every stop shows a
 * different arrangement), spins both sheaves and sweeps the floor dial. Everything is a
 * pure function of scroll progress, so each stop settles instantly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CABINS = 12;        // cabins on the loop
const ADVANCE = 0.625;    // fraction of the loop the chain travels (7.5 cabin spacings)
const TILT_MAX = 0.92;    // how far a cabin tips at the crown of a wheel (1 = lying tangent)
const DECKS = 9;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const deckEl = document.querySelector('[data-deck]');
const zoneEl = document.querySelector('[data-zone]');
const barEl = document.querySelector('[data-bar]');

const rand = (i) => { const s = Math.sin(i * 91.7 + 47.3) * 43758.5453; return s - Math.floor(s); };
const mod = (v, m) => ((v % m) + m) % m;

let W = 0, H = 0, CX = 0, TOP = 0, BOT = 0, RS = 0, XL = 0, XR = 0;
let LRUN = 0, PIT0 = 0, LOOP = 0, SPACING = 0, PHASE = 0, ADV = 0;

function metrics() {
  W = window.innerWidth; H = window.innerHeight;
  CX = W * 0.52;
  TOP = H * 0.26; BOT = H * 0.88;
  RS = Math.min(W * 0.095, 112);
  XL = CX - RS; XR = CX + RS;
  LRUN = BOT - TOP;
  PIT0 = LRUN + Math.PI * RS;
  LOOP = PIT0 + LRUN;
  SPACING = LOOP / CABINS;
  ADV = ADVANCE * LOOP;
  PHASE = mod(LRUN + (Math.PI * RS) / 2 - ADV, LOOP); // cabin 0 crests the crown at p = 1
}

function loopPos(s) {
  s = mod(s, LOOP);
  if (s < LRUN) return { x: XL, y: BOT - s, t: 0, zone: 'ascending the left wall' };
  if (s < PIT0) {
    const th = Math.PI - (s - LRUN) / RS;
    return { x: CX + RS * Math.cos(th), y: TOP - RS * Math.sin(th), t: (Math.PI - th) * Math.sin(Math.PI - th) * TILT_MAX, zone: 'over the crown wheel' };
  }
  if (s < PIT0 + LRUN) return { x: XR, y: TOP + (s - PIT0), t: 0, zone: 'descending the right wall' };
  const th = (s - PIT0 - LRUN) / RS;
  return { x: CX + RS * Math.cos(th), y: BOT + RS * Math.sin(th), t: -th * Math.sin(th) * TILT_MAX, zone: 'round the pit wheel' };
}

function cabin(s, i, yourCabin) {
  const { x, y, t } = loopPos(s);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t);
  ctx.beginPath(); ctx.roundRect(-28, -32, 56, 64, 5);
  ctx.fillStyle = yourCabin ? '#f4d2b4' : '#faf5e7';
  ctx.fill();
  ctx.lineWidth = yourCabin ? 3 : 2.6;
  ctx.strokeStyle = yourCabin ? '#cf4520' : '#232a36';
  ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-19, -24, 38, 50, 3);
  ctx.fillStyle = 'rgba(40, 36, 26, 0.94)';
  ctx.fill();
  if (i % 3 !== 1 || yourCabin) {
    ctx.fillStyle = '#191610';
    ctx.beginPath(); ctx.arc(-7, -8, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-14, -1, 16, 20, 6); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(35, 42, 54, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, -40); ctx.stroke();
  ctx.restore();
}

function wheel(cx0, cy0, rot, dim) {
  ctx.strokeStyle = dim ? 'rgba(30, 36, 48, 0.6)' : '#1e2430';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx0, cy0, RS, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx0, cy0, RS - 16, 0, Math.PI * 2); ctx.stroke();
  // rotating weight wedge
  ctx.fillStyle = '#c3aa79';
  ctx.beginPath();
  ctx.moveTo(cx0, cy0);
  ctx.arc(cx0, cy0, RS - 4, rot, rot + 0.55);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 5;
  for (let k = 0; k < 8; k++) {
    const a = rot + (k * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx0 + Math.cos(a) * 12, cy0 + Math.sin(a) * 12);
    ctx.lineTo(cx0 + Math.cos(a) * (RS - 6), cy0 + Math.sin(a) * (RS - 6));
    ctx.stroke();
  }
  ctx.fillStyle = '#1e2430';
  ctx.beginPath(); ctx.arc(cx0, cy0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cf4520';
  ctx.beginPath(); ctx.arc(cx0, cy0, 4.5, 0, Math.PI * 2); ctx.fill();
}

function draw(p) {
  metrics();
  ctx.fillStyle = '#f2ecdd';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(30, 36, 48, 0.05)';
  for (let i = 0; i < 220; i++) ctx.fillRect(rand(i) * W, rand(i + 999) * H, 1.6, 1.6);

  // Masthead band, drawing zone, plate border, title block — the technical-plate dressing
  ctx.fillStyle = '#22252d';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = 'rgba(242, 236, 221, 0.9)';
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PATERNOSTER — MODELL VII · QUERSCHNITT DURCH DAS FAHRGEHÄUSE', 28, 28);
  ctx.textAlign = 'right';
  ctx.fillText('BLATT 12 · MASSSTAB 1:50', W - 28, 28);
  ctx.fillStyle = 'rgba(242, 236, 221, 0.55)';
  for (let x = 20; x < W - 20; x += 40) ctx.fillRect(x, 50, 12, 2);

  const bx0 = CX - RS - 86, bx1 = CX + RS + 86;
  ctx.fillStyle = '#ddca9e';
  ctx.fillRect(bx0, 70, bx1 - bx0, BOT - 70 + 46);
  ctx.strokeStyle = 'rgba(30, 36, 48, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = bx0 + 26; gx < bx1; gx += 26) { ctx.beginPath(); ctx.moveTo(gx, 70); ctx.lineTo(gx, BOT + 46); ctx.stroke(); }
  for (let gy = 70 + 26; gy < BOT + 46; gy += 26) { ctx.beginPath(); ctx.moveTo(bx0, gy); ctx.lineTo(bx1, gy); ctx.stroke(); }

  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 66, W - 28, H - 66 - 14);
  ctx.lineWidth = 1;
  ctx.strokeRect(22, 74, W - 44, H - 66 - 14 - 16);
  ctx.fillStyle = '#e7dcbc';
  ctx.fillRect(32, H - 124, 300, 88);
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(32, H - 124, 300, 88);
  ctx.beginPath();
  ctx.moveTo(32, H - 95); ctx.lineTo(332, H - 95);
  ctx.moveTo(32, H - 66); ctx.lineTo(332, H - 66);
  ctx.stroke();
  ctx.fillStyle = '#1e2430';
  ctx.textAlign = 'left';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('KREISLIFT WERKE · LEIPZIG', 42, H - 110);
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('PATERNOSTER-AUFZUG · SCHNITT A–B', 42, H - 81);
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('NEUN ETAGEN · KETTENUMSLAUF 42 S', 42, H - 52);

  // Spine wall with deck plates, hatched like a section cut
  ctx.save();
  ctx.beginPath(); ctx.roundRect(CX - 34, TOP - 6, 68, LRUN + 12, 4);
  ctx.fillStyle = '#e9dfc6'; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(30, 36, 48, 0.3)';
  ctx.lineWidth = 1.2;
  for (let hx = CX - 60; hx < CX + 80; hx += 9) {
    ctx.beginPath(); ctx.moveTo(hx, TOP - 10); ctx.lineTo(hx + LRUN + 30, BOT + 20); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(CX - 34, TOP - 6, 68, LRUN + 12, 4); ctx.stroke();

  const floorH = LRUN / DECKS;
  const active = Math.round(p * (DECKS - 1));
  ctx.textAlign = 'center';
  for (let k = 0; k < DECKS; k++) {
    const fy = BOT - (k + 1) * floorH;
    ctx.strokeStyle = 'rgba(30, 36, 48, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(XL - 30, fy); ctx.lineTo(XR + 30, fy); ctx.stroke();
    ctx.fillStyle = k === active ? '#cf4520' : '#1e2430';
    ctx.fillRect(XL - 30, fy - 3, 15, 6);
    ctx.fillRect(XR + 15, fy - 3, 15, 6);
    ctx.beginPath(); ctx.roundRect(CX - 16, fy - 11, 32, 22, 3);
    ctx.fillStyle = k === active ? '#cf4520' : '#f2ecdd';
    ctx.fill();
    ctx.strokeStyle = '#1e2430'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = k === active ? '#f8f2e3' : '#1e2430';
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(String(k + 1), CX, fy + 0.5);
  }

  // Wheels and chain
  const rot = (p * ADV) / RS;
  wheel(CX, TOP, rot, false);
  wheel(CX, BOT, rot + 0.4, true);
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([11, 8]);
  ctx.lineDashOffset = -((p * ADV) % 19);
  ctx.beginPath();
  ctx.moveTo(XL, BOT); ctx.lineTo(XL, TOP);
  ctx.arc(CX, TOP, RS, Math.PI, 0, true);
  ctx.lineTo(XR, BOT);
  ctx.arc(CX, BOT, RS, 0, Math.PI, false);
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;

  // Floor dial on the spine
  const dy = TOP + LRUN * 0.52;
  ctx.fillStyle = '#f8f2e3';
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(CX, dy, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let k = 0; k < DECKS; k++) {
    const a = -2.05 + (k / (DECKS - 1)) * 4.1;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a) * 32, dy + Math.sin(a) * 32);
    ctx.lineTo(CX + Math.cos(a) * 37, dy + Math.sin(a) * 37);
    ctx.lineWidth = 1.6; ctx.stroke();
  }
  const na = -2.05 + p * 4.1;
  ctx.fillStyle = 'rgba(207, 69, 32, 0.3)';
  ctx.beginPath();
  ctx.moveTo(CX, dy);
  ctx.arc(CX, dy, 34, -2.05, na);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#cf4520';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(CX, dy); ctx.lineTo(CX + Math.cos(na) * 30, dy + Math.sin(na) * 30); ctx.stroke();
  ctx.fillStyle = '#1e2430';
  ctx.beginPath(); ctx.arc(CX, dy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = '500 8px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('ETAGE', CX, dy + 26);

  // The chain of cabins
  for (let i = CABINS - 1; i >= 0; i--) cabin(PHASE + i * SPACING + p * ADV, i, i === 0);

  ctx.textAlign = 'left';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(30, 36, 48, 0.65)';
  ctx.fillText('AUFWÄRTS', XL - 32, BOT + 32);
  ctx.textAlign = 'right';
  ctx.fillText('ABWÄRTS', XR + 32, BOT + 32);
  ctx.textAlign = 'center';

  return loopPos(PHASE + p * ADV).zone;
}

const state = { p: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  updateHud(draw(state.p));
}

function updateHud(zone) {
  deckEl.textContent = String(1 + Math.round(state.p * (DECKS - 1)));
  zoneEl.textContent = `Cabin 01 ${zone}`;
  barEl.style.transform = `scaleX(${state.p})`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => updateHud(draw(state.p)),
}, 0);

window.addEventListener('resize', resize);
resize();
