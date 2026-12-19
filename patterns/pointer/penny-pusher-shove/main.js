/**
 * Penny pusher. A brass shelf strokes forward and back across a steel deck while a pile of
 * coins rides ahead of its face; coins shoved past the lip topple into a lit prize tray and
 * stack there. The pointer aims the drop chute and a fresh coin falls every DROP_EVERY
 * seconds. The pile is a small circle simulation, so shoving, stacking and spilling are live.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VW = 1280, VH = 720;             // design space the scene is scaled into
const COIN_R = 22;                     // coin radius, px
const GRAV = 2300;                     // px/s^2
const BED_BACK = 296;                  // fixed back edge of the moving shelf
const FACE_BACK = 560, FACE_FWD = 780; // travel of the shelf face
const BED_TOP = 412, DECK_Y = 472;     // resting heights of shelf and deck
const LEFT_WALL = 292, LIP_X = 948;    // deck span
const TRAY = { left: 884, right: 1032, floor: 646 };
const CYCLE = 3.0, STROKE_F = 2.1;     // seconds: full cycle, forward stroke
const DROP_EVERY = 0.8;                // seconds between coin drops
const DROP_X = { min: 330, max: 930 };
const CHUTE_Y = 198;
const MAX_LIVE = 56, TRAY_KEEP = 8;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPrizes = document.querySelector('[data-prizes]');
const chipShelf = document.querySelector('[data-shelf]');
const chipPlay = document.querySelector('[data-play]');

let scale = 1, ox = 0, oy = 0, dpr = 1;
function resize() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = Math.min(w / VW, h / VH);
  ox = (w - VW * scale) / 2;
  oy = (h - VH * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const toVirtual = (e) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
let pointer = null;
window.addEventListener('pointermove', (e) => { pointer = toVirtual(e); });

const coins = [];
let prizes = 0;
const spawn = (x, y, vx = 0, vy = 0, tray = false) => {
  coins.push({ x, y, vx, vy, spin: Math.random() * TAU, va: 0, tray, counted: tray });
};

// Preload: a pile on the deck, three riders on the shelf, four prizes already in the tray.
for (let row = 0; row < 3; row++) {
  const n = 9 - row;
  for (let i = 0; i < n; i++) spawn(585 + i * 44 + row * 22, DECK_Y - COIN_R - row * 38);
}
spawn(400, BED_TOP - COIN_R); spawn(452, BED_TOP - COIN_R); spawn(504, BED_TOP - COIN_R);
spawn(920, TRAY.floor - COIN_R, 0, 0, true);
spawn(968, TRAY.floor - COIN_R, 0, 0, true);
spawn(920, TRAY.floor - COIN_R * 3 - 2, 0, 0, true);
spawn(968, TRAY.floor - COIN_R * 3 - 2, 0, 0, true);
prizes = 4;

const t0 = performance.now();
let prevFace = FACE_BACK;
let bedVx = 0;
let shelfForward = true;
let dropX = 640;
let dropTimer = 0.5;
let lastPrizes = '', lastShelf = '', lastPlay = '';

const faceAt = (nowMs) => {
  const p = (((nowMs - t0) / 1000) % CYCLE + CYCLE) % CYCLE;
  shelfForward = p < STROKE_F;
  const k = shelfForward ? ease(p / STROKE_F) : 1 - ease((p - STROKE_F) / (CYCLE - STROKE_F));
  return FACE_BACK + (FACE_FWD - FACE_BACK) * k;
};

function physics(dt, face) {
  const sub = 3;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const c of coins) {
      c.vy += GRAV * h;
      c.x += c.vx * h;
      c.y += c.vy * h;
      c.spin += c.va * h;

      // the shelf face shoves every deck-level coin ahead of it
      if (c.y > BED_TOP - 4 && c.x - COIN_R < face && c.x + COIN_R > BED_BACK) {
        c.x = face + COIN_R;
        if (bedVx > c.vx) c.vx = bedVx * 0.92;
      }

      // pick the supporting surface: shelf top, deck, or tray floor
      let surf = 1e5;
      let grip = 0;
      if (c.x > BED_BACK + 2 && c.x < face - 2 && c.y < BED_TOP + 30) { surf = BED_TOP; grip = bedVx; }
      else if (c.x >= LEFT_WALL && c.x <= LIP_X) { surf = DECK_Y; }
      if (c.x > TRAY.left && c.x < TRAY.right && c.y > 500) surf = TRAY.floor;

      if (c.y + COIN_R > surf && c.y + COIN_R < surf + 30 && c.vy >= -20) {
        c.y = surf - COIN_R;
        if (c.vy > 0) c.vy = -c.vy * 0.08;
        if (grip) {
          c.vx += (grip - c.vx) * Math.min(1, 7 * h);
          c.va = grip / COIN_R * 0.7;
        } else {
          c.vx *= 1 - Math.min(1, 7 * h);
          c.va = c.vx / COIN_R * 0.7;
        }
        if (Math.abs(c.vx) < 3 && Math.abs(bedVx) < 3) c.vx = 0;
      }
      if (c.y > 460 && c.x - COIN_R < LEFT_WALL) { c.x = LEFT_WALL + COIN_R; if (c.vx < 0) c.vx = 0; }
      if (c.y > 520 && c.x - COIN_R < TRAY.left) { c.x = TRAY.left + COIN_R; if (c.vx < 0) c.vx *= -0.2; }
      if (c.y > 520 && c.x + COIN_R > TRAY.right) { c.x = TRAY.right - COIN_R; if (c.vx > 0) c.vx *= -0.2; }
    }

    // coin against coin
    for (let i = 0; i < coins.length; i++) {
      const a = coins[i];
      for (let j = i + 1; j < coins.length; j++) {
        const b = coins[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = COIN_R * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * 0.55;
          a.vx -= nx * imp * 0.5; a.vy -= ny * imp * 0.5;
          b.vx += nx * imp * 0.5; b.vy += ny * imp * 0.5;
        }
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (!isFinite(c.x + c.y + c.vx + c.vy)) { coins.splice(i, 1); continue; }
      if (!c.counted && c.y > DECK_Y + 70 && c.x > TRAY.left + COIN_R && c.x < TRAY.right - COIN_R) {
        c.counted = true;
        prizes++;
      }
    }
  }
}

function update(dt, nowMs) {
  const face = faceAt(nowMs);
  bedVx = dt > 0 ? (face - prevFace) / dt : 0;
  prevFace = face;

  const targetX = pointer ? Math.max(DROP_X.min, Math.min(DROP_X.max, pointer.x)) : 640;
  dropX += (targetX - dropX) * Math.min(1, 4.5 * dt);

  dropTimer -= dt;
  let live = 0;
  for (const c of coins) if (c.y < 520) live++;
  if (dropTimer <= 0 && live < MAX_LIVE) {
    spawn(dropX + (Math.random() - 0.5) * 24, CHUTE_Y, 0, 80);
    dropTimer = DROP_EVERY;
  }

  physics(dt, face);

  // keep the tray readable: retire the oldest spilled coins
  let trayCoins = 0;
  for (const c of coins) if (c.y > 520) trayCoins++;
  while (trayCoins > TRAY_KEEP) {
    const idx = coins.findIndex((c) => c.y > 520);
    if (idx < 0) break;
    coins.splice(idx, 1);
    trayCoins--;
  }

  const pr = String(prizes).padStart(4, '0');
  const sh = shelfForward ? 'FORWARD' : 'RETURN';
  const pl = String(live).padStart(2, '0');
  if (pr !== lastPrizes) { chipPrizes.textContent = pr; lastPrizes = pr; }
  if (sh !== lastShelf) { chipShelf.textContent = sh; lastShelf = sh; }
  if (pl !== lastPlay) { chipPlay.textContent = pl; lastPlay = pl; }
}

const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

function drawCoin(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.spin);
  ctx.beginPath();
  ctx.arc(0, 0, COIN_R, 0, TAU);
  ctx.fillStyle = '#d9a441';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#8a6420';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, COIN_R - 7, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#b8862e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, COIN_R - 7, -0.5, 1.1);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#f2cf7e';
  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a1411';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  // cabinet
  rr(212, 20, 856, 668, 16);
  ctx.fillStyle = '#1d463a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c9973f';
  ctx.stroke();

  // marquee panel — the DOM headline sits on this flat ground
  ctx.fillStyle = '#16352b';
  ctx.fillRect(240, 34, 800, 122);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(201,151,63,0.4)';
  ctx.strokeRect(240.5, 34.5, 799, 121);

  // playfield window
  ctx.save();
  rr(252, 168, 776, 380, 10);
  ctx.clip();
  ctx.fillStyle = '#0f2a21';
  ctx.fillRect(252, 168, 776, 380);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let y = 192; y < 548; y += 26) {
    ctx.beginPath();
    ctx.moveTo(252, y);
    ctx.lineTo(1028, y);
    ctx.stroke();
  }

  // deck and lip
  ctx.fillStyle = '#1a3d31';
  ctx.fillRect(280, 488, 668, 60);
  ctx.fillStyle = '#2c6656';
  ctx.fillRect(280, 472, 668, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(280, 472, 668, 2);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(940, 470, 12, 20);
  ctx.fillStyle = '#8a6420';
  ctx.fillRect(940, 486, 12, 4);

  // motion lines while the shelf travels
  if (Math.abs(bedVx) > 130) {
    const len = Math.min(90, Math.abs(bedVx) * 0.12);
    ctx.strokeStyle = 'rgba(242,207,126,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const y = 424 + i * 20;
      const back = bedVx < 0 ? len : -len;
      ctx.beginPath();
      ctx.moveTo(BED_BACK - 6, y);
      ctx.lineTo(BED_BACK - 6 + back, y);
      ctx.stroke();
    }
  }

  // the moving shelf
  ctx.fillStyle = '#35705e';
  ctx.fillRect(BED_BACK, 412, faceWidth(), 60);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(BED_BACK, 412, faceWidth(), 3);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(prevFaceDraw - 8, 406, 8, 72);
  ctx.fillStyle = '#8a6420';
  ctx.fillRect(prevFaceDraw - 2, 406, 2, 72);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let x = BED_BACK + 24; x < prevFaceDraw - 24; x += 46) {
    ctx.beginPath();
    ctx.arc(x, 442, 2.5, 0, TAU);
    ctx.fill();
  }

  // chute, aimed by the pointer
  ctx.fillStyle = '#c9973f';
  ctx.beginPath();
  ctx.moveTo(dropX - 26, 172);
  ctx.lineTo(dropX + 26, 172);
  ctx.lineTo(dropX + 10, 196);
  ctx.lineTo(dropX - 10, 196);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,207,126,0.35)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(dropX, 202);
  ctx.lineTo(dropX, 268);
  ctx.stroke();
  ctx.setLineDash([]);

  // coins above the tray
  for (const c of coins) if (c.y < 540) drawCoin(c);
  ctx.restore();

  // prize tray
  ctx.fillStyle = '#191007';
  ctx.fillRect(TRAY.left - 14, 552, TRAY.right - TRAY.left + 28, 100);
  const glow = ctx.createLinearGradient(0, 552, 0, 652);
  glow.addColorStop(0, 'rgba(255,207,122,0.04)');
  glow.addColorStop(1, 'rgba(255,207,122,0.28)');
  ctx.fillStyle = glow;
  ctx.fillRect(TRAY.left - 14, 552, TRAY.right - TRAY.left + 28, 100);
  for (const c of coins) if (c.y >= 540) drawCoin(c);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#c9973f';
  ctx.strokeRect(TRAY.left - 14, 552, TRAY.right - TRAY.left + 28, 100);

  // fascia zone — the DOM chips sit on this flat ground
  ctx.fillStyle = '#16352b';
  ctx.fillRect(240, 656, 800, 30);
}

// the current shelf face, re-derived for drawing (kept from update)
let faceNow = FACE_BACK;
const faceWidth = () => faceNow - BED_BACK;
let prevFaceDraw = FACE_BACK;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt, now);
  faceNow = prevFace; // update() stored the current face in prevFace via bedVx step
  prevFaceDraw = faceNow;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
