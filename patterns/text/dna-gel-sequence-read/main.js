/**
 * DNA gel sequence read. Luminous dye bands migrate down four lanes of a sequencing gel; once
 * they settle on the ladder, a read head rises along it and every band it passes commits its
 * base into the headline above, until the full read sits typed and complete. A faint blue
 * verification sweep keeps the finished gel alive while the read holds. Every frame is a pure
 * function of a seconds clock, so the run warms up, reads, holds and restarts cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEQ = 'GATTACAGGCAT';         // the read, in reading order (bottom rung first)
const LANES = ['A', 'C', 'G', 'T']; // dye lanes, left to right
const DYE = { A: '#5eea7a', C: '#5aa2ff', G: '#ffd166', T: '#ff6b8a' };
const MIGRATE_END = 1.8;            // seconds until the bands reach their rungs
const SCAN_START = 1.9;             // seconds when the read head starts to rise
const SCAN_END = 2.9;               // seconds when the last base is committed
const VERIFY_END = 7.4;             // seconds when the verification sweep reaches the wells
const FADE = 0.5;                   // seconds of fade at the end of the loop
// ---------------------------------------------------------------------------------------------
const LOOP = VERIFY_END + FADE;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const seqEl = document.querySelector('[data-seq]');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const spans = [...SEQ].map((ch) => {
  const s = document.createElement('span');
  s.className = 'base';
  s.textContent = ch;
  s.style.color = DYE[ch];
  seqEl.appendChild(s);
  return s;
});
const cursor = document.createElement('span');
cursor.className = 'cursor';
seqEl.appendChild(cursor);

let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const faint = LANES.map(() =>
  Array.from({ length: 7 }, () => ({ u: 0.06 + rnd() * 0.88, a: 0.09 + rnd() * 0.08 }))
);
const jitter = Array.from({ length: SEQ.length }, () => (rnd() - 0.5) * 16);

let W = 1;
let H = 1;
const gel = { lanes: [], bands: [] };
const bg = document.createElement('canvas');

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const inset = Math.round(Math.min(56, W * 0.05));
  gel.x = inset;
  gel.y = 26;
  gel.w = W - inset * 2;
  gel.h = H - 52;
  const rail = 106;
  const laneW = Math.min(150, (gel.w - rail - 24 - 3 * 30) / 4);
  const gap = (gel.w - rail - 24 - laneW * 4) / 3;
  const x0 = gel.x + rail;
  gel.lanes = LANES.map((_, i) => ({ x: x0 + i * (laneW + gap), w: laneW }));
  gel.wellY = gel.y + 42;
  gel.yTop = gel.y + 104;
  gel.yBot = gel.y + gel.h - 60;
  gel.bands = [...SEQ].map((ch, i) => ({
    lane: LANES.indexOf(ch),
    y: gel.yBot - 4 - (i / (SEQ.length - 1)) * (gel.yBot - gel.yTop) + jitter[i],
  }));
}

function bake() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.beginPath();
  b.roundRect(gel.x, gel.y, gel.w, gel.h, 14);
  const gr = b.createLinearGradient(0, gel.y, 0, gel.y + gel.h);
  gr.addColorStop(0, '#141b27');
  gr.addColorStop(1, '#0e131c');
  b.fillStyle = gr;
  b.fill();
  b.strokeStyle = 'rgba(158, 178, 208, 0.16)';
  b.lineWidth = 1;
  b.stroke();

  b.strokeStyle = 'rgba(158, 178, 208, 0.08)';
  b.beginPath();
  for (let i = 0; i <= 4; i++) {
    const x = i === 0
      ? gel.lanes[0].x - 14
      : i === 4
        ? gel.lanes[3].x + gel.lanes[3].w + 14
        : (gel.lanes[i - 1].x + gel.lanes[i - 1].w + gel.lanes[i].x) / 2;
    b.moveTo(x, gel.y + 14);
    b.lineTo(x, gel.y + gel.h - 42);
  }
  b.stroke();

  gel.lanes.forEach((L) => {
    b.fillStyle = '#04070c';
    b.beginPath();
    b.roundRect(L.x + 16, gel.wellY - 7, L.w - 32, 14, 4);
    b.fill();
    b.strokeStyle = 'rgba(158, 178, 208, 0.18)';
    b.stroke();
  });

  b.font = `500 11px ${MONO}`;
  b.textAlign = 'right';
  b.textBaseline = 'middle';
  const ticks = ['400', '300', '200', '100', '50'];
  ticks.forEach((tk, i) => {
    const y = gel.yBot - (i / (ticks.length - 1)) * (gel.yBot - gel.yTop);
    b.fillStyle = 'rgba(148, 163, 184, 0.55)';
    b.fillText(`${tk} bp`, gel.x + 58, y);
    b.fillStyle = 'rgba(148, 163, 184, 0.3)';
    b.fillRect(gel.x + 64, y - 0.5, 12, 1);
  });

  b.textAlign = 'left';
  LANES.forEach((ch, i) => {
    const L = gel.lanes[i];
    const cx = L.x + L.w / 2;
    b.fillStyle = DYE[ch];
    b.beginPath();
    b.arc(cx - 26, gel.y + gel.h - 26, 3.2, 0, Math.PI * 2);
    b.fill();
    b.fillStyle = 'rgba(168, 180, 198, 0.8)';
    b.fillText(`dd${ch}`, cx - 14, gel.y + gel.h - 26);
  });
}

function bandPath(x, y, w) {
  ctx.beginPath();
  ctx.roundRect(x, y - 3.5, w, 7, 3.5);
}

function drawBand(L, y, color, alpha, hot) {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.shadowColor = color;
  ctx.shadowBlur = hot ? 16 : 9;
  ctx.fillStyle = color;
  bandPath(L.x + 14, y, L.w - 28);
  ctx.fill();
  if (hot) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.roundRect(L.x + 32, y - 2, L.w - 64, 4, 2);
    ctx.fill();
  }
  ctx.restore();
}

let lastN = -1;
let lastLabel = '';

function render(now) {
  const t = now % LOOP;
  const fade = t > LOOP - FADE ? Math.max(0, 1 - (t - (LOOP - FADE)) / FADE) : 1;

  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0, W, H);

  const mig = Math.min(1, t / MIGRATE_END);
  const e = mig * mig * (3 - 2 * mig);
  const sp = t <= SCAN_START ? 0 : t >= SCAN_END ? 1 : (t - SCAN_START) / (SCAN_END - SCAN_START);
  const scanY = gel.yBot + 6 - sp * (gel.yBot + 6 - (gel.yTop - 14));

  let n = 0;
  if (t >= SCAN_START) for (const b of gel.bands) if (b.y >= scanY) n += 1;

  // faint companion bands ride the same migration
  gel.lanes.forEach((L, li) => {
    faint[li].forEach((f) => {
      const fy = gel.wellY + 26 + f.u * (gel.yBot - gel.wellY - 56);
      const y = gel.wellY + (fy - gel.wellY) * e;
      ctx.globalAlpha = f.a * fade;
      ctx.fillStyle = '#9fb4d8';
      bandPath(L.x + 24, y, L.w - 48);
      ctx.fill();
    });
  });

  // the ladder
  gel.bands.forEach((b, i) => {
    const y = gel.wellY + (b.y - gel.wellY) * e;
    const hot = i < n;
    let a = (hot ? 0.95 : 0.62) * fade;
    if (hot) a *= 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(now * 2.2 + i * 0.85));
    if (e < 0.985) {
      drawBand(gel.lanes[b.lane], y - 9, DYE[SEQ[i]], a * 0.2, false);
      drawBand(gel.lanes[b.lane], y - 17, DYE[SEQ[i]], a * 0.09, false);
    }
    drawBand(gel.lanes[b.lane], y, DYE[SEQ[i]], a, hot);
  });

  // read head: amber scan line while reading, a pulsing led while parked
  const x0 = gel.lanes[0].x - 26;
  const x1 = gel.lanes[3].x + gel.lanes[3].w + 26;
  if (t >= SCAN_START && t < SCAN_END) {
    ctx.save();
    ctx.shadowColor = 'rgba(255, 240, 210, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(255, 244, 224, 0.8)';
    ctx.fillRect(x0, scanY - 1, x1 - x0, 2);
    ctx.restore();
    const wake = ctx.createLinearGradient(0, scanY, 0, scanY + 44);
    wake.addColorStop(0, 'rgba(255, 205, 130, 0.15)');
    wake.addColorStop(1, 'rgba(255, 205, 130, 0)');
    ctx.globalAlpha = fade;
    ctx.fillStyle = wake;
    ctx.fillRect(x0, scanY, x1 - x0, 44);
    ctx.fillStyle = '#ffc247';
    ctx.beginPath();
    ctx.arc(x0 + 4, scanY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const y = t < SCAN_START ? gel.yBot + 6 : gel.yTop - 14;
    const done = t >= SCAN_END;
    ctx.globalAlpha = fade * (0.5 + 0.5 * Math.sin(now * (done ? 1.6 : 4.2)));
    ctx.fillStyle = done ? '#5eea7a' : '#ffc247';
    ctx.beginPath();
    ctx.arc(x0 + 4, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // verification sweep after the read completes
  if (t >= SCAN_END) {
    const vp = Math.min(1, (t - SCAN_END) / (VERIFY_END - SCAN_END));
    const vy = gel.yTop - 14 + vp * (gel.yBot + 6 - (gel.yTop - 14));
    ctx.globalAlpha = 0.4 * fade;
    ctx.fillStyle = 'rgba(122, 167, 255, 0.5)';
    ctx.fillRect(x0, vy - 1, x1 - x0, 2);
  }

  let label;
  if (t < MIGRATE_END) label = `Migrating · ${String(Math.round(e * 100)).padStart(3, '0')}%`;
  else if (t < SCAN_END) label = `Reading ${String(n).padStart(2, '0')} / ${SEQ.length}`;
  else label = `Read complete · ${SEQ.length} bases`;
  if (label !== lastLabel) {
    readout.textContent = label;
    lastLabel = label;
  }
  if (n !== lastN) {
    spans.forEach((s, i) => s.classList.toggle('on', i < n));
    if (n < spans.length) seqEl.insertBefore(cursor, spans[n]);
    else seqEl.appendChild(cursor);
    lastN = n;
  }
  ctx.globalAlpha = 1;
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  render((nowMs - t0) / 1000);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  bake();
  render(0);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(start);
window.addEventListener('resize', () => {
  layout();
  bake();
});
