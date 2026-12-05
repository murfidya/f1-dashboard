import { api } from '../api.js';
import { swap, countUp } from '../motion.js';
import { esc, fmt, chart, theme, driverPicker, empty, code, safeUrl } from '../ui.js';

const stat = (label, n, dec = 0) =>
  `<div class="stat" data-scroll><b data-count="${n ?? 0}" data-dec="${dec}">${fmt(n, dec)}</b><small>${label}</small></div>`;

export async function drivers(_, root) {
  const all = await api('/drivers');
  let sortBy = 'wins', onlyActive = false;
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>Drivers</p>
    <h1 class="big" data-reveal>All-time grid</h1>
    <div class="filterbar" data-reveal>
      <input id="q" type="search" placeholder="Search 835 drivers…" autocomplete="off">
      <div class="pills">
        <button data-sort="wins" class="on">Wins</button>
        <button data-sort="titles">Titles</button>
        <button data-sort="podiums">Podiums</button>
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
    let list = all.filter((d) => (!onlyActive || d.active_2026) && (!q || `${d.forename} ${d.surname}`.toLowerCase().includes(q)));
    list = [...list].sort((a, b) => (b[sortBy] - a[sortBy]) || (b.points - a.points));
    const shown = list.slice(0, 60);
    countEl.textContent = `Showing ${shown.length} of ${list.length}`;
    swap(cards, shown.length ? shown.map((d) => `
      <a class="card" href="#/driver/${d.driverId}">
        <span class="card-code">${esc(code(d))}</span>
        <b>${esc(d.forename)} <em>${esc(d.surname)}</em></b>
        <small>${esc(d.nationality || '')} · ${d.first_year ?? '–'}–${d.last_year ?? '–'}</small>
        <span class="card-stats"><i>${d.wins}<small>W</small></i><i>${d.podiums}<small>P</small></i><i>${d.poles}<small>PP</small></i></span>
      </a>`).join('') : empty('No drivers match'));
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

export async function driver({ id }, root) {
  const d = await api('/drivers/' + id);
  const p = d.driver, c = d.career;
  const last = d.seasons[d.seasons.length - 1];
  const col = last?.color || '#e10600';
  root.innerHTML = `
  <section class="wrap profile" style="--c:${col}">
    <div class="profile-head" data-reveal>
      <p class="kicker">${esc(p.nationality || '')}${p.dob ? ' · born ' + esc(p.dob) : ''}</p>
      <h1 class="big"><span class="thin">${esc(p.forename)}</span> ${esc(p.surname)}</h1>
      <div class="chips">
        ${d.titles.length ? `<span class="chip gold">${d.titles.length}× World Champion</span>` : ''}
        ${p.number ? `<span class="chip">#${esc(p.number)}</span>` : ''}
        ${p.code ? `<span class="chip">${esc(p.code)}</span>` : ''}
        ${safeUrl(p.url) ? `<a class="chip link" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ''}
      </div>
      <div class="cmp"><span>Compare with</span><div id="pick"></div></div>
    </div>
    <div class="stats">
      ${stat('Wins', c.wins)}${stat('Podiums', c.podiums)}${stat('Poles', c.poles)}
      ${stat('Points', c.points, 1)}${stat('Seasons', c.seasons)}${stat('Entries', c.entries)}
    </div>
    ${d.titles.length ? `<div class="titles" data-scroll>${d.titles.map((y) => `<a href="#/season/${y}">${y}</a>`).join('')}</div>` : ''}
    <div class="panel" data-scroll>
      <div class="panel-h"><h2>Career by season</h2><span class="muted">Points (bars) · Wins (line)</span></div>
      <div id="career" class="chart tall"></div>
    </div>
    <div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Season log</h2></div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Year</th><th>Team</th><th>Races</th><th>Wins</th><th>Podiums</th><th>Points</th><th>Final pos.</th></tr></thead>
        <tbody>${[...d.seasons].reverse().map((s) => `
          <tr><td><a href="#/season/${s.year}">${s.year}</a></td><td><span class="dot" style="background:${s.color}"></span>${esc(s.team)}</td>
          <td>${s.races}</td><td>${s.wins}</td><td>${s.podiums}</td><td>${fmt(s.points, 1)}</td><td>${s.position ?? '–'}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>
  </section>`;
  driverPicker(root.querySelector('#pick'), { onPick: (o) => (location.hash = `#/compare/${id}/${o.driverId}`) });
  const ys = d.seasons.map((s) => String(s.year));
  chart(root.querySelector('#career'), {
    tooltip: { ...theme.tooltip, trigger: 'axis' },
    xAxis: { type: 'category', data: ys, ...theme.axis },
    yAxis: [{ type: 'value', ...theme.axis }, { type: 'value', ...theme.axis, splitLine: { show: false }, minInterval: 1 }],
    grid: { left: 44, right: 44, top: 24, bottom: 32 },
    series: [
      { name: 'Points', type: 'bar', data: d.seasons.map((s) => ({ value: s.points, itemStyle: { color: s.color } })), barMaxWidth: 28 },
      { name: 'Wins', type: 'line', yAxisIndex: 1, data: d.seasons.map((s) => s.wins), symbol: 'circle', symbolSize: 7, lineStyle: { color: '#fff', width: 2 }, itemStyle: { color: '#fff' } },
    ],
  });
}

const CMP = [['Wins', 'wins'], ['Podiums', 'podiums'], ['Poles', 'poles'], ['Points', 'points'], ['Seasons', 'seasons'], ['Entries', 'entries']];

export async function compare({ a, b }, root) {
  const r = await api(`/drivers/compare?a=${a}&b=${b}`);
  const A = r.a, B = r.b, h = r.head_to_head;
  const ca = A.seasons.at(-1)?.color || '#e10600', cb = B.seasons.at(-1)?.color || '#3671c6';
  const bar = (x, y) => { const t = (x || 0) + (y || 0) || 1; return [(x || 0) / t, (y || 0) / t]; };
  const row = (label, x, y, dec = 0) => { const [pa, pb] = bar(x, y); return `
    <div class="vs-row" data-scroll><b>${fmt(x, dec)}</b><div class="vs-mid"><small>${label}</small>
      <div class="vs-bar"><i style="--w:${pa};--c:${ca}"></i><i style="--w:${pb};--c:${cb}"></i></div></div><b>${fmt(y, dec)}</b></div>`; };
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>Head to head</p>
    <div class="vs-head" data-reveal>
      <a href="#/driver/${a}" style="--c:${ca}"><span class="thin">${esc(A.driver.forename)}</span><br>${esc(A.driver.surname)}</a>
      <span class="vs">VS</span>
      <a href="#/driver/${b}" style="--c:${cb}" class="right"><span class="thin">${esc(B.driver.forename)}</span><br>${esc(B.driver.surname)}</a>
    </div>
    <div class="cmp"><span>Change opponent</span><div id="pick"></div></div>
    <div class="panel">
      ${CMP.map(([l, k]) => row(l, A.career[k], B.career[k], k === 'points' ? 1 : 0)).join('')}
      ${row('World titles', A.titles.length, B.titles.length)}
    </div>
    <div class="panel" style="margin-top:24px">
      <div class="panel-h"><h2>Direct duels</h2><span class="muted">${h.shared_races} shared races</span></div>
      ${h.shared_races ? `${row('Ahead at finish', h.a_ahead_race, h.b_ahead_race)}${row('Ahead on grid', h.a_ahead_grid, h.b_ahead_grid)}` : empty('These two never raced in the same Grand Prix')}
    </div>
    <div class="panel" style="margin-top:24px" data-scroll>
      <div class="panel-h"><h2>Points by season</h2></div><div id="pc" class="chart tall"></div>
    </div>
  </section>`;
  driverPicker(root.querySelector('#pick'), { placeholder: 'Pick another driver…', onPick: (o) => (location.hash = `#/compare/${a}/${o.driverId}`) });
  root.querySelectorAll('.vs-bar i').forEach((i) => {
    i.style.background = i.style.getPropertyValue('--c');
    i.style.flexGrow = i.style.getPropertyValue('--w');
  });
  const ser = (D, color) => ({ name: D.driver.surname, type: 'line', data: D.seasons.map((s) => [s.year, s.points]), symbol: 'circle', symbolSize: 6, lineStyle: { color, width: 3 }, itemStyle: { color } });
  chart(root.querySelector('#pc'), {
    tooltip: { ...theme.tooltip, trigger: 'axis' },
    legend: { top: 0, textStyle: { color: '#9aa0a6' } },
    grid: { left: 44, right: 16, top: 40, bottom: 32 },
    xAxis: { type: 'value', min: 'dataMin', max: 'dataMax', ...theme.axis, axisLabel: { color: '#8c929c', formatter: (v) => String(v) } },
    yAxis: { type: 'value', ...theme.axis },
    series: [ser(A, ca), ser(B, cb)],
  });
}
