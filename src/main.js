import { duration } from './duration.js';

for (const el of document.querySelectorAll('[data-since]')) {
  el.textContent = duration(el.dataset.since, null);
}

const root = document.documentElement;
const picker = document.querySelector('.theme');
picker.querySelector(`[value="${root.dataset.theme ?? 'system'}"]`).checked = true;

picker.addEventListener('change', ({ target }) => {
  if (target.value === 'system') delete root.dataset.theme;
  else root.dataset.theme = target.value;
  try {
    localStorage.setItem('theme', target.value);
  } catch {
    // Storage can be blocked; the choice still applies to this visit.
  }
});
picker.hidden = false;

const dialog = document.querySelector('#card');
const front = dialog.querySelector('.front');
const back = dialog.querySelector('.back');
const flip = dialog.querySelector('[data-flip]');

// The side facing away is inert, so it can't be tabbed to or read out.
const showSide = (side) => {
  dialog.dataset.side = side;
  front.inert = side === 'back';
  back.inert = side === 'front';
  flip.textContent = side === 'front' ? 'Show back' : 'Show front';
};

flip.addEventListener('click', () => showSide(dialog.dataset.side === 'front' ? 'back' : 'front'));
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

const openCard = document.querySelector('.card-open');
openCard.addEventListener('click', () => {
  showSide('front');
  dialog.showModal();
});
openCard.hidden = false;
