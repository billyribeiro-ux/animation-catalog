/**
 * Spotlight radial border.
 * Updates local pointer coordinates (--mx, --my) on all four dark bento cards simultaneously,
 * so each card's border-only radial mask illuminates strictly along the corners and edges
 * closest to the pointer — even when the pointer sits in the gutter between cards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPOTLIGHT_RADIUS = 340; // px radius of the radial border illumination
const BORDER_WIDTH = 2; // px thickness of the crisp illuminated border rim
const GLOW_PRIMARY = '#5ce1ff';
const GLOW_SECONDARY = '#7c6cff';
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--spot-r', `${SPOTLIGHT_RADIUS}px`);
root.style.setProperty('--border-w', `${BORDER_WIDTH}px`);

const bento = document.querySelector('[data-bento]');
const cards = [...document.querySelectorAll('[data-card]')];

function updateSpotlight(clientX, clientY) {
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${(clientX - rect.left).toFixed(1)}px`);
    card.style.setProperty('--my', `${(clientY - rect.top).toFixed(1)}px`);
    card.style.setProperty('--glow', '1');
  }
}

function clearSpotlight() {
  for (let i = 0; i < cards.length; i++) {
    cards[i].style.setProperty('--glow', '0');
  }
}

bento.addEventListener('pointermove', (event) => {
  updateSpotlight(event.clientX, event.clientY);
});

bento.addEventListener('pointerleave', clearSpotlight);
