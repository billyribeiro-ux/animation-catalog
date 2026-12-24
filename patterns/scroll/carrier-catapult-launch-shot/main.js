/**
 * Carrier catapult launch, scrubbed by scroll.
 *
 * Side view along the deck: the jet sits hooked to the shuttle with the holdback set and
 * the blast deflector up; scrolling fires the shot — the holdback releases, the shuttle
 * hauls the jet down the deck (bow raised) with steam streaming from the slot, the nose
 * wheel lifts, and the jet climbs away past the bow, leaving the deck empty. Speed on the
 * chip is read from the jet's position (constant acceleration: v ∝ √distance). Every pixel
 * is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const KNOTS = 165;             // end speed of the shot
const STROKE_M = 91;           // catapult stroke length in metres (for the chip)
const STROKE = [0.10, 0.62];   // scroll window of the power stroke
const NOSE_LIFT = [0.42, 0.58];// scroll window: weight comes off the nose gear
const CLIMB = [0.62, 0.95];    // scroll window: airborne climb past the bow
const GEAR_UP = [0.72, 0.88];  // gear retracts
const STEAM_LIFE = 0.30;       // scroll-units a steam puff lives
// ----------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// deterministic jitter for steam puffs
const seedAt = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipA = document.querySelector('[data-chip-a]');
const chipB = document.querySelector('[data-chip-b]');

let W = 8, H = 8;

function layout() {
  W = Math.max(8, stage.clientWidth);
  H = Math.max(8, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// deck: flat from the stern, rising at the bow
const FLAT_END = 0.44, BOW_X = 0.68, DECK_Y = 0.585, BOW_Y = 0.505, WATER_Y = 0.74;
function deckY(x) {
  const xf = x / W;
  if (xf <= FLAT_END) return DECK_Y * H;
  return lerp(DECK_Y, BOW_Y, seg(xf, FLAT_END, BOW_X)) * H;
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, 0.56 * H);
  sky.addColorStop(0, '#454f58');
  sky.addColorStop(0.72, '#78838c');
  sky.addColorStop(1, '#9aa3a9');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 0.58 * H);
  // sea
  const sea = ctx.createLinearGradient(0, 0.56 * H, 0, H);
  sea.addColorStop(0, '#3d4a54');
  sea.addColorStop(1, '#29333b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0.56 * H, W, H * 0.44);
  ctx.strokeStyle = 'rgba(214,224,230,0.22)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 26; k++) {
    const y = (0.575 + seedAt(k * 2.7) * 0.40) * H;
    const x = seedAt(k * 3.1 + 5) * W;
    const len = 18 + seedAt(k * 5.3) * 46;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }
  // clouds, kept low and clear of the copy and chip
  for (const [cx, cy, sc] of [[0.80, 0.26, 1], [0.64, 0.345, 0.72]]) {
    ctx.fillStyle = 'rgba(222,228,232,0.8)';
    for (const [ox, oy, r] of [[0, 0, 34], [30, 6, 24], [-32, 8, 22], [8, -10, 22]]) {
      ctx.beginPath();
      ctx.ellipse(cx * W + ox * sc, cy * H + oy * sc, r * sc, r * 0.55 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(cx * W - 56 * sc, cy * H + 8 * sc, 112 * sc, 9 * sc);
  }

  // island silhouette (far side), a low deckhouse kept clear of the copy block
  ctx.fillStyle = '#565f66';
  ctx.fillRect(0.075 * W, 0.52 * H, 0.075 * W, deckY(0.1 * W) - 0.52 * H);
  ctx.fillRect(0.083 * W, 0.49 * H, 0.05 * W, 0.03 * H);
  ctx.fillStyle = '#3d454b';
  for (let k = 0; k < 5; k++) ctx.fillRect((0.082 + k * 0.013) * W, 0.535 * H, 7, 5);

  // hull
  ctx.beginPath();
  ctx.moveTo(-2, deckY(0));
  ctx.lineTo(BOW_X * W, deckY(BOW_X * W));
  ctx.lineTo(0.652 * W, WATER_Y * H);
  ctx.lineTo(-2, WATER_Y * H);
  ctx.closePath();
  ctx.fillStyle = '#454d53';
  ctx.fill();
  ctx.fillStyle = '#242b30';
  ctx.fillRect(-2, 0.718 * H, 0.654 * W + 2, 0.022 * H);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 6; k++) {
    const x = k * 0.1 * W;
    ctx.beginPath();
    ctx.moveTo(x, deckY(x) + 12);
    ctx.lineTo(x, 0.716 * H);
    ctx.stroke();
  }
  // deck surface, catapult slot, orange markings
  ctx.strokeStyle = '#5a6268';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-2, deckY(0) + 4);
  ctx.lineTo(BOW_X * W, deckY(BOW_X * W) + 4);
  ctx.stroke();
  ctx.strokeStyle = '#d9812f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0.46 * W, deckY(0.46 * W) + 8);
  ctx.lineTo(BOW_X * W, deckY(BOW_X * W) + 8);
  ctx.stroke();
  ctx.strokeStyle = '#262b2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0.06 * W, deckY(0.06 * W) + 9);
  ctx.lineTo(0.62 * W, deckY(0.62 * W) + 9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,129,47,0.55)';
  ctx.lineWidth = 2;
  for (let x = 0.09; x <= 0.60; x += 0.043) {
    ctx.beginPath();
    ctx.moveTo(x * W, deckY(x * W) + 6);
    ctx.lineTo(x * W, deckY(x * W) + 12);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(244,246,247,0.28)';
  ctx.setLineDash([16, 22]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0.06 * W, deckY(0.06 * W) + 22);
  ctx.lineTo(0.6 * W, deckY(0.6 * W) + 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // blast deflector: up for the shot, lowered afterwards
  const hingeX = 0.062 * W, hingeY = deckY(hingeX) + 6;
  const dAng = -lerp(48, 3, smooth(seg(p, 0.12, 0.28)));
  ctx.save();
  ctx.translate(hingeX, hingeY);
  ctx.rotate((dAng * Math.PI) / 180);
  const dl = 0.10 * W;
  ctx.fillStyle = '#3b4248';
  ctx.fillRect(0, -9, dl, 9);
  ctx.fillStyle = '#2e3439';
  for (let x = 10; x < dl; x += 14) ctx.fillRect(x, -9, 4, 9);
  ctx.fillStyle = '#e2812f';
  ctx.fillRect(0, -11, dl, 2);
  ctx.fillStyle = '#23282c';
  ctx.beginPath();
  ctx.arc(0, -2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- jet state --------------------------------------------------------------------------------
  const f = seg(p, STROKE[0], STROKE[1]);
  const c = smooth(seg(p, CLIMB[0], CLIMB[1]));
  const JX0 = 0.27 * W, JX1 = 0.52 * W;
  const jx = p < CLIMB[0] ? lerp(JX0, JX1, f) : JX1 + 0.24 * W * c;
  const kt = Math.round(KNOTS * Math.sqrt(f));
  const lift = smooth(seg(p, NOSE_LIFT[0], NOSE_LIFT[1]));
  const noseExt = 12 * smooth(seg(p, NOSE_LIFT[0], NOSE_LIFT[1] + 0.06));
  const slopeBlend = seg(jx, FLAT_END * W + 8, FLAT_END * W + 40);
  const climbBlend = seg(p, CLIMB[0], CLIMB[0] + 0.03);
  const pitch = ((-lerp(0, 10.6, slopeBlend) - 7.5 * lift * (1 - climbBlend) - 6 * c) * Math.PI) / 180;
  const baseCenter = deckY(jx - 30) + 3 - 38;
  const jy = baseCenter - Math.pow(c, 1.2) * 0.285 * H;
  const pivotX = jx - 30, pivotY = jy + 38;
  const gear = 1 - smooth(seg(p, GEAR_UP[0], GEAR_UP[1]));
  const pr = Math.cos(pitch), ps = Math.sin(pitch);
  const toWorld = (lx, ly) => [pivotX + (lx + 30) * pr - (ly - 38) * ps, pivotY + (lx + 30) * ps + (ly - 38) * pr];

  // holdback cable: taut, then dropped on the deck
  const hookW = toWorld(-206, 18);
  const anchorX = 0.075 * W, anchorY = deckY(anchorX) + 10;
  ctx.strokeStyle = '#2e353a';
  if (p < STROKE[0]) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hookW[0], hookW[1]);
    ctx.lineTo(anchorX, anchorY);
    ctx.stroke();
    ctx.fillStyle = '#2e353a';
    ctx.fillRect(anchorX - 8, anchorY - 3, 16, 5);
  } else {
    const drop = smooth(seg(p, STROKE[0], STROKE[0] + 0.07));
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.quadraticCurveTo(anchorX + 16, anchorY - 14 * (1 - drop), anchorX + 30 * (0.4 + 0.6 * drop), anchorY - 2 * drop);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2e353a';
    ctx.beginPath();
    ctx.ellipse(anchorX + 8, anchorY + 1, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // steam trail from the slot, streaming behind the shuttle
  if (f > 0) {
    const shxNow = p < CLIMB[0] ? lerp(JX0 + 118, JX1 + 118, f) : JX1 + 118;
    const count = Math.max(0, Math.floor((shxNow - 34 - JX0) / 26));
    for (let k = 0; k <= count; k++) {
      const px = JX0 + 10 + k * 26 + (seedAt(k) - 0.5) * 10;
      const birth = STROKE[0] + (STROKE[1] - STROKE[0]) * seg(px, JX0 + 10, JX1 + 10);
      const age = p - birth;
      if (age <= 0 || age > STEAM_LIFE) continue;
      const t = age / STEAM_LIFE;
      const r = 9 + 27 * Math.pow(t, 0.75);
      const alpha = 0.92 * Math.pow(1 - t, 1.15);
      const py = deckY(px) - 6 - 30 * t - 12 * seedAt(k + 9);
      ctx.fillStyle = `rgba(240,246,249,${(alpha * 0.3).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(246,250,252,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // shuttle on the slot, back at its start once the jet is away
  let shx;
  if (p < CLIMB[0]) shx = lerp(JX0 + 118, JX1 + 118, f);
  else shx = lerp(JX1 + 118, JX0 + 0.03 * W, smooth(seg(p, 0.66, 0.92)));
  const shy = deckY(shx) + 9;
  // launch bar from the nose gear down to the shuttle
  if (p < CLIMB[0]) {
    const [nx, ny] = toWorld(150, 27 + noseExt);
    ctx.strokeStyle = '#4a5258';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(shx, shy - 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#2e3439';
  ctx.fillRect(shx - 9, shy - 4, 18, 5);
  ctx.fillStyle = '#e2812f';
  ctx.fillRect(shx - 9, shy - 5, 18, 1.5);

  // deck shadow under the jet
  ctx.fillStyle = `rgba(10,14,17,${(0.28 * (1 - c)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(jx, deckY(jx) + 12, 190, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- the jet ----------------------------------------------------------------------------------
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(pitch);
  ctx.translate(30, -38);
  // far wing and stabilator (above the spine)
  ctx.fillStyle = '#8b959d';
  ctx.beginPath();
  ctx.moveTo(55, -11); ctx.lineTo(-55, -36); ctx.lineTo(-95, -36); ctx.lineTo(0, -11);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-164, -10); ctx.lineTo(-210, -20); ctx.lineTo(-220, -19); ctx.lineTo(-184, -9);
  ctx.closePath(); ctx.fill();
  // fuselage
  ctx.beginPath();
  ctx.moveTo(214, 3);
  ctx.quadraticCurveTo(180, -4, 152, -11);
  ctx.quadraticCurveTo(132, -22, 110, -21);
  ctx.quadraticCurveTo(88, -13, 66, -10);
  ctx.lineTo(-160, -9);
  ctx.lineTo(-206, -12);
  ctx.lineTo(-212, 6);
  ctx.lineTo(-150, 12);
  ctx.lineTo(-40, 17);
  ctx.lineTo(120, 15);
  ctx.quadraticCurveTo(180, 10, 214, 3);
  ctx.closePath();
  ctx.fillStyle = '#b3bcc4';
  ctx.fill();
  // belly shade
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(90,101,110,0.5)';
  ctx.fillRect(-220, 4, 440, 20);
  ctx.restore();
  // canopy
  ctx.beginPath();
  ctx.moveTo(150, -11);
  ctx.quadraticCurveTo(131, -21, 110, -20);
  ctx.quadraticCurveTo(92, -13, 82, -9);
  ctx.lineTo(120, -14);
  ctx.closePath();
  ctx.fillStyle = '#28313a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(142, -14);
  ctx.lineTo(114, -18);
  ctx.stroke();
  // intake slot and panel lines
  ctx.fillStyle = '#39424a';
  ctx.beginPath();
  ctx.roundRect(96, 8, 30, 7, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,38,44,0.28)';
  ctx.lineWidth = 1;
  for (const px of [60, -20, -100]) {
    ctx.beginPath();
    ctx.moveTo(px, -9);
    ctx.lineTo(px - 6, 15);
    ctx.stroke();
  }
  // tail fin with orange band and number
  ctx.beginPath();
  ctx.moveTo(-158, -9); ctx.lineTo(-186, -54); ctx.lineTo(-208, -54); ctx.lineTo(-212, -10);
  ctx.closePath();
  ctx.fillStyle = '#a9b2ba';
  ctx.fill();
  ctx.fillStyle = '#d9812f';
  ctx.fillRect(-207, -54, 20, 9);
  ctx.save();
  ctx.translate(-192, -46);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#20262b';
  ctx.font = "700 12px 'Inter Var', system-ui, sans-serif";
  ctx.fillText('204', 0, 4);
  ctx.restore();
  // near stabilator and wing
  ctx.fillStyle = '#9aa4ac';
  ctx.beginPath();
  ctx.moveTo(-166, 2); ctx.lineTo(-212, 16); ctx.lineTo(-224, 17); ctx.lineTo(-186, 0);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(58, 12); ctx.lineTo(-62, 30); ctx.lineTo(-102, 30); ctx.lineTo(-8, 12);
  ctx.closePath(); ctx.fill();
  // nozzle and nose band
  ctx.fillStyle = '#3a4147';
  ctx.fillRect(-226, -8, 16, 15);
  ctx.fillStyle = '#232a30';
  ctx.fillRect(-226, -5, 5, 9);
  ctx.fillStyle = '#d9812f';
  ctx.beginPath();
  ctx.moveTo(214, 3); ctx.lineTo(199, -3); ctx.lineTo(199, 7);
  ctx.closePath(); ctx.fill();
  // landing gear (retracts after the climb)
  if (gear > 0.02) {
    ctx.globalAlpha = gear;
    ctx.strokeStyle = '#6f787e';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(150, 13); ctx.lineTo(150, 25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 13); ctx.lineTo(-30, 25); ctx.stroke();
    ctx.strokeStyle = '#cfd6da';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(150, 25); ctx.lineTo(150, 30 + noseExt); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 25); ctx.lineTo(-30, 30 - 12 * (1 - gear)); ctx.stroke();
    ctx.fillStyle = '#1d2226';
    ctx.beginPath(); ctx.arc(150, 31 + noseExt - 12 * (1 - gear), 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-30, 31 - 14 * (1 - gear), 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a939a';
    ctx.beginPath(); ctx.arc(150, 31 + noseExt - 12 * (1 - gear), 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // tailhook, retracts once airborne
    if (p < 0.72) {
      ctx.strokeStyle = '#4a5258';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-190, 10);
      ctx.lineTo(-204, 16 + 4 * (1 - c));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// --- chip: speed and stroke read from the jet's position --------------------------------------
let lastA = '', lastB = '';
function updateChip(p) {
  const f = seg(p, STROKE[0], STROKE[1]);
  const kt = Math.round(KNOTS * Math.sqrt(f));
  const m = Math.round(STROKE_M * f);
  const a = p >= CLIMB[0] ? 'AIRBORNE' : `${kt} KT`;
  const b = p < STROKE[0]
    ? 'HOLDBACK SET · STROKE 0 M'
    : p >= CLIMB[0]
      ? `${KNOTS} KT · DECK CLEAR`
      : `STROKE ${m} M · ${STROKE_M - m} M TO BOW`;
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
