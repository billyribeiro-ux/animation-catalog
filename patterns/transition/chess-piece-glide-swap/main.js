/**
 * Chess piece glide swap. Clicking a piece sends it — and a handful of companions — gliding
 * in knight moves to new squares, hopping over the board as they go. While the pieces move,
 * the squares beneath them crossfade into slices of the next view's artwork, so the board
 * itself dissolves into the following page, which then fades up over the club view. A reset
 * control restores the starting position.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_LONG = 0.3; // seconds for the long leg of the knight move
const MOVE_SHORT = 0.34; // seconds for the short leg
const HOP_LIFT = 0.38; // fraction of a cell the piece lifts at mid-move
const MOVERS = 5; // pieces that glide on one click
const TILE_TIME = 0.55; // seconds for one square to crossfade
const TILE_SPREAD = 0.5; // seconds of stagger across the board
const BOARD_FADE = 0.5; // seconds for the finished board to hand over to the page
const IMG = '/assets/abstract-05.jpg';
// ---------------------------------------------------------------------------------------------

const boardEl = document.querySelector('[data-board]');
const tilesEl = document.querySelector('[data-tiles]');
const piecesEl = document.querySelector('[data-pieces]');
const viewA = document.querySelector('#club');
const viewB = document.querySelector('#archive');
const resetBtn = document.querySelector('[data-reset]');

let cell = 60;
let busy = false;
const tiles = [];
const pieces = [];
let occ = Array.from({ length: 8 }, () => Array(8).fill(null));
const JUMPS = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];

function buildTiles() {
  tilesEl.innerHTML = '';
  tiles.length = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const tile = document.createElement('div');
      tile.className = `tile ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
      const slice = document.createElement('div');
      slice.className = 'slice';
      slice.style.backgroundImage = `url(${IMG})`;
      slice.style.backgroundPosition = `${(c / 7) * 100}% ${(r / 7) * 100}%`;
      tile.appendChild(slice);
      tilesEl.appendChild(tile);
      tiles.push({ slice, r, c });
    }
  }
}

function place(piece, r, c) {
  piece.r = r;
  piece.c = c;
  occ[r][c] = piece;
  gsap.set(piece.el, { x: c * cell, y: r * cell });
}

function buildPieces() {
  piecesEl.innerHTML = '';
  pieces.length = 0;
  occ = Array.from({ length: 8 }, () => Array(8).fill(null));
  const backBlack = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'];
  const backWhite = ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖'];
  const add = (r, c, glyph, side) => {
    const el = document.createElement('div');
    el.className = `piece ${side}`;
    const glyphEl = document.createElement('span');
    glyphEl.className = 'glyph';
    glyphEl.textContent = glyph;
    el.appendChild(glyphEl);
    piecesEl.appendChild(el);
    const piece = { el, glyph: glyphEl, r, c, homeR: r, homeC: c, side };
    pieces.push(piece);
    place(piece, r, c);
  };
  for (let c = 0; c < 8; c++) {
    add(0, c, backBlack[c], 'black');
    add(1, c, '♟', 'black');
    add(6, c, '♙', 'white');
    add(7, c, backWhite[c], 'white');
  }
}

function layout() {
  const size = Math.min(window.innerHeight * 0.74, window.innerWidth * 0.46, 640);
  boardEl.style.width = `${size}px`;
  boardEl.style.height = `${size}px`;
  cell = size / 8;
  pieces.forEach((p) => {
    p.el.style.width = `${cell}px`;
    p.el.style.height = `${cell}px`;
    p.glyph.style.fontSize = `${Math.round(cell * 0.64)}px`;
    gsap.set(p.el, { x: p.c * cell, y: p.r * cell });
  });
}

function runTransition(clicked) {
  busy = true;
  // pick the clicked piece plus a few companions
  const chosen = [clicked];
  const pool = pieces.filter((p) => p !== clicked);
  while (chosen.length < MOVERS && pool.length) {
    chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  // knight moves
  for (const p of chosen) {
    const opts = JUMPS.map(([dr, dc]) => ({ r: p.r + dr, c: p.c + dc })).filter(
      (o) => o.r >= 0 && o.r < 8 && o.c >= 0 && o.c < 8 && occ[o.r][o.c] === null
    );
    if (!opts.length) continue;
    const t = opts[Math.floor(Math.random() * opts.length)];
    occ[t.r][t.c] = p;
    occ[p.r][p.c] = null;
    const dRow = t.r - p.r;
    const dCol = t.c - p.c;
    const mid = Math.abs(dRow) > Math.abs(dCol) ? { r: t.r, c: p.c } : { r: p.r, c: t.c };
    gsap
      .timeline()
      .to(p.el, { x: mid.c * cell, y: mid.r * cell, duration: MOVE_LONG, ease: 'power2.out' }, 0)
      .to(p.el, { x: t.c * cell, y: t.r * cell, duration: MOVE_SHORT, ease: 'power2.inOut' }, MOVE_LONG);
    gsap.to(p.glyph, { yPercent: -HOP_LIFT * 100, duration: MOVE_LONG, ease: 'power2.out' });
    gsap.to(p.glyph, { yPercent: 0, duration: MOVE_SHORT, ease: 'power2.in', delay: MOVE_LONG });
    p.r = t.r;
    p.c = t.c;
  }
  // the squares dissolve into the next view, spreading out from the clicked square
  const maxD = Math.hypot(7, 7);
  tiles.forEach((t) => {
    const d = Math.hypot(t.r - clicked.r, t.c - clicked.c) / maxD;
    gsap.to(t.slice, { opacity: 1, duration: TILE_TIME, ease: 'power1.inOut', delay: d * TILE_SPREAD });
  });
  gsap.to('.piece', { autoAlpha: 0, duration: 0.35, delay: 0.6 });
  const handover = TILE_SPREAD + TILE_TIME + 0.15;
  gsap
    .timeline({ delay: handover, onComplete: () => { busy = false; } })
    .fromTo(
      '#archive .panel',
      { y: 26, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.65, ease: 'power2.out' },
      0
    )
    .to(viewB, { autoAlpha: 1, duration: BOARD_FADE, ease: 'power1.inOut' }, 0.05)
    .to(viewA, { autoAlpha: 0, duration: BOARD_FADE, ease: 'power1.inOut' }, 0.05);
}

boardEl.addEventListener('click', (event) => {
  if (busy) return;
  const rect = boardEl.getBoundingClientRect();
  const bx = event.clientX - rect.left;
  const by = event.clientY - rect.top;
  let mover = pieces[0];
  let best = Infinity;
  for (const p of pieces) {
    const d = Math.hypot(p.c * cell + cell / 2 - bx, p.r * cell + cell / 2 - by);
    if (d < best) {
      best = d;
      mover = p;
    }
  }
  runTransition(mover);
});

resetBtn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  gsap
    .timeline({ onComplete: () => { busy = false; } })
    .to(viewB, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 0)
    .to(viewA, { autoAlpha: 1, duration: 0.45, ease: 'power1.in' }, 0)
    .add(() => {
      tiles.forEach((t) => gsap.set(t.slice, { opacity: 0 }));
      occ = Array.from({ length: 8 }, () => Array(8).fill(null));
      pieces.forEach((p) => {
        gsap.set(p.el, { x: p.homeC * cell, y: p.homeR * cell, autoAlpha: 1 });
        gsap.set(p.glyph, { yPercent: 0 });
        occ[p.homeR][p.homeC] = p;
        p.r = p.homeR;
        p.c = p.homeC;
      });
    }, 0.5);
});

buildTiles();
buildPieces();
layout();
window.addEventListener('resize', layout);
gsap.from(boardEl, { autoAlpha: 0, y: 22, duration: 0.7, ease: 'power2.out' });
