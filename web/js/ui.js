import { api } from './api.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '');

export const lineDashFor = (seen, color) => ((seen[color] = (seen[color] || 0) + 1) > 1 ? 'dashed' : 'solid');

export const fmt = (n, d = 0) =>
  n == null ? '–' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });

export const code = (d) => d.code || (d.surname || d.name || '???').slice(0, 3).toUpperCase();

// cleanups run on every route change (charts, maps, subscriptions, scroll triggers)
const cleanups = [];
export const onLeave = (fn) => cleanups.push(fn);
export function runCleanups() {
  while (cleanups.length) {
    try { cleanups.pop()(); } catch (e) { console.warn(e); }
  }
}

const AXIS = '#2a2d33';
export const theme = {
  textStyle: { color: '#9aa0a6', fontFamily: 'Bahnschrift, Segoe UI, sans-serif' },
  grid: { left: 44, right: 16, top: 24, bottom: 32 },
  tooltip: {
    backgroundColor: '#14161b', borderColor: '#2a2d33', textStyle: { color: '#f2f3f5' }, confine: true,
  },
  axis: {
    axisLine: { lineStyle: { color: AXIS } },
    axisLabel: { color: '#8c929c' },
    splitLine: { lineStyle: { color: '#1b1d23' } },
  },
};

export function chart(el, option) {
  const c = echarts.init(el, null, { renderer: 'canvas' });
  c.setOption({ animationDuration: 900, animationEasing: 'cubicOut', ...theme, ...option });
  const ro = new ResizeObserver(() => c.resize());
  ro.observe(el);
  onLeave(() => { ro.disconnect(); c.dispose(); });
  return c;
}

export function empty(msg) {
  return `<div class="empty"><span>∅</span>${esc(msg)}</div>`;
}

// Debounced driver search box. onPick(driver) is called when a result is chosen.
export function driverPicker(host, { placeholder = 'Search drivers…', onPick }) {
  host.classList.add('picker');
  host.innerHTML = `<input type="search" placeholder="${esc(placeholder)}" autocomplete="off"><ul class="picker-list" hidden></ul>`;
  const input = host.querySelector('input');
  const list = host.querySelector('ul');
  let t, seq = 0;
  const run = async () => {
    const my = ++seq;
    const q = input.value.trim();
    if (!q) { list.hidden = true; return; }
    const res = await api('/drivers?q=' + encodeURIComponent(q));
    if (my !== seq) return;
    list.innerHTML = res.length
      ? res.slice(0, 8).map((d) => `<li data-id="${d.driverId}"><b>${esc(d.forename)} ${esc(d.surname)}</b><span>${d.first_year}–${d.last_year} · ${d.wins} wins</span></li>`).join('')
      : '<li class="none">No drivers found</li>';
    list.hidden = false;
    list._data = res;
  };
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    const d = list._data.find((x) => x.driverId === +li.dataset.id);
    list.hidden = true;
    input.value = '';
    onPick(d);
  });
  const onDoc = (e) => { if (!host.contains(e.target)) list.hidden = true; };
  document.addEventListener('click', onDoc);
  onLeave(() => document.removeEventListener('click', onDoc));
}

// ---- shared table renderers ----
export function driverRows(list, { limit = 10, links = true } = {}) {
  const max = Math.max(1, ...list.map((d) => d.points));
  return list.slice(0, limit).map((d) => `
    <a class="srow" ${links ? `href="#/driver/${d.driverId}"` : ''} data-scroll style="--c:${d.color}">
      <span class="pos">${d.position ?? '–'}</span>
      <span class="bar-c"></span>
      <span class="who"><b>${esc(d.forename)} <em>${esc(d.surname)}</em></b><small>${esc(d.team || '')}</small></span>
      <span class="meter"><i style="--w:${(d.points / max).toFixed(3)}"></i></span>
      <span class="pts"><span data-count="${d.points}" data-dec="${d.points % 1 ? 1 : 0}">${fmt(d.points, 1)}</span><small>PTS</small></span>
    </a>`).join('');
}

export function teamRows(list, { limit = 10 } = {}) {
  const max = Math.max(1, ...list.map((d) => d.points));
  return list.slice(0, limit).map((d) => `
    <a class="srow" href="#/team/${d.constructorId}" data-scroll style="--c:${d.color}">
      <span class="pos">${d.position ?? '–'}</span>
      <span class="bar-c"></span>
      <span class="who"><b>${esc(d.name)}</b><small>${d.wins} win${d.wins === 1 ? '' : 's'}</small></span>
      <span class="meter"><i style="--w:${(d.points / max).toFixed(3)}"></i></span>
      <span class="pts"><span data-count="${d.points}" data-dec="${d.points % 1 ? 1 : 0}">${fmt(d.points, 1)}</span><small>PTS</small></span>
    </a>`).join('');
}

export function progressionChart(el, p) {
  if (!p.series.length) { el.innerHTML = empty('No race data for this season'); return null; }
  const seen = {};
  return chart(el, {
    tooltip: { ...theme.tooltip, trigger: 'axis' },
    legend: { top: 0, textStyle: { color: '#9aa0a6' }, icon: 'roundRect', itemHeight: 4, itemWidth: 14 },
    grid: { left: 44, right: 16, top: 44, bottom: 56 },
    xAxis: { type: 'category', data: p.races, boundaryGap: false, ...theme.axis, axisLabel: { color: '#8c929c', rotate: 40, fontSize: 10 } },
    yAxis: { type: 'value', ...theme.axis },
    series: p.series.map((s) => {
      const dash = lineDashFor(seen, s.color); // teammates: dashed
      return {
        name: s.code, type: 'line', data: s.points, showSymbol: false, smooth: 0.15,
        lineStyle: { width: 2.5, color: s.color, type: dash }, itemStyle: { color: s.color },
        emphasis: { focus: 'series', lineStyle: { width: 4 } },
      };
    }),
  });
}
