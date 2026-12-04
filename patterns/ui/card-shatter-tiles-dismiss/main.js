/**
 * Tile shatter on dismiss. The card is sliced into a grid of tiles, each holding a clipped
 * clone of the real card shifted into place; the original is hidden and the tiles tumble
 * away with a delay that radiates from the dismiss button, then the slot collapses into an
 * undo strip. Undo restores the card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // tiles across
const ROWS = 4; // tiles down
const DELAY_SPREAD = 0.55; // seconds between the nearest tile leaving and the farthest
const FLIGHT = 1.15; // base seconds a tile travels
const FADE_T = 0.55; // seconds each tile fades out
const COLLAPSE_AT = 2.2; // seconds after dismiss when the slot collapses to the undo strip
const TOSS = 90; // px of extra downward pull on every tile
// ---------------------------------------------------------------------------------------------

function bumpCount(delta) {
  const count = document.querySelector('[data-count]');
  const n = Math.max(0, parseInt(count.textContent, 10) + delta);
  count.textContent = `${n} open`;
  gsap.fromTo(count, { autoAlpha: 0.35 }, { autoAlpha: 1, duration: 0.4 });
}

document.querySelectorAll('[data-card]').forEach((card) => {
  const inner = card.querySelector('.inner');
  const dismissBtn = card.querySelector('[data-dismiss]');
  const undoWrap = card.querySelector('[data-undo]');
  const undoLabel = card.querySelector('[data-undo-label]');
  const undoBtn = card.querySelector('[data-undo-btn]');
  const fullHeight = card.offsetHeight;
  let state = 'idle';

  dismissBtn.addEventListener('click', (event) => {
    if (state !== 'idle') return;
    state = 'shattered';
    const box = card.getBoundingClientRect();
    const click = { x: event.clientX - box.left, y: event.clientY - box.top };

    // Slice the card: each tile clips a full-size clone of the card shifted into place.
    const overlay = document.createElement('div');
    overlay.className = 'shatter';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none;';
    const tiles = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const tile = document.createElement('div');
        tile.style.cssText =
          `position:absolute;left:${(col * 100) / COLS}%;top:${(row * 100) / ROWS}%;` +
          `width:${100 / COLS}%;height:${100 / ROWS}%;overflow:hidden;will-change:transform;`;
        const piece = document.createElement('div');
        piece.className = 'tilepiece';
        piece.style.cssText =
          `position:absolute;left:${-(col * box.width) / COLS}px;top:${-(row * box.height) / ROWS}px;` +
          `width:${box.width}px;height:${box.height}px;`;
        piece.appendChild(inner.cloneNode(true));
        tile.appendChild(piece);
        overlay.appendChild(tile);
        const cx = ((col + 0.5) * box.width) / COLS;
        const cy = ((row + 0.5) * box.height) / ROWS;
        tiles.push({
          tile,
          dx: (cx - box.width / 2) / (box.width / 2),
          dy: (cy - box.height / 2) / (box.height / 2),
          delay: (Math.hypot(cx - click.x, cy - click.y) / Math.hypot(box.width, box.height)) * DELAY_SPREAD,
        });
      }
    }
    card.appendChild(overlay);
    card.classList.add('is-shattering');
    gsap.set(inner, { autoAlpha: 0 });

    tiles.forEach(({ tile, dx, dy, delay }) => {
      gsap.to(tile, {
        x: dx * (70 + Math.random() * 80) + (Math.random() - 0.5) * 46,
        y: dy * (46 + Math.random() * 60) + TOSS + Math.random() * 70,
        rotation: (Math.random() - 0.5) * 210,
        duration: FLIGHT * (0.82 + Math.random() * 0.36),
        delay,
        ease: 'power2.in',
      });
      gsap.to(tile, { autoAlpha: 0, duration: FADE_T, delay: delay + FLIGHT * 0.55, ease: 'power1.in' });
    });

    undoLabel.textContent = `Dismissed — ${inner.querySelector('h2').textContent}`;
    gsap.delayedCall(COLLAPSE_AT, () => {
      if (state !== 'shattered') return;
      overlay.remove();
      card.classList.remove('is-shattering');
      card.classList.add('is-dismissed');
      gsap.to(card, { height: 56, duration: 0.5, ease: 'power3.inOut' });
      gsap.to(undoWrap, { autoAlpha: 1, duration: 0.35, delay: 0.2 });
      bumpCount(-1);
    });
  });

  undoBtn.addEventListener('click', () => {
    if (state !== 'shattered') return;
    state = 'idle';
    gsap.to(undoWrap, { autoAlpha: 0, duration: 0.2 });
    gsap.to(card, {
      height: fullHeight,
      duration: 0.5,
      ease: 'power3.inOut',
      onComplete: () => {
        card.classList.remove('is-dismissed');
        gsap.set(inner, { autoAlpha: 1 });
      },
    });
    bumpCount(1);
  });
});
