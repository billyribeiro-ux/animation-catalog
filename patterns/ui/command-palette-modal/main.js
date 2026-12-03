/**
 * Dark keyboard-first command palette modal with spring scale open/close,
 * live substring filtering, staggered row transitions, and a gliding active highlight pill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 0.55; // seconds for the palette spring entrance
const OPEN_EASE = 'back.out(1.45)'; // spring curve for modal open
const HIGHLIGHT_DURATION = 0.28; // seconds for active row highlight pill glide
const FILTER_STAGGER = 0.04; // seconds between filtered row entrances
const COMMANDS = [
  { id: 'deploy-prod', code: 'DP', title: 'Deploy Production', sub: 'Promote release v4.18.2 to 14 edge regions', tag: 'Release', keys: ['G', 'P'] },
  { id: 'deploy-preview', code: 'PV', title: 'Deploy Preview Branch', sub: 'Create ephemeral staging URL for current PR', tag: 'Release', keys: ['G', 'B'] },
  { id: 'deploy-rollback', code: 'RB', title: 'Deploy Rollback Snapshot', sub: 'Revert cluster traffic to v4.18.1 immediately', tag: 'Safety', keys: ['G', 'R'] },
  { id: 'logs-tail', code: 'LG', title: 'Stream Runtime Logs', sub: 'Attach live stdout across active worker pods', tag: 'Inspect', keys: ['L', 'T'] },
  { id: 'env-rotate', code: 'KY', title: 'Rotate Secret Keys', sub: 'Cycle API signing tokens with zero downtime', tag: 'Security', keys: ['S', 'K'] },
  { id: 'cache-purge', code: 'CP', title: 'Purge Global CDN Cache', sub: 'Invalidate static assets and edge routes', tag: 'Edge', keys: ['C', 'X'] },
  { id: 'team-invite', code: 'TM', title: 'Invite Collaborator', sub: 'Send workspace role invite via SSO', tag: 'Team', keys: ['T', 'I'] },
];
// ---------------------------------------------------------------------------------------------

const backdrop = document.querySelector('[data-backdrop]');
const palette = document.querySelector('[data-palette]');
const openBtn = document.querySelector('[data-open-btn]');
const input = document.querySelector('[data-cmd-input]');
const list = document.querySelector('[data-list]');
const highlight = document.querySelector('[data-highlight]');
const countEl = document.querySelector('[data-count]');
const groupLabel = document.querySelector('[data-group-label]');
const previewTitle = document.querySelector('[data-preview-title]');
const previewDesc = document.querySelector('[data-preview-desc]');
const statusEl = document.querySelector('[data-status]');

let isOpen = true;
let activeIndex = 0;
let filtered = [...COMMANDS];
let rowTween = null;

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function highlightMatch(text, query) {
  const safe = escapeHtml(text);
  if (!query) return safe;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return safe;
  const before = escapeHtml(text.slice(0, idx));
  const match = escapeHtml(text.slice(idx, idx + query.length));
  const after = escapeHtml(text.slice(idx + query.length));
  return `${before}<mark>${match}</mark>${after}`;
}

function moveHighlight(instant = false) {
  const rows = list.querySelectorAll('.row');
  rows.forEach((row, idx) => row.classList.toggle('is-active', idx === activeIndex));
  const target = rows[activeIndex];
  if (!target) {
    gsap.to(highlight, { autoAlpha: 0, duration: 0.15 });
    return;
  }
  const top = target.offsetTop + list.offsetTop;
  const height = target.offsetHeight;
  if (instant) {
    gsap.set(highlight, { y: top, height, autoAlpha: 1 });
  } else {
    gsap.to(highlight, {
      y: top,
      height,
      autoAlpha: 1,
      duration: HIGHLIGHT_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }
  const cmd = filtered[activeIndex];
  if (cmd) {
    previewTitle.textContent = cmd.title;
    previewDesc.textContent = cmd.sub;
  }
}

function renderList(query = '', animate = false) {
  const q = query.trim().toLowerCase();
  filtered = q
    ? COMMANDS.filter((c) => `${c.title} ${c.sub} ${c.tag}`.toLowerCase().includes(q))
    : [...COMMANDS];

  activeIndex = 0;
  countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'result' : 'commands'}`;
  groupLabel.textContent = q ? `Matching "${query.trim()}"` : 'Suggested Actions';
  statusEl.textContent = q ? `Filtered · ${filtered.length} of ${COMMANDS.length}` : 'Ready';

  list.innerHTML = filtered
    .map(
      (cmd, idx) => `
      <li class="row${idx === 0 ? ' is-active' : ''}" data-idx="${idx}">
        <div class="row-left">
          <span class="row-badge">${cmd.code}</span>
          <div class="row-text">
            <span class="row-title">${highlightMatch(cmd.title, query.trim())}</span>
            <span class="row-sub">${escapeHtml(cmd.sub)}</span>
          </div>
        </div>
        <div class="row-right">
          <span class="tag">${cmd.tag}</span>
          ${cmd.keys.map((k) => `<kbd class="kbd">${k}</kbd>`).join('')}
        </div>
      </li>`
    )
    .join('');

  if (rowTween) rowTween.kill();
  const rows = list.querySelectorAll('.row');
  if (animate && rows.length) {
    rowTween = gsap.fromTo(
      rows,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.28, stagger: FILTER_STAGGER, ease: 'power2.out' }
    );
  }
  moveHighlight(!animate);
}

function openPalette() {
  if (isOpen) return;
  isOpen = true;
  gsap.set(backdrop, { display: 'grid' });
  gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'power2.out' });
  gsap.fromTo(
    palette,
    { scale: 0.9, y: 18, opacity: 0 },
    { scale: 1, y: 0, opacity: 1, duration: OPEN_DURATION, ease: OPEN_EASE }
  );
  input.focus();
}

function closePalette() {
  if (!isOpen) return;
  isOpen = false;
  gsap.to(palette, { scale: 0.93, y: 12, opacity: 0, duration: 0.2, ease: 'power2.in' });
  gsap.to(backdrop, {
    opacity: 0,
    duration: 0.22,
    ease: 'power2.in',
    onComplete: () => gsap.set(backdrop, { display: 'none' }),
  });
}

input.addEventListener('focus', () => {
  gsap.fromTo(
    palette,
    { scale: 0.985 },
    { scale: 1, duration: 0.35, ease: OPEN_EASE, overwrite: 'auto' }
  );
});

input.addEventListener('input', (e) => {
  renderList(e.target.value, true);
});

list.addEventListener('pointerover', (e) => {
  const row = e.target.closest('.row');
  if (!row) return;
  const idx = Number(row.dataset.idx);
  if (!Number.isNaN(idx) && idx !== activeIndex) {
    activeIndex = idx;
    moveHighlight(false);
  }
});

list.addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (!row) return;
  const cmd = filtered[Number(row.dataset.idx)];
  if (cmd) {
    statusEl.textContent = `Executed: ${cmd.title}`;
    gsap.fromTo(highlight, { scale: 0.98 }, { scale: 1, duration: 0.3, ease: 'back.out(2)' });
  }
});

openBtn.addEventListener('click', openPalette);
backdrop.addEventListener('click', (e) => {
  if (e.target === backdrop) closePalette();
});

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    isOpen ? closePalette() : openPalette();
    return;
  }
  if (!isOpen) return;
  if (e.key === 'Escape') {
    closePalette();
  } else if (e.key === 'ArrowDown' && filtered.length) {
    e.preventDefault();
    activeIndex = (activeIndex + 1) % filtered.length;
    moveHighlight(false);
  } else if (e.key === 'ArrowUp' && filtered.length) {
    e.preventDefault();
    activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
    moveHighlight(false);
  } else if (e.key === 'Enter' && filtered[activeIndex]) {
    statusEl.textContent = `Executed: ${filtered[activeIndex].title}`;
  }
});

renderList('', false);
// Subtle initial spring arrival that settles cleanly before typing starts.
gsap.fromTo(
  palette,
  { scale: 0.92, y: 14, opacity: 0 },
  { scale: 1, y: 0, opacity: 1, duration: OPEN_DURATION, ease: OPEN_EASE }
);
