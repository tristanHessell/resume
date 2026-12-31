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
