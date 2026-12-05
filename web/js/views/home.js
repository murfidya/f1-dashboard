import { api } from '../api.js';
import { esc, fmt, driverRows, teamRows, progressionChart, chart, theme, empty } from '../ui.js';

export async function home(_, root) {
  const seasons = await api('/seasons');
  const year = seasons[0].year;
  const [st, prog, latest] = await Promise.all([
    api(`/seasons/${year}/standings`), api(`/seasons/${year}/progression`), api('/latest'),
  ]);
  const lead = st.drivers[0];
  const r = latest.race;
  const podium = latest.results.slice(0, 3);
  root.innerHTML = `
  <section class="hero">
    <div class="hero-stripes"></div>
    <div class="wrap">
      <p class="kicker" data-reveal>Formula 1 · ${year} season</p>
      <h1 class="mega"><span class="mask"><span data-slide="0">${year}</span></span><span class="mask"><span data-slide="1">Championship</span></span></h1>
      ${lead ? `<div class="lead-card" data-reveal style="--c:${lead.color}">
        <span class="lead-tag">Leader</span>
        <a href="#/driver/${lead.driverId}"><b>${esc(lead.name)}</b></a>
        <span>${esc(lead.team || '')}</span>
        <strong><span data-count="${lead.points}" data-dec="${lead.points % 1 ? 1 : 0}">${fmt(lead.points, 1)}</span> <small>pts</small></strong>
      </div>` : ''}
    </div>
  </section>

  <section class="wrap grid2">
    <div class="panel" data-reveal>
      <div class="panel-h"><h2>Drivers</h2><a href="#/season/${year}">Full standings →</a></div>
      ${st.drivers.length ? driverRows(st.drivers) : empty('No standings yet')}
    </div>
    <div class="panel" data-reveal>
      <div class="panel-h"><h2>Constructors</h2><a href="#/season/${year}">Full standings →</a></div>
      ${st.constructors.length ? teamRows(st.constructors) : empty('No standings yet')}
    </div>
  </section>

  <section class="wrap">
    <div class="panel" data-scroll>
      <div class="panel-h"><h2>Points progression</h2><span class="muted">Top 10 drivers</span></div>
      <div id="prog" class="chart tall"></div>
    </div>
  </section>

  <section class="wrap">
    <div class="panel latest" data-scroll>
      <div class="panel-h"><h2>Latest race</h2><a href="#/race/${r.raceId}">Race detail →</a></div>
      <h3 class="race-title">${esc(r.name)} <small>${esc(r.circuit)} · ${esc(r.date)}</small></h3>
      <div class="podium">
        ${podium.map((p, i) => `
          <a class="pod p${i + 1}" href="#/driver/${p.driverId}" style="--c:${p.color}">
            <span class="pod-n">${i + 1}</span><b>${esc(p.name)}</b><small>${esc(p.team)}</small>
            <em>${esc(p.time || p.status || '')}</em>
          </a>`).join('')}
      </div>
    </div>
  </section>`;
  progressionChart(root.querySelector('#prog'), prog);
}
