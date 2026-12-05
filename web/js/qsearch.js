import { api } from './api.js';
import { esc } from './ui.js';

let indexPromise = null;

async function getIndex() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      api('/drivers'), api('/teams'), api('/seasons'), api('/circuits'),
    ]).then(([drivers, teams, seasons, circuits]) => [
      ...seasons.map((s) => ({
        kind: 'Season', label: `${s.year} Season`, sub: s.champion ? `Champion: ${s.champion}` : `${s.races} races`,
        href: `#/season/${s.year}`, q: `${s.year} ${s.champion || ''}`.toLowerCase(),
      })),
      ...drivers.map((d) => ({
        kind: 'Driver', label: `${d.forename} ${d.surname}`, sub: `${d.wins} wins · ${d.first_year ?? '–'}–${d.last_year ?? '–'}`,
        href: `#/driver/${d.driverId}`, q: `${d.forename} ${d.surname} ${d.code || ''}`.toLowerCase(),
      })),
      ...teams.map((t) => ({
        kind: 'Team', label: t.name, sub: `${t.wins} wins · ${t.first_year}–${t.last_year}`,
        href: `#/team/${t.constructorId}`, q: t.name.toLowerCase(),
      })),
      ...circuits.map((c) => ({
        kind: 'Circuit', label: c.name, sub: `${c.location}, ${c.country}`,
        href: '#/circuits', q: `${c.name} ${c.country} ${c.location}`.toLowerCase(),
      })),
    ]);
  }
  return indexPromise;
}

export function initQuickSearch() {
  const modal = document.getElementById('qsearch');
  const input = document.getElementById('qinput');
  const list = document.getElementById('qlist');
  const openBtn = document.getElementById('qopen');
  if (!modal || !input || !list) return;

  let active = 0, items = [];
  const close = () => { modal.hidden = true; input.value = ''; };
  const open = () => {
    modal.hidden = false;
    input.focus();
    draw();
  };

  async function draw() {
    const idx = await getIndex();
    const q = input.value.trim().toLowerCase();
    items = (q ? idx.filter((x) => x.q.includes(q)) : idx.slice(0, 12)).slice(0, 12);
    active = 0;
    list.innerHTML = items.length
      ? items.map((x, i) => `<li data-i="${i}" class="${i === 0 ? 'on' : ''}">
          <span class="qkind">${x.kind}</span><b>${esc(x.label)}</b><small>${esc(x.sub)}</small></li>`).join('')
      : '<li class="none">No matches</li>';
  }

  const go = (i) => {
    const it = items[i];
    if (!it) return;
    close();
    location.hash = it.href;
  };

  openBtn?.addEventListener('click', open);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) go(+li.dataset.i);
  });
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); return go(active); }
    else return;
    list.querySelectorAll('li[data-i]').forEach((el, i) => el.classList.toggle('on', i === active));
  });

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      modal.hidden ? open() : close();
    } else if (e.key === 'Escape' && !modal.hidden) {
      close();
    }
  });
}
