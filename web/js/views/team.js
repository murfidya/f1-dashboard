import { api } from '../api.js';
import { swap } from '../motion.js';
import { esc, fmt, chart, theme, empty, safeUrl } from '../ui.js';

export async function teams(_, root) {
  const all = await api('/teams');
  let sortBy = 'wins', onlyActive = false;
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>Constructors</p>
    <h1 class="big" data-reveal>Every team</h1>
    <div class="filterbar" data-reveal>
      <input id="q" type="search" placeholder="Search teams…" autocomplete="off">
      <div class="pills">
        <button data-sort="wins" class="on">Wins</button>
        <button data-sort="titles">Titles</button>
        <button data-sort="entries">Entries</button>
        <button id="active26" class="pill-toggle">2026 Grid</button>
      </div>
      <span id="count" class="muted"></span>
    </div>
    <div id="cards" class="cards"></div>
  </section>`;
  const cards = root.querySelector('#cards');
  const countEl = root.querySelector('#count');
  const show = () => {
    const q = root.querySelector('#q').value.trim().toLowerCase();
    let list = all.filter((x) => (!onlyActive || x.active_2026) && (!q || x.name.toLowerCase().includes(q)));
    list = [...list].sort((a, b) => (b[sortBy] - a[sortBy]) || (b.points - a.points));
    const shown = list.slice(0, 80);
    countEl.textContent = `Showing ${shown.length} of ${list.length}`;
    swap(cards, shown.length ? shown.map((x) => `
      <a class="card" href="#/team/${x.constructorId}" style="--c:${x.color}">
        <span class="card-bar"></span>
        <b>${esc(x.name)}</b><small>${esc(x.nationality || '')} · ${x.first_year}–${x.last_year}</small>
        <span class="card-stats"><i>${x.wins}<small>wins</small></i>${x.titles ? `<i>${x.titles}<small>titles</small></i>` : ''}</span>
      </a>`).join('') : empty('No teams match'));
  };
  let t;
  root.querySelector('#q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(show, 150); });
  root.querySelectorAll('[data-sort]').forEach((b) => (b.onclick = () => {
    sortBy = b.dataset.sort;
    root.querySelectorAll('[data-sort]').forEach((x) => x.classList.toggle('on', x === b));
    show();
  }));
  root.querySelector('#active26').onclick = (e) => {
    onlyActive = !onlyActive;
    e.currentTarget.classList.toggle('on', onlyActive);
    show();
  };
  show();
}

export async function team({ id }, root) {
  const d = await api('/teams/' + id);
  const t = d.team;
  const s = (l, n, dec = 0) => `<div class="stat" data-scroll><b data-count="${n}" data-dec="${dec}">${fmt(n, dec)}</b><small>${l}</small></div>`;
  root.innerHTML = `
  <section class="wrap profile" style="--c:${t.color}">
    <div class="profile-head" data-reveal>
      <p class="kicker">${esc(t.nationality || '')} constructor</p>
      <h1 class="big">${esc(t.name)}</h1>
      <div class="chips">
        ${d.titles.length ? `<span class="chip gold">${d.titles.length}× Constructors' Champion</span>` : ''}
        ${safeUrl(t.url) ? `<a class="chip link" href="${esc(safeUrl(t.url))}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ''}
      </div>
    </div>
    <div class="stats">${s('Wins', d.wins)}${s('Podiums', d.podiums)}${s('Poles', d.poles)}${s('Points', d.points, 1)}${s('Seasons', d.seasons.length)}</div>
    ${d.titles.length ? `<div class="titles" data-scroll>${d.titles.map((y) => `<a href="#/season/${y}">${y}</a>`).join('')}</div>` : ''}
    <div class="panel" data-scroll>
      <div class="panel-h"><h2>Points & wins by season</h2></div><div id="tc" class="chart tall"></div>
    </div>
    <div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Most-used drivers</h2></div>
      ${d.drivers.map((x) => `<a class="srow" href="#/driver/${x.driverId}" style="--c:${t.color}"><span class="pos"></span><span class="bar-c"></span>
        <span class="who"><b>${esc(x.name)}</b><small>${x.races} races</small></span><span class="meter"></span><span class="pts">${x.wins}<small>WINS</small></span></a>`).join('')}
    </div>
  </section>`;
  chart(root.querySelector('#tc'), {
    tooltip: { ...theme.tooltip, trigger: 'axis' },
    xAxis: { type: 'category', data: d.seasons.map((x) => String(x.year)), ...theme.axis },
    yAxis: [{ type: 'value', ...theme.axis }, { type: 'value', ...theme.axis, splitLine: { show: false }, minInterval: 1 }],
    grid: { left: 44, right: 44, top: 24, bottom: 32 },
    series: [
      { name: 'Points', type: 'bar', data: d.seasons.map((x) => x.points), itemStyle: { color: t.color }, barMaxWidth: 24 },
      { name: 'Wins', type: 'line', yAxisIndex: 1, data: d.seasons.map((x) => x.wins), symbol: 'circle', lineStyle: { color: '#fff', width: 2 }, itemStyle: { color: '#fff' } },
    ],
  });
}
