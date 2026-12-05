import { api } from '../api.js';
import { store } from '../store.js';
import { swap, countUp, reduced } from '../motion.js';
import { esc, driverRows, teamRows, progressionChart, onLeave, empty } from '../ui.js';

function body(year, st, races, tab) {
  const rows = tab === 'drivers'
    ? (st.drivers.length ? driverRows(st.drivers, { limit: 40 }) : empty('No standings for this season'))
    : (st.constructors.length ? teamRows(st.constructors, { limit: 40 }) : empty('No constructor standings in ' + year));
  const cal = races.map((r) => `
    <a class="cal ${r.has_results ? '' : 'upcoming'}" href="#/race/${r.raceId}" style="--c:${r.color || '#444'}">
      <span class="rd">R${String(r.round).padStart(2, '0')}</span>
      <span class="who"><b>${esc(r.name)}</b><small>${esc(r.circuit)} · ${esc(r.date)}</small></span>
      <span class="win">${r.has_results ? `<b>${esc(r.winner)}</b><small>${esc(r.winner_team || '')}</small>` : '<small>No result</small>'}</span>
    </a>`).join('');
  return { rows, cal };
}

export async function seasons(params, root) {
  const list = await api('/seasons');
  const years = list.map((s) => s.year);
  const first = +params.year || years[0];
  store.set('year', first);
  store.set('tab', 'drivers');

  root.innerHTML = `
  <section class="wrap">
    <div class="season-head" data-reveal>
      <div>
        <p class="kicker">Season explorer</p>
        <h1 class="big" id="yr">${first}</h1>
        <p class="muted" id="champ"></p>
      </div>
      <div class="controls">
        <button class="btn" id="prev" aria-label="Previous season">←</button>
        <select id="sel" aria-label="Season">${years.map((y) => `<option ${y === first ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <button class="btn" id="next" aria-label="Next season">→</button>
      </div>
    </div>
    <div class="tabs" data-reveal>
      <button data-tab="drivers" class="on">Drivers</button>
      <button data-tab="teams">Constructors</button>
    </div>
    <div class="grid2 wide-left">
      <div class="panel"><div id="table"></div></div>
      <div class="panel"><div class="panel-h"><h2>Calendar</h2></div><div id="cal"></div></div>
    </div>
    <div class="panel" style="margin-top:24px">
      <div class="panel-h"><h2>Points progression</h2></div>
      <div id="prog" class="chart tall"></div>
    </div>
  </section>`;

  const $ = (s) => root.querySelector(s);
  let seq = 0;
  let cached;
  let chartInst;

  async function load() {
    const year = store.get('year');
    const my = ++seq;
    const [st, races, prog] = await Promise.all([
      api(`/seasons/${year}/standings`), api(`/seasons/${year}/races`), api(`/seasons/${year}/progression`),
    ]);
    if (my !== seq) return; // a newer year was picked meanwhile
    cached = { st, races };
    const s = list.find((x) => x.year === year);
    $('#champ').textContent = s?.champion ? `Champion: ${s.champion}` : 'Season in progress or no championship data';
    paint();
    chartInst?.dispose();
    $('#prog').innerHTML = '';
    chartInst = progressionChart($('#prog'), prog);
  }

  function paint() {
    const { rows, cal } = body(store.get('year'), cached.st, cached.races, store.get('tab'));
    swap($('#table'), rows, (el) => { countUp(el); el.querySelectorAll('.meter i').forEach((i) => {
      if (reduced) i.style.transform = `scaleX(${i.style.getPropertyValue('--w')})`;
      else gsap.fromTo(i, { scaleX: 0 }, { scaleX: parseFloat(i.style.getPropertyValue('--w')), duration: 0.9, ease: 'power3.out' });
      i.closest('.srow').style.opacity = 1;
    }); });
    swap($('#cal'), cal, (el) => el.querySelectorAll('.cal').forEach((c) => (c.style.opacity = 1)));
  }

  const setYear = (y) => {
    if (!years.includes(y)) return;
    store.set('year', y);
    history.replaceState(null, '', `#/season/${y}`);
  };
  $('#sel').onchange = (e) => setYear(+e.target.value);
  $('#prev').onclick = () => setYear(store.get('year') - 1);
  $('#next').onclick = () => setYear(store.get('year') + 1);
  root.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
    root.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    store.set('tab', b.dataset.tab);
  }));

  onLeave(store.subscribe('year', (y) => {
    $('#sel').value = y;
    swap($('#yr'), String(y));
    load();
  }));
  onLeave(store.subscribe('tab', () => cached && paint()));
  await load();
}
