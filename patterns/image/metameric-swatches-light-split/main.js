/**
 * Metamerism at a printer's colour bench.
 *
 * Three printed surfaces share the bench: the standard plate and two batch swatches. Their
 * tungsten response is identical, so under the warm spot all three read as one vermilion and
 * both chips report MATCH at ΔE 0.0. Each surface also carries its own daylight response, and
 * a daylight lamp on an overhead rail ignites, swings across the bench and settles over the
 * pair. The apparent colour of every surface is the tungsten/daylight mix at its own position,
 * so as the lamp arrives the spectra part: batch A holds the match, batch B betrays itself in
 * violet. The chips and ΔE numbers are computed from the very colours drawn, so the readouts
 * can never disagree with the picture. The whole frame is a pure function of the bench clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;        // design-space width
const DESIGN_H = 720;         // design-space height
const LOOP = 8.5;             // seconds before the bench resets to the tungsten-only match
const SWEEP_KEYS = [[2.3, 440], [2.9, 560], [3.5, 760], [8.42, 760], [8.5, 440]];
const POWER_KEYS = [[2.3, 0], [2.7, 0.9], [3.4, 0.9], [3.9, 1], [7.6, 1], [8.4, 0]];
const CONE_HALF = 420;        // half-width of the lamp's daylight reach on the bench
const CONE_DRAW = 330;        // half-width of the drawn beam at bench level
const W_TUNGSTEN = 0.55;      // weight of the tungsten spot in the light mix
const MATCH_LIMIT = 2.0;      // ΔE below which a batch still reads as a match
const DEL_E_SCALE = 15;       // colour distance that reads as one ΔE unit
const PLATE = { x: 610, y: 262, w: 250, h: 178 };
const CARD = { w: 170, h: 132, y: 464 };
const CARD_A_X = 525;
const CARD_B_X = 775;
const COL_TUNGSTEN = [217, 90, 58];   // every surface under the tungsten spot — the match
const COL_PLATE_DAY = [234, 106, 80]; // plate and batch A under pure daylight — they hold
const COL_BATCH_DAY = [154, 84, 207]; // batch B under pure daylight — the betrayal
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;

function layout() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = Math.min(w / DESIGN_W, h / DESIGN_H);
  ox = (w - DESIGN_W * scale) / 2;
  oy = (h - DESIGN_H * scale) / 2;
  document.documentElement.style.setProperty('--u', String(Math.round(scale * 1000) / 1000));
}

const ss = (u) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};

function keyLerp(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, va] = keys[i];
    const [tb, vb] = keys[i + 1];
    if (t <= tb) return va + (vb - va) * ss((t - ta) / (tb - ta));
  }
  return keys[keys.length - 1][1];
}

const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
const rgba = (c, a) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;

function render(t) {
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#131009';
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const lampX = keyLerp(SWEEP_KEYS, t);
  const power = keyLerp(POWER_KEYS, t);
  const beamX = lampX + 10;
  const share = (cx) => {
    const r = Math.min(1, Math.abs(cx - beamX) / CONE_HALF);
    const d = power * Math.pow(ss(1 - r), 0.85);
    return d / (d + W_TUNGSTEN);
  };
  const colPlate = mix(COL_TUNGSTEN, COL_PLATE_DAY, share(735));
  const colA = mix(COL_TUNGSTEN, COL_PLATE_DAY, share(610));
  const colB = mix(COL_TUNGSTEN, COL_BATCH_DAY, share(860));
  const deA = dist(colA, colPlate) / DEL_E_SCALE;
  const deB = dist(colB, colPlate) / DEL_E_SCALE;

  // Wall, the fresnel's warm glow and its flood across the bench.
  const wall = ctx.createLinearGradient(0, 0, 0, 600);
  wall.addColorStop(0, '#1c1611');
  wall.addColorStop(1, '#120f0a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 602);
  const glow = ctx.createRadialGradient(240, 340, 40, 240, 340, 460);
  glow.addColorStop(0, 'rgba(255, 170, 100, 0.10)');
  glow.addColorStop(1, 'rgba(255, 170, 100, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 602);
  ctx.beginPath();
  ctx.moveTo(212, 246);
  ctx.lineTo(1180, 502);
  ctx.lineTo(1180, 700);
  ctx.lineTo(212, 280);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 178, 108, 0.09)';
  ctx.fill();

  // Bench: top face, front face, grain, warm pool.
  ctx.fillStyle = '#2f2216';
  ctx.fillRect(0, 585, 1280, 17);
  ctx.fillStyle = 'rgba(201, 169, 122, 0.25)';
  ctx.fillRect(0, 585, 1280, 1.5);
  ctx.fillStyle = '#1d150d';
  ctx.fillRect(0, 602, 1280, 118);
  ctx.fillStyle = 'rgba(201, 169, 122, 0.05)';
  ctx.fillRect(0, 634, 1280, 1);
  ctx.fillRect(0, 668, 1280, 1);
  const pool = ctx.createRadialGradient(700, 593, 10, 700, 593, 480);
  pool.addColorStop(0, 'rgba(255, 178, 108, 0.15)');
  pool.addColorStop(1, 'rgba(255, 178, 108, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(700, 593, 480, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // The batches reflect faintly on the bench face.
  [[CARD_A_X, colA], [CARD_B_X, colB]].forEach(([x, col]) => {
    const refl = ctx.createLinearGradient(0, 602, 0, 652);
    refl.addColorStop(0, rgba(col, 0.16));
    refl.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = refl;
    ctx.fillRect(x + 6, 602, 158, 50);
  });

  // Daylight beam, its pool on the bench, and the dust caught in it.
  if (power > 0.01) {
    const beam = ctx.createLinearGradient(0, 270, 0, 585);
    beam.addColorStop(0, `rgba(186, 214, 250, ${(0.30 * power).toFixed(3)})`);
    beam.addColorStop(1, `rgba(186, 214, 250, ${(0.05 * power).toFixed(3)})`);
    ctx.beginPath();
    ctx.moveTo(beamX - 14, 270);
    ctx.lineTo(beamX + 14, 270);
    ctx.lineTo(beamX + CONE_DRAW, 585);
    ctx.lineTo(beamX - CONE_DRAW, 585);
    ctx.closePath();
    ctx.fillStyle = beam;
    ctx.fill();
    ctx.fillStyle = `rgba(186, 214, 250, ${(0.16 * power).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(beamX, 590, CONE_DRAW, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const travel = (i * 67 + t * 26) % 300;
      const prog = travel / 300;
      const half = 16 + (CONE_DRAW - 16) * prog;
      const xx = beamX + Math.sin(i * 12.9898) * half * 0.8;
      const yy = 285 + travel;
      ctx.fillStyle = `rgba(224, 238, 255, ${(power * 0.22 * Math.sin(prog * Math.PI)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(xx, yy, 1.1 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tungsten fresnel on its stand, with its name plate.
  ctx.fillStyle = '#241a11';
  ctx.fillRect(138, 585, 66, 12);
  ctx.fillRect(166, 274, 9, 311);
  ctx.beginPath();
  ctx.roundRect(140, 236, 62, 38, 6);
  ctx.fill();
  const flare = ctx.createRadialGradient(202, 255, 2, 202, 255, 30);
  flare.addColorStop(0, 'rgba(255, 196, 130, 0.55)');
  flare.addColorStop(1, 'rgba(255, 196, 130, 0)');
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(202, 255, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 178, 108, 0.9)';
  ctx.beginPath();
  ctx.arc(202, 255, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(96, 206, 176, 22, 4);
  ctx.fillStyle = 'rgba(16, 12, 8, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 234, 217, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '600 10px "Inter Var"';
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8b98e';
  ctx.fillText('TUNGSTEN SPOT · 3200 K', 184, 221);
  ctx.letterSpacing = '0px';

  // Overhead rail and the daylight lamp that rides it.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a332a';
  ctx.fillRect(360, 229, 820, 7);
  ctx.fillStyle = '#4a4136';
  ctx.fillRect(354, 224, 6, 17);
  ctx.fillRect(1180, 224, 6, 17);
  ctx.fillStyle = '#2c3036';
  ctx.fillRect(lampX - 10, 226, 20, 14);
  ctx.fillRect(lampX - 3, 238, 6, 8);
  ctx.beginPath();
  ctx.roundRect(lampX - 27, 244, 54, 26, 5);
  ctx.fill();
  ctx.strokeStyle = `rgba(186, 214, 250, ${(0.12 + 0.35 * power).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lampX - 26, 245.5);
  ctx.lineTo(lampX + 26, 245.5);
  ctx.stroke();
  ctx.fillStyle = power > 0.05 ? `rgba(214, 232, 255, ${(0.45 + 0.4 * power).toFixed(3)})` : '#15171b';
  ctx.beginPath();
  ctx.ellipse(lampX, 270, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (power <= 0.05) {
    ctx.fillStyle = 'rgba(255, 170, 90, 0.9)';
    ctx.beginPath();
    ctx.arc(lampX + 16, 250, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(lampX - 90, 200, 180, 22, 4);
  ctx.fillStyle = 'rgba(12, 14, 18, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(186, 214, 250, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '600 10px "Inter Var"';
  ctx.letterSpacing = '1.5px';
  ctx.fillStyle = '#a9c4e8';
  ctx.fillText(power > 0.05 ? 'DAYLIGHT LAMP · ON' : 'DAYLIGHT LAMP · STANDBY', lampX, 215);
  ctx.letterSpacing = '0px';

  // Easel and the standard plate.
  ctx.strokeStyle = '#241a11';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(655, 425);
  ctx.lineTo(633, 597);
  ctx.moveTo(815, 425);
  ctx.lineTo(837, 597);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(642, 522);
  ctx.lineTo(828, 522);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(735, 597, 132, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(PLATE.x, PLATE.y, PLATE.w, PLATE.h, 3);
  ctx.fillStyle = '#efe6d4';
  ctx.fill();
  ctx.strokeStyle = '#191712';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = rgba(colPlate, 1);
  ctx.fillRect(622, 274, 226, 130);
  ctx.font = '700 10px "Inter Var"';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = '#5a4c38';
  ctx.fillText('STANDARD PLATE', 735, 423);
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(243, 234, 217, 0.35)';
  ctx.lineWidth = 1;
  [[604, 256], [866, 256], [604, 446], [866, 446]].forEach(([mx, my]) => {
    ctx.beginPath();
    ctx.moveTo(mx - 5, my);
    ctx.lineTo(mx + 5, my);
    ctx.moveTo(mx, my - 5);
    ctx.lineTo(mx, my + 5);
    ctx.stroke();
  });

  // The two batch cards, with their verdict chips.
  const drawCard = (x, col, label, de) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 85, 597, 88, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, CARD.y, CARD.w, CARD.h, 3);
    ctx.fillStyle = '#efe6d4';
    ctx.fill();
    ctx.strokeStyle = '#191712';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = rgba(col, 1);
    ctx.fillRect(x + 9, CARD.y + 9, 152, 92);
    ctx.font = '700 9px "Inter Var"';
    ctx.letterSpacing = '2.5px';
    ctx.fillStyle = '#5a4c38';
    ctx.fillText(label, x + 85, 580);
    ctx.letterSpacing = '0px';
    const ok = de < MATCH_LIMIT;
    ctx.beginPath();
    ctx.roundRect(x, 612, CARD.w, 34, 6);
    ctx.fillStyle = 'rgba(23, 17, 11, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(243, 234, 217, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '600 12px "Inter Var"';
    ctx.fillStyle = ok ? '#a8d8a0' : '#cba3ef';
    ctx.fillText(`${ok ? 'MATCH' : 'SPLIT'} · ΔE ${de.toFixed(1)}`, x + 85, 634);
  };
  drawCard(CARD_A_X, colA, 'BATCH A', deA);
  drawCard(CARD_B_X, colB, 'BATCH B', deB);

  // Vignette.
  const vig = ctx.createRadialGradient(640, 380, 320, 640, 380, 780);
  vig.addColorStop(0, 'rgba(6, 4, 2, 0)');
  vig.addColorStop(1, 'rgba(6, 4, 2, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

const FACES = ['500 10px "Inter Var"', '600 10px "Inter Var"', '700 9px "Inter Var"', '600 12px "Inter Var"'];
let t0 = null;
Promise.all(FACES.map((f) => document.fonts.load(f)))
  .then(() => document.fonts.ready)
  .then(() => {
    if (t0 === null) t0 = performance.now();
  })
  .catch(() => {
    if (t0 === null) t0 = performance.now();
  });
setTimeout(() => {
  if (t0 === null) t0 = performance.now();
}, 2600);

function frame(now) {
  const t = t0 === null ? 0 : (Math.max(0, now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
