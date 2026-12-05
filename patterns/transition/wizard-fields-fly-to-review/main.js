/**
 * Fields fly to review. A booking wizard's completed fields live in the form below the
 * review card; clicking Next captures a Flip state, reparents each field into the review
 * list and folds the form away, so the entries fly up and assemble into the review card.
 * Edit reverses the move, so the step can be replayed.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.5; // seconds each field's flight takes
const STAGGER = 0.1; // seconds between moving pieces
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('[data-panel]');
const form = document.querySelector('[data-form]');
const review = document.querySelector('[data-review]');
const rlist = document.querySelector('[data-rlist]');
const actions = document.querySelector('[data-actions]');
const nextBtn = document.querySelector('[data-next]');
const confirmBtn = document.querySelector('[data-confirm]');
const fields = [...document.querySelectorAll('[data-field]')];
const slots = [...document.querySelectorAll('.slot')];
const stepEls = [...document.querySelectorAll('.step')];
const moving = [...fields, review, form, actions];

let reviewing = false;
let flight = null;

const setStep = (n) => {
  stepEls.forEach((el, i) => {
    const idx = i + 1;
    el.classList.toggle('on', idx === n);
    el.classList.toggle('done', idx < n);
    el.querySelector('i').textContent = idx < n ? '✓' : String(idx);
  });
};

const goReview = () => {
  reviewing = true;
  if (flight) flight.kill();
  const state = Flip.getState(moving);
  slots.forEach((s) => s.remove());
  fields.forEach((f) => rlist.appendChild(f));
  panel.classList.add('reviewing');
  setStep(2);
  confirmBtn.style.display = '';
  nextBtn.textContent = 'Edit details';
  flight = Flip.from(state, { duration: FLIGHT, ease: EASE, stagger: STAGGER, absolute: true, scale: false });
};

const goBack = () => {
  reviewing = false;
  if (flight) flight.kill();
  const state = Flip.getState(moving);
  fields.forEach((f) => form.appendChild(f));
  slots.forEach((s) => rlist.appendChild(s));
  panel.classList.remove('reviewing');
  setStep(1);
  confirmBtn.style.display = 'none';
  nextBtn.textContent = 'Review trip →';
  flight = Flip.from(state, { duration: FLIGHT, ease: EASE, stagger: STAGGER, absolute: true, scale: false });
};

nextBtn.addEventListener('click', () => (reviewing ? goBack() : goReview()));
