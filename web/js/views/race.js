import { api } from '../api.js';
import { esc, fmt, chart, theme, empty, code, lineDashFor } from '../ui.js';

export async function race({ id }, root) {
  const d = await api('/races/' + id);
  const r = d.race;
  const hasLaps = d.laps.series.length > 0;
  root.innerHTML = `
  <section class="wrap">
    <p class="kicker" data-reveal>Round ${r.round} · ${r.year}</p>
    <h1 class="big" data-reveal>${esc(r.name)}</h1>
    <p class="muted" data-reveal>${esc(r.circuit)} · ${esc(r.location)}, ${esc(r.country)} · ${esc(r.date)}</p>

    <div class="panel" data-scroll>
      <div class="panel-h"><h2>Result</h2></div>
      ${d.results.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Grid</th><th>Laps</th><th>Time / Status</th><th>Fastest</th><th>Pts</th></tr></thead>
        <tbody>${d.results.map((x) => `<tr>
          <td>${x.positionOrder}</td>
          <td><a href="#/driver/${x.driverId}">${esc(x.name)}</a></td>
          <td><span class="dot" style="background:${x.color}"></span>${esc(x.team)}</td>
          <td>${x.grid || 'PL'}</td><td>${x.laps}</td>
          <td>${esc(x.time || x.status)}</td>
          <td>${esc(x.fastestLapTime || '–')}${x.rank === 1 ? ' <span class="fl-badge" title="Fastest lap">FL</span>' : ''}</td><td>${fmt(x.points, 1)}</td></tr>`).join('')}</tbody></table></div>` : empty('No result recorded for this race yet')}
    </div>

    <div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Lap chart</h2><span class="muted">Position every lap · click legend to isolate</span></div>
      ${hasLaps ? '<div id="laps" class="chart xtall"></div>' : empty('Lap-by-lap data is available from 1996 onward')}
    </div>

    <div class="grid2" style="margin-top:24px">
      <div class="panel" data-scroll>
        <div class="panel-h"><h2>Pit stops</h2></div>
        ${d.pits.length ? '<div id="pits" class="chart tall"></div>' : empty('Pit-stop data is available from 2011 onward')}
      </div>
      <div class="panel" data-scroll>
        <div class="panel-h"><h2>Qualifying vs finish</h2><span class="muted">Places gained from grid</span></div>
        ${d.results.some((x) => x.grid > 0) ? '<div id="gain" class="chart tall"></div>' : empty('No grid data')}
      </div>
    </div>

    ${d.sprint?.length ? `<div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Sprint result</h2></div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Grid</th><th>Laps</th><th>Time / Status</th><th>Pts</th></tr></thead>
        <tbody>${d.sprint.map((x) => `<tr><td>${x.positionOrder}</td><td><a href="#/driver/${x.driverId}">${esc(x.name)}</a></td>
          <td><span class="dot" style="background:${x.color}"></span>${esc(x.team)}</td><td>${x.grid || 'PL'}</td><td>${x.laps}</td>
          <td>${esc(x.time || x.status)}</td><td>${fmt(x.points, 1)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>` : ''}

    ${d.practice?.length ? `<div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Practice sessions</h2></div>
      <div class="tabs" id="ptabs">${[...new Set(d.practice.map((p) => p.session))].map((s, i) => `<button data-s="${esc(s)}" class="${i ? '' : 'on'}">${esc(s)}</button>`).join('')}</div>
      <div class="table-wrap"><table class="tbl" id="ptbl"></table></div>
    </div>` : ''}

    ${d.qualifying.length ? `<div class="panel" data-scroll style="margin-top:24px">
      <div class="panel-h"><h2>Qualifying</h2></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Q1</th><th>Q2</th><th>Q3</th></tr></thead>
      <tbody>${d.qualifying.map((x) => `<tr><td>${x.position ?? '–'}</td><td><a href="#/driver/${x.driverId}">${esc(x.name)}</a></td>
        <td><span class="dot" style="background:${x.color}"></span>${esc(x.team)}</td><td>${esc(x.q1 || '–')}</td><td>${esc(x.q2 || '–')}</td><td>${esc(x.q3 || '–')}</td></tr>`).join('')}</tbody></table></div>
    </div>` : ''}
  </section>`;

  if (hasLaps) {
    const n = d.laps.laps;
    const seen = {};
    chart(root.querySelector('#laps'), {
      tooltip: { ...theme.tooltip, trigger: 'axis' },
      legend: { top: 0, type: 'scroll', textStyle: { color: '#9aa0a6' }, icon: 'roundRect', itemHeight: 4, itemWidth: 14 },
      grid: { left: 40, right: 16, top: 44, bottom: 32 },
      xAxis: { type: 'category', data: Array.from({ length: n }, (_, i) => i + 1), name: 'Lap', ...theme.axis },
      yAxis: { type: 'value', inverse: true, min: 1, max: d.laps.series.length, interval: 1, ...theme.axis },
      series: d.laps.series.map((s) => ({
        name: s.code || (s.name || '').slice(0, 3).toUpperCase(), type: 'line', data: s.positions, showSymbol: false, connectNulls: true,
        lineStyle: { width: 2, color: s.color, type: lineDashFor(seen, s.color) }, itemStyle: { color: s.color }, emphasis: { focus: 'series', lineStyle: { width: 4 } },
      })),
    });
  }
  if (d.practice?.length) {
    const drawPrac = (sess) => {
      const rows = d.practice.filter((p) => p.session === sess);
      root.querySelector('#ptbl').innerHTML = `<thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Time</th><th>Laps</th></tr></thead>
        <tbody>${rows.map((x) => `<tr><td>${x.position}</td><td><a href="#/driver/${x.driverId}">${esc(x.name)}</a></td>
          <td><span class="dot" style="background:${x.color}"></span>${esc(x.team)}</td><td>${esc(x.time || '–')}</td><td>${x.laps}</td></tr>`).join('')}</tbody>`;
    };
    const firstSess = d.practice[0].session;
    drawPrac(firstSess);
    root.querySelector('#ptabs').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      root.querySelectorAll('#ptabs button').forEach((x) => x.classList.toggle('on', x === b));
      drawPrac(b.dataset.s);
    });
  }
  if (d.pits.length) {
    const byDriver = [...new Set(d.pits.map((p) => code(p)))];
    chart(root.querySelector('#pits'), {
      tooltip: { ...theme.tooltip, formatter: (p) => `${p.value[1]} · stop ${p.value[3]}<br>Lap ${p.value[0]} · ${(p.value[2] / 1000).toFixed(2)}s` },
      grid: { left: 52, right: 16, top: 16, bottom: 32 },
      xAxis: { type: 'value', name: 'Lap', ...theme.axis },
      yAxis: { type: 'category', data: byDriver, inverse: true, ...theme.axis, axisLabel: { color: '#8c929c', fontSize: 10 } },
      series: [{
        type: 'scatter', data: d.pits.map((p) => [p.lap, code(p), p.milliseconds, p.stop]),
        symbolSize: (v) => Math.max(8, Math.min(26, 34 - v[2] / 1000)), itemStyle: { color: '#e10600', opacity: 0.85 },
      }],
    });
  }
  const gainEl = root.querySelector('#gain');
  if (gainEl) {
    const rows = d.results.filter((x) => x.grid > 0).map((x) => ({ c: code(x), g: x.grid - x.positionOrder, color: x.color }));
    chart(gainEl, {
      tooltip: { ...theme.tooltip, formatter: (p) => `${p.name}: ${p.value > 0 ? '+' : ''}${p.value}` },
      grid: { left: 40, right: 16, top: 16, bottom: 32 },
      xAxis: { type: 'category', data: rows.map((x) => x.c), ...theme.axis, axisLabel: { color: '#8c929c', fontSize: 10, rotate: 60 } },
      yAxis: { type: 'value', ...theme.axis },
      series: [{ type: 'bar', data: rows.map((x) => ({ value: x.g, itemStyle: { color: x.g >= 0 ? x.color : '#4a4d55' } })) }],
    });
  }
}
