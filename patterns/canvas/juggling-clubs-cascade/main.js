/**
 * Juggling Clubs Cascade.
 * Three juggling clubs follow a classic siteswap-3 cascade between two rhythmic hands:
 * each club scoops smoothly inside a hand before launching across to the opposite catch
 * point while completing crisp end-over-end spins along a parabolic trajectory.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAT = 0.74; // seconds between successive throws
const DWELL = 0.32; // fraction of a half-cycle each club spends inside a hand
const THROW_HEIGHT = 0.48; // peak arc height as a share of viewport height
const HAND_SPREAD = 175; // half-distance between left and right catch centers at 1280x720
const SPINS_PER_THROW = 1; // full rotations per airborne throw (clean handle-first catch)
const TRAIL_SAMPLES = 16; // faint arc dots trailing behind each flying club
const CLUBS = [
  { body: '#d94b2b', stripe: '#f7d6bf', knob: '#191714' },
  { body: '#2758a8', stripe: '#d2e2f7', knob: '#191714' },
  { body: '#d48c1f', stripe: '#faebc8', knob: '#191714' },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let stageX = 860;
let handY = 525;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  stageX = width >= 920 ? width * 0.68 : width * 0.5;
  handY = height * 0.74;
}

// Hand position on its figure-8 / elliptical scoop cycle for handSide (-1 left, +1 right)
function handPos(phase, side) {
  const spread = HAND_SPREAD * unit;
  const scoopX = 46 * unit;
  const scoopY = 30 * unit;
  const a = phase * Math.PI * 2;
  // Inner release (closer to center), outer catch (wider)
  const cx = stageX + side * spread;
  const x = cx + side * Math.cos(a) * scoopX;
  const y = handY + Math.sin(a) * scoopY;
  return { x, y };
}

// Club state at continuous beat coordinate `b` (full L->R->L cycle = 3 beats)
function clubState(beatNow, index) {
  // Each club repeats every 6 beats (3 beats L->R, 3 beats R->L)
  const period = 6;
  const phase = ((beatNow + index * 2) % period + period) % period;
  const half = phase < 3 ? 0 : 1; // 0: left throw -> right catch, 1: right throw -> left catch
  const local = (phase % 3) / 3; // 0..1 for one dwell + flight
  const fromSide = half === 0 ? -1 : 1;
  const toSide = -fromSide;
  const spread = HAND_SPREAD * unit;
  const scoopX = 46 * unit;
  const scoopY = 30 * unit;

  // Release at inner side of fromHand, catch at outer side of toHand
  const releaseX = stageX + fromSide * (spread - scoopX);
  const releaseY = handY - 8 * unit;
  const catchX = stageX + toSide * (spread + scoopX);
  const catchY = handY - 4 * unit;
  const apex = height * THROW_HEIGHT;

  if (local < DWELL) {
    // Carried inside fromHand from outer catch to inner release along lower scoop arc
    const dt = local / DWELL;
    const theta = dt * Math.PI; // 0 (outer catch) -> pi (inner release)
    const x = stageX + fromSide * (spread + Math.cos(theta) * scoopX);
    const y = handY + Math.sin(theta) * scoopY - 6 * unit * (1 - Math.sin(theta));
    // Gentle wrist roll preparing the launch
    const angle = fromSide * (-0.42 + dt * 0.62);
    return { x, y, angle, airborne: false, flightT: 0, dir: toSide };
  }

  // Airborne parabolic cascade arc
  const ft = (local - DWELL) / (1 - DWELL);
  const x = releaseX + (catchX - releaseX) * ft;
  const y = releaseY + (catchY - releaseY) * ft - 4 * ft * (1 - ft) * apex;
  const spinDir = toSide; // clockwise when flying left->right, counter-clockwise right->left
  const startAngle = fromSide * 0.2;
  const angle = startAngle + spinDir * ft * Math.PI * 2 * SPINS_PER_THROW;
  return { x, y, angle, airborne: true, flightT: ft, dir: toSide };
}

function drawClub(x, y, angle, palette) {
  const s = unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Subtle drop shadow offset
  ctx.save();
  ctx.translate(4 * s, 6 * s);
  ctx.fillStyle = 'rgba(25, 23, 20, 0.11)';
  ctx.beginPath();
  ctx.moveTo(-4 * s, 44 * s);
  ctx.bezierCurveTo(-15 * s, 10 * s, -17 * s, -36 * s, 0, -48 * s);
  ctx.bezierCurveTo(17 * s, -36 * s, 15 * s, 10 * s, 4 * s, 44 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Tapered juggling club silhouette (body top -> narrow handle bottom)
  ctx.beginPath();
  ctx.moveTo(-3.5 * s, 42 * s);
  ctx.bezierCurveTo(-5 * s, 18 * s, -14 * s, -2 * s, -13 * s, -24 * s);
  ctx.bezierCurveTo(-12 * s, -40 * s, -6 * s, -48 * s, 0, -49 * s);
  ctx.bezierCurveTo(6 * s, -48 * s, 12 * s, -40 * s, 13 * s, -24 * s);
  ctx.bezierCurveTo(14 * s, -2 * s, 5 * s, 18 * s, 3.5 * s, 42 * s);
  ctx.closePath();
  ctx.fillStyle = palette.body;
  ctx.fill();
  ctx.lineWidth = 1.6 * s;
  ctx.strokeStyle = '#191714';
  ctx.stroke();

  // Decorative center stripe bands across the wide body
  ctx.save();
  ctx.clip();
  ctx.fillStyle = palette.stripe;
  ctx.fillRect(-16 * s, -28 * s, 32 * s, 9 * s);
  ctx.fillRect(-16 * s, -12 * s, 32 * s, 5 * s);
  // Wrapped ivory grip handle
  ctx.fillStyle = '#fbf7ef';
  ctx.fillRect(-10 * s, 12 * s, 20 * s, 32 * s);
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.25)';
  ctx.lineWidth = 1 * s;
  for (let gy = 16; gy <= 38; gy += 6) {
    ctx.beginPath();
    ctx.moveTo(-6 * s, gy * s);
    ctx.lineTo(6 * s, (gy + 3) * s);
    ctx.stroke();
  }
  ctx.restore();

  // Top bumper cap and bottom pommel knob
  ctx.fillStyle = palette.knob;
  ctx.beginPath();
  ctx.ellipse(0, -48 * s, 5.5 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 44 * s, 6.2 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHand(x, y, side) {
  const s = unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);

  // Stylized graphic forearm entering softly from below
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.22)';
  ctx.lineWidth = 14 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(42 * s, 88 * s);
  ctx.quadraticCurveTo(22 * s, 42 * s, 6 * s, 12 * s);
  ctx.stroke();

  // Crisp cupped mitten / palm shape
  ctx.fillStyle = '#191714';
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, 18 * s, 11 * s, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Thumb accent
  ctx.fillStyle = '#cc4426';
  ctx.beginPath();
  ctx.arc(-11 * s, -2 * s, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(now) {
  const beatNow = now / BEAT;
  ctx.clearRect(0, 0, width, height);

  // Mid-century geometric backdrop rings on the canvas side
  ctx.save();
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.08)';
  ctx.lineWidth = 1.2 * unit;
  ctx.beginPath();
  ctx.arc(stageX, height * 0.45, 235 * unit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stageX, height * 0.45, 165 * unit, 0, Math.PI * 2);
  ctx.setLineDash([5 * unit, 7 * unit]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle floor baseline
  const floorY = handY + 95 * unit;
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.14)';
  ctx.beginPath();
  ctx.moveTo(stageX - 270 * unit, floorY);
  ctx.lineTo(stageX + 270 * unit, floorY);
  ctx.stroke();
  ctx.restore();

  // Faint scoop orbit guides around both hands
  const spread = HAND_SPREAD * unit;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(stageX + side * spread, handY, 46 * unit, 30 * unit, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(25, 23, 20, 0.12)';
    ctx.lineWidth = 1 * unit;
    ctx.stroke();
  }

  // Compute exact hand positions synced to the cascade beats
  // Left hand catches at beat 0, 2, 4 -> releases at 0+DWELL*3
  const leftPhase = ((beatNow % 2) / 2);
  const rightPhase = (((beatNow + 1) % 2) / 2);
  const leftHand = handPos(leftPhase * 0.5, -1);
  const rightHand = handPos(rightPhase * 0.5, 1);

  // Draw dashed parabolic flight trails behind airborne clubs
  for (let i = 0; i < CLUBS.length; i++) {
    const current = clubState(beatNow, i);
    if (!current.airborne) continue;
    ctx.fillStyle = CLUBS[i].body;
    for (let t = 1; t <= TRAIL_SAMPLES; t++) {
      const sample = clubState(beatNow - t * 0.055, i);
      if (!sample.airborne) break;
      const alpha = (1 - t / (TRAIL_SAMPLES + 1)) * 0.34;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sample.x, sample.y, (3.2 - (t / TRAIL_SAMPLES) * 1.8) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Floor shadows under each club
  for (let i = 0; i < CLUBS.length; i++) {
    const c = clubState(beatNow, i);
    const heightRatio = Math.max(0, Math.min(1, (floorY - c.y) / (height * 0.72)));
    ctx.beginPath();
    ctx.ellipse(c.x, floorY, (28 - heightRatio * 14) * unit, 5 * unit, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(25, 23, 20, ${0.18 - heightRatio * 0.11})`;
    ctx.fill();
  }

  // Draw hands behind the clubs
  drawHand(leftHand.x, leftHand.y, -1);
  drawHand(rightHand.x, rightHand.y, 1);

  // Draw all three clubs
  for (let i = 0; i < CLUBS.length; i++) {
    const c = clubState(beatNow, i);
    drawClub(c.x, c.y, c.angle, CLUBS[i]);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
