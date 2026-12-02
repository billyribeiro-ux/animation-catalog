/**
 * Hover fill blocks: each card mounts a tiled grid of square/rectangular fill blocks.
 * Pointer entry finds the nearest cell to the cursor and staggers the block grid outward
 * from that index; leaving staggers the matrix back to zero from the exit cell.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOCK_DURATION = 0.38; // seconds for an individual block to pop into place
const STAGGER_AMOUNT = 0.72; // total stagger span across the grid on enter
const LEAVE_DURATION = 0.3; // seconds per block on exit
const LEAVE_STAGGER = 0.48; // total stagger span on exit
const ENTER_EASE = 'power3.out';
const LEAVE_EASE = 'power2.in';
const BLOCK_TONES = ['#f2b705', '#f5be18', '#eab004', '#f7c52b'];
// ---------------------------------------------------------------------------------------------

function cellIndexFromEvent(event, card, cols, rows) {
  const rect = card.getBoundingClientRect();
  const nx = Math.max(0, Math.min(0.999, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(0.999, (event.clientY - rect.top) / rect.height));
  const col = Math.floor(nx * cols);
  const row = Math.floor(ny * rows);
  return row * cols + col;
}

document.querySelectorAll('[data-card]').forEach((card) => {
  const cols = Number(card.dataset.cols) || 6;
  const rows = Number(card.dataset.rows) || 3;
  const grid = card.querySelector('[data-blocks]');
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

  const fills = [];
  for (let i = 0; i < cols * rows; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const fill = document.createElement('div');
    fill.className = 'cell-fill';
    fill.style.background = BLOCK_TONES[(i + Math.floor(i / cols)) % BLOCK_TONES.length];
    cell.appendChild(fill);
    grid.appendChild(cell);
    fills.push(fill);
  }

  let blockTween = null;

  card.addEventListener('pointerenter', (event) => {
    const from = cellIndexFromEvent(event, card, cols, rows);
    blockTween?.kill();
    blockTween = gsap.to(fills, {
      scale: 1.02,
      opacity: 1,
      duration: BLOCK_DURATION,
      ease: ENTER_EASE,
      stagger: {
        amount: STAGGER_AMOUNT,
        grid: [rows, cols],
        from,
      },
    });
  });

  card.addEventListener('pointerleave', (event) => {
    const from = cellIndexFromEvent(event, card, cols, rows);
    blockTween?.kill();
    blockTween = gsap.to(fills, {
      scale: 0,
      opacity: 0,
      duration: LEAVE_DURATION,
      ease: LEAVE_EASE,
      stagger: {
        amount: LEAVE_STAGGER,
        grid: [rows, cols],
        from,
      },
    });
  });
});
