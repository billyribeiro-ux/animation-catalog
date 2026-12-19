/**
 * A 35 mm nitrate reel on the bench. It decays — brown freckles bloom in the emulsion,
 * blisters swell along the frame lines, the perforations buckle under an amber wash — then a
 * silver reprint bar walks the strip and every frame returns clean, stamped as an archive
 * copy. The healthy strip is pre-rendered once to an offscreen canvas; the decay is a second
 * layer, so restoring is just a clip that follows the bar. Every frame is a pure function of
 * a wall clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIP = { x: 0.069, w: 0.862, y: 0.35, h: 0.486 }; // strip rect, shares of the viewport
const FRAMES = 5;
const HEALTHY_END = 1.5; // seconds in: decay begins
const DECAY_LEN = 0.7; // seconds to full bloom
const RESTORE_AT = 3.0; // the silver reprint bar enters from the right
const RESTORE_LEN = 0.6; // seconds for the bar to walk the strip
const REWIND_AT = 6.9; // the reel rewinds to its healthy print
const LOOP = 7.4;
const FRECKLE_COUNT = 110;
const BLISTER_COUNT = 26;
const SEED = 1948;
const FRAME_SRC = '/assets/depth-color.jpg'; // the reel's silver picture
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-bench]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const dotEl = document.querySelector('[data-dot]');
const foot = document.querySelector('.foot');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let unit = 1;
let sx = 0;
let sy = 0;
let sw = 1;
let sh = 1;
let frameRects = [];
let holes = [];
let freckles = [];
let blisters = [];
let glow = null;
let stripImg = null;
let stripReady = false;
let fontsReady = false;
let lastState = '';
let t0 = performance.now();

const silverC = document.createElement('canvas');
const silverBC = document.createElement('canvas');
const decayC = document.createElement('canvas');
const silverX = silverC.getContext('2d');
const silverBX = silverBC.getContext('2d');
const decayX = decayC.getContext('2d');

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.5, Math.min(1.3, Math.min(W / 1280, H / 720)));
  if (W >= 900) {
    sx = Math.round(W * STRIP.x);
    sw = Math.round(W * STRIP.w);
    sy = Math.round(H * STRIP.y);
    sh = Math.round(H * STRIP.h);
  } else {
    const box = foot.getBoundingClientRect();
    sx = Math.round(W * 0.06);
    sw = Math.round(W * 0.88);
    sy = Math.round(Math.min(box.bottom + 14, H * 0.55));
    sh = Math.round(Math.min(300 * unit, Math.max(120, H - sy - 12)));
  }
  frameRects = [];
  holes = [];
  const bandH = Math.max(14, sh * 0.115);
  const frameY = sy + bandH;
  const frameH = sh - bandH * 2;
  const inset = Math.max(12, sw * 0.03);
  const fw = (sw - inset * 2 - 22 * unit * (FRAMES - 1)) / FRAMES;
  for (let i = 0; i < FRAMES; i++) {
    frameRects.push({ x: sx + inset + i * (fw + 22 * unit), y: frameY, w: fw, h: frameH });
  }
  const holeH = Math.max(8, bandH * 0.6);
  const holeW = holeH * 0.8;
  const pitch = holeW * 1.75;
  const count = Math.max(4, Math.floor((sw - 24 * unit) / pitch));
  const startX = sx + (sw - (count - 1) * pitch - holeW) / 2;
  for (let i = 0; i < count; i++) {
    holes.push({ i, x: startX + i * pitch - sx, y: (bandH - holeH) / 2, w: holeW, h: holeH });
    holes.push({ i, x: startX + i * pitch - sx, y: sh - (bandH + holeH) / 2, w: holeW, h: holeH });
  }
  const rnd = mulberry(SEED);
  freckles = [];
  for (let i = 0; i < FRECKLE_COUNT; i++) {
    let x;
    let y;
    if (rnd() < 0.78) {
      const r = frameRects[Math.floor(rnd() * FRAMES)];
      x = r.x - sx + rnd() * r.w;
      y = r.y - sy + rnd() * r.h;
    } else {
      x = rnd() * sw;
      y = rnd() * sh;
    }
    freckles.push({ x, y, r: (3 + rnd() * 9) * unit, birth: rnd() * 0.72, tilt: rnd() * Math.PI * 2 });
  }
  blisters = [];
  for (let i = 0; i < BLISTER_COUNT; i++) {
    const r = frameRects[Math.floor(rnd() * FRAMES)];
    const edge = Math.floor(rnd() * 4);
    const along = rnd();
    const off = 6 * unit + rnd() * 12 * unit;
    let x;
    let y;
    if (edge === 0) {
      x = r.x - sx + along * r.w;
      y = r.y - sy + off;
    } else if (edge === 1) {
      x = r.x - sx + along * r.w;
      y = r.y - sy + r.h - off;
    } else if (edge === 2) {
      x = r.x - sx + off;
      y = r.y - sy + along * r.h;
    } else {
      x = r.x - sx + r.w - off;
      y = r.y - sy + along * r.h;
    }
    blisters.push({ x, y, r: (5 + rnd() * 11) * unit, birth: 0.3 + rnd() * 0.45 });
  }
  silverC.width = Math.max(2, Math.round(sw * DPR));
  silverC.height = Math.max(2, Math.round(sh * DPR));
  silverBC.width = silverC.width;
  silverBC.height = silverC.height;
  decayC.width = silverC.width;
  decayC.height = silverC.height;
  silverX.setTransform(DPR, 0, 0, DPR, 0, 0);
  silverBX.setTransform(DPR, 0, 0, DPR, 0, 0);
  decayX.setTransform(DPR, 0, 0, DPR, 0, 0);
  glow = ctx.createRadialGradient(
    sx + sw / 2,
    sy + sh / 2,
    10,
    sx + sw / 2,
    sy + sh / 2,
    Math.max(sw, sh) * 0.75
  );
  glow.addColorStop(0, 'rgba(96, 54, 16, 0.28)');
  glow.addColorStop(1, 'rgba(96, 54, 16, 0)');
  if (stripImg || !stripReady) paintSilver();
}

function paintSilverInto(g, duplicate) {
  g.clearRect(0, 0, sw, sh);
  g.fillStyle = '#1a1a1a';
  g.beginPath();
  g.roundRect(0.5, 0.5, sw - 1, sh - 1, 6 * unit);
  g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  g.lineWidth = 1;
  g.stroke();
  const bandH = Math.max(14, sh * 0.115);
  g.fillStyle = '#141414';
  g.fillRect(2, 2, sw - 4, bandH - 2);
  g.fillRect(2, sh - bandH, sw - 4, bandH - 2);
  frameRects.forEach((r, index) => {
    const x = r.x - sx;
    const y = r.y - sy;
    g.fillStyle = '#0f0f0f';
    g.fillRect(x, y, r.w, r.h);
    g.save();
    g.beginPath();
    g.rect(x + 1, y + 1, r.w - 2, r.h - 2);
    g.clip();
    if (stripImg) {
      const iw = stripImg.width;
      const ih = stripImg.height;
      // The duplicate wind is a slightly tighter print, panned differently per frame.
      const zoom = duplicate ? 1.14 : 1;
      const cropW = Math.min(iw, ((r.w / r.h) * ih) / zoom);
      const cropH = ih / zoom;
      const panX = duplicate
        ? (iw - cropW) * (0.18 + (0.64 * index) / (FRAMES - 1))
        : (iw - cropW) * (index / (FRAMES - 1));
      const panY = (ih - cropH) / 2;
      g.filter = 'grayscale(1) contrast(1.35) brightness(0.92)';
      g.drawImage(stripImg, panX, panY, cropW, cropH, x, y, r.w, r.h);
      g.filter = 'none';
    } else {
      g.fillStyle = '#232323';
      g.fillRect(x, y, r.w, r.h);
    }
    g.fillStyle = 'rgba(212, 218, 228, 0.06)';
    g.fillRect(x, y, r.w, r.h);
    g.restore();
    g.strokeStyle = '#383838';
    g.strokeRect(x + 0.5, y + 0.5, r.w - 1, r.h - 1);
  });
  g.fillStyle = '#0c0906';
  holes.forEach((hole) => {
    g.beginPath();
    g.roundRect(hole.x, hole.y, hole.w, hole.h, Math.min(4, hole.h * 0.3));
    g.fill();
  });
}

function paintSilver() {
  paintSilverInto(silverX, false);
  paintSilverInto(silverBX, true);
  stripReady = true;
}

function paintDecay(amt) {
  decayX.clearRect(0, 0, sw, sh);
  if (amt <= 0.004) return;
  decayX.fillStyle = `rgba(122, 62, 16, ${0.3 * amt})`;
  decayX.fillRect(0, 0, sw, sh);
  for (const f of freckles) {
    const age = (amt - f.birth) / 0.22;
    if (age <= 0) continue;
    const r = f.r * Math.min(1, age);
    decayX.globalAlpha = Math.min(1, age * 1.6);
    decayX.fillStyle = '#502e10';
    decayX.beginPath();
    decayX.arc(f.x, f.y, r, 0, Math.PI * 2);
    decayX.arc(f.x + Math.cos(f.tilt) * r * 0.7, f.y + Math.sin(f.tilt) * r * 0.7, r * 0.62, 0, Math.PI * 2);
    decayX.arc(f.x - Math.cos(f.tilt) * r * 0.6, f.y - Math.sin(f.tilt) * r * 0.5, r * 0.5, 0, Math.PI * 2);
    decayX.fill();
    if (r > 3) {
      decayX.fillStyle = '#2f1a08';
      decayX.beginPath();
      decayX.arc(f.x, f.y, r * 0.34, 0, Math.PI * 2);
      decayX.fill();
    }
  }
  for (const b of blisters) {
    const age = (amt - b.birth) / 0.25;
    if (age <= 0) continue;
    const r = b.r * Math.min(1, age);
    decayX.globalAlpha = Math.min(1, age * 1.6);
    decayX.fillStyle = 'rgba(146, 84, 22, 0.3)';
    decayX.beginPath();
    decayX.arc(b.x, b.y, r, 0, Math.PI * 2);
    decayX.fill();
    decayX.strokeStyle = 'rgba(230, 172, 100, 0.9)';
    decayX.lineWidth = Math.max(1, 1.6 * unit);
    decayX.beginPath();
    decayX.arc(b.x, b.y, r, 0, Math.PI * 2);
    decayX.stroke();
    decayX.strokeStyle = 'rgba(244, 208, 150, 0.8)';
    decayX.beginPath();
    decayX.arc(b.x - r * 0.25, b.y - r * 0.3, r * 0.3, 0.2, 1.8);
    decayX.stroke();
  }
  decayX.globalAlpha = 1;
  for (const hole of holes) {
    decayX.fillStyle = `rgba(80, 46, 16, ${0.88 * amt})`;
    decayX.beginPath();
    decayX.roundRect(hole.x - 2, hole.y - 2, hole.w + 4, hole.h + 4, 4);
    decayX.fill();
    const dx = Math.sin(hole.i * 2.3) * 4.5 * amt * unit;
    const dy = Math.cos(hole.i * 1.7) * 3 * amt * unit;
    const k = hole.i % 7 === 3 ? 0.6 : 1;
    decayX.fillStyle = '#0c0906';
    decayX.beginPath();
    decayX.roundRect(hole.x + dx, hole.y + dy, hole.w * k, hole.h * k, 3);
    decayX.fill();
  }
}

function decayAmount(t) {
  if (t <= HEALTHY_END) return 0;
  if (t < HEALTHY_END + DECAY_LEN) return smooth((t - HEALTHY_END) / DECAY_LEN);
  return 1;
}

function barXAt(t) {
  const u = smooth((t - RESTORE_AT) / RESTORE_LEN);
  return sx + sw + 24 * unit - u * (sw + 48 * unit);
}

function drawStamp(t, rewind) {
  if (!fontsReady || !stripReady) return;
  const at = RESTORE_AT + RESTORE_LEN + 0.05;
  const a = smooth((t - at) / 0.2) * (1 - rewind);
  if (a <= 0.01) return;
  const r = frameRects[FRAMES - 1];
  ctx.save();
  ctx.globalAlpha = a * 0.94;
  ctx.translate(r.x + r.w * 0.5, r.y + r.h * 0.62);
  ctx.rotate(-0.09);
  const pop = 1 + 0.08 * (1 - clamp01((t - at) / 0.2));
  ctx.scale(pop, pop);
  ctx.strokeStyle = '#e6cfa2';
  ctx.lineWidth = Math.max(1.5, 2 * unit);
  ctx.beginPath();
  ctx.roundRect(-70 * unit, -27 * unit, 140 * unit, 54 * unit, 6 * unit);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-62 * unit, -19 * unit, 124 * unit, 38 * unit, 4 * unit);
  ctx.stroke();
  ctx.fillStyle = '#ecd8b0';
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(10, Math.round(12 * unit))}px "Inter Var"`;
  ctx.fillText('ARCHIVE SILVER', 0, -3 * unit);
  ctx.font = `500 ${Math.max(8, Math.round(9.5 * unit))}px "Inter Var"`;
  ctx.fillText('REPRINT · 1968', 0, 14 * unit);
  ctx.restore();
}

function draw(t) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d0a07';
  ctx.fillRect(0, 0, W, H);
  if (glow) {
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
  const rewind = smooth((t - REWIND_AT) / (LOOP - REWIND_AT));
  const inBar = t >= RESTORE_AT && t < RESTORE_AT + RESTORE_LEN;
  if (stripReady) {
    if (t < RESTORE_AT || inBar) ctx.drawImage(silverC, sx, sy, sw, sh);
    else ctx.drawImage(silverBC, sx, sy, sw, sh);
    if (inBar) {
      const bx0 = Math.min(sx + sw, Math.max(sx, barXAt(t)));
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx0, sy, sx + sw - bx0, sh);
      ctx.clip();
      ctx.drawImage(silverBC, sx, sy, sw, sh);
      ctx.restore();
    }
  }
  let amt;
  let clipR;
  let alpha = 1;
  if (t >= REWIND_AT) {
    amt = 1;
    clipR = sx + sw;
    alpha = 1 - rewind;
  } else if (t >= RESTORE_AT) {
    amt = 1;
    clipR = Math.max(sx, barXAt(t));
  } else {
    amt = decayAmount(t);
    clipR = sx + sw;
  }
  if (stripReady && amt > 0.004 && alpha > 0.004 && clipR > sx + 1) {
    paintDecay(amt);
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, clipR - sx, sh);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(decayC, sx, sy, sw, sh);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (t >= RESTORE_AT && t < RESTORE_AT + RESTORE_LEN + 0.16) {
    const bx = Math.min(sx + sw, Math.max(sx, barXAt(t)));
    const barAlpha = 1 - smooth((t - (RESTORE_AT + RESTORE_LEN)) / 0.16);
    const g = ctx.createLinearGradient(bx - 34 * unit, 0, bx + 34 * unit, 0);
    g.addColorStop(0, 'rgba(255, 236, 200, 0)');
    g.addColorStop(0.5, 'rgba(255, 236, 200, 0.42)');
    g.addColorStop(1, 'rgba(255, 236, 200, 0)');
    ctx.globalAlpha = barAlpha;
    ctx.fillStyle = g;
    ctx.fillRect(bx - 34 * unit, sy, 68 * unit, sh);
    ctx.fillStyle = '#ffeccb';
    ctx.fillRect(bx - 1.5, sy, 3, sh);
    if (fontsReady) {
      const tagW = 118 * unit;
      const tx = Math.min(sx + sw - tagW - 6, Math.max(sx + 6, bx - tagW / 2));
      const ty = sy - 30 * unit;
      ctx.fillStyle = 'rgba(22, 15, 8, 0.92)';
      ctx.strokeStyle = 'rgba(232, 160, 76, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tagW, 22 * unit, 11 * unit);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f4c88a';
      ctx.font = `600 ${Math.max(9, Math.round(10 * unit))}px "Inter Var"`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SILVER REPRINT', tx + tagW / 2, ty + 11 * unit);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.globalAlpha = 1;
  }
  if (t >= REWIND_AT && stripReady) {
    ctx.globalAlpha = rewind;
    ctx.drawImage(silverC, sx, sy, sw, sh);
    ctx.globalAlpha = 1;
  }
  drawStamp(t, rewind);
}

function updateChip(t) {
  let text;
  let hot;
  if (t < HEALTHY_END) {
    text = 'Archive print · syndrome 0%';
    hot = false;
  } else if (t < HEALTHY_END + DECAY_LEN) {
    text = `Decaying · syndrome ${String(Math.round(decayAmount(t) * 100)).padStart(2, '0')}%`;
    hot = true;
  } else if (t < RESTORE_AT) {
    text = 'Bloom · syndrome 100% — severe';
    hot = true;
  } else if (t < RESTORE_AT + RESTORE_LEN) {
    const bx = barXAt(t);
    const n = frameRects.filter((r) => r.x > bx).length;
    text = `Reprinting · ${n} of ${FRAMES} frames silver`;
    hot = true;
  } else if (t < REWIND_AT) {
    text = 'Restored · duplicate silver · syndrome 0%';
    hot = false;
  } else {
    text = 'Rewind · back to the archive print';
    hot = false;
  }
  if (text !== lastState) {
    lastState = text;
    stateEl.textContent = text;
    dotEl.classList.toggle('hot', hot);
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`could not load ${src}`));
    im.src = src;
  });
}

loadImage(FRAME_SRC)
  .then((im) => {
    stripImg = im;
    paintSilver();
  })
  .catch(() => {
    paintSilver();
  });
document.fonts.ready.then(() => {
  fontsReady = true;
  t0 = performance.now();
});
new ResizeObserver(layout).observe(hero);
layout();
function frame(now) {
  const t = ((now - t0) / 1000) % LOOP;
  draw(t);
  updateChip(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
