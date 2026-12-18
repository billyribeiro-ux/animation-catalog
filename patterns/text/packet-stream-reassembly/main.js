/**
 * Packet stream reassembly. The headline is split into frames, each carried by a hex-labelled
 * packet that darts in on a jittered latency and docks into its buffer slot (word frames drop
 * in from above the header bar, the sequence and checksum chips rise from below the copy). One
 * packet is NAK'd — it flashes red at the slot and retries — and once every frame is home the
 * message reads whole, holds, then drains and streams again. Every visual state is a pure
 * function of the clock, anchored to the page's own start, so the loop wraps without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.4; // seconds for stream, hold, drain and idle
const FADE_START = 6.1; // second the assembled buffer starts to drain
const FADE_LEN = 0.62; // seconds the drain takes
const COMPLETE = 3.85; // second the lost packet's retry docks
const WARMUP = 0.25; // seconds of stream already played when the clock starts
const PACKETS = [
  // slot, depart, land, side of approach, lateral offset from its slot in px
  { slot: 4, depart: 0.0, land: 0.55, from: 'below', jx: 110, hex: '0x00', bytes: '3A 7F 4B' },
  { slot: 0, depart: 0.15, land: 0.9, from: 'top', jx: -90, hex: '0x01', bytes: '91 C2 D8' },
  { slot: 1, depart: 0.7, land: 1.5, from: 'top', jx: 120, hex: '0x02', bytes: '4E 05 A9' },
  { slot: 2, depart: 1.35, land: 2.05, from: 'top', jx: -110, hex: '0x03', bytes: 'B7 33 60' },
  { slot: 3, depart: 1.9, land: 2.55, from: 'top', jx: 100, hex: '0x04', bytes: '0E 9D 11', lost: true },
  { slot: 5, depart: 2.3, land: 3.0, from: 'below', jx: 100, hex: '0x05', bytes: '9F 2E C4' },
  { slot: 3, depart: 3.15, land: 3.85, from: 'top', jx: -120, hex: '0x04', bytes: '0E 9D 11', retry: true },
];
const DOCK = [0.9, 1.5, 2.05, 3.85, 0.55, 3.0]; // per slot: when its word shows
const STREAM_TEXT = '3A 7F 4B A2 05 E1 D9 8C 44 90 2B F6 61 0E 9D 11 C4 58 AA 73 ';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bufferEl = document.querySelector('[data-buffer]');
const slots = [...document.querySelectorAll('[data-slot]')];
const words = slots.map((el) => el.querySelector('.word'));
const hexes = slots.map((el) => el.querySelector('.hex'));
const cellsBox = document.querySelector('[data-cells]');
const statusEl = document.querySelector('[data-status]');
const fill = document.querySelector('[data-fill]');
const streamEl = document.querySelector('[data-stream]');
const retryTag = document.querySelector('[data-retry]');

const cells = [];
for (let i = 0; i < slots.length; i++) {
  const cell = document.createElement('i');
  cellsBox.appendChild(cell);
  cells.push(cell);
}

const tiles = PACKETS.map((cfg) => {
  const el = document.createElement('div');
  el.className = 'packet';
  el.innerHTML = `<b>${cfg.hex}</b><i>${cfg.bytes}</i>`;
  stage.appendChild(el);
  return el;
});

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const dockedCount = (t) => DOCK.reduce((n, d) => n + (t >= d ? 1 : 0), 0);

let W = 1;
let H = 1;
let centers = [];
let tagPos = { x: 0, y: 0 };
let sizes = [];
let origin = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  centers = slots.map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  sizes = tiles.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
  const r = slots[3].getBoundingClientRect();
  tagPos = { x: r.left + r.width / 2 - 48, y: r.bottom + 16 };
}

layout();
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
window.addEventListener('resize', layout);

streamEl.textContent = STREAM_TEXT + STREAM_TEXT + STREAM_TEXT;

function render(nowMs) {
  const t = origin === null ? WARMUP : (((nowMs - origin) / 1000 + WARMUP) % LOOP);

  // Buffer drains after the hold, then idles nearly empty until the stream restarts.
  const fade = t >= FADE_START ? Math.max(0.08, 1 - ((t - FADE_START) / FADE_LEN) * 0.92) : 1;
  bufferEl.style.opacity = fade;

  tiles.forEach((el, i) => {
    const cfg = PACKETS[i];
    const size = sizes[i];
    const dock = centers[cfg.slot];
    let show = false;
    let x = 0;
    let y = 0;
    let rot = 0;
    let scale = 1;
    let op = 1;
    const p = (t - cfg.depart) / (cfg.land - cfg.depart);
    // Approach path: word frames drop from under the header bar into their own slot, the
    // chips rise from below the copy; neither crosses another slot's letters.
    const sx = dock.x + cfg.jx;
    const sy = cfg.from === 'top' ? -0.1 * H : 1.12 * H;
    const cx = dock.x + cfg.jx * 0.35;
    const cy = cfg.from === 'top' ? dock.y - 60 : dock.y + 330;

    if (t >= cfg.depart - 0.02 && p <= 1) {
      show = true;
      const e = ease(clamp01(p));
      const u = 1 - e;
      x = u * u * sx + 2 * u * e * cx + e * e * dock.x;
      y = u * u * sy + 2 * u * e * cy + e * e * dock.y;
      rot = (cfg.from === 'top' ? Math.sign(cfg.jx) : -1) * 11 * (1 - e);
      scale = 1.06 - 0.06 * e;
      op = clamp01((t - cfg.depart + 0.02) / 0.1);
      if (p > 0.94) op *= (1 - p) / 0.06;
    } else if (cfg.lost && t > cfg.land && t < 3.12) {
      // Lost attempt: shakes at the slot, flashes red, drops away.
      show = true;
      x = dock.x + Math.sin(t * 44) * 7;
      y = dock.y + Math.sin(t * 33) * 4;
      rot = Math.sin(t * 26) * 3;
      op = t > 2.92 ? Math.max(0, 1 - (t - 2.92) / 0.2) : 1;
    }

    el.classList.toggle('lost', Boolean(cfg.lost) && show);
    el.style.opacity = show ? op : 0;
    if (show) {
      el.style.transform = `translate(${x - size.w / 2}px, ${y - size.h / 2}px) rotate(${rot}deg) scale(${scale})`;
    }
  });

  slots.forEach((el, i) => {
    const docked = t >= DOCK[i];
    const rejected = i === 3 && t >= 2.55 && t < 3.1;
    el.classList.toggle('docked', docked && !rejected);
    el.style.borderColor = rejected ? '#ff5d5d' : docked ? 'rgba(87, 224, 166, 0.8)' : '';
    el.style.background = docked && !rejected ? 'rgba(87, 224, 166, 0.05)' : rejected ? 'rgba(255, 93, 93, 0.07)' : '';
    const k = clamp01((t - DOCK[i]) / 0.16);
    words[i].style.opacity = docked && !rejected ? k : 0;
    if (i > 3) {
      words[i].style.transform = 'none';
    } else {
      words[i].style.transform = `translateY(${(1 - k) * 10}px)`;
    }
    hexes[i].style.color = docked && !rejected ? '#57e0a6' : '';
  });

  const tagOn = t >= 2.55 && t < 3.75;
  retryTag.style.opacity = tagOn ? (Math.sin(t * 20) > -0.2 ? 1 : 0.25) : 0;
  if (tagOn) retryTag.style.transform = `translate(${tagPos.x}px, ${tagPos.y}px)`;

  let text;
  let cls = '';
  if (t < 0.55) text = 'LINK UP · STREAM 0x3A OPEN';
  else if (t < 2.55) text = `FRAMES ${dockedCount(t)}/6 · REASSEMBLING`;
  else if (t < 3.15) {
    text = '0x04 NAK · SYNC LOST — RETRYING';
    cls = 'warn';
  } else if (t < COMPLETE) text = `FRAMES ${dockedCount(t)}/6 · RECOVERY IN FLIGHT`;
  else if (t < FADE_START) {
    text = 'FRAME COMPLETE · CRC 9F2E OK';
    cls = 'ok';
  } else text = 'DRAIN · LINK IDLE — NEXT STREAM SOON';
  statusEl.textContent = text;
  statusEl.className = `mono ${cls}`.trim();

  cells.forEach((cell, i) => {
    const docked = t >= DOCK[i];
    const bad = i === 3 && t >= 2.55 && t < 3.85;
    cell.className = bad ? (Math.sin(t * 18) > -0.2 ? 'bad' : '') : docked ? 'on' : '';
  });
  fill.style.transform = `scaleX(${dockedCount(t) / slots.length})`;

  streamEl.style.transform = `translateX(${-(t * 90) % 560}px)`;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
