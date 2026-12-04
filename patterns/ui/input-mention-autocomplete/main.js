/**
 * Inline mention autocomplete. Typing @ in the note opens a mention menu anchored to the
 * caret (measured with a hidden mirror of the textarea's text); it filters as the query
 * grows. Picking a teammate — click or Enter — replaces the @query with the full name,
 * which the backdrop layer behind the transparent-text textarea renders as a highlighted
 * token that pops into place. The textarea text stays selectable and search-friendly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MENU_WIDTH = 268; // px, must match the CSS .menu width
const POP_TIME = 0.5; // seconds for the inserted token to pop
// ---------------------------------------------------------------------------------------------

const PEOPLE = [
  { name: 'Ana Ruiz', role: 'Design lead', color: '#b34517' },
  { name: 'Andrei Pop', role: 'Engineering', color: '#3d6ae0' },
  { name: 'April Park', role: 'Research', color: '#7a4fb0' },
  { name: 'Anton Reed', role: 'Support', color: '#2e7d5b' },
  { name: 'Mara Voss', role: 'Engineering', color: '#46628c' },
  { name: 'Jonas Belt', role: 'Product', color: '#c29030' },
];

const note = document.querySelector('[data-note]');
const backdrop = document.querySelector('[data-backdrop]');
const menu = document.querySelector('[data-menu]');
const mlist = document.querySelector('[data-mlist]');
const editor = document.querySelector('[data-editor]');
const mirror = document.querySelector('[data-mirror]');

note.value =
  'Shipping the billing cleanup today — the payments list feels much faster.\n\n' +
  'Still need a call on the pricing page copy before Friday.';

let open = false;
let items = [];
let active = 0;
let queryStart = 0;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TOKEN_RE = new RegExp('@(' + PEOPLE.map((p) => p.name).join('|') + ')', 'g');

function renderBackdrop() {
  let html = esc(note.value).replace(TOKEN_RE, '<span class="token" data-name="$1">@$1</span>');
  if (note.value.endsWith('\n')) html += '\u200b';
  backdrop.innerHTML = html;
  backdrop.scrollTop = note.scrollTop;
}

// Measure the caret by copying the text up to it into the hidden mirror and marking the end.
function caretPoint() {
  mirror.textContent = note.value.slice(0, note.selectionStart);
  const mark = document.createElement('span');
  mark.textContent = '\u200b';
  mirror.appendChild(mark);
  return { left: mark.offsetLeft, top: mark.offsetTop };
}

function placeMenu() {
  const point = caretPoint();
  const lineH = parseFloat(getComputedStyle(note).lineHeight);
  const left = Math.max(8, Math.min(point.left, editor.clientWidth - MENU_WIDTH - 8));
  let top = point.top + lineH + 6;
  const maxTop = editor.clientHeight - menu.offsetHeight - 12;
  if (top > maxTop) top = Math.max(4, point.top - menu.offsetHeight - 6);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function renderMenu() {
  mlist.innerHTML = items
    .map(
      (p, i) =>
        `<button class="mitem${i === active ? ' active' : ''}" data-index="${i}" type="button">` +
        `<span class="mav" style="background:${p.color}">${esc(p.name.split(' ').map((w) => w[0]).join(''))}</span>` +
        `<span><b>${esc(p.name)}</b><small>${esc(p.role)}</small></span>` +
        `<span class="key">↵</span></button>`
    )
    .join('');
}

function closeMenu() {
  if (!open) return;
  open = false;
  menu.hidden = true;
}

function refreshMenu() {
  const caret = note.selectionStart;
  const before = note.value.slice(0, caret);
  const match = before.match(/@([\w]*)$/);
  if (!match) {
    closeMenu();
    return;
  }
  queryStart = caret - match[0].length;
  const q = match[1].toLowerCase();
  items = PEOPLE.filter(
    (p) => p.name.toLowerCase().startsWith(q) || p.role.toLowerCase().startsWith(q)
  );
  if (!items.length) {
    closeMenu();
    return;
  }
  active = 0;
  renderMenu();
  if (!open) {
    open = true;
    menu.hidden = false;
    gsap.fromTo(menu, { autoAlpha: 0, y: 8, scale: 0.98 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, ease: 'power3.out' });
  }
  placeMenu();
}

function choose(index) {
  const person = items[index];
  if (!person) return;
  const caret = note.selectionStart;
  const before = note.value.slice(0, queryStart).replace(/@[\w]*$/, '');
  const after = note.value.slice(caret);
  note.value = `${before}@${person.name} ${after}`;
  const pos = before.length + person.name.length + 2;
  note.setSelectionRange(pos, pos);
  closeMenu();
  renderBackdrop();
  const tokens = backdrop.querySelectorAll('.token');
  const token = tokens[tokens.length - 1];
  if (token) gsap.fromTo(token, { scale: 0.55 }, { scale: 1, duration: POP_TIME, ease: 'back.out(3)' });
  note.focus();
}

note.addEventListener('input', () => {
  renderBackdrop();
  refreshMenu();
});
note.addEventListener('scroll', () => {
  backdrop.scrollTop = note.scrollTop;
  if (open) placeMenu();
});
note.addEventListener('keydown', (event) => {
  if (!open) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    active = (active + 1) % items.length;
    renderMenu();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    active = (active - 1 + items.length) % items.length;
    renderMenu();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    choose(active);
  } else if (event.key === 'Escape') {
    closeMenu();
  }
});
mlist.addEventListener('mousedown', (event) => {
  const button = event.target.closest('[data-index]');
  if (button) {
    event.preventDefault();
    choose(parseInt(button.dataset.index, 10));
  }
});
note.addEventListener('blur', () => {
  setTimeout(closeMenu, 140);
});
window.addEventListener('resize', () => {
  if (open) placeMenu();
});

renderBackdrop();
