/**
 * Hectograph jelly copies. A master sheet is pressed face-down onto a pan of purple aniline
 * jelly; blank flimsies lift copy after copy, each fainter than the last, while the ghost of
 * the headline on the gel grows fainter with every pull; finally the ghost blurs and sinks
 * back into the pan and the master returns for another run. Everything is a pure function of
 * the clock so the duplicating cycle loops without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9; // seconds for the full duplicating cycle
const PRESS_END = 0.55; // second the master seats on the gel
const TRANSFER_END = 1.55; // second the ink has finished transferring
const PULLS = [1.7, 2.7, 3.7, 4.7]; // seconds each copy starts to lift
const FLIGHT = 0.85; // seconds a copy spends in the air
const INK_OP = [0.92, 0.66, 0.46, 0.28]; // ink strength of each successive copy
const GHOST_STEP = 0.13; // how much the gel ghost fades per pull
const GHOST_SINK = [5.5, 7.6]; // seconds the ghost spends sinking back
const STACK_CLEAR = [7.6, 8.3]; // the pile of copies drains away
const MASTER_RETURN = [8.3, 8.95]; // the master descends again
// ---------------------------------------------------------------------------------------------

const gel = document.querySelector('[data-gel]');
const ghost = document.querySelector('[data-ghost]');
const master = document.querySelector('[data-master]');
const fly = document.querySelector('[data-fly]');
const stamp = document.querySelector('[data-stamp]');
const stack = document.querySelector('[data-stack]');
const statusEl = document.querySelector('[data-status]');
const chips = [...document.querySelectorAll('[data-chips] i')];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeInOut = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) * (1 - x);
const lerp = (a, b, t) => a + (b - a) * t;

const HEADLINE = 'READ & PASS ON';
const WARMUP = 0.35; // seconds of the cycle already played when the clock starts
let origin = null;
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    requestAnimationFrame(() => {
      origin = performance.now();
    });
  });
}
setTimeout(() => {
  if (origin === null) origin = performance.now();
}, 3000);
const sheets = INK_OP.map((op, i) => {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="ink" style="opacity:${op}">${HEADLINE}</div>`;
  el.style.transform = `translateY(${-i * 26}px) rotate(${i % 2 ? 2.2 : -1.8}deg)`;
  stack.appendChild(el);
  return el;
});

function render(nowMs) {
  const t = origin === null ? WARMUP : (((nowMs - origin) / 1000 + WARMUP) % LOOP);

  // --- Master: descend, hold pressed, lift away, return -------------------------------------
  let mz = 0;
  let mx = 0;
  let mrz = 0;
  let mop = 1;
  if (t < PRESS_END) {
    const k = easeOut(t / PRESS_END);
    mz = 150 * (1 - k);
    mrz = 6 * (1 - k);
  } else if (t < GHOST_SINK[0]) {
    mz = 0;
  } else if (t < 6.35) {
    const k = easeInOut((t - GHOST_SINK[0]) / 0.85);
    mz = 170 * k;
    mx = -90 * k;
    mrz = -8 * k;
    mop = t < 6.0 ? 1 : Math.max(0, 1 - (t - 6.0) / 0.35);
  } else if (t < MASTER_RETURN[0]) {
    mop = 0;
  } else {
    const k = easeOut((t - MASTER_RETURN[0]) / (MASTER_RETURN[1] - MASTER_RETURN[0]));
    mz = 150 * (1 - k);
    mrz = 6 * (1 - k);
    mop = Math.min(1, (t - MASTER_RETURN[0]) / 0.2);
  }
  master.style.opacity = mop;
  master.style.transform = `translate3d(${mx}px, 0px, ${mz}px) rotateZ(${mrz}deg)`;

  // --- Ghost of the headline in the gel ------------------------------------------------------
  const charge = clamp01((t - 0.6) / 0.6) * 0.85;
  const pulled = PULLS.filter((p) => t > p + FLIGHT * 0.55).length;
  const base = charge - GHOST_STEP * pulled;
  let gOp = base;
  let gBlur = 0;
  let gDy = 0;
  let gScale = 1;
  if (t > GHOST_SINK[0]) {
    const s = clamp01((t - GHOST_SINK[0]) / (GHOST_SINK[1] - GHOST_SINK[0]));
    gOp = base * (1 - s);
    gBlur = 8 * s;
    gDy = 16 * s;
    gScale = 1 + 0.06 * s;
  }
  // The impression lives in the gel under the face-down master: it stays hidden while the
  // master covers it and is revealed only as the sheet lifts away.
  const reveal = t < 5.85 ? 0 : t < 6.55 ? easeInOut((t - 5.85) / 0.7) : 1;
  ghost.style.opacity = Math.max(0, gOp) * reveal;
  ghost.style.filter = gBlur > 0.2 ? `blur(${gBlur}px)` : 'none';
  ghost.style.transform = `translate(-50%, -50%) translate(${gDy}px, ${gDy * 0.4}px) scale(${gScale})`;

  // --- The copy currently in the air ---------------------------------------------------------
  let flying = -1;
  for (let i = 0; i < PULLS.length; i++) {
    if (t >= PULLS[i] && t <= PULLS[i] + FLIGHT) flying = i;
  }
  if (flying >= 0) {
    const p = (t - PULLS[flying]) / FLIGHT;
    const e = easeInOut(p);
    const gx = lerp(210, 470, e);
    const gy = lerp(70, -30, p);
    const gz = Math.sin(Math.PI * clamp01(p)) * 115 + p * 40;
    const rz = (1 - e) * 7 * (flying % 2 ? 1 : -1);
    let op = clamp01(p / 0.08);
    if (p > 0.9) op = Math.min(op, (1 - p) / 0.1);
    fly.style.opacity = op;
    fly.style.transform = `translate3d(${gx - 160}px, ${gy - 102}px, ${gz}px) rotateX(-56deg) rotateZ(${rz}deg)`;
    stamp.textContent = `COPY ${flying + 1} OF 4`;
  } else {
    fly.style.opacity = 0;
  }

  // --- The stack of pulled copies ------------------------------------------------------------
  const clearK = t > STACK_CLEAR[0] ? clamp01((t - STACK_CLEAR[0]) / (STACK_CLEAR[1] - STACK_CLEAR[0])) : 0;
  let shown = 0;
  sheets.forEach((el, i) => {
    const at = PULLS[i] + FLIGHT - 0.1;
    const vis = t >= at && clearK < 1;
    const k = clamp01((t - at) / 0.15);
    el.style.opacity = vis ? k * (1 - clearK) : 0;
    if (vis && k > 0.5) shown = i + 1;
  });
  chips.forEach((chip, i) => {
    chip.style.background = i < shown ? `rgba(91, 46, 184, ${INK_OP[i]})` : '';
  });

  // --- Status line ---------------------------------------------------------------------------
  let text;
  if (t < PRESS_END) text = 'SEATING MASTER ON THE GEL';
  else if (t < TRANSFER_END) text = 'INK TRANSFERRING · GEL CHARGED';
  else if (flying >= 0) text = `PULLING COPY ${flying + 1} OF 4`;
  else if (t < GHOST_SINK[0]) text = `COPY ${pulled} OF 4 PULLED · ANILINE VIOLET`;
  else if (t < STACK_CLEAR[0]) text = 'GHOST SETTLING · PAN RESTING';
  else if (t < MASTER_RETURN[0]) text = 'CLEARING THE PAN';
  else text = 'MASTER RETURNING';
  statusEl.textContent = text;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
