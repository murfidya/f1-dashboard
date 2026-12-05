import { api } from '../api.js';
import { swap, animateIn } from '../motion.js';
import { esc, fmt } from '../ui.js';

const BOARDS = [
  ['driver_wins', 'Race wins', 'wins', 'driver'],
  ['driver_titles', 'World titles', 'titles', 'driver'],
  ['driver_poles', 'Pole positions', 'poles', 'driver'],
  ['driver_podiums', 'Podiums', 'podiums', 'driver'],
  ['driver_points', 'Career points', 'points', 'driver'],
  ['team_wins', 'Team wins', 'wins', 'team'],
  ['team_titles', 'Team titles', 'titles', 'team'],
];

function board(rec, [key, , field, kind]) {
  const list = rec[key];
  const max = Math.max(1, ...list.map((x) => x[field]));
  return list.map((x, i) => {
    const name = kind === 'driver' ? `${x.forename} ${x.surname}` : x.name;
    const href = kind === 'driver' ? `#/driver/${x.driverId}` : `#/team/${x.constructorId}`;
    return `<a class="srow" href="${href}" style="--c:${x.color || '#e10600'}">
      <span class="pos">${i + 1}</span><span class="bar-c"></span>
      <span class="who"><b>${esc(name)}</b></span>
      <span class="meter"><i style="--w:${(x[field] / max).toFixed(3)}"></i></span>
      <span class="pts"><span data-count="${x[field]}" data-dec="${x[field] % 1 ? 1 : 0}">${fmt(x[field], 1)}</span></span></a>`;
  }).join('');
}

export async function records(_, root) {
  const rec = await api('/records');
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>All-time</p>
    <h1 class="big" data-reveal>Records</h1>
    <div class="tabs wrapx" data-reveal>${BOARDS.map((b, i) => `<button data-i="${i}" class="${i ? '' : 'on'}">${b[1]}</button>`).join('')}</div>
    <div class="panel"><div id="board">${board(rec, BOARDS[0])}</div></div>
  </section>`;
  root.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    root.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    swap(root.querySelector('#board'), board(rec, BOARDS[+b.dataset.i]), (el) => animateIn(el));
  });
}
