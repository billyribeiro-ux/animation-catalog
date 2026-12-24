/**
 * Letters open into a gallery.
 *
 * Each letter of the display word is its own element filled with a different photograph
 * through background-clip: text — text as a clip. On click the word swells: every letter
 * first widens in place (the letters knit inward so nothing runs off the frame edge),
 * then each letter-clip is flown, still letter-shaped and image-filled, onto the rect of
 * its own grid cell, where it crossfades into that cell's rectangular image and a caption.
 * The gallery's header and captions arrive as the last letters land. "Back to the word"
 * reassembles the letters.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIDEN_SCALE = 1.32; // how far a letter stretches in the first swell
const KNIT = 0.17; // share of its width a letter shifts inward while swelling
const WIDEN_T = 0.4; // seconds of the swell
const FLY_T = 0.85; // seconds a letter spends travelling to its cell
const STAGGER = 0.05; // seconds between letters
// -------------------------------------------------------------------------------------------

const glyphs = [...document.querySelectorAll('.glyph')];
const cellimgs = [...document.querySelectorAll('.cellimg')];
const tilesLayer = document.querySelector('[data-tiles]');
const chrome = [...document.querySelectorAll('[data-chrome]')];
const gbar = document.querySelector('[data-gbar]');
const captions = [...document.querySelectorAll('.cell figcaption')];
const openBtn = document.querySelector('.open-gallery');
const backBtn = document.querySelector('.back-cta');

let tl = null;
let tiles = [];

gsap.set(gbar, { autoAlpha: 0, y: 10 });
gsap.set(captions, { autoAlpha: 0, y: 10 });

function buildTiles() {
  clearTiles();
  tiles = cellimgs.map((img) => {
    const r = img.getBoundingClientRect();
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.backgroundImage = getComputedStyle(img).backgroundImage;
    gsap.set(tile, {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      autoAlpha: 0,
    });
    tilesLayer.appendChild(tile);
    return tile;
  });
}

function clearTiles() {
  tiles.forEach((tile) => tile.remove());
  tiles = [];
}

function open() {
  if (tl) tl.kill();
  buildTiles();

  const rects = glyphs.map((g) => g.getBoundingClientRect());
  const cells = cellimgs.map((img) => img.getBoundingClientRect());

  tl = gsap.timeline();
  tl.to(chrome, { autoAlpha: 0, y: -8, duration: 0.28, ease: 'power2.out' }, 0.1);

  glyphs.forEach((g, i) => {
    const r = rects[i];
    const c = cells[i];
    const at = 0.12 + i * STAGGER;
    // 1 — the swell: the letter widens, knitting inward so the word keeps its width
    tl.to(
      g,
      { scaleX: WIDEN_SCALE, x: (2.5 - i) * KNIT * r.width, duration: WIDEN_T, ease: 'power2.out' },
      at
    );
    // 2 — the flight: the letter-clip travels to its cell, stretching to the cell's rect
    const fly = at + WIDEN_T * 0.8;
    tl.to(
      g,
      {
        x: c.left + c.width / 2 - (r.left + r.width / 2),
        y: c.top + c.height / 2 - (r.top + r.height / 2),
        scaleX: c.width / r.width,
        scaleY: c.height / r.height,
        duration: FLY_T,
        ease: 'power3.inOut',
      },
      fly
    );
    // 3 — the landing: crossfade the letter-shaped clip into the cell's rectangular image
    tl.to(tiles[i], { autoAlpha: 1, duration: 0.12, ease: 'none' }, fly + FLY_T - 0.1);
    tl.to(g, { autoAlpha: 0, duration: 0.1, ease: 'none' }, fly + FLY_T + 0.02);
  });

  tl.to(gbar, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 1.0);
  tl.to(captions, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.04, ease: 'power2.out' }, 1.3);
}

function close() {
  if (tl) tl.kill();
  tl = null;
  gsap.to(tiles, { autoAlpha: 0, duration: 0.2, ease: 'none' });
  gsap.to([gbar, ...captions], { autoAlpha: 0, y: 10, duration: 0.25, ease: 'power2.in' });
  gsap.to(glyphs, {
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    autoAlpha: 1,
    duration: 0.6,
    ease: 'power3.inOut',
    delay: 0.1,
  });
  gsap.to(chrome, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out', delay: 0.3 });
}

openBtn.addEventListener('click', open);
backBtn.addEventListener('click', close);

// A resize after a flight would leave letters mapped to stale boxes: fall back to rest.
window.addEventListener('resize', () => {
  if (tl) tl.kill();
  tl = null;
  clearTiles();
  gsap.set(glyphs, { x: 0, y: 0, scaleX: 1, scaleY: 1, autoAlpha: 1 });
  gsap.set(chrome, { autoAlpha: 1, y: 0 });
  gsap.set(gbar, { autoAlpha: 0, y: 10 });
  gsap.set(captions, { autoAlpha: 0, y: 10 });
});
