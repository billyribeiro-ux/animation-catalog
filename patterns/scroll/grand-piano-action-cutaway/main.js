/**
 * Grand-piano action cutaway, scrubbed by scroll.
 *
 * Seven key slices of a grand action are drawn in section: key, whippen, jack, hammer on
 * its flange, check, damper and its string. Scroll scrubs a small chorale through the
 * escapement: a middle chord is held at the moment of full throw with the jacks let off,
 * then a five-note chord lands with dampers up and strings ringing. Every pixel is a pure
 * function of scroll progress, so each scroll stop settles on its exact beat.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MIDDLE = [2, 3, 4];      // keys of the chord held at full throw mid-scroll
const OUTER = [1, 5];          // keys that join the final chord
const PRESS_A = [0.07, 0.145]; // scroll window: middle keys dip
const THROW_A = [0.15, 0.30];  // middle hammers rise to the string, then hold to 0.58
const FALL_A = [0.58, 0.66];   // middle hammers fall onto the checks
const PRESS_B = [0.70, 0.775]; // outer keys dip
const THROW_B = [0.785, 0.90]; // outer hammers throw
const FALL_B = [0.905, 0.965]; // outer hammers caught
const LET_OFF = 0.845;         // throw fraction where the jack slips free
const ANG_REST = 173;          // shank angle at rest on the rail (degrees, canvas y down)
const ANG_HIT = 267;           // shank angle with the head on the string
const ANG_CAUGHT = 226;        // shank angle resting on the check
const VIB_AMP = 12;            // px of string vibration at full
// ----------------------------------------------------------------------------------------------

const C = {
  ground: '#0d0b09', wood: '#3d2d1f', woodDk: '#241a12', shank: '#6b4f33',
  brass: '#c9a45a', felt: '#a5303f', feltDk: '#7c2431', ivory: '#efe7d2',
  ebony: '#181510', steel: '#c9cdd6', copper: '#c98a4e', dim: '#8f8577',
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('[data-copy]');
const chipA = document.querySelector('[data-chip-a]');
const chipB = document.querySelector('[data-chip-b]');

let W = 8, H = 8, artTop = 0, artBot = 0, artH = 1;

function layout() {
  W = Math.max(8, stage.clientWidth);
  H = Math.max(8, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = copy.getBoundingClientRect();
  artTop = Math.min(H * 0.42, Math.max(H * 0.3, box.bottom + 18));
  artBot = H - 8;
  artH = Math.max(60, artBot - artTop);
}

// --- the score: every part's state is a pure function of scroll progress ----------------------
const isMid = (i) => MIDDLE.indexOf(i) >= 0;
const isOut = (i) => OUTER.indexOf(i) >= 0;
const dip = (i, p) => (isMid(i) ? smooth(seg(p, PRESS_A[0], PRESS_A[1])) : isOut(i) ? smooth(seg(p, PRESS_B[0], PRESS_B[1])) : 0);
const throwT = (i, p) => (isMid(i) ? smooth(seg(p, THROW_A[0], THROW_A[1])) : isOut(i) ? smooth(seg(p, THROW_B[0], THROW_B[1])) : 0);
const fallT = (i, p) => (isMid(i) ? smooth(seg(p, FALL_A[0], FALL_A[1])) : isOut(i) ? smooth(seg(p, FALL_B[0], FALL_B[1])) : 0);
const shankAngle = (i, p) => {
  const t = throwT(i, p), f = fallT(i, p);
  return f <= 0 ? lerp(ANG_REST, ANG_HIT, t) : lerp(ANG_HIT, ANG_CAUGHT, f);
};
const jackFree = (i, p) => {
  const t = throwT(i, p), f = fallT(i, p);
  if (f > 0) return 1 - seg(f, 0, 0.45);
  return seg(t, LET_OFF, 0.97);
};
const stringAmp = (i, p) => {
  if (isMid(i)) return VIB_AMP * seg(p, THROW_A[1], THROW_A[1] + 0.05) * (1 - 0.68 * seg(p, FALL_A[0], FALL_A[0] + 0.18));
  if (isOut(i)) return VIB_AMP * seg(p, THROW_B[1], THROW_B[1] + 0.05) * (1 - 0.3 * seg(p, THROW_B[1] + 0.06, 1));
  return 0;
};

const HAS_BLACK = [1, 1, 0, 1, 1, 1, 0];

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.62, H * 0.2, W * 0.5, H * 0.5, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  const L = W * 0.1, R = W * 0.9; // the cutaway spans about 80% of the frame
  const span = (R - L) / 7;
  const guideY = artTop + 0.05 * artH;      // damper guide rail
  const stringY = artTop + 0.185 * artH;
  const axleY = artTop + 0.60 * artH;
  const keyTop = artTop + 0.825 * artH;
  const keyH = Math.max(18, artH * 0.082);
  const headR = artH * 0.064;
  const Lh = (axleY - stringY - headR + 2) / Math.abs(Math.sin(rad(ANG_HIT))); // head touches string
  const restTop = axleY + Lh * Math.sin(rad(ANG_REST)) + headR;

  // lit panel behind the action, so the parts stand off the near-black ground
  const panelTop = artTop - 10;
  const panelBot = artBot + 2;
  const pg = ctx.createLinearGradient(0, panelTop, 0, panelBot);
  pg.addColorStop(0, 'rgba(112,64,56,0.30)');  // wine-warm behind the strings
  pg.addColorStop(0.5, 'rgba(74,54,36,0.26)');
  pg.addColorStop(1, 'rgba(38,28,19,0.16)');
  ctx.beginPath();
  // the panel runs 44 px in from each frame edge, so the first resting hammer head sits inside it
  ctx.roundRect(L - 84, panelTop, R - L + 168, panelBot - panelTop, 12);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,90,0.15)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // rails (drawn behind every slice)
  const bar = (y, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(L, y, R - L, h); };
  bar(guideY, 7, C.woodDk);                                    // damper guide rail
  bar(axleY - 5, 9, C.wood);                                   // hammer flange rail
  bar(restTop, 7, C.felt);                                     // hammer rest felt
  bar(restTop + 7, 6, C.wood);                                 // rest rail body
  bar(keyTop + keyH + 3, 9, C.woodDk);                         // keybed
  bar(keyTop + keyH, 3, C.felt);                               // front-rail felt

  for (let i = 0; i < 7; i++) {
    const cx = L + span * (i + 0.5);
    const sliceL = cx - span * 0.5;
    const sliceR = cx + span * 0.5;
    const axleX = cx + span * 0.30;
    const bass = i < 2;

    // string (or its vibration), tuning pin, agriffe
    const amp = stringAmp(i, p);
    ctx.strokeStyle = bass ? C.copper : C.steel;
    if (amp > 0.5) {
      for (const [mult, alpha, w] of [[1, 0.95, 4], [0.45, 0.32, 2], [-0.45, 0.32, 2]]) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let x = sliceL + 10; x <= sliceR - 10; x += 5) {
          const y = stringY + Math.sin((x - sliceL) * 0.1 + i * 2.1) * amp * mult;
          if (x === sliceL + 10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sliceL + 10, stringY);
      ctx.lineTo(sliceR - 10, stringY);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sliceL + 14, stringY + 4);
      ctx.lineTo(sliceR - 14, stringY + 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = C.brass;
    ctx.beginPath();
    ctx.arc(sliceL + 10, stringY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sliceR - 10, stringY - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // damper: felt block on the string, wire up to the guide rail, lifts with the key
    const dLift = dip(i, p) * 22;
    const dw = Math.max(26, span * 0.19);
    const dx = cx - span * 0.05 - dw * 0.5;
    const dy = stringY - 1 - dLift;
    ctx.strokeStyle = '#9a948a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - span * 0.05, dy);
    ctx.lineTo(cx - span * 0.05, guideY + 7);
    ctx.stroke();
    ctx.fillStyle = C.felt;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + dw, dy);
    ctx.lineTo(dx + dw * 0.82, dy + artH * 0.055);
    ctx.lineTo(dx + dw * 0.18, dy + artH * 0.055);
    ctx.closePath();
    ctx.fill();

    // check: wire and felt block the shank falls onto
    const feltX = axleX - artH * 0.235, feltY = axleY - artH * 0.17;
    ctx.strokeStyle = '#7d786d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(feltX, feltY + 8);
    ctx.lineTo(cx + span * 0.34, artTop + 0.755 * artH);
    ctx.stroke();
    ctx.fillStyle = C.feltDk;
    ctx.beginPath();
    ctx.arc(feltX, feltY, artH * 0.048, 0, Math.PI * 2);
    ctx.fill();

    // hammer: flange, shank, knuckle, head
    const ang = rad(shankAngle(i, p));
    const dxs = Math.cos(ang), dys = Math.sin(ang);
    const headX = axleX + dxs * Lh, headY = axleY + dys * Lh;
    ctx.fillStyle = C.wood;
    ctx.beginPath();
    ctx.moveTo(axleX - 6, axleY + 5);
    ctx.lineTo(axleX + 6, axleY + 5);
    ctx.lineTo(axleX + 4, axleY - 5);
    ctx.lineTo(axleX - 4, axleY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.shank;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(axleX, axleY);
    ctx.lineTo(headX - dxs * headR * 0.7, headY - dys * headR * 0.7);
    ctx.stroke();
    // place the knuckle on the lower side of the shank
    const sgn = dxs >= 0 ? 1 : -1;
    const knuckleX = axleX + dxs * Lh * 0.62 - dys * 8 * sgn;
    const knuckleY = axleY + dys * Lh * 0.62 + dxs * 8 * sgn;
    ctx.fillStyle = C.felt;
    ctx.beginPath();
    ctx.arc(knuckleX, knuckleY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.wood;
    ctx.beginPath();
    ctx.arc(headX - dxs * headR * 1.4, headY - dys * headR * 1.4, headR * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.felt;
    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.brass;
    ctx.beginPath();
    ctx.arc(axleX, axleY, 4, 0, Math.PI * 2);
    ctx.fill();

    // whippen and jack
    const tailRise = 0.41 * span * 0.13 * dip(i, p);
    const whipY = artTop + 0.755 * artH - tailRise;
    const wx = cx + span * 0.10;
    ctx.fillStyle = C.wood;
    ctx.beginPath();
    ctx.moveTo(wx - 16, whipY + 12);
    ctx.lineTo(wx + 16, whipY + 12);
    ctx.lineTo(wx, whipY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.felt;
    ctx.beginPath();
    ctx.arc(wx, whipY - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();

    const kBottomX = knuckleX, kBottomY = knuckleY + 9;
    let pushAng = Math.atan2(kBottomY - (whipY - 4), kBottomX - wx);
    if (!Number.isFinite(pushAng)) pushAng = 1.3 * Math.PI;
    const jackAng = pushAng + jackFree(i, p) * 0.7;
    const jlen = Math.max(34, artH * 0.16);
    const jTipX = wx + Math.cos(jackAng) * jlen, jTipY = whipY - 4 + Math.sin(jackAng) * jlen;
    ctx.strokeStyle = C.brass;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(wx, whipY - 4);
    ctx.lineTo(jTipX, jTipY);
    ctx.stroke();
    ctx.fillStyle = C.felt;
    ctx.beginPath();
    ctx.arc(jTipX, jTipY, 6, 0, Math.PI * 2);
    ctx.fill();

    // the key itself (with its sharp), pressed by the chorale
    ctx.save();
    ctx.translate(cx + span * 0.05, keyTop + keyH * 0.5);
    ctx.rotate(-0.2 * dip(i, p));
    ctx.fillStyle = C.ivory;
    ctx.beginPath();
    ctx.roundRect(-span * 0.46, -keyH * 0.5, span * 0.92, keyH, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (HAS_BLACK[i]) {
      ctx.fillStyle = C.ebony;
      ctx.beginPath();
      ctx.roundRect(span * 0.08, -keyH * 0.5 - 20, span * 0.26, keyH + 17, 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// --- readout: derived from the same state that drives the drawing -----------------------------
let lastA = '', lastB = '';
function updateChip(p) {
  let down = 0, free = 0, atString = 0, caught = 0, rings = 0;
  for (let i = 0; i < 7; i++) {
    if (dip(i, p) > 0.5) down++;
    if (jackFree(i, p) > 0.6) free++;
    if (fallT(i, p) <= 0 && throwT(i, p) > 0.97) atString++;
    if (fallT(i, p) > 0.95) caught++;
    if (stringAmp(i, p) > 1.5) rings++;
  }
  const a = `KEYS DOWN ${down}`;
  const b = atString > 0
    ? `AT STRING ${atString} · JACKS SET FREE ${free}`
    : caught > 0
      ? `HAMMERS CHECKED ${caught} · DAMPERS UP ${down}`
      : 'HAMMERS SEATED · DAMPERS ON';
  if (a !== lastA) { chipA.textContent = a; lastA = a; }
  if (b !== lastB) { chipB.textContent = b; lastB = b; }
}

function render(p) { draw(p); updateChip(p); }

layout();
render(0);

const drive = { p: 0 };
gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  defaults: { ease: 'none' },
}).to(drive, { p: 1, duration: 1, onUpdate: () => render(drive.p) }, 0);

window.addEventListener('resize', () => { layout(); render(drive.p); });
document.fonts.ready.then(() => { layout(); render(drive.p); ScrollTrigger.refresh(); });
